import React from 'react';

// Website loading placeholders in the site's own palette, shaped like the real content.
const bar = 'animate-pulse rounded bg-[var(--rose)]/70 motion-reduce:animate-none';

export function DoctorCardSkeleton({ withBio = true }) {
  return (
    <div className="flex flex-col" aria-hidden="true">
      <div className="hs-arch aspect-[4/5] w-full animate-pulse bg-[var(--rose)]/60 motion-reduce:animate-none" />
      <div className={`mt-5 h-6 w-3/4 ${bar}`} />
      <div className={`mt-2 h-4 w-1/2 ${bar}`} />
      {withBio && (
        <>
          <div className={`mt-4 h-3.5 w-full ${bar}`} />
          <div className={`mt-2 h-3.5 w-5/6 ${bar}`} />
        </>
      )}
    </div>
  );
}

export function DoctorGridSkeleton({ count = 3, withBio = true, className = '' }) {
  return (
    <div className={`grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 ${className}`} role="status" aria-label="Loading doctors">
      {Array.from({ length: count }).map((_, i) => <DoctorCardSkeleton key={i} withBio={withBio} />)}
      <span className="sr-only">Loading doctors…</span>
    </div>
  );
}

export function ServiceListSkeleton({ sections = 2, rows = 6 }) {
  return (
    <div role="status" aria-label="Loading services">
      {Array.from({ length: sections }).map((_, s) => (
        <section key={s} className="grid gap-8 border-t border-[var(--hairline)] py-12 md:grid-cols-[0.7fr_1.3fr]">
          <div className={`h-9 w-2/3 ${bar}`} />
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {Array.from({ length: rows }).map((_, i) => (
              <li key={i} className="border-b border-[var(--hairline)] py-4">
                <div className={`h-5 ${i % 3 === 0 ? 'w-2/3' : i % 3 === 1 ? 'w-1/2' : 'w-3/5'} ${bar}`} />
                <div className={`mt-2 h-3.5 w-11/12 ${bar}`} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <span className="sr-only">Loading services…</span>
    </div>
  );
}

export function ContactLinesSkeleton() {
  return (
    <ul className="mt-5 space-y-4" role="status" aria-label="Loading contact details">
      {['w-4/5', 'w-1/2', 'w-3/5'].map((w, i) => (
        <li key={i} className="flex gap-3">
          <div className={`mt-1 h-5 w-5 shrink-0 rounded-full ${bar}`} />
          <div className="flex-1 space-y-2">
            <div className={`h-4 ${w} ${bar}`} />
            {i === 0 && <div className={`h-3.5 w-1/3 ${bar}`} />}
          </div>
        </li>
      ))}
      <span className="sr-only">Loading…</span>
    </ul>
  );
}
