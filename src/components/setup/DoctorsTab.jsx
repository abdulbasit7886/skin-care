import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Globe, Upload, ImageOff, Stethoscope } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { formatCNIC, formatMobile } from '@/lib/formatId';
import DataTable from '@/components/data/DataTable';
import UserPermissionsPanel from '@/components/setup/UserPermissionsPanel';
import UserLoginPanel from '@/components/setup/UserLoginPanel';
import TabHeader from '@/components/setup/TabHeader';
import ConfirmDialog from '@/components/setup/ConfirmDialog';

const TITLES = ['Dr.', 'Prof. Dr.', 'Assoc. Prof. Dr.', 'Asst. Prof. Dr.'];
const empty = {
  title: 'Dr.', first_name: '', last_name: '', specialization: '', pmdc: '', cnic: '',
  sex: '', father_husband: '',
  mobile: '', email: '', address: '', place_of_posting: '', consultation_fee: '', followup_fee: '', color: '#0f766e',
  permissions: [], landing_page: '/',
  show_on_website: true, photo_url: '', bio: '',
};

const rs = (v) => (v != null && v !== '' ? `Rs ${Number(v).toLocaleString()}` : '—');

export default function DoctorsTab({ canEditCharges = true }) {
  const { toast } = useToast();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { items } = await api.entities.Doctor.filter({}, { sort: 'name', limit: 500 });
      setDoctors(items);
    } catch (e) {
      toast({ title: 'Could not load doctors', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew = () => { setForm(empty); setEditId(null); setOpen(true); };
  const openEdit = (d) => {
    setForm({
      ...empty,
      ...d,
      consultation_fee: d.consultation_fee ?? '',
      followup_fee: d.followup_fee ?? '',
      show_on_website: d.show_on_website !== false,
      photo_url: d.photo_url || '',
      bio: d.bio || '',
    });
    setEditId(d.id);
    setOpen(true);
  };

  const save = async () => {
    if (!form.first_name || !form.last_name) {
      toast({ title: 'First and last name required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const { is_admin: _legacyAdmin, ...rest } = form;
      const payload = {
        ...rest,
        name: `${form.title} ${form.first_name} ${form.last_name}`.trim(),
        consultation_fee: form.consultation_fee === '' ? null : Number(form.consultation_fee),
        followup_fee: form.followup_fee === '' ? null : Number(form.followup_fee),
      };
      if (editId) {
        await api.entities.Doctor.update(editId, payload);
        setOpen(false);
        load();
        toast({ title: 'Doctor updated' });
      } else {
        const created = await api.entities.Doctor.create(payload);
        setEditId(created.id);
        setForm((f) => ({ ...f, ...payload }));
        load();
        toast({ title: 'Doctor saved — now assign pages and a login', description: 'The Page access and Portal login sections are now enabled below.' });
      }
    } catch (e) {
      toast({ title: 'Could not save doctor', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const d = toDelete;
    setToDelete(null);
    try {
      await api.entities.Doctor.delete(d.id);
      load();
      toast({ title: 'Doctor deleted', description: 'Their login (if any) was disabled.' });
    } catch (e) {
      toast({ title: 'Could not delete', description: e.message, variant: 'destructive' });
    }
  };

  const uploadPhoto = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast({ title: 'Choose a JPG, PNG or WebP image', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const { file_url } = await api.files.uploadPublic(file);
      setForm((f) => ({ ...f, photo_url: file_url }));
    } catch (e) {
      toast({ title: 'Could not upload photo', description: e.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const columns = [
    {
      key: 'name', header: 'Doctor', sortable: true, mobile: 'title',
      cell: (d) => (
        <span className="inline-flex min-w-0 items-center gap-2 font-medium">
          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color || '#0f766e' }} aria-hidden="true" />
          <span className="truncate">{d.name}</span>
        </span>
      ),
    },
    { key: 'specialization', header: 'Specialization', sortable: true, mobile: 'subtitle' },
    { key: 'pmdc', header: 'PMDC', hideBelow: 'xl' },
    { key: 'mobile', header: 'Mobile', value: (d) => (d.mobile ? formatMobile(d.mobile) : ''), hideBelow: 'lg' },
    { key: 'place_of_posting', header: 'Posting', hideBelow: 'xl' },
    { key: 'consultation_fee', header: '1st visit', align: 'right', sortable: true, value: (d) => Number(d.consultation_fee ?? 0), cell: (d) => <span className="tabular-nums">{rs(d.consultation_fee)}</span> },
    { key: 'followup_fee', header: 'Follow-up', align: 'right', sortable: true, value: (d) => Number(d.followup_fee ?? 0), cell: (d) => <span className="tabular-nums">{rs(d.followup_fee)}</span> },
    {
      key: 'show_on_website', header: 'Website', mobile: 'badge',
      value: (d) => (d.show_on_website !== false ? 'Listed' : 'Hidden'),
      cell: (d) => (d.show_on_website !== false ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"><Globe className="h-3 w-3" aria-hidden="true" /> Listed</span>
      ) : (
        <span className="whitespace-nowrap rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Hidden</span>
      )),
    },
  ];

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <TabHeader
        icon={Stethoscope}
        title="Doctors"
        count={loading ? undefined : doctors.length}
        description="Doctors chart the EMR for their own patients. Fees are used on invoices."
        actions={<Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add doctor</Button>}
      />

      <DataTable
        columns={columns}
        data={doctors}
        loading={loading}
        search={{ placeholder: 'Search name, specialization, PMDC, mobile…', keys: ['name', 'specialization', 'pmdc', 'mobile', 'place_of_posting'] }}
        filters={[{
          key: 'website', label: 'Website',
          options: [{ value: 'listed', label: 'Listed' }, { value: 'hidden', label: 'Hidden' }],
          predicate: (d, v) => (v === 'listed' ? d.show_on_website !== false : d.show_on_website === false),
        }]}
        initialSort={{ key: 'name', dir: 'asc' }}
        onRowClick={openEdit}
        rowActions={(d) => (
          <>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5" onClick={() => openEdit(d)}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5 text-destructive hover:text-destructive" onClick={() => setToDelete(d)}><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
        emptyState={{ icon: Stethoscope, title: 'No doctors yet', description: 'Add the clinic’s doctors so patients can be booked with them.', action: <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add doctor</Button> }}
        caption="Doctors"
      />

      <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{editId ? 'Edit doctor' : 'Add doctor'}</DialogTitle>
            <DialogDescription>{editId ? form.name || 'Update the doctor’s details.' : 'Save the details first, then set page access and a portal login.'}</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Select value={form.title} onValueChange={(v) => setForm({ ...form, title: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TITLES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="doc-spec">Specialization</Label><Input id="doc-spec" value={form.specialization} onChange={set('specialization')} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-first">First name *</Label><Input id="doc-first" value={form.first_name} onChange={set('first_name')} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-last">Last name *</Label><Input id="doc-last" value={form.last_name} onChange={set('last_name')} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-fh">Father / Husband name</Label><Input id="doc-fh" value={form.father_husband} onChange={set('father_husband')} /></div>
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
            <div className="space-y-1.5"><Label htmlFor="doc-pmdc">PMDC #</Label><Input id="doc-pmdc" value={form.pmdc} onChange={set('pmdc')} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-cnic">CNIC</Label><Input id="doc-cnic" value={formatCNIC(form.cnic)} onChange={(e) => setForm({ ...form, cnic: formatCNIC(e.target.value) })} placeholder="XXXXX-XXXXXXX-X" inputMode="numeric" /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-mobile">Mobile</Label><Input id="doc-mobile" value={formatMobile(form.mobile)} onChange={(e) => setForm({ ...form, mobile: formatMobile(e.target.value) })} placeholder="03XX-XXXXXXX" inputMode="numeric" /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-post">Place of posting</Label><Input id="doc-post" value={form.place_of_posting} onChange={set('place_of_posting')} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="doc-email">Email</Label><Input id="doc-email" type="email" value={form.email} onChange={set('email')} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-fee1">First visit fee (Rs)</Label><Input id="doc-fee1" type="number" inputMode="numeric" value={form.consultation_fee} onChange={set('consultation_fee')} disabled={!canEditCharges} /></div>
            <div className="space-y-1.5"><Label htmlFor="doc-fee2">Follow-up fee (Rs)</Label><Input id="doc-fee2" type="number" inputMode="numeric" value={form.followup_fee} onChange={set('followup_fee')} disabled={!canEditCharges} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="doc-addr">Address</Label><Input id="doc-addr" value={form.address} onChange={set('address')} /></div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc-color">Calendar colour</Label>
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick calendar colour" value={form.color || '#0f766e'} onChange={set('color')} className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1" />
                <Input id="doc-color" value={form.color} onChange={set('color')} className="min-w-0" />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="doctor-website" className="flex items-center gap-2 text-sm font-medium">
                  <Globe className="h-4 w-4 text-primary" aria-hidden="true" /> Show on the clinic website
                </Label>
                <Switch id="doctor-website" checked={form.show_on_website !== false} onCheckedChange={(v) => setForm({ ...form, show_on_website: v })} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {form.photo_url ? (
                  <img src={form.photo_url} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-border object-cover" />
                ) : (
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-dashed border-border text-muted-foreground">
                    <ImageOff className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" className="h-9 gap-1.5" disabled={uploading}>
                    <label className="cursor-pointer">
                      <Upload className="h-4 w-4" aria-hidden="true" /> {uploading ? 'Uploading…' : form.photo_url ? 'Change photo' : 'Upload photo'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { uploadPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </Button>
                  {form.photo_url && <Button size="sm" variant="ghost" className="h-9" onClick={() => setForm({ ...form, photo_url: '' })}>Remove</Button>}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doctor-bio">Short bio (shown on the website)</Label>
                <Textarea id="doctor-bio" rows={3} value={form.bio} onChange={set('bio')} placeholder="Qualifications, experience and areas of interest" />
              </div>
            </div>
          </div>

          <UserPermissionsPanel
            recordId={editId}
            entity="Doctor"
            role="doctor"
            initialPermissions={form.permissions}
            initialLanding={form.landing_page}
            canEdit={canEditCharges}
          />
          <UserLoginPanel
            kind="doctor"
            recordId={editId}
            email={form.email}
            fullName={`${form.title} ${form.first_name} ${form.last_name}`.trim()}
            role="doctor"
            canEdit={canEditCharges}
          />

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{editId ? 'Close' : 'Cancel'}</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : editId ? 'Save changes' : 'Save doctor'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.name || 'doctor'}?`}
        description="The doctor is removed from booking lists and their portal login is disabled. Past visits, EMRs and invoices are kept, and the deletion is recorded in the audit log."
        confirmLabel="Delete doctor"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
