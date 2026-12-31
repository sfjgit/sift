// File: CountCells.tsx
// Path: src/features/workspace/CountCells.tsx
//
// Every count in the SPOC roster opens its OWN detail pop-up instead of falling through to the
// SPOC page (user, 28 Dec: "every number needs a dedicated dialog, don't redirect to SPOCs").
// Each cell is a self-contained button that owns its dialog — the DataTable's row-click guard
// already skips <button>, so clicking a count never navigates the row.

'use client';

import { createContext, use, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { GraduationCap, Briefcase, Megaphone } from 'lucide-react';
import { ClientProgrammesDialog } from '@/features/programmes/Programmes';
import { ClientCampaignsDialog } from '@/features/clients/popups/ClientPopups';
import { MessageLogDialog } from '@/features/campaigns/MessageLog';
import { WhatsAppContactDialog } from '@/features/whatsapp/WhatsAppContactDialog';

const BTN =
  'inline-flex items-center gap-1 rounded px-1 text-[13px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const DASH = <span className="text-muted-foreground">—</span>;

/** keeps a portaled dialog's own clicks from bubbling back into the table row */
function Fence({ children }: { children: ReactNode }) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <span onClick={stop} onDoubleClick={stop} onContextMenu={stop} onKeyDown={stop}>
      {children}
    </span>
  );
}

/** the dashboard opens its Client & SPOC history here; a screen without one links to the SPOC's page */
export const OpenHistory = createContext<
  ((h: { clientId: string; clientName: string; spocId: string }) => void) | null
>(null);

/** SPOC name → Client & SPOC history (CASPA). Ctrl / middle click still opens the SPOC's page. */
export function SpocName({
  spocId,
  clientId,
  clientName,
  children,
}: {
  spocId: string;
  clientId: string;
  clientName: string;
  children: string;
}) {
  const open = use(OpenHistory);
  return (
    <Link
      href={`/spocs/${spocId}`}
      data-no-row-click
      className="hover:text-primary hover:underline"
      title={open ? 'Open the Client & SPOC history' : undefined}
      onClick={e => {
        if (!open || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        open({ clientId, clientName, spocId });
      }}
    >
      {children}
    </Link>
  );
}

/** Skilling programmes / Placement executions on file for the client → the programmes pop-up */
export function ProgrammeCount({
  clientId,
  clientName,
  kind,
  count,
}: {
  clientId: string;
  clientName: string;
  kind: 'skilling' | 'placement';
  count: number;
}) {
  const [open, setOpen] = useState(false);
  if (!count) return DASH;
  const Icon = kind === 'skilling' ? GraduationCap : Briefcase;
  return (
    <>
      <button type="button" className={BTN} onClick={() => setOpen(true)}>
        <Icon className="size-3.5" /> {count}
      </button>
      {open && (
        <Fence>
          <ClientProgrammesDialog
            clientId={clientId}
            name={clientName}
            initial={kind}
            onClose={() => setOpen(false)}
          />
        </Fence>
      )}
    </>
  );
}

/** Every campaign that reached a SPOC of this client → the client-campaigns pop-up */
export function ClientCampaignsCount({
  clientId,
  clientName,
  count,
}: {
  clientId: string;
  clientName: string;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  if (!count) return DASH;
  return (
    <>
      <button type="button" className={BTN} onClick={() => setOpen(true)}>
        <Megaphone className="size-3.5" /> {count}
      </button>
      {open && (
        <Fence>
          <ClientCampaignsDialog
            client={{ id: clientId, name: clientName }}
            reach="sent"
            onClose={() => setOpen(false)}
          />
        </Fence>
      )}
    </>
  );
}

/** Email-history count → this SPOC's message log, opened on the e-mail tab */
export function MailHistoryButton({
  spocId,
  spocName,
  children,
}: {
  spocId: string;
  spocName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={BTN} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <Fence>
          <MessageLogDialog
            spocId={spocId}
            spocName={spocName}
            initialTab="EMAIL"
            onClose={() => setOpen(false)}
          />
        </Fence>
      )}
    </>
  );
}

/** WhatsApp count → this SPOC's WhatsApp contact pop-up */
export function WaHistoryButton({
  spocId,
  spocName,
  who,
  children,
}: {
  spocId: string;
  spocName: string;
  who?: { designation?: string | null; client?: string | null; phone?: string | null };
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={BTN} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <Fence>
          <WhatsAppContactDialog
            spocId={spocId}
            name={spocName}
            designation={who?.designation}
            client={who?.client}
            phone={who?.phone}
            onClose={() => setOpen(false)}
          />
        </Fence>
      )}
    </>
  );
}
