import React from 'react';
import { CalendarClock, Stethoscope, Video, MapPin, Lock, Pill } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { mrnDisplay } from '@/lib/formatId';
import { rxLines } from '@/lib/rxSlip';
import LastVisitBilling from '@/components/emr/LastVisitBilling';

// The complete record of one visit, read-only (the previous visit on the EMR page,
// or any visit opened from the patient file).
const SECTIONS = [
  ['chief_complaint', 'Chief Complaint'],
  ['history_chief_complaint', 'H/O Chief Complaint'],
  ['past_history', 'Past History'],
  ['allergies', 'Known Allergies / Reactions'],
  ['differential_diagnosis', 'Differential Diagnosis'],
  ['diagnosis', 'Diagnosis'],
  ['treatment', 'Treatment'],
  ['advise', 'Advise'],
];

const LIST_SECTIONS = [
  ['labs_tests', 'Labs / Tests'],
  ['services_offered', 'Services Offered'],
  ['procedures_performed', 'Procedures Performed'],
];

const Heading = ({ children }) => (
  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{children}</p>
);

export default function LastVisitDialog({ open, onOpenChange, lastVisit, title, footerAction }) {
  if (!lastVisit) return null;
  const { emr, appointment, invoice } = lastVisit;
  const restricted = emr._access === 'limited';
  const filled = SECTIONS.filter(([key]) => (emr[key] || '').trim());
  const lists = LIST_SECTIONS.filter(([key]) => (emr[key] || []).length);
  const lines = rxLines(emr.prescription);
  const visitDate = emr.visit_date || appointment?.date || '';
  const visitTime = appointment?.start_time || invoice?.visit_time || '';
  const visitType = appointment?.type || (invoice ? 'in_clinic' : '');
  const hasChart = filled.length > 0 || lists.length > 0 || lines.length > 0 || Boolean(emr.followup_date);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6 font-display">{title || `Last visit · ${visitDate}`}</DialogTitle>
          <DialogDescription className="break-words">
            {emr.patient_name || appointment?.patient_name}
            {emr.mrn || appointment?.mrn ? ` · MRN ${mrnDisplay(emr.mrn || appointment?.mrn)}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Stethoscope className="h-4 w-4 shrink-0" /> {emr.doctor_name || appointment?.doctor_name || '—'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4 shrink-0" /> {visitDate}{visitTime ? ` · ${visitTime}` : ''}
          </span>
          {visitType && (
            <span className="inline-flex items-center gap-1.5">
              {visitType === 'online' ? <Video className="h-4 w-4 shrink-0" /> : <MapPin className="h-4 w-4 shrink-0" />}
              {visitType === 'online' ? 'Online' : 'In-clinic'}
            </span>
          )}
        </div>

        {restricted && (
          <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            <Lock className="h-3 w-3" /> Clinical notes are restricted to the attending doctor
          </p>
        )}

        {hasChart ? (
          <div className="space-y-4">
            {filled.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filled.map(([key, label]) => (
                  <div key={key} className="min-w-0">
                    <Heading>{label}</Heading>
                    <p className="mt-0.5 whitespace-pre-line break-words text-sm text-foreground">{emr[key]}</p>
                  </div>
                ))}
              </div>
            )}

            {lists.map(([key, label]) => (
              <div key={key}>
                <Heading>{label}</Heading>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(emr[key] || []).map((item) => (
                    <span key={item} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">{item}</span>
                  ))}
                </div>
              </div>
            ))}

            {lines.length > 0 && (
              <div>
                <Heading><span className="inline-flex items-center gap-1"><Pill className="h-3 w-3" /> Prescription</span></Heading>
                <ol className="mt-1 list-decimal space-y-1 rounded-xl border border-border bg-card py-3 pl-9 pr-4 text-sm text-foreground">
                  {lines.map((line, i) => <li key={i} className="break-words">{line}</li>)}
                </ol>
              </div>
            )}

            {emr.followup_date && (
              <p className="text-sm text-muted-foreground">
                Follow-up advised: <span className="text-foreground">{emr.followup_date}</span>
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No clinical entries were recorded on that visit.</p>
        )}

        <LastVisitBilling invoice={invoice} />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {footerAction}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
