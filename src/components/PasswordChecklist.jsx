import React, { useState } from 'react';
import { Check, X, Eye, EyeOff, Lock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { PASSWORD_RULE } from '@/api/client';
import { cn } from '@/lib/utils';

// Live checklist for the password policy shared with the server:
// 8+ characters, one uppercase letter, one number, one special character.
export const passwordChecks = (pw = '', confirm) => {
  const checks = [
    { id: 'len', label: 'At least 8 characters', ok: pw.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(pw) },
    { id: 'num', label: 'One number (0–9)', ok: /\d/.test(pw) },
    { id: 'special', label: 'One special character (e.g. @ # $ !)', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  if (confirm !== undefined) checks.push({ id: 'match', label: 'Both passwords match', ok: !!pw && pw === confirm });
  return checks;
};

export const isPasswordValid = (pw, confirm) =>
  PASSWORD_RULE.test(pw || '') && (confirm === undefined || pw === confirm);

export default function PasswordChecklist({ password, confirm, className = '' }) {
  return (
    <ul className={cn('grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2', className)} aria-live="polite">
      {passwordChecks(password, confirm).map((c) => (
        <li key={c.id} className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-700' : 'text-muted-foreground'}`}>
          {c.ok ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          <span>{c.label}</span>
          <span className="sr-only">{c.ok ? '(met)' : '(not met)'}</span>
        </li>
      ))}
    </ul>
  );
}

/** Password field with a lock icon and a show/hide toggle. */
export function PasswordInput({ className, withIcon = true, ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      {withIcon && <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />}
      <Input {...props} type={shown ? 'text' : 'password'} className={cn(withIcon && 'pl-10', 'pr-11', className)} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
      >
        {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
