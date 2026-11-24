import React from 'react';
import { cn } from '@/lib/utils';

// Header row for a SetUp tab / section: title (+ count) on the left, actions on the right.
// Actions go full-width on phones so the buttons are easy to tap.
export default function TabHeader({ icon: Icon, title, count, description, actions, className }) {
  return (
    <div className={cn('mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          {Icon && <Icon className="h-5 w-5 text-primary" aria-hidden="true" />}
          {title}
          {typeof count === 'number' && (
            <span className="rounded-full bg-muted px-2 py-0.5 font-body text-xs font-medium text-muted-foreground tabular-nums">{count}</span>
          )}
        </h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-col gap-2 sm:flex-row [&>*]:w-full sm:[&>*]:w-auto">{actions}</div>}
    </div>
  );
}
