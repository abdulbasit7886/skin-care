import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

const emptyRow = () => ({ date: '', presenting_complaint: '', diagnosis: '', management_procedure: '' });
const FIELDS = [
  { key: 'presenting_complaint', label: 'Presenting complaint' },
  { key: 'diagnosis', label: 'Diagnosis' },
  { key: 'management_procedure', label: 'Management / procedure' },
];

// Editable visit rows: a table on wide screens, one card per visit on phones.
export default function VisitRowsEditor({ visits, onChange }) {
  const update = (i, key, val) => onChange(visits.map((v, idx) => (idx === i ? { ...v, [key]: val } : v)));
  const add = () => onChange([...visits, emptyRow()]);
  const remove = (i) => onChange(visits.filter((_, idx) => idx !== i));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{visits.length} visit{visits.length === 1 ? '' : 's'}</p>
        <Button type="button" variant="outline" size="sm" onClick={add} className="h-9 gap-1.5">
          <Plus className="h-4 w-4" /> Add visit
        </Button>
      </div>

      {visits.length === 0 && (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          No visit rows detected. Add one if the chart has visit history.
        </p>
      )}

      {/* phones */}
      <div className="space-y-3 md:hidden">
        {visits.map((v, i) => (
          <div key={i} className="rounded-xl border border-border p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Visit {i + 1}</span>
              <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5 text-muted-foreground hover:text-destructive" onClick={() => remove(i)}>
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            </div>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor={`visit-${i}-date`} className="text-xs">Date</Label>
                <Input id={`visit-${i}-date`} type="date" value={v.date || ''} onChange={(e) => update(i, 'date', e.target.value)} />
              </div>
              {FIELDS.map((f) => (
                <div key={f.key} className="space-y-1">
                  <Label htmlFor={`visit-${i}-${f.key}`} className="text-xs">{f.label}</Label>
                  <Input id={`visit-${i}-${f.key}`} value={v[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* tablets / desktops */}
      {visits.length > 0 && (
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="w-40 pb-2 pr-3 font-medium">Date</th>
                {FIELDS.map((f) => <th key={f.key} className="pb-2 pr-3 font-medium">{f.label}</th>)}
                <th className="w-10 pb-2"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {visits.map((v, i) => (
                <tr key={i} className="align-top">
                  <td className="pb-2 pr-3">
                    <Input type="date" aria-label={`Visit ${i + 1} date`} value={v.date || ''} onChange={(e) => update(i, 'date', e.target.value)} />
                  </td>
                  {FIELDS.map((f) => (
                    <td key={f.key} className="pb-2 pr-3">
                      <Input aria-label={`Visit ${i + 1} ${f.label}`} value={v[f.key] || ''} onChange={(e) => update(i, f.key, e.target.value)} />
                    </td>
                  ))}
                  <td className="pb-2">
                    <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:text-destructive" onClick={() => remove(i)} aria-label={`Remove visit ${i + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
