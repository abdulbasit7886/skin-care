import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';

// Confirms and cancels an appointment. The appointment stays on the lists, marked cancelled.
export default function CancelAppointmentDialog({ appointment, onOpenChange, onCancelled }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!appointment) return;
    setBusy(true);
    try {
      const updated = await api.entities.Appointment.update(appointment.id, { status: 'cancelled' });
      onCancelled?.(updated);
      toast({ title: 'Appointment cancelled', description: 'It stays on the list, marked as cancelled.' });
      onOpenChange(false);
    } catch (e) {
      toast({ title: 'Could not cancel appointment', description: e?.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={!!appointment} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialogContent className="w-[95vw] max-w-md rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this appointment?</AlertDialogTitle>
          <AlertDialogDescription>
            {appointment
              ? `${appointment.patient_name} with ${appointment.doctor_name || 'the doctor'} at ${appointment.start_time}${appointment.date ? ` on ${appointment.date}` : ''}. It stays on the list marked as cancelled.`
              : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <AlertDialogCancel disabled={busy} className="mt-0">Keep appointment</AlertDialogCancel>
          <Button variant="destructive" onClick={confirm} disabled={busy} className="gap-2">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Cancel appointment
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
