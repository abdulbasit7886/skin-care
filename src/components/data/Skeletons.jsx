import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/*
 * Loading skeletons shaped like the real content, so pages don't jump when data arrives.
 * Use the one that matches the page:
 *   <AppShellSkeleton/>        whole portal frame (auth check, first load)
 *   <PageHeaderSkeleton/>      title + description + action button
 *   <StatCardsSkeleton/>       dashboard tiles
 *   <TableSkeleton/>           lists (DataTable shows this automatically while `loading`)
 *   <CardListSkeleton/>        stacked cards (visit history, messages)
 *   <FormSkeleton/>            forms (EMR, SetUp dialogs/tabs)
 *   <DetailSkeleton/>          a record page (patient file, invoice)
 *   <PageSkeleton variant="table|dashboard|form|detail|cards"/>  header + one of the above
 */

// Varied widths so placeholder text doesn't look like a barcode.
const W = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-2/5', 'w-3/5'];
const w = (i) => W[i % W.length];

export function PageHeaderSkeleton({ action = true, className }) {
  return (
    <div className={cn('mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)} aria-hidden="true">
      <div className="space-y-2.5">
        <Skeleton className="h-8 w-56 sm:h-9 sm:w-72" />
        <Skeleton className="h-4 w-72 max-w-full sm:w-96" />
      </div>
      {action && <Skeleton className="h-10 w-full rounded-md sm:w-36" />}
    </div>
  );
}

export function StatCardsSkeleton({ count = 4, className }) {
  return (
    <div className={cn('grid grid-cols-2 gap-4 lg:grid-cols-4', className)} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border bg-card p-5">
          <Skeleton className="mb-4 h-11 w-11 rounded-xl" />
          <Skeleton className="h-8 w-16" />
          <Skeleton className="mt-2 h-3.5 w-28" />
        </div>
      ))}
    </div>
  );
}

export function TableToolbarSkeleton({ filters = 2 }) {
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center" aria-hidden="true">
      <Skeleton className="h-10 w-full rounded-md lg:w-72" />
      <div className="grid grid-cols-1 gap-2 sm:flex">
        {Array.from({ length: filters }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-md sm:w-40" />)}
      </div>
    </div>
  );
}

/** Table rows for desktop + cards for phones (same frame as DataTable). */
export function TableSkeleton({ rows = 6, columns = 5, toolbar = false, actions = true, className }) {
  return (
    <div className={cn('space-y-3', className)} role="status" aria-label="Loading">
      {toolbar && <TableToolbarSkeleton />}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="hidden md:block">
          <div className="flex gap-4 bg-muted/50 px-4 py-3.5">
            {Array.from({ length: columns }).map((_, c) => <Skeleton key={c} className="h-3 flex-1 bg-primary/15" />)}
            {actions && <div className="w-20" />}
          </div>
          {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="flex items-center gap-4 border-t border-border px-4 py-3.5">
              {Array.from({ length: columns }).map((_, c) => (
                <div key={c} className="flex-1">
                  <Skeleton className={cn('h-4', c === 0 ? 'w-4/5' : w(r + c))} />
                  {c === 0 && <Skeleton className="mt-1.5 h-3 w-1/2" />}
                </div>
              ))}
              {actions && <div className="flex w-20 justify-end gap-1.5"><Skeleton className="h-8 w-8" /><Skeleton className="h-8 w-8" /></div>}
            </div>
          ))}
        </div>
        <div className="divide-y divide-border md:hidden">
          {Array.from({ length: Math.min(rows, 4) }).map((_, r) => (
            <div key={r} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[0, 1, 2, 3].map((k) => <div key={k} className="space-y-1"><Skeleton className="h-2.5 w-12" /><Skeleton className={cn('h-3.5', w(r + k))} /></div>)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function CardListSkeleton({ count = 3, className }) {
  return (
    <div className={cn('space-y-4', className)} role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1.5"><Skeleton className="h-5 w-40" /><Skeleton className="h-3.5 w-28" /></div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-4 space-y-2 border-t border-border pt-4">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className={cn('h-3.5', w(i))} />
            <Skeleton className={cn('h-3.5', w(i + 2))} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function FormSkeleton({ fields = 6, columns = 2, textareas = 0, className }) {
  return (
    <div className={cn('space-y-4', className)} role="status" aria-label="Loading">
      <div className={cn('grid grid-cols-1 gap-4', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}>
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-2"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-10 w-full" /></div>
        ))}
        {Array.from({ length: textareas }).map((_, i) => (
          <div key={`t${i}`} className="space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-20 w-full" /></div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function DetailSkeleton({ sections = 2, className }) {
  return (
    <div className={cn('space-y-6', className)} role="status" aria-label="Loading">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-7 w-56" />
        <Skeleton className="mt-2 h-4 w-32" />
        <div className="mt-4 flex flex-wrap gap-3">
          <Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-36" /><Skeleton className="h-4 w-48" />
        </div>
      </div>
      {Array.from({ length: sections }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <Skeleton className="h-5 w-40" />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((k) => <div key={k} className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className={cn('h-4', w(i + k))} /></div>)}
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Header + body in the standard page frame. */
export function PageSkeleton({ variant = 'table', className }) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10', className)}>
      <PageHeaderSkeleton action={variant !== 'detail'} />
      {variant === 'dashboard' && (<><StatCardsSkeleton /><div className="mt-10 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div></>)}
      {variant === 'table' && <TableSkeleton toolbar />}
      {variant === 'cards' && <CardListSkeleton />}
      {variant === 'form' && <div className="rounded-2xl border border-border bg-card p-5 sm:p-6"><FormSkeleton fields={8} textareas={2} /></div>}
      {variant === 'detail' && <DetailSkeleton />}
    </div>
  );
}

/** The portal frame: sidebar on desktop, top bar on phones, page placeholder inside. */
export function AppShellSkeleton({ variant = 'table' }) {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-label="Loading the portal">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-[hsl(var(--sidebar-background)/0.06)] p-5 lg:flex">
        <div className="flex items-center gap-3"><Skeleton className="h-10 w-10 rounded-xl" /><div className="space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-2.5 w-20" /></div></div>
        <Skeleton className="mt-4 h-3.5 w-40" />
        <div className="mt-8 space-y-6">
          {[5, 2, 3].map((n, g) => (
            <div key={g} className="space-y-3">
              <Skeleton className="h-2.5 w-16" />
              {Array.from({ length: n }).map((_, i) => <div key={i} className="flex items-center gap-3"><Skeleton className="h-4 w-4" /><Skeleton className={cn('h-3.5', w(i + g))} /></div>)}
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-3 pt-6"><Skeleton className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-2.5 w-16" /></div></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b border-border px-4 lg:hidden">
          <Skeleton className="h-8 w-8" /><Skeleton className="h-4 w-36" /><Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <PageSkeleton variant={variant} />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Placeholder shaped like the login card (login / password pages). */
export function AuthCardSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4" role="status" aria-label="Loading">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
        <Skeleton className="mx-auto h-12 w-12 rounded-xl" />
        <Skeleton className="mx-auto mt-4 h-6 w-48" />
        <Skeleton className="mx-auto mt-2 h-4 w-56" />
        <div className="mt-8 space-y-4">
          {[0, 1].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-11 w-full" /></div>)}
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    </div>
  );
}

/** Public website placeholder: header + hero. */
export function SiteSkeleton() {
  return (
    <div className="min-h-screen bg-background" role="status" aria-label="Loading">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3"><Skeleton className="h-10 w-8 rounded-t-full" /><Skeleton className="h-5 w-48" /></div>
        <div className="hidden items-center gap-6 md:flex">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-4 w-16" />)}<Skeleton className="h-10 w-32 rounded-full" /></div>
        <Skeleton className="h-10 w-10 md:hidden" />
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
        <div className="space-y-4">
          <Skeleton className="h-14 w-4/5" /><Skeleton className="h-14 w-3/5" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" />
          <div className="flex gap-3 pt-2"><Skeleton className="h-12 w-44 rounded-full" /><Skeleton className="h-12 w-52 rounded-full" /></div>
        </div>
        <Skeleton className="mx-auto aspect-[4/5] w-full max-w-sm rounded-t-full" />
      </div>
    </div>
  );
}
