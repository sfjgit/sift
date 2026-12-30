// File: BulkBar.tsx
// Path: src/features/workspace/BulkBar.tsx
//
// WHAT YOU CAN DO WITH THE ROWS YOU TICKED (16 Dec 2026).
//
// Appears only when something is ticked, and says plainly how many and across how many pages —
// because the selection survives paging, and a bar that says "12 selected" when you only see
// three of them on screen is how people send the wrong campaign to the wrong list.
//
// "New campaign for these" opens 📣 Create Campaign over the dashboard with the ticked rows selected
// (30 Dec 2026), as CASPA does; closing it leaves the selection as it was.

'use client';

import { useState } from 'react';
import { Download, Megaphone, UserCog, X, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { WhatsAppSendDialog } from '@/features/whatsapp/WhatsAppSendDialog';
import { spocsApi } from '@/lib/api/endpoints';
import { Button } from '@/components/ui/button';
import { AssignDialog } from '@/features/spocs/AssignDialog';
import { LeadBulkButtons } from '@/features/spocs/LeadMark';
import { fmtNumber } from '@/lib/format';
import type { BasketRow } from '@/lib/nav/context';
import type { Spoc } from '@/types/crm';

export function BulkBar({
  rows,
  onPage,
  total,
  canAssign,
  canCampaign,
  canEdit,
  canExport,
  onClear,
  onDone,
  onCampaign,
}: {
  /** everything ticked, across every page visited */
  rows: BasketRow[];
  /** how many of them are on the page in front of you */
  onPage: number;
  /** rows in the current slice, for the "of N" context */
  total: number;
  canAssign: boolean;
  canCampaign: boolean;
  canEdit: boolean;
  canExport: boolean;
  onClear: () => void;
  onDone: () => void;
  /** 📣 Create Campaign on the ticked rows */
  onCampaign: (spocIds: string[]) => void;
}) {
  const [assigning, setAssigning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [whatsapping, setWhatsapping] = useState(false);
  const ids = rows.map(r => r.id);
  if (!ids.length) return null;

  const offPage = ids.length - onPage;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
        <span className="text-sm font-medium">
          {fmtNumber(ids.length)} selected
          <span className="ml-1.5 font-normal text-muted-foreground">
            of {fmtNumber(total)} in this slice
            {offPage > 0 && ` · ${fmtNumber(offPage)} from other pages`}
          </span>
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canEdit && <LeadBulkButtons spocIds={ids} onDone={onDone} />}
          {canAssign && (
            <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
              <UserCog /> Reassign
            </Button>
          )}
          {canExport && (
            <Button
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  await spocsApi.exportSelected(ids);
                  toast.success(`Exported ${fmtNumber(ids.length)} SPOCs`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : 'Export failed');
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download /> {exporting ? 'Exporting…' : 'Export selected'}
            </Button>
          )}
          {canEdit && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setWhatsapping(true)}
              title="Send an approved WhatsApp message to everyone ticked"
            >
              <MessageCircle /> WhatsApp selected
            </Button>
          )}
          {canCampaign && (
            <Button size="sm" onClick={() => onCampaign(ids)}>
              <Megaphone /> New campaign for these
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClear}>
            <X /> Clear
          </Button>
        </div>
      </div>

      {whatsapping && <WhatsAppSendDialog spocIds={ids} onClose={() => setWhatsapping(false)} />}
      {assigning && (
        <AssignDialog
          // the basket keeps exactly the fields this dialog reads, so rows from pages you have
          // left still carry their names
          spocs={rows as unknown as Pick<Spoc, 'id' | 'firstName' | 'lastName' | 'handler'>[]}
          open={assigning}
          onOpenChange={setAssigning}
          onDone={onDone}
        />
      )}
    </>
  );
}
