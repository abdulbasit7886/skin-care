// pm2 process file for production on this computer:
//   Visitors → Cloudflare Worker (skin-care.mscs24001.workers.dev) → Cloudflare Tunnel → API (port 4100).
//   npm run prod:start | prod:restart | prod:stop | prod:logs
// Production settings (database, secrets, TUNNEL_TOKEN) live in .env.production (git-ignored) and override .env.
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const dotenv = require('dotenv');

const envFile = path.join(__dirname, '.env.production');
if (!fs.existsSync(envFile)) throw new Error('Missing .env.production (production settings for pm2).');
const prodEnv = dotenv.parse(fs.readFileSync(envFile));

function findCloudflared() {
  try {
    const cmd = process.platform === 'win32' ? 'where cloudflared' : 'command -v cloudflared';
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

const { TUNNEL_TOKEN, ...apiEnv } = prodEnv;
const apps = [
  {
    name: 'health-synapsis',
    script: 'server/src/index.js',
    cwd: __dirname,
    env: { ...apiEnv, NODE_ENV: 'production' },
    autorestart: true,
    // After a reboot PostgreSQL may not be reachable yet: keep retrying, waiting a bit longer each time.
    exp_backoff_restart_delay: 2000,
    max_memory_restart: '1500M',
  },
];

// The tunnel the Worker reaches this computer through (Workers VPC service "skin-care-api" → 127.0.0.1:4100).
const cloudflared = TUNNEL_TOKEN && findCloudflared();
if (cloudflared) {
  apps.push({
    name: 'cloudflare-tunnel',
    script: cloudflared,
    args: ['tunnel', '--no-autoupdate', 'run'],
    interpreter: 'none',
    cwd: __dirname,
    env: { TUNNEL_TOKEN },
    autorestart: true,
    exp_backoff_restart_delay: 2000,
  });
}

module.exports = { apps };
