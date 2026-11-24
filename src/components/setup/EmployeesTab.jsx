import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, UserCog, Users } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { ROLE_LABELS, ROUTE_PAGES, normalizeRole } from '@/lib/roles';
import { formatCNIC, formatMobile } from '@/lib/formatId';
import DataTable from '@/components/data/DataTable';
import UserPermissionsPanel from '@/components/setup/UserPermissionsPanel';
import UserLoginPanel from '@/components/setup/UserLoginPanel';
import TabHeader from '@/components/setup/TabHeader';
import ConfirmDialog from '@/components/setup/ConfirmDialog';

const empty = { first_name: '', last_name: '', designation: '', role: 'reception', custom_role_id: null, sex: '', father_husband: '', cnic: '', mobile: '', email: '', address: '', permissions: [], landing_page: '/' };

const ROLE_BADGE = {
  admin: 'bg-violet-100 text-violet-800',
  reception: 'bg-emerald-100 text-emerald-800',
  accounts: 'bg-sky-100 text-sky-800',
  doctor: 'bg-teal-100 text-teal-800',
};

export default function EmployeesTab({ user, canEditCharges = true }) {
  const { toast } = useToast();
  const viewerIsSuper = normalizeRole(user?.effectiveRole || user?.role) === 'super_admin';
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [customRoles, setCustomRoles] = useState([]);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    api.admin.roles.list().then((r) => setCustomRoles(r.items || [])).catch(() => setCustomRoles([]));
  }, []);
  const customRoleOf = (id) => customRoles.find((r) => r.id === id);
  const roleDisplay = (r) => (r.custom_role_id && customRoleOf(r.custom_role_id)?.name) || ROLE_LABELS[r.role] || '—';
  const selectedCustom = form.custom_role_id ? customRoleOf(form.custom_role_id) : null;
  const pickRole = (v) => {
    if (v.startsWith('custom:')) {
      const cr = customRoleOf(v.slice(7));
      if (cr) setForm((f) => ({ ...f, custom_role_id: cr.id, role: cr.base_role }));
    } else {
      setForm((f) => ({ ...f, custom_role_id: null, role: v }));
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const { items } = await api.entities.Employee.filter({}, { sort: 'first_name', limit: 500 });
      setRows(items);
    } catch (e) {
      toast({ title: 'Could not load employees', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew = () => { setForm(empty); setEditId(null); setOpen(true); };
  const openEdit = (r) => { setForm({ ...empty, ...r, custom_role_id: r.custom_role_id || null }); setEditId(r.id); setOpen(true); };

  const save = async () => {
    if (!form.first_name || !form.last_name || !form.mobile) {
      toast({ title: 'First name, last name and mobile required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        await api.entities.Employee.update(editId, form);
        setOpen(false);
        load();
        toast({ title: 'Employee updated' });
      } else {
        const created = await api.entities.Employee.create(form);
        setEditId(created.id);
        load();
        toast({ title: 'Employee saved', description: 'Role and page access were saved. You can now create their portal login below.' });
      }
    } catch (e) {
      toast({ title: 'Could not save employee', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const r = toDelete;
    setToDelete(null);
    try {
      await api.entities.Employee.delete(r.id);
      load();
      toast({ title: 'Employee deleted', description: 'Their login (if any) was disabled.' });
    } catch (e) {
      toast({ title: 'Could not delete', description: e.message, variant: 'destructive' });
    }
  };

  const fullName = (r) => `${r.first_name || ''} ${r.last_name || ''}`.trim();

  const columns = [
    { key: 'name', header: 'Name', sortable: true, mobile: 'title', value: fullName, cell: (r) => <span className="font-medium">{fullName(r)}</span> },
    { key: 'designation', header: 'Designation', sortable: true, mobile: 'subtitle' },
    {
      key: 'role', header: 'Role', sortable: true, mobile: 'badge', value: roleDisplay,
      cell: (r) => (
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${r.custom_role_id ? 'bg-amber-100 text-amber-800' : ROLE_BADGE[r.role] || 'bg-muted text-foreground'}`}>
          {r.custom_role_id && <UserCog className="h-3 w-3" aria-hidden="true" />}{roleDisplay(r)}
        </span>
      ),
    },
    { key: 'mobile', header: 'Mobile', value: (r) => (r.mobile ? formatMobile(r.mobile) : '') },
    { key: 'cnic', header: 'CNIC', value: (r) => (r.cnic ? formatCNIC(r.cnic) : ''), hideBelow: 'xl' },
    { key: 'email', header: 'Email', hideBelow: 'lg', className: 'max-w-[14rem] truncate' },
  ];

  const roleOptions = [
    { value: 'reception', label: 'Front Desk' },
    { value: 'accounts', label: 'Accounts' },
    { value: 'admin', label: 'Administrator' },
    ...customRoles.map((r) => ({ value: `custom:${r.id}`, label: r.name })),
  ];

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <TabHeader
        icon={Users}
        title="Employees"
        count={loading ? undefined : rows.length}
        description="Front desk, accounts and administrator staff. Each person can have a portal login."
        actions={<Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add employee</Button>}
      />

      <DataTable
        columns={columns}
        data={rows}
        loading={loading}
        search={{ placeholder: 'Search name, designation, mobile, CNIC…', keys: ['name', 'designation', 'mobile', 'cnic', 'email'] }}
        filters={[{
          key: 'role', label: 'Role', options: roleOptions,
          predicate: (r, v) => (v.startsWith('custom:') ? r.custom_role_id === v.slice(7) : r.role === v && !r.custom_role_id),
        }]}
        initialSort={{ key: 'name', dir: 'asc' }}
        onRowClick={openEdit}
        rowActions={(r) => (
          <>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5" onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5 text-destructive hover:text-destructive" onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
        emptyState={{ icon: Users, title: 'No employees yet', description: 'Add front desk, accounts or administrator staff.', action: <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add employee</Button> }}
        caption="Employees"
      />

      <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{editId ? 'Edit employee' : 'Add employee'}</DialogTitle>
            <DialogDescription>{editId ? fullName(form) || 'Update the employee’s details.' : 'Save the details first, then create a portal login.'}</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="emp-first">First name *</Label><Input id="emp-first" value={form.first_name} onChange={set('first_name')} /></div>
            <div className="space-y-1.5"><Label htmlFor="emp-last">Last name *</Label><Input id="emp-last" value={form.last_name} onChange={set('last_name')} /></div>
            <div className="space-y-1.5"><Label htmlFor="emp-fh">Father / Husband name</Label><Input id="emp-fh" value={form.father_husband} onChange={set('father_husband')} /></div>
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
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="emp-desig">Designation</Label><Input id="emp-desig" value={form.designation} onChange={set('designation')} placeholder="e.g. Receptionist" /></div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Clinic role</Label>
              <Select
                value={form.custom_role_id ? `custom:${form.custom_role_id}` : (form.role || 'reception')}
                onValueChange={pickRole}
                disabled={form.role === 'admin' && !viewerIsSuper}
              >
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Built-in roles</SelectLabel>
                    <SelectItem value="reception">Front Desk</SelectItem>
                    <SelectItem value="accounts">Accounts</SelectItem>
                    {(viewerIsSuper || form.role === 'admin') && <SelectItem value="admin">Administrator</SelectItem>}
                    {form.role === 'doctor' && <SelectItem value="doctor">Doctor (legacy — add doctors under the Doctors tab)</SelectItem>}
                  </SelectGroup>
                  {customRoles.some((r) => r.is_active || r.id === form.custom_role_id) && (
                    <SelectGroup>
                      <SelectLabel>Custom roles</SelectLabel>
                      {customRoles.filter((r) => r.is_active || r.id === form.custom_role_id).map((r) => (
                        <SelectItem key={r.id} value={`custom:${r.id}`}>{r.name}{r.is_active ? '' : ' (inactive)'}</SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
              {!viewerIsSuper && <p className="text-xs text-muted-foreground">Only the Super Admin can create Administrators.</p>}
            </div>
            <div className="space-y-1.5"><Label htmlFor="emp-cnic">CNIC</Label><Input id="emp-cnic" value={formatCNIC(form.cnic)} onChange={(e) => setForm({ ...form, cnic: formatCNIC(e.target.value) })} placeholder="XXXXX-XXXXXXX-X" inputMode="numeric" /></div>
            <div className="space-y-1.5"><Label htmlFor="emp-mobile">Mobile *</Label><Input id="emp-mobile" value={formatMobile(form.mobile)} onChange={(e) => setForm({ ...form, mobile: formatMobile(e.target.value) })} placeholder="03XX-XXXXXXX" inputMode="numeric" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="emp-email">Email</Label><Input id="emp-email" type="email" value={form.email} onChange={set('email')} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="emp-addr">Address</Label><Input id="emp-addr" value={form.address} onChange={set('address')} /></div>
          </div>

          {selectedCustom ? (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="mb-2 flex items-center gap-2">
                <UserCog className="h-4 w-4 text-primary" aria-hidden="true" />
                <h4 className="text-sm font-semibold">Pages from the “{selectedCustom.name}” role</h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(selectedCustom.permissions || []).map((k) => (
                  <span key={k} className="rounded-full border border-border bg-card px-2.5 py-1 text-xs">{ROUTE_PAGES.find((p) => p.key === k)?.label || k}</span>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Page access for custom roles is managed by the Super Admin under Roles.</p>
            </div>
          ) : (
            <UserPermissionsPanel
              recordId={editId}
              entity="Employee"
              role={form.role}
              initialPermissions={form.permissions}
              initialLanding={form.landing_page}
              canEdit={canEditCharges}
              onChange={editId ? undefined : (permissions, landing_page) => setForm((f) => ({ ...f, permissions, landing_page }))}
            />
          )}

          <UserLoginPanel
            kind="employee"
            recordId={editId}
            email={form.email}
            fullName={fullName(form)}
            role={form.role || 'reception'}
            roleName={selectedCustom?.name}
            canEdit={canEditCharges}
          />

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{editId ? 'Close' : 'Cancel'}</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : editId ? 'Save changes' : 'Save employee'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete ? fullName(toDelete) : 'employee'}?`}
        description="Their portal login is disabled. Past records they created are kept, and the deletion is recorded in the audit log."
        confirmLabel="Delete employee"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
