import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UserPlus, Users, Hash, FolderOpen, CalendarPlus, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { formatCNIC, formatMobile } from '@/lib/formatId';
import { useAuth } from '@/lib/AuthContext';
import { canAccessUser } from '@/lib/roles';
import DataTable from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { Page, PageHeader } from '@/components/data/PageHeader';

function generateMRN() {
  const y = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MRN-${y}-${rand}`;
}

const emptyForm = { first_name: '', last_name: '', sex: '', age: '', father_husband: '', cnic: '', mobile: '', address: '' };
// clinic-day boundaries (Asia/Karachi, UTC+5, no DST) for the created_date DateTime column
const dayStart = (iso) => `${iso}T00:00:00+05:00`;
const dayEnd = (iso) => `${iso}T23:59:59.999+05:00`;
const registeredOn = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' }) : '');

export default function Patients() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canBook = canAccessUser(user, '/scheduling');
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sex, setSex] = useState('all');
  const [range, setRange] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const reqId = useRef(0);

  // search the whole register on the server (debounced while typing)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const serverQuery = useMemo(() => {
    const q = {};
    if (debounced) {
      const rx = { $regex: debounced, $options: 'i' };
      q.$or = [
        { name: rx }, { first_name: rx }, { last_name: rx },
        { cnic: rx }, { mobile: rx }, { mrn: rx },
        { father_husband: rx }, { profession: rx }, { referred_by: rx },
        { previous_diagnosis: rx }, { address: rx }, { age: rx },
      ];
    }
    if (sex !== 'all') q.sex = sex;
    if (range?.from) q.created_date = { $gte: dayStart(range.from), $lte: dayEnd(range.to || range.from) };
    return q;
  }, [debounced, sex, range]);

  const load = useCallback(async () => {
    const mine = ++reqId.current;
    setLoading(true);
    try {
      const res = await api.entities.Patient.filter(serverQuery, {
        sort: '-created_date', limit: pageSize, skip: (page - 1) * pageSize,
      });
      if (mine !== reqId.current) return;
      setPatients(res.items);
      setTotal(typeof res.total === 'number' ? res.total : res.items.length);
    } catch (e) {
      toast({ title: 'Could not load patients', description: e?.message, variant: 'destructive' });
    } finally {
      if (mine === reqId.current) setLoading(false);
    }
  }, [serverQuery, page, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new search / filter starts again from page 1
  useEffect(() => { setPage(1); }, [serverQuery]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(emptyForm); setShowForm(true); };

  const savePatient = async (e) => {
    e.preventDefault();
    if (!form.first_name || !form.last_name || !form.mobile) {
      toast({ title: 'First name, last name and mobile are required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
      const record = await api.entities.Patient.create({ ...payload, mrn: generateMRN() });
      setPatients((p) => [record, ...p]);
      setTotal((t) => (typeof t === 'number' ? t + 1 : t));
      setShowForm(false);
      toast({ title: 'Patient registered', description: `${record.first_name} ${record.last_name} · ${record.mrn}` });
    } catch (err) {
      toast({ title: 'Could not save patient', description: err?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Patient',
      sortable: true,
      value: (p) => p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
      mobile: 'title',
      cell: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent font-display text-sm font-semibold text-accent-foreground">
            {(p.first_name?.[0] || p.name?.[0] || '?').toUpperCase()}{(p.last_name?.[0] || '').toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium text-foreground">{p.name || `${p.first_name} ${p.last_name}`}</span>
            {p.father_husband && <span className="block truncate text-xs text-muted-foreground">S/D/W of {p.father_husband}</span>}
          </span>
        </div>
      ),
    },
    { key: 'mrn', header: 'MRN', sortable: true, mobile: 'subtitle', className: 'whitespace-nowrap font-mono text-xs text-muted-foreground' },
    { key: 'mobile', header: 'Mobile', value: (p) => (p.mobile ? formatMobile(p.mobile) : ''), className: 'whitespace-nowrap tabular-nums' },
    { key: 'cnic', header: 'CNIC', value: (p) => (p.cnic ? formatCNIC(p.cnic) : ''), hideBelow: 'lg', className: 'whitespace-nowrap tabular-nums text-muted-foreground' },
    { key: 'sex', header: 'Sex / Age', value: (p) => [p.sex, p.age && `${p.age} y`].filter(Boolean).join(' · '), hideBelow: 'lg', className: 'whitespace-nowrap' },
    { key: 'created_date', header: 'Registered', sortable: true, value: (p) => p.created_date || '', cell: (p) => <span className="whitespace-nowrap text-muted-foreground">{registeredOn(p.created_date) || '—'}</span>, hideBelow: 'xl' },
  ];

  return (
    <Page>
      <PageHeader
        icon={Users}
        title="Registration"
        description="Register new patients and search the full patient register."
        actions={<Button onClick={openNew} className="gap-2"><UserPlus className="h-4 w-4" /> Register patient</Button>}
      />

      <DataTable
        caption="Registered patients"
        columns={columns}
        data={patients}
        loading={loading}
        search={{ value: query, onChange: setQuery, placeholder: 'Search name, MRN, CNIC, mobile…' }}
        filters={[{
          key: 'sex', label: 'Sex', value: sex, onChange: setSex,
          options: [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }],
        }]}
        toolbar={<DateRangeFilter value={range} onChange={setRange} clearable placeholder="Registered: any date" label="Registered" disableFuture />}
        actions={(debounced || sex !== 'all' || range) ? (
          <Button variant="ghost" size="sm" className="h-10 text-muted-foreground" onClick={() => { setQuery(''); setSex('all'); setRange(null); }}>
            Clear all
          </Button>
        ) : null}
        onRowClick={(p) => navigate(`/patients/${p.id}`)}
        rowActions={(p) => (
          <>
            <Button asChild size="sm" variant="outline" className="h-9 gap-1.5">
              <Link to={`/patients/${p.id}`}><FolderOpen className="h-4 w-4" /> File</Link>
            </Button>
            {canBook && (
              <Button asChild size="sm" variant="ghost" className="h-9 gap-1.5 text-primary">
                <Link to={`/scheduling?patient=${p.id}`}><CalendarPlus className="h-4 w-4" /> Book</Link>
              </Button>
            )}
          </>
        )}
        pagination={{ mode: 'server', page, pageSize, total: total ?? 0, onPageChange: setPage, onPageSizeChange: setPageSize }}
        emptyState={{
          icon: Users,
          title: 'No patients yet',
          description: 'Register the first patient to start their file.',
          action: <Button onClick={openNew} className="gap-2"><UserPlus className="h-4 w-4" /> Register patient</Button>,
        }}
      />

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Register new patient</DialogTitle>
            <DialogDescription>Fields marked * are required. The MRN is generated automatically.</DialogDescription>
          </DialogHeader>
          <form id="register-patient" onSubmit={savePatient} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pt-first">First name <span className="text-destructive">*</span></Label>
              <Input id="pt-first" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-last">Last name <span className="text-destructive">*</span></Label>
              <Input id="pt-last" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required autoComplete="off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-mobile">Mobile <span className="text-destructive">*</span></Label>
              <Input id="pt-mobile" value={formatMobile(form.mobile)} onChange={(e) => setForm({ ...form, mobile: formatMobile(e.target.value) })} required placeholder="03XX-XXXXXXX" inputMode="numeric" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-cnic">CNIC</Label>
              <Input id="pt-cnic" value={formatCNIC(form.cnic)} onChange={(e) => setForm({ ...form, cnic: formatCNIC(e.target.value) })} placeholder="XXXXX-XXXXXXX-X" inputMode="numeric" />
            </div>
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={form.sex || undefined} onValueChange={(v) => setForm({ ...form, sex: v })}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-age">Age</Label>
              <Input id="pt-age" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value.replace(/[^\d]/g, '').slice(0, 3) })} inputMode="numeric" placeholder="Years" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pt-fh">Father / Husband name</Label>
              <Input id="pt-fh" value={form.father_husband} onChange={(e) => setForm({ ...form, father_husband: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pt-address">Address</Label>
              <Input id="pt-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground sm:col-span-2">
              <Hash className="h-4 w-4 shrink-0" /> MRN will be generated automatically.
            </div>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" form="register-patient" disabled={saving} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {saving ? 'Saving…' : 'Register patient'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
