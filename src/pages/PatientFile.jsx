import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Phone, CreditCard, MapPin, User, Briefcase, Share2, CalendarPlus, CalendarClock,
  FileText, Eye, ArrowUpRight, Lock, ClipboardList, Stethoscope, FileImage, Loader2, CalendarCheck,
} from 'lucide-react';
import { api } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { formatCNIC, formatMobile, mrnDisplay } from '@/lib/formatId';
import { useAuth } from '@/lib/AuthContext';
import { canUseEMR, canAccessUser } from '@/lib/roles';
import { rxLines } from '@/lib/rxSlip';
import { todayISO, formatClinicDateTime } from '@/lib/clinicDate';
import { Page, PageHeader, Section } from '@/components/data/PageHeader';
import DataTable from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import LastVisitDialog from '@/components/emr/LastVisitDialog';
import { PageHeaderSkeleton, TableSkeleton } from '@/components/data/Skeletons';
import { Skeleton } from '@/components/ui/skeleton';

const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const isImported = (v) => String(v.appointment_id || '').startsWith('imported') || v.doctor_id === 'imported';

export default function PatientFile() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  // The EMR is clinical; only the doctor who owns a visit gets the link to open it.
  const canOpenEMR = canUseEMR(user);
  const canBook = canAccessUser(user, '/scheduling');
  const [patient, setPatient] = useState(null);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [openingChart, setOpeningChart] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [p, emrs] = await Promise.all([
          api.entities.Patient.get(patientId),
          // Clinical fields come back only on records this user may read in full (_access: 'full').
          api.entities.EMR.filter({ patient_id: patientId }, { sort: '-visit_date', limit: 500 }),
        ]);
        setPatient(p);
        setVisits(emrs.items || []);
      } catch (e) {
        toast({ title: 'Could not load patient file', description: e.message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    })();
  }, [patientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayISO();
  const stats = useMemo(() => {
    const dated = visits.filter((v) => v.visit_date).sort((a, b) => b.visit_date.localeCompare(a.visit_date));
    const upcoming = visits.map((v) => v.followup_date).filter((d) => d && d >= today).sort();
    return {
      total: visits.length,
      last: dated[0]?.visit_date || null,
      nextFollowup: upcoming[0] || null,
      doctors: [...new Set(visits.map((v) => v.doctor_name).filter(Boolean))],
    };
  }, [visits, today]);

  const inRange = useMemo(() => (range?.from
    ? visits.filter((v) => v.visit_date && v.visit_date >= range.from && v.visit_date <= (range.to || range.from))
    : visits), [visits, range]);

  const canOpenRecord = (v) => v.appointment_id && !isImported(v) && canOpenEMR && v._access === 'full' && v.doctor_id === user?.doctor_id;

  const openChart = async () => {
    setOpeningChart(true);
    try {
      const { signed_url } = await api.files.signedUrl(patient.chart_image_uri);
      window.open(signed_url, '_blank', 'noopener');
    } catch (e) {
      toast({ title: 'Could not open the scanned chart', description: e.message, variant: 'destructive' });
    } finally {
      setOpeningChart(false);
    }
  };

  if (loading) {
    return (
      <Page>
        <div aria-busy="true" aria-label="Loading patient file">
          <Skeleton className="mb-4 h-5 w-36" />
          <PageHeaderSkeleton />
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 lg:col-span-2">
              <Skeleton className="h-5 w-36" />
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className={i % 2 ? 'h-4 w-32' : 'h-4 w-44'} /></div>)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-1.5"><Skeleton className="h-3 w-20" /><Skeleton className="h-5 w-24" /></div>
                </div>
              ))}
            </div>
          </div>
          <Skeleton className="mt-8 h-6 w-36" />
          <TableSkeleton rows={5} columns={5} toolbar className="mt-3" />
        </div>
      </Page>
    );
  }
  if (!patient) {
    return (
      <Page width="max-w-2xl">
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="font-medium">Patient not found</p>
          <Button className="mt-4" onClick={() => navigate('/patients')}>Back to patients</Button>
        </div>
      </Page>
    );
  }

  const fullName = patient.name || `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
  const details = [
    { icon: Phone, label: 'Mobile', value: patient.mobile ? formatMobile(patient.mobile) : '', href: patient.mobile ? `tel:${patient.mobile.replace(/[^\d+]/g, '')}` : null },
    { icon: CreditCard, label: 'CNIC', value: patient.cnic ? formatCNIC(patient.cnic) : '' },
    { icon: User, label: 'Age / Sex', value: [patient.age && `${patient.age} yrs`, patient.sex].filter(Boolean).join(' · ') },
    { icon: User, label: 'Father / Husband', value: patient.father_husband },
    { icon: Briefcase, label: 'Profession', value: patient.profession },
    { icon: Share2, label: 'Referred by', value: patient.referred_by },
    { icon: MapPin, label: 'Address', value: patient.address, wide: true },
    { icon: ClipboardList, label: 'Previous diagnosis', value: patient.previous_diagnosis, wide: true },
  ];

  const doctorOptions = stats.doctors.map((d) => ({ value: d, label: d }));

  const columns = [
    {
      key: 'visit_date', header: 'Visit date', sortable: true, mobile: 'title', className: 'whitespace-nowrap',
      cell: (v) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="font-medium">{fmtDate(v.visit_date)}</span>
          {isImported(v) && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Imported</span>}
        </span>
      ),
    },
    { key: 'doctor_name', header: 'Doctor', sortable: true, mobile: 'subtitle', className: 'whitespace-nowrap', cell: (v) => v.doctor_name || '—' },
    {
      key: 'diagnosis', header: 'Diagnosis',
      value: (v) => (v._access === 'full' ? v.diagnosis || '' : ''),
      cell: (v) => (v._access === 'full'
        ? <span className="line-clamp-2 max-w-xs">{v.diagnosis || <span className="text-muted-foreground">—</span>}</span>
        : <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"><Lock className="h-3 w-3" /> Restricted</span>),
    },
    {
      key: 'prescription', header: 'Prescription', hideBelow: 'lg',
      value: (v) => rxLines(v.prescription).join(' '),
      cell: (v) => {
        const lines = rxLines(v.prescription);
        if (!lines.length) return <span className="text-muted-foreground">—</span>;
        return (
          <span className="block max-w-[15rem]">
            <span className="block truncate">{lines[0]}</span>
            {lines.length > 1 && <span className="text-xs text-muted-foreground">+{lines.length - 1} more</span>}
          </span>
        );
      },
    },
    {
      key: 'labs_tests', header: 'Tests advised', hideBelow: 'xl',
      value: (v) => (v.labs_tests || []).join(', '),
      cell: (v) => ((v.labs_tests || []).length ? <span className="line-clamp-2 max-w-[14rem]">{v.labs_tests.join(', ')}</span> : <span className="text-muted-foreground">—</span>),
    },
    { key: 'followup_date', header: 'Follow-up', sortable: true, className: 'whitespace-nowrap', cell: (v) => (v.followup_date ? fmtDate(v.followup_date) : <span className="text-muted-foreground">—</span>) },
  ];

  return (
    <Page>
      <Link to="/patients" className="mb-3 inline-flex min-h-[2.5rem] items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to patients
      </Link>

      <PageHeader
        eyebrow="Patient file"
        title={fullName || 'Patient'}
        description={`MRN ${mrnDisplay(patient.mrn)}${patient.created_date ? ` · Registered ${formatClinicDateTime(patient.created_date)}` : ''}`}
        actions={(
          <>
            {patient.chart_image_uri && (
              <Button variant="outline" onClick={openChart} disabled={openingChart} className="gap-2">
                {openingChart ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />} Scanned chart
              </Button>
            )}
            {canBook && (
              <Button onClick={() => navigate('/scheduling')} className="gap-2">
                <CalendarPlus className="h-4 w-4" /> Book appointment
              </Button>
            )}
          </>
        )}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Section title="Patient details" className="lg:col-span-2">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            {details.map((d) => (
              <div key={d.label} className={d.wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
                <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <d.icon className="h-3.5 w-3.5" /> {d.label}
                </dt>
                <dd className="mt-0.5 break-words text-sm">
                  {d.value
                    ? (d.href ? <a href={d.href} className="text-primary hover:underline">{d.value}</a> : d.value)
                    : <span className="text-muted-foreground">—</span>}
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Stat icon={FileText} label="Visits on file" value={stats.total} />
          <Stat icon={CalendarClock} label="Last visit" value={stats.last ? fmtDate(stats.last) : '—'} />
          <Stat icon={CalendarCheck} label="Next follow-up" value={stats.nextFollowup ? fmtDate(stats.nextFollowup) : '—'} tone={stats.nextFollowup ? 'primary' : undefined} />
          <Stat icon={Stethoscope} label="Doctors seen" value={stats.doctors.length || '—'} />
        </div>
      </div>

      <div className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold">Visit history</h2>
            <p className="text-sm text-muted-foreground">Select a visit to see the full record. Clinical notes are visible only to the attending doctor.</p>
          </div>
        </div>
        <DataTable
          columns={columns}
          data={inRange}
          initialSort={{ key: 'visit_date', dir: 'desc' }}
          search={{ placeholder: 'Search diagnosis, medicine, test…', keys: ['diagnosis', 'prescription', 'labs_tests', 'doctor_name'] }}
          filters={doctorOptions.length > 1 ? [{
            key: 'doctor', label: 'Doctor', allLabel: 'All doctors', options: doctorOptions,
            predicate: (v, value) => v.doctor_name === value,
          }] : []}
          toolbar={<DateRangeFilter value={range} onChange={setRange} clearable placeholder="All dates" presets={['last7', 'last30', 'thisMonth', 'lastMonth']} disableFuture />}
          pagination={{ pageSize: 10, pageSizeOptions: [10, 25, 50] }}
          onRowClick={(v) => setViewing(v)}
          rowActions={(v) => (
            <>
              <Button size="sm" variant="outline" className="h-9 gap-1.5 px-2.5" onClick={() => setViewing(v)} title="View visit" aria-label="View visit">
                <Eye className="h-4 w-4" /><span className="md:sr-only">View</span>
              </Button>
              {canOpenRecord(v) && (
                <Button size="sm" variant="outline" className="h-9 gap-1.5 px-2.5 text-primary" onClick={() => navigate(`/emr/${v.appointment_id}`)} title="Open EMR" aria-label="Open EMR">
                  <ArrowUpRight className="h-4 w-4" /><span className="md:sr-only">Open EMR</span>
                </Button>
              )}
            </>
          )}
          emptyState={{
            icon: FileText,
            title: range?.from ? 'No visits in this period' : 'No visits recorded yet',
            description: range?.from ? 'Choose a different date range.' : 'Visits appear here once a doctor saves an EMR.',
            action: range?.from ? <Button variant="outline" size="sm" onClick={() => setRange(null)}>Show all dates</Button> : null,
          }}
          caption="Visit history"
        />
      </div>

      <LastVisitDialog
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        lastVisit={viewing ? { emr: viewing, appointment: null, invoice: null } : null}
        title={viewing ? `Visit · ${fmtDate(viewing.visit_date)}` : ''}
        footerAction={viewing && canOpenRecord(viewing) ? (
          <Button onClick={() => navigate(`/emr/${viewing.appointment_id}`)} className="gap-2">
            Open EMR <ArrowUpRight className="h-4 w-4" />
          </Button>
        ) : null}
      />
    </Page>
  );
}

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone === 'primary' ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-display text-lg font-semibold leading-tight">{value}</p>
      </div>
    </div>
  );
}
