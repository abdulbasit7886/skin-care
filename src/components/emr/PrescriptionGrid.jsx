import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTE_TAG, SHORT } from '@/lib/prescription';
import { cn } from '@/lib/utils';

const dash = '—';

const nameOf = (item) => (Boolean(item.form || item.route)
  ? [SHORT[item.form] || item.form, item.medicine, item.strength].filter(Boolean).join(' ')
  : item.line);
const durationOf = (item) => (item.duration ? `${item.duration} ${item.durationUnit}` : '');

// Medicines on the prescription: a table on tablets/desktops, stacked cards on phones.
export default function PrescriptionGrid({ items, editingId, onEdit, onDelete, readOnly = false }) {
  if (!items.length) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
        {readOnly ? 'No medicines were prescribed.' : 'No medicines added yet — add the first one above.'}
      </div>
    );
  }

  const actions = (item) => !readOnly && (
    <div className="flex items-center justify-end gap-1">
      <Button type="button" variant="ghost" size="icon" title="Edit" aria-label={`Edit ${nameOf(item)}`} onClick={() => onEdit(item)}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="Delete"
        aria-label={`Delete ${nameOf(item)}`}
        className="text-destructive hover:text-destructive"
        onClick={() => onDelete(item.id)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <>
      {/* phones */}
      <ol className="space-y-2 md:hidden">
        {items.map((item, i) => (
          <li key={item.id} className={cn('rounded-xl border border-border bg-card p-3', editingId === item.id && 'border-primary/40 bg-accent/40')}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-medium">
                <span className="mr-1.5 text-muted-foreground">{i + 1}.</span>{nameOf(item)}
              </p>
              {actions(item)}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {[
                ['Route', ROUTE_TAG[item.route] || item.route],
                ['Dose', item.dose],
                ['Frequency', item.frequency],
                ['Duration', durationOf(item)],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words font-medium">{value || dash}</dd>
                </div>
              ))}
              {item.instructions && (
                <div className="col-span-2 min-w-0">
                  <dt className="text-muted-foreground">Instructions</dt>
                  <dd className="break-words font-medium">{item.instructions}</dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ol>

      {/* tablets / desktops */}
      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">#</th>
              <th className="px-3 py-2 text-left font-medium">Medicine</th>
              <th className="px-3 py-2 text-left font-medium">Route</th>
              <th className="px-3 py-2 text-left font-medium">Dose</th>
              <th className="px-3 py-2 text-left font-medium">Frequency</th>
              <th className="px-3 py-2 text-left font-medium">Duration</th>
              <th className="px-3 py-2 text-left font-medium">Instructions</th>
              {!readOnly && <th className="px-3 py-2 text-right font-medium"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={item.id} className={cn('border-t border-border align-middle', editingId === item.id && 'bg-accent/40')}>
                <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                <td className="px-3 py-2 font-medium">{nameOf(item)}</td>
                <td className="px-3 py-2">{ROUTE_TAG[item.route] || item.route || dash}</td>
                <td className="px-3 py-2">{item.dose || dash}</td>
                <td className="px-3 py-2">{item.frequency || dash}</td>
                <td className="whitespace-nowrap px-3 py-2">{durationOf(item) || dash}</td>
                <td className="px-3 py-2">{item.instructions || dash}</td>
                {!readOnly && <td className="px-3 py-1">{actions(item)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
