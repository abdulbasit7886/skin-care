import React from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { buildRxSlip, printRxSlip } from '@/lib/rxSlip';

// Preview of the Rx slip. The dialog itself scrolls (one scrollbar); the slip's
// inline padding is tightened on phones so it fits the screen.
export default function RxViewDialog({ open, onOpenChange, rx }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">Prescription</DialogTitle>
          <DialogDescription>Preview of the slip that will be printed on A4.</DialogDescription>
        </DialogHeader>
        <div
          className="overflow-hidden rounded-xl border border-border bg-white [&>div]:!px-5 [&>div]:!py-6 sm:[&>div]:!px-9 sm:[&>div]:!py-8"
          dangerouslySetInnerHTML={{ __html: buildRxSlip(rx) }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={() => printRxSlip(rx)} className="gap-2">
            <Printer className="h-4 w-4" /> Print Rx
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
