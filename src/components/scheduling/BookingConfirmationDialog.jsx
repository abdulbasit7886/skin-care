import React, { useState } from 'react';
import { MessageCircle, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { buildConfirmationMessage, waLink, normalizePhone } from '@/lib/whatsappMessage';

export default function BookingConfirmationDialog({ appointment, doctor, patient, facility, open, onOpenChange }) {
  const [copied, setCopied] = useState(false);
  if (!appointment) return null;

  const message = buildConfirmationMessage({ appointment, doctor, facility });
  const mobile = patient?.mobile || '';
  const link = waLink(mobile, message);
  const validPhone = normalizePhone(mobile).length >= 8;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) { /* clipboard unavailable */ }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <MessageCircle className="h-5 w-5 text-primary" /> Appointment booked
          </DialogTitle>
          <DialogDescription>
            Share this confirmation with {appointment.patient_name} on WhatsApp to reduce no-shows.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="booking-message">Message</Label>
          <Textarea id="booking-message" readOnly value={message} rows={10} className="resize-none text-sm leading-relaxed" />
          {!validPhone && (
            <p className="text-xs text-amber-700">The patient's mobile number is missing or invalid — copy the message instead.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button variant="outline" onClick={copy} className="gap-1.5">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy message'}
          </Button>
          {validPhone ? (
            <Button asChild className="w-full gap-1.5 sm:w-auto">
              <a href={link} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Send on WhatsApp</a>
            </Button>
          ) : (
            <Button disabled className="gap-1.5"><MessageCircle className="h-4 w-4" /> Send on WhatsApp</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
