import React, { useEffect, useState } from 'react';
import { Percent, Plus, Lock, History } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { todayISO } from '@/lib/clinicDate';
import { getEffectiveTaxRate } from '@/lib/tax';
import DataTable from '@/components/data/DataTable';
import { DatePicker } from '@/components/data/DateRangeFilter';
import TabHeader from '@/components/setup/TabHeader';

const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export default function TaxTab({ canEditCharges }) {
  const { toast } = useToast();
  const [rates, setRates] = useState([]);
  const [current, setCurrent] = useState(0);
  const [form, setForm] = useState({ rate: '', effective_date: todayISO(), note: '' });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [res, eff] = await Promise.all([
        api.entities.TaxRate.list({ sort: '-effective_date', limit: 200 }),
        getEffectiveTaxRate(todayISO()),
      ]);
      setRates(res.items || []);
      setCurrent(eff);
    } catch (e) {
      toast({ title: 'Could not load tax rates', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e) => {
    e.preventDefault();
    const rate = Number(form.rate);
    if (form.rate === '' || Number.isNaN(rate) || rate < 0) {
      toast({ title: 'Enter a tax rate of 0 or more', variant: 'destructive' });
      return;
    }
    if (!form.effective_date) {
      toast({ title: 'Effective date is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await api.entities.TaxRate.create({ rate, effective_date: form.effective_date, note: form.note });
      toast({ title: 'Tax rate saved', description: `${rate}% from ${fmtDate(form.effective_date)}` });
      setForm({ rate: '', effective_date: todayISO(), note: '' });
      load();
    } catch (err) {
      toast({ title: 'Could not save tax rate', description: err?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const today = todayISO();
  const activeId = rates.find((r) => r.effective_date <= today)?.id;

  const columns = [
    { key: 'rate', header: 'Rate', sortable: true, mobile: 'title', value: (r) => Number(r.rate), cell: (r) => <span className="font-medium tabular-nums">{Number(r.rate)}%</span> },
    { key: 'effective_date', header: 'Effective from', sortable: true, mobile: 'subtitle', cell: (r) => fmtDate(r.effective_date) },
    { key: 'note', header: 'Note' },
    {
      key: 'status', header: 'Status', mobile: 'badge',
      value: (r) => (r.id === activeId ? 'Active' : r.effective_date > today ? 'Scheduled' : 'Past'),
      cell: (r) => (r.id === activeId
        ? <span className="whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">Active</span>
        : r.effective_date > today
          ? <span className="whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-800">Scheduled</span>
          : <span className="whitespace-nowrap rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Past</span>),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Percent className="h-5 w-5 text-primary" aria-hidden="true" /> PRA tax on consultations
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Charged on consultation fees only, and inclusive: the fee already contains it, so it is shown on the invoice and reported monthly but never added on top. Invoices from the effective date onward use the new rate; past invoices keep theirs. With no rate saved, 8% applies.
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-primary/5 px-4 py-3 sm:text-right">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Rate effective today</p>
            <p className="font-display text-3xl font-semibold text-primary tabular-nums">{loading ? '—' : `${current}%`}</p>
          </div>
        </div>
      </div>

      {!canEditCharges ? (
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
          <Lock className="h-3.5 w-3.5" /> Only administrators can change the tax rate.
        </div>
      ) : (
        <form onSubmit={save} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h3 className="mb-4 font-display text-base font-semibold">Set a new tax rate</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[10rem_auto_minmax(0,1fr)] md:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="tax-rate">Tax rate (%)</Label>
              <Input id="tax-rate" type="number" inputMode="decimal" min="0" step="0.1" placeholder="e.g. 8" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Effective from</Label>
              <DatePicker value={form.effective_date} onChange={(v) => setForm({ ...form, effective_date: v })} showArrows={false} showToday={false} label="Effective from" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tax-note">Note (optional)</Label>
              <Input id="tax-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Budget 2026 rate change" />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={saving} className="h-10 w-full gap-2 sm:w-auto">
              <Plus className="h-4 w-4" /> {saving ? 'Saving…' : 'Save tax rate'}
            </Button>
          </div>
        </form>
      )}

      <section>
        <TabHeader icon={History} title="Rate history" count={loading ? undefined : rates.length} />
        <DataTable
          columns={columns}
          data={rates}
          loading={loading}
          initialSort={{ key: 'effective_date', dir: 'desc' }}
          pagination={{ pageSize: 10 }}
          emptyState={{ icon: Percent, title: 'No tax rates saved', description: 'The default PRA tax of 8% applies.' }}
          caption="Tax rate history"
        />
      </section>
    </div>
  );
}
