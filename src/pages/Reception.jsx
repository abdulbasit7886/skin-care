import React, { useEffect, useMemo, useState } from 'react';
import {
  ConciergeBell, HandCoins, Eye, Printer, Pencil, FileWarning, Lock, MoreHorizontal, FileText, Users, Wallet, CircleDollarSign, AlertCircle,
} from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/use-toast';
import CollectPaymentDialog from '@/components/reception/CollectPaymentDialog';
import InvoiceViewDialog from '@/components/reception/InvoiceViewDialog';
import EditInvoiceDialog from '@/components/reception/EditInvoiceDialog';
import { hasRxToPrint, printVisitRx } from '@/components/appointments/PrintRxButton';
import { printInvoiceRecord, canPrintInvoice, canEditInvoice } from '@/lib/invoicePrintFlow';
import { useAuth } from '@/lib/AuthContext';
import { isAdminRole } from '@/lib/roles';
import { mrnDisplay } from '@/lib/formatId';
import { todayISO } from '@/lib/clinicDate';
import { cn } from '@/lib/utils';
import DataTable from '@/components/data/DataTable';
import { DatePicker } from '@/components/data/DateRangeFilter';
import { Page, PageHeader } from '@/components/data/PageHeader';
import { StatusBadge } from '@/components/appointments/AppointmentBadges';

const money = (n) => `Rs ${Number(n || 0).toLocaleString()}`;
const grandOf = (inv) => Math.max(0, Number(inv?.total || 0) - Number(inv?.discount_amount || 0));
const paidOf = (inv) => Number(inv?.amount_paid || 0);
const balanceOf = (inv) => (inv ? Math.max(0, grandOf(inv) - paidOf(inv)) : 0);
const billState = (inv) => (!inv ? 'none' : inv.status === 'paid' ? 'paid' : 'unpaid');

function BillBadge({ inv }) {
  const state = billState(inv);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium',
        state === 'paid' ? 'bg-emerald-100 text-emerald-800' : state === 'unpaid' ? 'bg-amber-100 text-amber-800' : 'bg-muted text-muted-foreground'
      )}>
        {state === 'paid' && inv?.printed && <Lock className="h-3 w-3" />}
        {state === 'paid' ? 'Paid' : state === 'unpaid' ? 'Unpaid' : 'No bill'}
      </span>
      {inv?.is_corrected && (
        <span title={`Corrected invoice${inv.revision ? ` · revision ${inv.revision}` : ''}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-orange-100 px-2 py-1 text-xs font-medium text-orange-800">
          <FileWarning className="h-3 w-3" /> Corrected{inv.revision ? ` · R${inv.revision}` : ''}
        </span>
      )}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </div>
      <p className={cn('mt-1.5 truncate font-display text-xl font-semibold tabular-nums sm:text-3xl', tone)}>{value}</p>
    </div>
  );
}

export default function Reception() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = isAdminRole(user?.effectiveRole || user?.role);
  const [date, setDate] = useState(todayISO());
  const [appointments, setAppointments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [emrs, setEmrs] = useState({});
  const [doctors, setDoctors] = useState([]);
  const [facility, setFacility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [billFilter, setBillFilter] = useState('all');
  const [visitFilter, setVisitFilter] = useState('all');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const apptsRes = await api.entities.Appointment.filter(
          { date, status: { $ne: 'cancelled' } },
          { sort: 'start_time', limit: 500 }
        );
        const appts = apptsRes.items || [];
        const ids = appts.map((a) => a.id);
        const docIds = [...new Set(appts.map((a) => a.doctor_id).filter(Boolean))];
        const [invRes, emrRes, docsRes] = await Promise.all([
          ids.length ? api.entities.Invoice.filter({ appointment_id: { $in: ids } }, { limit: 500 }) : { items: [] },
          // prescriptions written on these visits, so the desk can print them
          ids.length ? api.entities.EMR.filter({ appointment_id: { $in: ids } }, { limit: 500 }) : { items: [] },
          docIds.length ? api.entities.Doctor.filter({ id: { $in: docIds } }, { limit: 100 }) : { items: [] },
        ]);
        if (!active) return;
        setAppointments(appts);
        setInvoices(invRes.items || []);
        setEmrs(Object.fromEntries((emrRes.items || []).map((e) => [e.appointment_id, e])));
        setDoctors(docsRes.items || []);
      } catch (e) {
        if (active) toast({ title: 'Could not load the day', description: e.message, variant: 'destructive' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.entities.Facility.list({ limit: 1 })
      .then((r) => setFacility((r.items || [])[0] || null))
      .catch(() => {});
  }, []);

  const doctorById = useMemo(() => Object.fromEntries(doctors.map((d) => [d.id, d])), [doctors]);
  const invoiceByAppt = useMemo(() => Object.fromEntries(invoices.map((inv) => [inv.appointment_id, inv])), [invoices]);

  const grand = useMemo(() => ({
    visits: appointments.length,
    charges: invoices.reduce((s, i) => s + grandOf(i), 0),
    collected: invoices.reduce((s, i) => s + paidOf(i), 0),
    outstanding: invoices.reduce((s, i) => s + balanceOf(i), 0),
  }), [appointments, invoices]);

  const doctorOptions = useMemo(() => {
    const seen = new Map();
    appointments.forEach((a) => { if (a.doctor_id && !seen.has(a.doctor_id)) seen.set(a.doctor_id, a.doctor_name || doctorById[a.doctor_id]?.name || 'Doctor'); });
    return [...seen].map(([value, label]) => ({ value, label })).sort((x, y) => x.label.localeCompare(y.label));
  }, [appointments, doctorById]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appointments.filter((a) => {
      const inv = invoiceByAppt[a.id];
      return (doctorFilter === 'all' || a.doctor_id === doctorFilter)
        && (visitFilter === 'all' || a.status === visitFilter)
        && (billFilter === 'all' || (billFilter === 'corrected' ? !!inv?.is_corrected : billState(inv) === billFilter))
        && (!q || `${a.patient_name || ''} ${a.mrn || ''}`.toLowerCase().includes(q));
    });
  }, [appointments, invoiceByAppt, query, doctorFilter, visitFilter, billFilter]);

  const shownTotals = useMemo(() => rows.reduce((t, a) => {
    const inv = invoiceByAppt[a.id];
    return { charges: t.charges + (inv ? grandOf(inv) : 0), paid: t.paid + (inv ? paidOf(inv) : 0), balance: t.balance + balanceOf(inv) };
  }, { charges: 0, paid: 0, balance: 0 }), [rows, invoiceByAppt]);

  const refreshInvoice = (updated) => {
    if (!updated?.id) return;
    setInvoices((prev) => prev.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)));
    setViewing((v) => (v && v.id === updated.id ? { ...v, ...updated } : v));
  };

  const printRow = async (inv) => {
    const res = await printInvoiceRecord(inv, { isAdmin, facility, onPrinted: refreshInvoice });
    if (res.error) {
      toast({
        title: res.ok ? 'Printed, but the invoice could not be locked' : 'Could not print',
        description: res.error.message,
        variant: 'destructive',
      });
    }
  };

  const printRx = (a) => {
    if (!printVisitRx({ appointment: a, emr: emrs[a.id], doctor: doctorById[a.doctor_id], facility })) {
      toast({ title: 'Allow pop-ups to print', variant: 'destructive' });
    }
  };

  const rowActions = (a) => {
    const inv = invoiceByAppt[a.id];
    const emr = emrs[a.id];
    const canCollect = inv && inv.status !== 'paid' && canEditInvoice(inv, isAdmin);
    const canPrint = inv && canPrintInvoice(inv, isAdmin);
    const printLabel = !inv?.printed ? 'Print invoice' : inv.is_corrected ? 'Print corrected invoice' : 'Reprint (duplicate)';
    let primary = null;
    if (canCollect) {
      primary = <Button size="sm" className="h-9 gap-1.5" onClick={() => setCollecting(inv)}><HandCoins className="h-4 w-4" /> Collect</Button>;
    } else if (canPrint && !inv.printed) {
      primary = <Button size="sm" className="h-9 gap-1.5" onClick={() => printRow(inv)}><Printer className="h-4 w-4" /> Print</Button>;
    } else if (inv) {
      primary = <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => setViewing(inv)}><Eye className="h-4 w-4" /> View</Button>;
    }
    const hasMenu = inv || hasRxToPrint(emr);
    return (
      <>
        {primary}
        {!inv && <span className="px-2 text-xs text-muted-foreground">Bill not raised yet</span>}
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="outline" className="h-9 w-9" aria-label={`More actions for ${a.patient_name}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="truncate">{a.patient_name}</DropdownMenuLabel>
              {inv && <DropdownMenuItem onSelect={() => setViewing(inv)} className="gap-2"><Eye className="h-4 w-4" /> View invoice</DropdownMenuItem>}
              {canCollect && <DropdownMenuItem onSelect={() => setCollecting(inv)} className="gap-2"><HandCoins className="h-4 w-4" /> Collect payment</DropdownMenuItem>}
              {canPrint && <DropdownMenuItem onSelect={() => printRow(inv)} className="gap-2"><Printer className="h-4 w-4" /> {printLabel}</DropdownMenuItem>}
              {hasRxToPrint(emr) && <DropdownMenuItem onSelect={() => printRx(a)} className="gap-2"><FileText className="h-4 w-4" /> Print prescription</DropdownMenuItem>}
              {isAdmin && inv && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setEditing(inv)} className="gap-2">
                    <Pencil className="h-4 w-4" /> {inv.printed ? 'Amend (corrected invoice)' : 'Edit invoice'}
                  </DropdownMenuItem>
                </>
              )}
              {inv && !canPrint && inv.status === 'paid' && inv.printed && !isAdmin && (
                <p className="px-2 py-1.5 text-xs text-muted-foreground">Printed & locked — only an admin can amend or reprint.</p>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </>
    );
  };

  const amount = (v, tone) => <span className={cn('whitespace-nowrap font-medium tabular-nums', tone)}>{money(v)}</span>;

  const columns = [
    { key: 'start_time', header: 'Time', sortable: true, className: 'whitespace-nowrap font-medium tabular-nums text-muted-foreground' },
    {
      key: 'patient_name', header: 'Patient', sortable: true,
      cell: (a) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{a.patient_name}</p>
          <p className="truncate text-xs text-muted-foreground">MRN {mrnDisplay(a.mrn) || '—'}</p>
        </div>
      ),
      className: 'max-w-[14rem]',
    },
    { key: 'doctor_name', header: 'Doctor', sortable: true, value: (a) => a.doctor_name || doctorById[a.doctor_id]?.name || '', className: 'max-w-[11rem] truncate', hideBelow: 'lg' },
    { key: 'status', header: 'Visit', cell: (a) => <StatusBadge status={a.status} />, hideBelow: 'xl' },
    { key: 'bill', header: 'Bill', value: (a) => billState(invoiceByAppt[a.id]), sortable: true, cell: (a) => <BillBadge inv={invoiceByAppt[a.id]} /> },
    { key: 'charges', header: 'Charges', align: 'right', sortable: true, value: (a) => grandOf(invoiceByAppt[a.id]), cell: (a) => (invoiceByAppt[a.id] ? amount(grandOf(invoiceByAppt[a.id])) : <span className="text-muted-foreground">—</span>) },
    { key: 'paid', header: 'Paid', align: 'right', value: (a) => paidOf(invoiceByAppt[a.id]), cell: (a) => (invoiceByAppt[a.id] ? amount(paidOf(invoiceByAppt[a.id]), 'text-emerald-700') : <span className="text-muted-foreground">—</span>), hideBelow: 'md' },
    { key: 'balance', header: 'Balance', align: 'right', sortable: true, value: (a) => balanceOf(invoiceByAppt[a.id]), cell: (a) => (invoiceByAppt[a.id] ? amount(balanceOf(invoiceByAppt[a.id]), balanceOf(invoiceByAppt[a.id]) > 0 ? 'text-rose-700' : 'text-muted-foreground') : <span className="text-muted-foreground">—</span>) },
  ];

  const mobileCard = (a) => {
    const inv = invoiceByAppt[a.id];
    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <span className="mt-0.5 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{a.start_time}</span>
            <div className="min-w-0">
              <p className="truncate font-medium">{a.patient_name}</p>
              <p className="truncate text-xs text-muted-foreground">MRN {mrnDisplay(a.mrn) || '—'} · {a.doctor_name}</p>
            </div>
          </div>
          <BillBadge inv={inv} />
        </div>
        {inv && (
          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 px-3 py-2 text-center">
            <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Charges</dt><dd className="text-sm font-semibold tabular-nums">{money(grandOf(inv))}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Paid</dt><dd className="text-sm font-semibold tabular-nums text-emerald-700">{money(paidOf(inv))}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Balance</dt><dd className={cn('text-sm font-semibold tabular-nums', balanceOf(inv) > 0 ? 'text-rose-700' : 'text-muted-foreground')}>{money(balanceOf(inv))}</dd></div>
          </dl>
        )}
      </div>
    );
  };

  const filtersActive = query || doctorFilter !== 'all' || billFilter !== 'all' || visitFilter !== 'all';

  return (
    <Page>
      <PageHeader
        icon={ConciergeBell}
        title="Front Desk"
        description="Bills and payments for the day's visits. Collect, print and track what is still outstanding."
      />

      <div className="mb-5">
        <DatePicker value={date} onChange={setDate} label="Worklist date" />
      </div>

      {/* End of day summary */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Visits" value={grand.visits} />
        <StatCard icon={Wallet} label="Billed (incl. tax)" value={money(grand.charges)} tone="text-primary" />
        <StatCard icon={CircleDollarSign} label="Collected" value={money(grand.collected)} tone="text-emerald-700" />
        <StatCard icon={AlertCircle} label="Outstanding" value={money(grand.outstanding)} tone="text-amber-700" />
      </div>

      <DataTable
        caption={`Front desk worklist for ${date}`}
        columns={columns}
        data={rows}
        loading={loading}
        initialSort={{ key: 'start_time', dir: 'asc' }}
        search={{ value: query, onChange: setQuery, placeholder: 'Search patient or MRN…' }}
        filters={[
          { key: 'doctor', label: 'Doctor', value: doctorFilter, onChange: setDoctorFilter, allLabel: 'All doctors', options: doctorOptions },
          { key: 'bill', label: 'Bill', value: billFilter, onChange: setBillFilter, options: [
            { value: 'unpaid', label: 'Unpaid' }, { value: 'paid', label: 'Paid' }, { value: 'none', label: 'No bill yet' }, { value: 'corrected', label: 'Corrected' },
          ] },
          { key: 'visit', label: 'Visit', value: visitFilter, onChange: setVisitFilter, options: [
            { value: 'booked', label: 'Booked' }, { value: 'checked_in', label: 'Checked in' }, { value: 'completed', label: 'Completed' }, { value: 'no_show', label: 'No-show' },
          ] },
        ]}
        actions={filtersActive ? (
          <Button variant="ghost" size="sm" className="h-10 text-muted-foreground" onClick={() => { setQuery(''); setDoctorFilter('all'); setBillFilter('all'); setVisitFilter('all'); }}>
            Clear all
          </Button>
        ) : null}
        rowActions={rowActions}
        mobileCard={mobileCard}
        pagination={{ pageSize: 50 }}
        footer={rows.length > 0 ? (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground">{rows.length} visit{rows.length === 1 ? '' : 's'}{filtersActive ? ' (filtered)' : ''}</span>
            <span className="flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
              <span>Charges <b>{money(shownTotals.charges)}</b></span>
              <span>Paid <b className="text-emerald-700">{money(shownTotals.paid)}</b></span>
              <span>Balance <b className={shownTotals.balance > 0 ? 'text-rose-700' : ''}>{money(shownTotals.balance)}</b></span>
            </span>
          </div>
        ) : null}
        emptyState={{ icon: ConciergeBell, title: 'No visits on this day', description: 'Bills appear here once doctors complete their visits.' }}
      />

      <CollectPaymentDialog
        invoice={collecting}
        open={!!collecting}
        onOpenChange={(o) => !o && setCollecting(null)}
        onSettled={refreshInvoice}
        facility={facility}
      />
      <InvoiceViewDialog
        invoice={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onPrinted={refreshInvoice}
        onEdit={(inv) => { setViewing(null); setEditing(inv); }}
        facility={facility}
      />
      <EditInvoiceDialog
        invoice={editing}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSaved={refreshInvoice}
        facility={facility}
      />
    </Page>
  );
}
