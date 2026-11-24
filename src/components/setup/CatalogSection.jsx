import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Power, PowerOff } from 'lucide-react';
import { api } from '@/api/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import DataTable from '@/components/data/DataTable';
import TabHeader from '@/components/setup/TabHeader';
import ConfirmDialog from '@/components/setup/ConfirmDialog';

const money = (v) => (v != null ? `Rs ${Number(v).toLocaleString()}` : '—');

// One catalog list (procedures, lab tests or services) with add / edit / activate / delete.
export default function CatalogSection({ title, entity, singular, withPrice, items, onChange, canEditCharges = true, icon, description, loading = false }) {
  const { toast } = useToast();
  const [dialog, setDialog] = useState(null); // { id?, name, price }
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const openNew = () => setDialog({ name: '', price: '' });
  const openEdit = (item) => setDialog({ id: item.id, name: item.name, price: item.price ?? '' });

  const save = async () => {
    const name = dialog.name.trim();
    if (!name) return;
    setBusy(true);
    try {
      const payload = { name };
      if (withPrice && canEditCharges) payload.price = dialog.price === '' ? 0 : Number(dialog.price);
      if (dialog.id) {
        const updated = await api.entities[entity].update(dialog.id, payload);
        onChange(items.map((i) => (i.id === dialog.id ? { ...i, ...updated } : i)));
        toast({ title: `${singular} updated` });
      } else {
        const created = await api.entities[entity].create({ ...payload, active: true });
        onChange([...items, created]);
        toast({ title: `${singular} added` });
      }
      setDialog(null);
    } catch (e) {
      toast({ title: 'Could not save', description: e?.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (item) => {
    try {
      const updated = await api.entities[entity].update(item.id, { active: item.active === false });
      onChange(items.map((i) => (i.id === item.id ? { ...i, ...updated } : i)));
    } catch (e) {
      toast({ title: 'Could not update', description: e?.message, variant: 'destructive' });
    }
  };

  const remove = async () => {
    const item = toDelete;
    setToDelete(null);
    try {
      await api.entities[entity].delete(item.id);
      onChange(items.filter((i) => i.id !== item.id));
      toast({ title: `${singular} removed` });
    } catch (e) {
      toast({ title: 'Could not delete', description: e?.message, variant: 'destructive' });
    }
  };

  const columns = [
    { key: 'name', header: 'Name', sortable: true, mobile: 'title', cell: (i) => <span className={i.active === false ? 'text-muted-foreground' : 'font-medium'}>{i.name}</span> },
    ...(withPrice ? [{ key: 'price', header: 'Charge', align: 'right', sortable: true, value: (i) => Number(i.price ?? 0), cell: (i) => <span className="tabular-nums">{money(i.price)}</span> }] : []),
    {
      key: 'active', header: 'Status', mobile: 'badge', value: (i) => (i.active === false ? 'Inactive' : 'Active'),
      cell: (i) => (i.active === false
        ? <span className="whitespace-nowrap rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Inactive</span>
        : <span className="whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">Active</span>),
    },
  ];

  return (
    <section>
      <TabHeader
        icon={icon}
        title={title}
        count={loading ? undefined : items.length}
        description={description}
        actions={<Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add {singular.toLowerCase()}</Button>}
      />
      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        search={{ placeholder: `Search ${title.toLowerCase()}…`, keys: ['name'] }}
        filters={[{
          key: 'status', label: 'Status',
          options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }],
          predicate: (i, v) => (v === 'active' ? i.active !== false : i.active === false),
        }]}
        initialSort={{ key: 'name', dir: 'asc' }}
        pagination={{ pageSize: 10 }}
        rowActions={(i) => (
          <>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5" onClick={() => openEdit(i)}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5" onClick={() => toggle(i)}>
              {i.active === false ? <><Power className="h-4 w-4" /> Activate</> : <><PowerOff className="h-4 w-4" /> Deactivate</>}
            </Button>
            <Button size="sm" variant="ghost" className="h-9 gap-1.5 text-destructive hover:text-destructive" onClick={() => setToDelete(i)}><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
        emptyState={{ icon, title: `No ${title.toLowerCase()} yet`, description: `Add the ${title.toLowerCase()} doctors can choose in the EMR.`, action: <Button onClick={openNew} className="gap-2"><Plus className="h-4 w-4" /> Add {singular.toLowerCase()}</Button> }}
        caption={title}
      />

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{dialog?.id ? `Edit ${singular.toLowerCase()}` : `Add ${singular.toLowerCase()}`}</DialogTitle>
            <DialogDescription>{withPrice ? 'The charge is added to the invoice when the doctor selects it.' : 'Shown in the EMR’s lab test list.'}</DialogDescription>
          </DialogHeader>
          {dialog && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <div className="space-y-1.5">
                <Label htmlFor={`cat-name-${entity}`}>Name *</Label>
                <Input id={`cat-name-${entity}`} autoFocus value={dialog.name} onChange={(e) => setDialog({ ...dialog, name: e.target.value })} placeholder={`${singular} name`} />
              </div>
              {withPrice && (
                <div className="space-y-1.5">
                  <Label htmlFor={`cat-price-${entity}`}>Charge (Rs)</Label>
                  <Input id={`cat-price-${entity}`} type="number" inputMode="numeric" min="0" value={dialog.price} onChange={(e) => setDialog({ ...dialog, price: e.target.value })} disabled={!canEditCharges} placeholder={canEditCharges ? '0' : 'Admin only'} />
                </div>
              )}
              <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={save} disabled={busy || !dialog?.name?.trim()}>{busy ? 'Saving…' : dialog?.id ? 'Save changes' : `Add ${singular.toLowerCase()}`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Remove “${toDelete?.name}”?`}
        description="It will no longer be offered in the EMR. Past visits and invoices keep it. Tip: Deactivate hides it without deleting."
        confirmLabel="Remove"
        destructive
        onConfirm={remove}
      />
    </section>
  );
}
