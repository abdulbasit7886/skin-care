import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { UserCog, Plus, Pencil, Trash2, Loader2, Users, ShieldAlert, Info } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { CUSTOM_ROLE_BASES, CUSTOM_ROLE_PAGES, ROUTE_PAGES } from '@/lib/roles';
import { Page, PageHeader } from '@/components/data/PageHeader';
import DataTable from '@/components/data/DataTable';
import ConfirmDialog from '@/components/setup/ConfirmDialog';

const PAGE_GROUPS = [
  { title: 'Reception module', keys: ['/patients', '/scheduling', '/import-chart', '/archived-records', '/appointments', '/reception'] },
  { title: 'Overview', keys: ['/', '/reports'] },
];
const pageLabel = (key) => ROUTE_PAGES.find((p) => p.key === key)?.label || key;
const baseLabel = (v) => CUSTOM_ROLE_BASES.find((b) => b.value === v)?.label || v;

const EMPTY = { name: '', description: '', base_role: 'reception', permissions: ['/appointments'], landing_page: '/appointments', is_active: true };

// Super Admin: define custom roles (e.g. Nurse, Lab Technician) that admins can give to employees.
export default function Roles() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.admin.roles.list();
      setItems(res.items || []);
    } catch (e) {
      toast({ title: 'Could not load roles', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditId(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (r) => {
    setEditId(r.id);
    setForm({
      name: r.name, description: r.description || '', base_role: r.base_role,
      permissions: r.permissions || [], landing_page: r.landing_page || r.permissions?.[0] || '', is_active: r.is_active,
    });
    setOpen(true);
  };

  const togglePage = (key, on) => {
    setForm((f) => {
      const permissions = on ? [...new Set([...f.permissions, key])] : f.permissions.filter((k) => k !== key);
      const landing_page = permissions.includes(f.landing_page) ? f.landing_page : permissions[0] || '';
      return { ...f, permissions, landing_page };
    });
  };

  const orderedPages = useMemo(() => CUSTOM_ROLE_PAGES.filter((k) => form.permissions.includes(k)), [form.permissions]);
  const valid = form.name.trim().length >= 2 && form.permissions.length > 0;

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), permissions: orderedPages };
      if (editId) await api.admin.roles.update(editId, payload);
      else await api.admin.roles.create(payload);
      toast({ title: editId ? 'Role updated' : 'Role created', description: editId ? 'Everyone with this role gets the change at their next page load.' : `"${payload.name}" can now be given to employees under SetUp → Employees.` });
      setOpen(false);
      load();
    } catch (e) {
      toast({ title: 'Could not save role', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const r = toDelete;
    setToDelete(null);
    try {
      await api.admin.roles.remove(r.id);
      toast({ title: 'Role deleted' });
      load();
    } catch (e) {
      toast({ title: 'Could not delete role', description: e.message, variant: 'destructive' });
    }
  };

  const columns = [
    {
      key: 'name', header: 'Role', sortable: true, mobile: 'title',
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.name}</p>
          {r.description && <p className="mt-0.5 line-clamp-2 max-w-xs text-xs text-muted-foreground">{r.description}</p>}
        </div>
      ),
    },
    { key: 'base_role', header: 'Access level', sortable: true, mobile: 'subtitle', value: (r) => baseLabel(r.base_role), className: 'whitespace-nowrap text-muted-foreground' },
    { key: 'permissions', header: 'Pages', value: (r) => (r.permissions || []).map(pageLabel).join(', '), cell: (r) => <PageChips pages={r.permissions} landing={r.landing_page} /> },
    { key: 'employee_count', header: 'Employees', align: 'center', sortable: true, value: (r) => r.employee_count || 0, cell: (r) => <span className="inline-flex items-center gap-1 tabular-nums"><Users className="h-3.5 w-3.5 text-muted-foreground md:hidden" />{r.employee_count || 0}</span> },
    { key: 'is_active', header: 'Status', mobile: 'badge', value: (r) => (r.is_active ? 'Active' : 'Inactive'), cell: (r) => <StatusBadge active={r.is_active} /> },
  ];

  return (
    <Page>
      <PageHeader
        icon={UserCog}
        title="Roles"
        description="Create roles such as Nurse or Lab Technician, choose the pages they can open, then assign them to employees in any facility (SetUp → Employees)."
        actions={<Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" aria-hidden="true" /> New role</Button>}
      />

      <div className="mb-5 flex gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          <span className="font-medium text-foreground">Built-in roles</span> — Super Admin, Administrator, Doctor, Front Desk and Accounts — are always available.
          Custom roles can never open the EMR or administration pages; patient records stay with the attending doctor.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        search={{ placeholder: 'Search roles…', keys: ['name', 'description'] }}
        filters={[
          { key: 'base', label: 'Access', options: CUSTOM_ROLE_BASES.map((b) => ({ value: b.value, label: b.label })), predicate: (r, v) => r.base_role === v },
          { key: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }], predicate: (r, v) => (v === 'active' ? r.is_active : !r.is_active) },
        ]}
        initialSort={{ key: 'name', dir: 'asc' }}
        onRowClick={openEdit}
        rowActions={(r) => (
          <>
            <Button size="sm" variant="ghost" onClick={() => openEdit(r)} className="h-9 gap-1.5"><Pencil className="h-4 w-4" /> Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => setToDelete(r)} className="h-9 gap-1.5 text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
        emptyState={{
          icon: UserCog,
          title: 'No custom roles yet',
          description: 'Create one to give staff like nurses or lab technicians exactly the pages they need.',
          action: <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" aria-hidden="true" /> Create the first role</Button>,
        }}
        caption="Custom roles"
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{editId ? 'Edit role' : 'New role'}</DialogTitle>
            <DialogDescription>Staff with this role see only the pages you tick below.</DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="role-name">Role name *</Label>
                <Input id="role-name" placeholder="e.g. Nurse" maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-active">Status</Label>
                <label className="flex h-10 cursor-pointer items-center justify-between rounded-md border border-input bg-background px-3 text-sm">
                  <span>{form.is_active ? 'Active' : 'Inactive'}</span>
                  <Switch id="role-active" checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="role-desc">Description</Label>
              <Textarea id="role-desc" rows={2} placeholder="What this role does (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Access level *</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CUSTOM_ROLE_BASES.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setForm({ ...form, base_role: b.value })}
                    aria-pressed={form.base_role === b.value}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      form.base_role === b.value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/40'
                    )}
                  >
                    <p className="text-sm font-medium">{b.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{b.hint}</p>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-medium">Pages *</legend>
              {PAGE_GROUPS.map((g) => (
                <div key={g.title}>
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.title}</p>
                  <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3">
                    {g.keys.map((key) => (
                      <label key={key} className={cn('flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors', form.permissions.includes(key) ? 'border-primary/50 bg-primary/5' : 'border-border hover:bg-muted/50')}>
                        <Checkbox checked={form.permissions.includes(key)} onCheckedChange={(v) => togglePage(key, !!v)} />
                        {pageLabel(key)}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              {form.permissions.length === 0 && (
                <p className="flex items-center gap-1.5 text-xs text-destructive"><ShieldAlert className="h-3.5 w-3.5" /> Choose at least one page.</p>
              )}
            </fieldset>

            <div className="space-y-1.5">
              <Label>Opens on after login</Label>
              <Select value={form.landing_page || undefined} onValueChange={(v) => setForm({ ...form, landing_page: v })} disabled={!orderedPages.length}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Choose a page" /></SelectTrigger>
                <SelectContent>
                  {orderedPages.map((k) => <SelectItem key={k} value={k}>{pageLabel(k)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !valid} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {editId ? 'Save changes' : 'Create role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name}”?`}
        description={toDelete?.employee_count
          ? `${toDelete.employee_count} employee(s) still have this role. Give them another role first, or edit the role and mark it inactive.`
          : 'The role is removed from the list. This is recorded in the audit log.'}
        confirmLabel="Delete role"
        destructive
        disabled={!!toDelete?.employee_count}
        onConfirm={remove}
      />
    </Page>
  );
}

function StatusBadge({ active }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground')}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function PageChips({ pages = [], landing, className }) {
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {CUSTOM_ROLE_PAGES.filter((k) => pages.includes(k)).map((k) => (
        <span key={k} className={cn('whitespace-nowrap rounded-full border px-2 py-0.5 text-xs', k === landing ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-foreground/80')} title={k === landing ? 'Opens here after login' : undefined}>
          {pageLabel(k)}{k === landing ? ' ★' : ''}
        </span>
      ))}
    </div>
  );
}
