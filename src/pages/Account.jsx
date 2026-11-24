import React, { useState } from 'react';
import { UserCircle, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { roleLabel } from '@/lib/roles';
import PasswordChecklist, { isPasswordValid, PasswordInput } from '@/components/PasswordChecklist';
import { Page, PageHeader, Section } from '@/components/data/PageHeader';

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

// Every signed-in user: see their profile and change their own password.
export default function Account() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const valid = !!form.current && isPasswordValid(form.next, form.confirm);

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      await api.auth.changePassword(form.current, form.next);
      setForm({ current: '', next: '', confirm: '' });
      toast({ title: 'Password changed', description: 'Other devices were signed out. Use your new password next time you log in.' });
    } catch (err) {
      toast({ title: 'Could not change password', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const name = user?.full_name || user?.username || 'User';
  const rows = [
    ['User name', user?.username],
    ['Email', user?.email],
    ['Role', roleLabel(user)],
    ['Facility', user?.facility_name || (user?.role === 'super_admin' ? 'All facilities' : '')],
  ];

  return (
    <Page width="max-w-4xl">
      <PageHeader icon={UserCircle} title="My account" description="Your profile and sign-in details." />

      <div className="grid gap-5 lg:grid-cols-5">
        <Section title="Profile" className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">{initials(name)}</span>
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="truncate text-sm text-muted-foreground">{roleLabel(user)}</p>
            </div>
          </div>
          <dl className="mt-5 space-y-3 border-t border-border pt-4">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-sm sm:text-right">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          title={<span className="inline-flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" aria-hidden="true" /> Change password</span>}
          description="Changing your password signs you out on other devices."
          className="lg:col-span-3"
        >
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pw-current">Current password</Label>
              <PasswordInput id="pw-current" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} className="h-11" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pw-new">New password</Label>
                <PasswordInput id="pw-new" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm">Confirm new password</Label>
                <PasswordInput id="pw-confirm" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} className="h-11" />
              </div>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-foreground"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Password rules</p>
              <PasswordChecklist password={form.next} confirm={form.confirm} />
            </div>
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" disabled={saving || !valid} className="h-11 w-full gap-2 sm:w-auto">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} {saving ? 'Saving…' : 'Change password'}
              </Button>
            </div>
          </form>
        </Section>
      </div>
    </Page>
  );
}
