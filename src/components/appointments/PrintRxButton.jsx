import React from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { printRxSlip, rxFromVisit } from '@/lib/rxSlip';
import { cn } from '@/lib/utils';

// A visit has something to print when a prescription or advised tests exist.
export const hasRxToPrint = (emr) =>
  !!(emr?.prescription || '').trim() || (Array.isArray(emr?.labs_tests) && emr.labs_tests.length > 0);

// Opens the A4 prescription slip; returns false when the pop-up was blocked.
export const printVisitRx = ({ appointment, emr, doctor, facility }) =>
  printRxSlip(rxFromVisit({ appointment, emr, doctor, facility }));

// Prints the prescription / tests advised on this visit. Hidden until there is something to print.
export default function PrintRxButton({ appointment, emr, doctor, facility, size = 'sm', variant = 'outline', className, label = 'Print Rx' }) {
  const { toast } = useToast();
  if (!hasRxToPrint(emr)) return null;
  const print = () => {
    if (!printVisitRx({ appointment, emr, doctor, facility })) {
      toast({ title: 'Allow pop-ups to print', description: 'Your browser blocked the print window.', variant: 'destructive' });
    }
  };
  return (
    <Button size={size} variant={variant} className={cn('h-9 gap-1.5', className)} onClick={print}>
      <Printer className="h-4 w-4" /> {label}
    </Button>
  );
}
