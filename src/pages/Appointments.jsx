import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, FileText, Eye, XCircle, ClipboardList, CalendarPlus, MoreHorizontal, Printer, UserCog, MessageCircle,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { normalizeRole, canUseEMR, canAccessUser } from '@/lib/roles';
import { buildConsultationMessage, waLink, normalizePhone } from '@/lib/whatsappMessage';
import InvoiceViewDialog from '@/components/reception/InvoiceViewDialog';
import DailyListViewToggle from '@/components/appointments/DailyListViewToggle';
import { hasRxToPrint, printVisitRx } from '@/components/appointments/PrintRxButton';
import ChangeDoctorDialog from '@/components/appointments/ChangeDoctorDialog';
import CancelAppointmentDialog from '@/components/appointments/CancelAppointmentDialog';
import Dashboard from '@/pages/Dashboard';
import DataTable from '@/components/data/DataTable';
import { DatePicker } from '@/components/data/DateRangeFilter';
import { Page, PageHeader } from '@/components/data/PageHeader';
import { todayISO } from '@/lib/clinicDate';
import { APPOINTMENT_STATUS as STATUS, STATUS_ORDER, StatusBadge, TypeBadge } from '@/components/appointments/AppointmentBadges';

// Pastel palette distinct from the app's teal/rose interface tokens.
const PASTELS = [
  { dot: '#7C6BE8', chip: 'bg-[#EEE9FF] text-[#5b4ba0]' },
  { dot: '#F09B5A', chip: 'bg-[#FFEFE0] text-[#b06a3e]' },
  { dot: '#5BBF8A', chip: 'bg-[#E4F8EC] text-[#3f8a63]' },
  { dot: '#E0C44A', chip: 'bg-[#FFF8D6] text-[#a07f1e]' },
  { dot: '#6AA8E0', chip: 'bg-[#E4F2FF] text-[#3f74a8]' },
  { dot: '#E88AA0', chip: 'bg-[#FFE5EB] text-[#b04a63]' },
  { dot: '#A57FD9', chip: 'bg-[#F5EBFF] text-[#6a4aa0]' },
  { dot: '#8FBA6E', chip: 'bg-[#E8F0DF] text-[#5a7a44]' },
];

export default function Appointments() {
  const { toast } = useToast();
  const [doctors, setDoctors] = useState([]);
  const [facility, setFacility] = useState(null);
  const [date, setDate] = useState(todayISO());
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState({});
  const [invoices, setInvoices] = useState({});
  const [emrs, setEmrs] = useState({});
  const [viewing, setViewing] = useState(null);
  const [changeFor, setChangeFor] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('worklist');
  const [query, setQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const { user } = useAuth();
  const location = useLocation();
  const role = normalizeRole(user?.effectiveRole || user?.role);
  // EMR is clinical: only the booked doctor may open a patient's EMR, and never from
  // the Reception module's Daily List (that worklist belongs to the front desk).
  const fromFrontDesk = new URLSearchParams(location.search).get('src') === 'frontdesk';
  const canOpenEMR = canUseEMR(user) && !fromFrontDesk;
  const isReception = role === 'reception';
  // Doctors and front desk can flip between the worklist and the dashboard — only if they have dashboard access.
  const showToggle = (role === 'doctor' || isReception) && canAccessUser(user, '/');
  const canBook = canAccessUser(user, '/scheduling');

  const refreshInvoice = (updated) => {
    if (!updated?.appointment_id) return;
    setInvoices((prev) => (prev[updated.appointment_id]
      ? { ...prev, [updated.appointment_id]: { ...prev[updated.appointment_id], ...updated } }
      : prev));
  };

  const doctorPalette = useMemo(() => {
    const map = {};
    doctors.forEach((d, i) => { map[d.id] = PASTELS[i % PASTELS.length]; });
    return map;
  }, [doctors]);
  const doctorsById = useMemo(() => Object.fromEntries(doctors.map((d) => [d.id, d])), [doctors]);

  useEffect(() => {
    (async () => {
      try {
        const [docs, fac] = await Promise.all([
          api.entities.Doctor.filter({}, { sort: 'name', limit: 50 }),
          api.entities.Facility.list({ limit: 1 }),
        ]);
        setDoctors(docs.items);
        setFacility((fac.items || [])[0] || null);
      } catch (e) { /* lists still work without these */ }
    })();
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        // Cancelled appointments stay on the list, marked as cancelled.
        const { items } = await api.entities.Appointment.filter({ date }, { sort: 'start_time', limit: 500 });
        if (!active) return;
        setAppointments(items);
        const ids = [...new Set(items.map((a) => a.patient_id).filter(Boolean))];
        const apptIds = items.map((a) => a.id);
        const [pts, invs, emrItems] = await Promise.all([
          ids.length ? api.entities.Patient.filter({ id: { $in: ids } }, { limit: 500 }) : { items: [] },
          apptIds.length ? api.entities.Invoice.filter({ appointment_id: { $in: apptIds } }, { limit: 500 }) : { items: [] },
          apptIds.length ? api.entities.EMR.filter({ appointment_id: { $in: apptIds } }, { limit: 500 }) : { items: [] },
        ]);
        if (!active) return;
        setPatients(Object.fromEntries(pts.items.map((p) => [p.id, p])));
        setInvoices(Object.fromEntries(invs.items.map((inv) => [inv.appointment_id, inv])));
        setEmrs(Object.fromEntries(emrItems.items.map((e) => [e.appointment_id, e])));
      } catch (e) {
        if (active) toast({ title: 'Could not load appointments', description: e?.message, variant: 'destructive' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkIn = async (appt) => {
    try {
      const updated = await api.entities.Appointment.update(appt.id, { status: 'checked_in' });
      setAppointments((list) => list.map((a) => (a.id === appt.id ? updated : a)));
      toast({ title: 'Checked in', description: `${appt.patient_name} is waiting for ${appt.doctor_name || 'the doctor'}.` });
    } catch (e) {
      toast({ title: 'Could not check in', description: e?.message, variant: 'destructive' });
    }
  };

  const printRx = (a) => {
    if (!printVisitRx({ appointment: a, emr: emrs[a.id], doctor: doctorsById[a.doctor_id], facility })) {
      toast({ title: 'Allow pop-ups to print', variant: 'destructive' });
    }
  };

  // filters (search, doctor, type) — the status pills count what the other filters leave
  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appointments.filter((a) =>
      (doctorFilter === 'all' || a.doctor_id === doctorFilter)
      && (typeFilter === 'all' || (a.type || 'in_clinic') === typeFilter)
      && (!q || `${a.patient_name || ''} ${a.mrn || ''} ${a.reason || ''}`.toLowerCase().includes(q)));
  }, [appointments, doctorFilter, typeFilter, query]);
  const counts = useMemo(() => {
    const c = { all: baseFiltered.length };
    STATUS_ORDER.forEach((s) => { c[s] = baseFiltered.filter((a) => a.status === s).length; });
    return c;
  }, [baseFiltered]);
  const rows = useMemo(
    () => (statusFilter === 'all' ? baseFiltered : baseFiltered.filter((a) => a.status === statusFilter)),
    [baseFiltered, statusFilter]
  );

  const isOwnPatient = (a) => canOpenEMR && a.doctor_id === user?.doctor_id;

  const primaryAction = (a) => {
    if (a.status === 'booked') {
      return <Button size="sm" onClick={() => checkIn(a)} className="h-9 gap-1.5"><CheckCircle2 className="h-4 w-4" /> Check in</Button>;
    }
    if ((a.status === 'checked_in' || a.status === 'completed') && isOwnPatient(a)) {
      return (
        <Button asChild size="sm" variant={a.status === 'checked_in' ? 'default' : 'secondary'} className="h-9 gap-1.5">
          <Link to={`/emr/${a.id}`}><FileText className="h-4 w-4" /> {a.status === 'checked_in' ? 'Open EMR' : 'View EMR'}</Link>
        </Button>
      );
    }
    if (invoices[a.id]) {
      return <Button size="sm" variant="outline" onClick={() => setViewing(invoices[a.id])} className="h-9 gap-1.5"><Eye className="h-4 w-4" /> View bill</Button>;
    }
    return null;
  };

  const rowActions = (a) => {
    const inv = invoices[a.id];
    const emr = emrs[a.id];
    const patient = patients[a.patient_id];
    const doctor = doctorsById[a.doctor_id];
    const online = a.type === 'online' && !['cancelled', 'completed', 'no_show'].includes(a.status);
    const waOk = online && normalizePhone(patient?.mobile || '').length >= 8;
    const canChange = a.status === 'booked' || a.status === 'checked_in';
    const canCancel = a.status === 'booked' || a.status === 'checked_in';
    const primary = primaryAction(a);
    const hasMenu = inv || hasRxToPrint(emr) || online || canChange || canCancel;
    return (
      <>
        {online && (
          <Button asChild size="sm" variant="outline" className={cn('h-9 gap-1.5 border-emerald-200 text-emerald-700 hover:text-emerald-800', !waOk && 'pointer-events-none opacity-50')}>
            <a href={waOk ? waLink(patient.mobile, buildConsultationMessage({ appointment: a, doctor, facility })) : undefined} target="_blank" rel="noreferrer" aria-disabled={!waOk}>
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </Button>
        )}
        {primary}
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="outline" className="h-9 w-9" aria-label={`More actions for ${a.patient_name}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="truncate">{a.patient_name}</DropdownMenuLabel>
              {inv && <DropdownMenuItem onSelect={() => setViewing(inv)} className="gap-2"><Eye className="h-4 w-4" /> View bill</DropdownMenuItem>}
              {hasRxToPrint(emr) && <DropdownMenuItem onSelect={() => printRx(a)} className="gap-2"><Printer className="h-4 w-4" /> Print prescription</DropdownMenuItem>}
              {canChange && <DropdownMenuItem onSelect={() => setChangeFor(a)} className="gap-2"><UserCog className="h-4 w-4" /> Change doctor</DropdownMenuItem>}
              {canCancel && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setToCancel(a)} className="gap-2 text-destructive focus:text-destructive">
                    <XCircle className="h-4 w-4" /> Cancel appointment
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </>
    );
  };

  const DoctorChip = ({ a }) => {
    const pal = doctorPalette[a.doctor_id];
    return (
      <span className={cn('inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-xs font-medium', pal?.chip || 'bg-muted text-foreground')}>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: pal?.dot || '#0f766e' }} />
        <span className="truncate">{a.doctor_name || doctorsById[a.doctor_id]?.name || '—'}</span>
      </span>
    );
  };

  const columns = [
    {
      key: 'start_time', header: 'Time', sortable: true,
      cell: (a) => (
        <div className="border-l-4 pl-3" style={{ borderColor: doctorPalette[a.doctor_id]?.dot || 'transparent' }}>
          <p className="font-display text-base font-semibold tabular-nums">{a.start_time}</p>
          <p className="text-[11px] text-muted-foreground">{a.duration_minutes || 15} min</p>
        </div>
      ),
    },
    {
      key: 'patient_name', header: 'Patient', sortable: true,
      cell: (a) => (
        <div className="min-w-0">
          <p className={cn('truncate font-medium', a.status === 'cancelled' && 'text-muted-foreground line-through')}>{a.patient_name}</p>
          <p className="truncate text-xs text-muted-foreground">{a.mrn}{a.reason ? ` · ${a.reason}` : ''}</p>
        </div>
      ),
      className: 'max-w-[16rem]',
    },
    { key: 'doctor_name', header: 'Doctor', sortable: true, cell: (a) => <DoctorChip a={a} />, className: 'max-w-[12rem]' },
    { key: 'type', header: 'Type', cell: (a) => <TypeBadge type={a.type} />, hideBelow: 'lg' },
    { key: 'status', header: 'Status', sortable: true, value: (a) => STATUS_ORDER.indexOf(a.status), cell: (a) => <StatusBadge status={a.status} /> },
  ];

  const mobileCard = (a) => (
    <div className="flex gap-3">
      <div className="w-14 shrink-0 border-l-4 pl-2" style={{ borderColor: doctorPalette[a.doctor_id]?.dot || 'transparent' }}>
        <p className="font-display text-base font-semibold tabular-nums">{a.start_time}</p>
        <p className="text-[11px] text-muted-foreground">{a.duration_minutes || 15} min</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={cn('truncate font-medium', a.status === 'cancelled' && 'text-muted-foreground line-through')}>{a.patient_name}</p>
            <p className="truncate text-xs text-muted-foreground">{a.mrn}</p>
          </div>
          <StatusBadge status={a.status} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <DoctorChip a={a} />
          <TypeBadge type={a.type} />
        </div>
      </div>
    </div>
  );

  const pill = (key, label) => (
    <button
      key={key}
      type="button"
      onClick={() => setStatusFilter(key)}
      aria-pressed={statusFilter === key}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
        statusFilter === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground/75 hover:border-primary/40'
      )}
    >
      {label}
      <span className={cn('rounded-full px-1.5 text-xs tabular-nums', statusFilter === key ? 'bg-white/20' : 'bg-muted text-muted-foreground')}>{counts[key] ?? 0}</span>
    </button>
  );

  return (
    <>
      {showToggle && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-10">
          <DailyListViewToggle value={view} onChange={setView} />
        </div>
      )}

      {view === 'dashboard' ? (
        <Dashboard />
      ) : (
        <Page className={showToggle ? 'pt-4 sm:pt-5 lg:pt-6' : undefined}>
          <PageHeader
            icon={ClipboardList}
            title="Daily List"
            description={fromFrontDesk || isReception ? 'Check in arrivals and keep the day moving.' : 'Your patients for the day — open the EMR once they are checked in.'}
            actions={canBook ? (
              <Button asChild variant="outline" className="gap-2"><Link to="/scheduling"><CalendarPlus className="h-4 w-4" /> Book appointment</Link></Button>
            ) : null}
          />

          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <DatePicker value={date} onChange={setDate} label="List date" />
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {pill('all', 'All')}
              {STATUS_ORDER.map((s) => pill(s, STATUS[s].label))}
            </div>
          </div>

          <DataTable
            caption={`Appointments for ${date}`}
            columns={columns}
            data={rows}
            loading={loading}
            initialSort={{ key: 'start_time', dir: 'asc' }}
            search={{ value: query, onChange: setQuery, placeholder: 'Search patient, MRN or reason…' }}
            filters={[
              { key: 'doctor', label: 'Doctor', value: doctorFilter, onChange: setDoctorFilter, allLabel: 'All doctors', options: doctors.map((d) => ({ value: d.id, label: d.name })) },
              { key: 'type', label: 'Type', value: typeFilter, onChange: setTypeFilter, options: [{ value: 'in_clinic', label: 'In-clinic' }, { value: 'online', label: 'Online' }] },
            ]}
            actions={(query || doctorFilter !== 'all' || typeFilter !== 'all' || statusFilter !== 'all') ? (
              <Button variant="ghost" size="sm" className="h-10 text-muted-foreground" onClick={() => { setQuery(''); setDoctorFilter('all'); setTypeFilter('all'); setStatusFilter('all'); }}>
                Clear all
              </Button>
            ) : null}
            rowActions={rowActions}
            rowClassName={(a) => (a.status === 'cancelled' ? 'bg-muted/30' : '')}
            mobileCard={mobileCard}
            pagination={{ pageSize: 50 }}
            emptyState={{
              icon: ClipboardList,
              title: 'No appointments on this day',
              description: 'Pick another date, or book a patient in.',
              action: canBook ? <Button asChild className="gap-2"><Link to="/scheduling"><CalendarPlus className="h-4 w-4" /> Book appointment</Link></Button> : null,
            }}
          />
        </Page>
      )}

      <InvoiceViewDialog
        invoice={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        onPrinted={refreshInvoice}
        facility={facility}
      />

      <ChangeDoctorDialog
        appointment={changeFor}
        doctors={doctors}
        open={!!changeFor}
        onOpenChange={(o) => !o && setChangeFor(null)}
        onSaved={(updated) => setAppointments((list) => list.map((a) => (a.id === updated.id ? updated : a)))}
      />

      <CancelAppointmentDialog
        appointment={toCancel}
        onOpenChange={(o) => !o && setToCancel(null)}
        onCancelled={(updated) => setAppointments((list) => list.map((a) => (a.id === updated.id ? updated : a)))}
      />
    </>
  );
}
