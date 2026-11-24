import React from 'react';
import { MapPin, Video } from 'lucide-react';
import { cn } from '@/lib/utils';

export const APPOINTMENT_STATUS = {
  booked: { label: 'Booked', cls: 'bg-amber-100 text-amber-800' },
  checked_in: { label: 'Checked in', cls: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'Completed', cls: 'bg-sky-100 text-sky-800' },
  no_show: { label: 'No-show', cls: 'bg-zinc-200 text-zinc-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-100 text-rose-800' },
};
export const STATUS_ORDER = ['booked', 'checked_in', 'completed', 'no_show', 'cancelled'];

export function StatusBadge({ status, className }) {
  const st = APPOINTMENT_STATUS[status] || APPOINTMENT_STATUS.booked;
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', st.cls, className)}>{st.label}</span>;
}

export function TypeBadge({ type, className }) {
  const online = type === 'online';
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', online ? 'bg-violet-100 text-violet-700' : 'bg-sky-50 text-sky-700', className)}>
      {online ? <Video className="h-3.5 w-3.5" aria-hidden="true" /> : <MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
      {online ? 'Online' : 'In-clinic'}
    </span>
  );
}
