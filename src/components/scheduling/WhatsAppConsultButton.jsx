import React from 'react';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildConsultationMessage, waLink, normalizePhone } from '@/lib/whatsappMessage';
import { cn } from '@/lib/utils';

// Click-to-chat link that opens WhatsApp with the patient to conduct an online consultation.
export default function WhatsAppConsultButton({ appointment, patient, doctor, facility, size = 'sm', className, label = 'Consult on WhatsApp' }) {
  const mobile = patient?.mobile || '';
  const disabled = normalizePhone(mobile).length < 8;
  if (disabled) {
    return (
      <Button variant="default" size={size} disabled title="No valid mobile number on file" className={cn('h-9 gap-1.5', className)}>
        <MessageCircle className="h-4 w-4" /> {label}
      </Button>
    );
  }
  const link = waLink(mobile, buildConsultationMessage({ appointment, doctor, facility }));
  return (
    <Button asChild variant="default" size={size} className={cn('h-9 gap-1.5', className)}>
      <a href={link} target="_blank" rel="noreferrer">
        <MessageCircle className="h-4 w-4" /> {label}
      </a>
    </Button>
  );
}
