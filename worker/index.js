// Cloudflare Worker entry. Static files (website + portal) are served from dist/ before this runs;
// only /api/* and /uploads/* reach this code (see run_worker_first in wrangler.jsonc).
// Those requests are forwarded to the Node API on the clinic computer through the tunnel binding `env.API`.

const offline = () =>
  Response.json(
    { error: { code: 'SERVER_OFFLINE', message: 'The clinic server is offline. Please try again in a few minutes.' } },
    { status: 503, headers: { 'Cache-Control': 'no-store' } },
  );

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/uploads/')) {
      return env.ASSETS.fetch(request);
    }
    if (!env.API) return offline();

    const headers = new Headers(request.headers);
    // The API trusts exactly one proxy hop (`trust proxy` = 1) for rate limits and the audit log,
    // so pass the visitor's real IP and overwrite anything the browser sent.
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
    headers.set('X-Forwarded-Proto', 'https');
    headers.set('X-Forwarded-Host', url.host);

    const hasBody = !['GET', 'HEAD'].includes(request.method);
    try {
      // The host in this URL doesn't route anything: the VPC service decides the target (127.0.0.1:4100).
      return await env.API.fetch(new URL(url.pathname + url.search, 'http://localhost'), {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: 'manual',
      });
    } catch {
      return offline();
    }
  },
};
