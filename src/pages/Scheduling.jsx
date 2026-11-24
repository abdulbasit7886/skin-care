import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CalendarPlus, Plus, Search, Video, MapPin, X, ScanLine, CalendarX2, Printer, List, LayoutGrid } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { formatCNIC, formatMobile } from '@/lib/formatId';
import { todayISO as clinicToday, clinicTimeHHMM } from '@/lib/clinicDate';
import BookingConfirmationDialog from '@/components/scheduling/BookingConfirmationDialog';
import CancelAppointmentDialog from '@/components/appointments/CancelAppointmentDialog';
import { StatusBadge, TypeBadge } from '@/components/appointments/AppointmentBadges';
import DataTable from '@/components/data/DataTable';
import { DatePicker } from '@/components/data/DateRangeFilter';
import { Page, PageHeader } from '@/components/data/PageHeader';

const SLOT_START = 12; // 12:00 noon
const SLOT_END = 21;   // last start 20:45
const STEP = 15;

const pad = (n) => String(n).padStart(2, '0');
const SLOTS = (() => {
  const out = [];
  for (let h = SLOT_START; h < SLOT_END; h++) for (let m = 0; m < 60; m += STEP) out.push(`${pad(h)}:${pad(m)}`);
  return out;
})();
const niceDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const emptyPatient = { first_name: '', last_name: '', cnic: '', mobile: '', address: '' };

export default function Scheduling() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [doctors, setDoctors] = useState([]);
  const [activeDoctor, setActiveDoctor] = useState(null);
  const [date, setDate] = useState(clinicToday());
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('calendar'); // calendar | list
  const [booking, setBooking] = useState(null); // { time } | null
  const [patients, setPatients] = useState([]);
  const [patientQuery, setPatientQuery] = useState('');
  const [scanOnly, setScanOnly] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [newPatient, setNewPatient] = useState(emptyPatient);
  const [mode, setMode] = useState('existing'); // existing | new
  const [duration, setDuration] = useState(15);
  const [type, setType] = useState('in_clinic');
  const [reason, setReason] = useState('');
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [facility, setFacility] = useState(null);
  const [confirmation, setConfirmation] = useState(null); // { appointment, patient, doctor }
  const [cancelledReport, setCancelledReport] = useState(null); // { items }
  const [toCancel, setToCancel] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [docs, fac] = await Promise.all([
          api.entities.Doctor.filter({}, { sort: 'name', limit: 50 }),
          api.entities.Facility.list({ limit: 1 }),
        ]);
        const sorted = [...docs.items].sort((a, b) => {
          const as = (a.name || '').toLowerCase().includes('safoora') ? 0 : 1;
          const bs = (b.name || '').toLowerCase().includes('safoora') ? 0 : 1;
          return as - bs;
        });
        setDoctors(sorted);
        if (sorted[0]) setActiveDoctor(sorted[0]);
        setFacility((fac.items || [])[0] || null);
      } catch (e) {
        toast({ title: 'Could not load doctors', description: e?.message, variant: 'destructive' });
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeDoctor) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const { items } = await api.entities.Appointment.filter(
          { doctor_id: activeDoctor.id, date },
          { sort: 'start_time', limit: 200 }
        );
        if (active) setAppointments(items);
      } catch (e) {
        if (active) toast({ title: 'Could not load appointments', description: e?.message, variant: 'destructive' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [activeDoctor, date]); // eslint-disable-line react-hooks/exhaustive-deps

  const todayStr = clinicToday();
  const nowHM = clinicTimeHHMM();
  const isPastSlot = (time) => date < todayStr || (date === todayStr && time <= nowHM);
  const booked = (time) => appointments.some((a) => a.start_time === time && a.status !== 'cancelled');

  // Every 15-minute slot plus any booked time that falls between slots (e.g. 16:20) or after hours.
  const rowsOfDay = useMemo(
    () => [...new Set([...SLOTS, ...appointments.map((a) => a.start_time).filter(Boolean)])].sort(),
    [appointments]
  );
  const apptsAt = (time) => appointments.filter((a) => a.start_time === time);
  const nextFreeSlot = () => SLOTS.find((t) => !isPastSlot(t) && !booked(t)) || SLOTS.find((t) => !isPastSlot(t)) || SLOTS[SLOTS.length - 1];

  const loadPatients = async () => {
    try {
      const { items } = await api.entities.Patient.filter({}, { sort: '-created_date', limit: 100 });
      setPatients(items);
      return items;
    } catch (e) { return []; }
  };

  const openBooking = (time, preset = null) => {
    setBooking({ time: time || nextFreeSlot() });
    setDuration(15);
    setType('in_clinic');
    setReason('');
    setBookingDoctor(activeDoctor);
    setSelectedPatient(preset);
    setNewPatient(emptyPatient);
    setMode('existing');
    setPatientQuery('');
    loadPatients().then((items) => {
      // keep a preselected patient visible in the list even if they are older than the latest 100
      if (preset && !items.some((p) => p.id === preset.id)) setPatients([preset, ...items]);
    });
  };

  // "Book" from the Registration list: /scheduling?patient=<id>
  useEffect(() => {
    const pid = searchParams.get('patient');
    if (!pid || !activeDoctor) return;
    (async () => {
      try {
        const p = await api.entities.Patient.get(pid);
        openBooking(null, p);
      } catch (e) {
        toast({ title: 'Could not open that patient', description: e?.message, variant: 'destructive' });
      } finally {
        searchParams.delete('patient');
        setSearchParams(searchParams, { replace: true });
      }
    })();
  }, [activeDoctor]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredPatients = patients.filter((p) => {
    const q = patientQuery.toLowerCase();
    const haystack = `${p.name || ''} ${p.first_name} ${p.last_name} ${p.mrn} ${p.mobile} ${p.cnic} ${p.father_husband || ''} ${p.profession || ''} ${p.referred_by || ''} ${p.previous_diagnosis || ''} ${p.age || ''} ${p.sex || ''} ${p.address || ''}`.toLowerCase();
    return (!q || haystack.includes(q)) && (!scanOnly || !!p.chart_image_uri);
  });

  const saveBooking = async () => {
    if (!bookingDoctor) {
      toast({ title: 'Select a doctor', variant: 'destructive' });
      return;
    }
    let patient = selectedPatient;
    if (mode === 'new') {
      if (!newPatient.first_name || !newPatient.last_name || !newPatient.mobile) {
        toast({ title: 'First name, last name and mobile required', variant: 'destructive' });
        return;
      }
      setSaving(true);
      try {
        const y = new Date().getFullYear();
        const rand = Math.floor(1000 + Math.random() * 9000);
        patient = await api.entities.Patient.create({ ...newPatient, mrn: `MRN-${y}-${rand}` });
      } catch (e) {
        toast({ title: 'Could not register patient', description: e?.message, variant: 'destructive' });
        setSaving(false);
        return;
      }
    } else if (!patient) {
      toast({ title: 'Select a patient', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const appt = await api.entities.Appointment.create({
        patient_id: patient.id,
        patient_name: `${patient.first_name} ${patient.last_name}`,
        mrn: patient.mrn,
        doctor_id: bookingDoctor.id,
        doctor_name: bookingDoctor.name,
        date,
        start_time: booking.time,
        duration_minutes: duration,
        type,
        reason,
        status: 'booked',
      });
      if (bookingDoctor.id === activeDoctor?.id) {
        setAppointments((a) => [...a, appt].sort((x, y) => x.start_time.localeCompare(y.start_time)));
      }
      setBooking(null);
      setConfirmation({ appointment: appt, patient, doctor: bookingDoctor });
      toast({ title: 'Appointment booked', description: `${patient.first_name} ${patient.last_name} · ${bookingDoctor.name} · ${booking.time}` });
    } catch (e) {
      toast({ title: 'Could not book appointment', description: e?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const openCancelledReport = async () => {
    try {
      const { items } = await api.entities.Appointment.filter(
        { date, status: 'cancelled' },
        { sort: 'start_time', limit: 200 }
      );
      setCancelledReport({ items });
    } catch (e) {
      toast({ title: 'Could not load cancelled appointments', description: e?.message, variant: 'destructive' });
    }
  };

  const printCancelledReport = () => {
    const rows = cancelledReport?.items || [];
    const title = `Cancelled Appointments — ${niceDate(date)}`;
    const body = rows.map((a) => `<tr><td>${esc(a.start_time)}</td><td>${esc(a.patient_name)}</td><td>${esc(a.mrn)}</td><td>${esc(a.doctor_name)}</td><td>${a.type === 'online' ? 'Online' : 'In-clinic'}</td><td>${esc(a.reason)}</td></tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 portrait;margin:12mm}body{font-family:Inter,Arial,sans-serif;color:#1f2937}h1{font-size:18px;margin:0 0 4px}p{color:#6b7280;margin:0 0 16px;font-size:13px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left}th{background:#f3f4f6;font-size:11px;text-transform:uppercase;color:#6b7280}</style></head><body><h1>${esc(facility?.name || 'Dr Safoora Skin Chemistry')}</h1><p>${esc(title)}</p><table><thead><tr><th>Time</th><th>Patient</th><th>MRN</th><th>Doctor</th><th>Type</th><th>Reason</th></tr></thead><tbody>${body}</tbody></table></body></html>`;
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { toast({ title: 'Allow pop-ups to print', variant: 'destructive' }); return; }
    w.document.write(html); w.document.close(); w.focus(); w.print();
  };

  const listColumns = [
    { key: 'start_time', header: 'Time', sortable: true, className: 'whitespace-nowrap font-medium tabular-nums' },
    {
      key: 'patient_name', header: 'Patient', sortable: true, mobile: 'title',
      cell: (a) => <span className={cn('font-medium', a.status === 'cancelled' && 'text-muted-foreground line-through')}>{a.patient_name}</span>,
    },
    { key: 'mrn', header: 'MRN', mobile: 'subtitle', className: 'whitespace-nowrap font-mono text-xs text-muted-foreground', hideBelow: 'lg' },
    { key: 'type', header: 'Type', cell: (a) => <TypeBadge type={a.type} /> },
    { key: 'duration_minutes', header: 'Length', value: (a) => `${a.duration_minutes || 15} min`, className: 'whitespace-nowrap tabular-nums', hideBelow: 'lg' },
    { key: 'status', header: 'Status', sortable: true, mobile: 'badge', cell: (a) => <StatusBadge status={a.status} /> },
    { key: 'reason', header: 'Reason', className: 'max-w-[14rem] truncate text-muted-foreground', hideBelow: 'xl' },
  ];

  const segBtn = (active) => cn(
    'inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
    active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
  );
  const choice = (active) => cn(
    'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors',
    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground/75 hover:border-primary/40'
  );

  return (
    <Page>
      <PageHeader
        icon={CalendarDays}
        title="Scheduling"
        description="Book in-clinic and online appointments. 15-minute slots, up to 60 minutes; parallel bookings are allowed."
        actions={(
          <>
            <Button variant="outline" onClick={openCancelledReport} className="gap-2"><CalendarX2 className="h-4 w-4" /> Cancelled report</Button>
            <Button onClick={() => openBooking(null)} disabled={!activeDoctor || date < todayStr} title={date < todayStr ? 'Pick today or a future date to book' : undefined} className="gap-2"><CalendarPlus className="h-4 w-4" /> New appointment</Button>
          </>
        )}
      />

      {/* Doctor tabs: one scrolling row on phones */}
      <div className="scrollbar-none -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {doctors.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setActiveDoctor(d)}
            aria-pressed={activeDoctor?.id === d.id}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
              activeDoctor?.id === d.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground/75 hover:border-primary/40'
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color || '#0f766e' }} />
            {d.name}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DatePicker value={date} onChange={setDate} label="Schedule date" />
        <div className="inline-flex self-start rounded-lg bg-muted p-1 sm:self-auto" role="tablist" aria-label="View">
          <button type="button" role="tab" aria-selected={view === 'calendar'} onClick={() => setView('calendar')} className={segBtn(view === 'calendar')}><LayoutGrid className="h-4 w-4" /> Calendar</button>
          <button type="button" role="tab" aria-selected={view === 'list'} onClick={() => setView('list')} className={segBtn(view === 'list')}><List className="h-4 w-4" /> List</button>
        </div>
      </div>

      {view === 'list' ? (
        <DataTable
          caption={`${activeDoctor?.name || 'Doctor'} — appointments on ${date}`}
          columns={listColumns}
          data={appointments}
          loading={loading}
          initialSort={{ key: 'start_time', dir: 'asc' }}
          search={{ placeholder: 'Search patient, MRN or reason…', keys: ['patient_name', 'mrn', 'reason'] }}
          filters={[
            { key: 'status', label: 'Status', predicate: (a, v) => a.status === v, options: [
              { value: 'booked', label: 'Booked' }, { value: 'checked_in', label: 'Checked in' }, { value: 'completed', label: 'Completed' },
              { value: 'no_show', label: 'No-show' }, { value: 'cancelled', label: 'Cancelled' },
            ] },
            { key: 'type', label: 'Type', predicate: (a, v) => (a.type || 'in_clinic') === v, options: [{ value: 'in_clinic', label: 'In-clinic' }, { value: 'online', label: 'Online' }] },
          ]}
          rowActions={(a) => (a.status === 'booked' || a.status === 'checked_in') ? (
            <Button size="sm" variant="outline" className="h-9 gap-1.5 text-rose-700 hover:text-rose-800" onClick={() => setToCancel(a)}>
              <X className="h-4 w-4" /> Cancel
            </Button>
          ) : null}
          pagination={{ pageSize: 50 }}
          emptyState={{
            icon: CalendarDays,
            title: `No appointments for ${activeDoctor?.name || 'this doctor'}`,
            description: 'Use New appointment, or pick a free slot in the calendar.',
            action: <Button onClick={() => openBooking(null)} className="gap-2"><CalendarPlus className="h-4 w-4" /> New appointment</Button>,
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-sm">
            <span className="truncate font-medium">{activeDoctor?.name || 'Doctor'} · {niceDate(date)}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{appointments.filter((a) => a.status !== 'cancelled').length} booked</span>
          </div>
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-9 animate-pulse rounded bg-muted" />)}
            </div>
          ) : (
            <div className="max-h-[min(640px,70vh)] overflow-y-auto">
              {rowsOfDay.map((time) => {
                const appts = apptsAt(time);
                const past = isPastSlot(time);
                const offGrid = !SLOTS.includes(time);
                return (
                  <div key={time} className={cn('flex border-b border-border last:border-0', offGrid && 'bg-muted/20')}>
                    <div className="w-14 shrink-0 py-3 pl-3 text-xs font-medium tabular-nums text-muted-foreground sm:w-16 sm:pl-4">{time}</div>
                    <div
                      role={past ? undefined : 'button'}
                      tabIndex={past ? -1 : 0}
                      aria-label={past ? undefined : `Book ${time}`}
                      onClick={() => !past && openBooking(time)}
                      onKeyDown={(e) => { if (!past && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBooking(time); } }}
                      className={cn(
                        'min-w-0 flex-1 px-2 py-2 transition-colors sm:px-3',
                        past ? (appts.length ? '' : 'cursor-not-allowed bg-muted/30') : 'cursor-pointer hover:bg-accent/30 focus:bg-accent/30 focus:outline-none'
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {appts.map((a) => {
                          const cancelled = a.status === 'cancelled';
                          const canCancel = a.status === 'booked' || a.status === 'checked_in';
                          return (
                            <span
                              key={a.id}
                              className={cn('inline-flex max-w-full items-center gap-1.5 rounded-lg py-1 pl-2.5 pr-1 text-xs font-medium', cancelled ? 'bg-rose-100 text-rose-800 line-through' : 'text-white')}
                              style={cancelled ? undefined : { background: activeDoctor?.color || '#0f766e' }}
                              title={`${a.patient_name} · ${a.duration_minutes || 15} min · ${a.status.replace('_', ' ')}`}
                            >
                              {a.type === 'online' ? <Video className="h-3 w-3 shrink-0" /> : <MapPin className="h-3 w-3 shrink-0" />}
                              <span className="truncate">{a.patient_name}</span>
                              <span className="shrink-0 opacity-80">· {a.duration_minutes || 15}m</span>
                              {canCancel ? (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setToCancel(a); }}
                                  className="ml-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-black/15 hover:bg-black/30"
                                  aria-label={`Cancel ${a.patient_name}'s appointment`}
                                  title="Cancel appointment"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              ) : <span className="w-1" />}
                            </span>
                          );
                        })}
                        {appts.length === 0 && (
                          <span className="inline-flex h-7 items-center gap-1 text-xs text-muted-foreground/70">
                            {past ? 'Passed' : (<><Plus className="h-3 w-3" /> Book</>)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Booking dialog */}
      <Dialog open={!!booking} onOpenChange={(o) => !o && setBooking(null)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">New appointment</DialogTitle>
            <DialogDescription>{niceDate(date)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
              <div className="space-y-1.5">
                <Label>Doctor</Label>
                <Select value={bookingDoctor?.id} onValueChange={(v) => setBookingDoctor(doctors.find((d) => d.id === v))}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: d.color || '#0f766e' }} />
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Time</Label>
                <Select value={booking?.time} onValueChange={(v) => setBooking((b) => ({ ...b, time: v }))}>
                  <SelectTrigger className="w-full tabular-nums"><SelectValue placeholder="Time" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {[...new Set([...(booking?.time ? [booking.time] : []), ...SLOTS])].sort().map((t) => (
                      <SelectItem key={t} value={t} disabled={isPastSlot(t) && t !== booking?.time} className="tabular-nums">
                        {t}{booked(t) ? ' · booked' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Patient mode toggle */}
            <div className="flex gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Patient">
              <button type="button" role="tab" aria-selected={mode === 'existing'} onClick={() => setMode('existing')} className={cn('h-9 flex-1 rounded-lg px-3 text-sm font-medium', mode === 'existing' ? 'bg-card shadow-sm' : 'text-muted-foreground')}>Existing patient</button>
              <button type="button" role="tab" aria-selected={mode === 'new'} onClick={() => setMode('new')} className={cn('h-9 flex-1 rounded-lg px-3 text-sm font-medium', mode === 'new' ? 'bg-card shadow-sm' : 'text-muted-foreground')}>New patient</button>
            </div>

            {mode === 'existing' ? (
              <div className="space-y-2">
                <Label htmlFor="book-search">Search patient</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="book-search" value={patientQuery} onChange={(e) => setPatientQuery(e.target.value)} placeholder="Name, MRN, mobile…" className="pl-9" />
                </div>
                <button
                  type="button"
                  onClick={() => setScanOnly((s) => !s)}
                  aria-pressed={scanOnly}
                  className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium', scanOnly ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}
                >
                  <ScanLine className="h-3.5 w-3.5" /> Scanned charts only
                </button>
                <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
                  {filteredPatients.slice(0, 30).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPatient(p)}
                      aria-pressed={selectedPatient?.id === p.id}
                      className={cn('flex min-h-[40px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent/40', selectedPatient?.id === p.id && 'bg-primary/10')}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{p.first_name} {p.last_name}</span>
                        {p.chart_image_uri && <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">Scanned</span>}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">{p.mrn}</span>
                    </button>
                  ))}
                  {filteredPatients.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">No match. Switch to “New patient” to register them.</p>}
                </div>
                {selectedPatient && (
                  <div className="rounded-lg bg-primary/5 px-3 py-2 text-sm">
                    <p className="font-medium text-primary">{selectedPatient.first_name} {selectedPatient.last_name} · {selectedPatient.mrn}</p>
                    {(selectedPatient.father_husband || selectedPatient.profession || selectedPatient.referred_by || selectedPatient.previous_diagnosis) && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[
                          selectedPatient.father_husband && `S/D of ${selectedPatient.father_husband}`,
                          selectedPatient.profession,
                          selectedPatient.referred_by && `Ref: ${selectedPatient.referred_by}`,
                          selectedPatient.previous_diagnosis,
                        ].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>First name *</Label><Input value={newPatient.first_name} onChange={(e) => setNewPatient({ ...newPatient, first_name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Last name *</Label><Input value={newPatient.last_name} onChange={(e) => setNewPatient({ ...newPatient, last_name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Mobile *</Label><Input value={formatMobile(newPatient.mobile)} onChange={(e) => setNewPatient({ ...newPatient, mobile: formatMobile(e.target.value) })} placeholder="03XX-XXXXXXX" inputMode="numeric" /></div>
                <div className="space-y-1.5"><Label>CNIC</Label><Input value={formatCNIC(newPatient.cnic)} onChange={(e) => setNewPatient({ ...newPatient, cnic: formatCNIC(e.target.value) })} placeholder="XXXXX-XXXXXXX-X" inputMode="numeric" /></div>
                <div className="space-y-1.5 sm:col-span-2"><Label>Address</Label><Input value={newPatient.address} onChange={(e) => setNewPatient({ ...newPatient, address: e.target.value })} /></div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Duration</Label>
              <div className="grid grid-cols-4 gap-2">
                {[15, 30, 45, 60].map((d) => (
                  <button key={d} type="button" onClick={() => setDuration(d)} aria-pressed={duration === d} className={choice(duration === d)}>{d} min</button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setType('in_clinic')} aria-pressed={type === 'in_clinic'} className={choice(type === 'in_clinic')}><MapPin className="h-4 w-4" /> In-clinic</button>
                <button type="button" onClick={() => setType('online')} aria-pressed={type === 'online'} className={choice(type === 'online')}><Video className="h-4 w-4" /> Online</button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="book-reason">Reason (optional)</Label>
              <Input id="book-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for visit" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBooking(null)}>Cancel</Button>
            <Button onClick={saveBooking} disabled={saving} className="gap-2"><CalendarPlus className="h-4 w-4" /> {saving ? 'Booking…' : 'Book appointment'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancelled report */}
      <Dialog open={!!cancelledReport} onOpenChange={(o) => !o && setCancelledReport(null)}>
        <DialogContent className="max-w-3xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Cancelled appointments</DialogTitle>
            <DialogDescription>All doctors · {niceDate(date)}</DialogDescription>
          </DialogHeader>
          <DataTable
            caption="Cancelled appointments"
            columns={[
              { key: 'start_time', header: 'Time', sortable: true, className: 'whitespace-nowrap tabular-nums' },
              { key: 'patient_name', header: 'Patient', sortable: true, mobile: 'title' },
              { key: 'mrn', header: 'MRN', mobile: 'subtitle', className: 'whitespace-nowrap font-mono text-xs text-muted-foreground' },
              { key: 'doctor_name', header: 'Doctor', sortable: true },
              { key: 'type', header: 'Type', cell: (a) => <TypeBadge type={a.type} /> },
              { key: 'reason', header: 'Reason', className: 'text-muted-foreground', hideBelow: 'lg' },
            ]}
            data={cancelledReport?.items || []}
            initialSort={{ key: 'start_time', dir: 'asc' }}
            pagination={{ pageSize: 25 }}
            emptyState={{ icon: CalendarX2, title: 'No cancellations on this day', description: 'Cancelled appointments for every doctor appear here.' }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelledReport(null)}>Close</Button>
            <Button onClick={printCancelledReport} disabled={(cancelledReport?.items || []).length === 0} className="gap-2"><Printer className="h-4 w-4" /> Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BookingConfirmationDialog
        appointment={confirmation?.appointment}
        patient={confirmation?.patient}
        doctor={confirmation?.doctor}
        facility={facility}
        open={!!confirmation}
        onOpenChange={(o) => !o && setConfirmation(null)}
      />

      <CancelAppointmentDialog
        appointment={toCancel}
        onOpenChange={(o) => !o && setToCancel(null)}
        onCancelled={(updated) => setAppointments((list) => list.map((a) => (a.id === updated.id ? updated : a)))}
      />
    </Page>
  );
}
