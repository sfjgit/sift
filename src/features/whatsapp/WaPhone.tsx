'use client';
// A WhatsApp message drawn the way it lands on the contact's phone: picture, text with WhatsApp's
// own *bold* _italic_ ~strike~, links, the {{1}} name / {{2}} designation / {{3}} organisation
// slots (filled for one contact, marked for many), footer, time + ticks, then the buttons.
// Buttons come from the template or, for older sends, from "[Button: Label | url]" lines.

import React from 'react';
import { CheckCheck, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WaWho {
  name?: string | null;
  designation?: string | null;
  client?: string | null;
}

export interface WaButton {
  label: string;
  url: string | null;
}

const BUTTON_LINE = /^\s*\[Button:\s*([^|\]]+?)\s*(?:\|\s*([^\]]+?)\s*)?\]\s*$/i;

/** the text without its "[Button: …]" lines, and the buttons they named */
export function splitButtons(
  body: string,
  fromTemplate?: unknown
): { text: string; buttons: WaButton[] } {
  const buttons: WaButton[] = [];
  const keep: string[] = [];
  for (const line of body.split('\n')) {
    const m = line.match(BUTTON_LINE);
    if (m) buttons.push({ label: m[1]!.trim(), url: m[2]?.trim() || null });
    else keep.push(line);
  }
  if (Array.isArray(fromTemplate))
    for (const b of fromTemplate as { text?: string; title?: string; url?: string }[]) {
      const label = b.text ?? b.title;
      if (label && !buttons.some(x => x.label === label))
        buttons.push({ label, url: b.url ?? null });
    }
  return { text: keep.join('\n').replace(/\n+$/, ''), buttons };
}

const SLOT_NAME: Record<string, keyof WaWho> = { '1': 'name', '2': 'designation', '3': 'client' };
const SLOT_LABEL: Record<string, string> = { '1': 'Name', '2': 'Designation', '3': 'Organisation' };

// one pass over a line: slots, links, then WhatsApp's markers
const TOKEN = /(\{\{\s*[123]\s*\}\})|(https?:\/\/[^\s]+)|(\*[^*\n]+\*)|(_[^_\n]+_)|(~[^~\n]+~)/g;

function Line({ text, who }: { text: string; who?: WaWho | undefined }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const [tok, slot, url, bold, ital, strike] = m;
    if (slot) {
      const n = slot.replace(/\D/g, '');
      const v = who?.[SLOT_NAME[n]!];
      out.push(
        <mark
          key={k++}
          title={v ? `${SLOT_LABEL[n]} - filled in for this contact` : `Filled in for each person`}
          className={cn(
            'rounded px-0.5 text-inherit',
            v
              ? 'bg-emerald-100/80 dark:bg-emerald-900/40'
              : 'bg-amber-100 italic dark:bg-amber-900/40'
          )}
        >
          {v || SLOT_LABEL[n]}
        </mark>
      );
    } else if (url) {
      const clean = url.replace(/[).,]+$/, '');
      out.push(
        <a
          key={k++}
          href={clean}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-sky-700 hover:underline dark:text-sky-400"
        >
          {clean}
        </a>,
        url.slice(clean.length)
      );
    } else if (bold)
      out.push(
        <b key={k++}>
          <Line text={bold.slice(1, -1)} who={who} />
        </b>
      );
    else if (ital)
      out.push(
        <i key={k++}>
          <Line text={ital.slice(1, -1)} who={who} />
        </i>
      );
    else if (strike)
      out.push(
        <s key={k++}>
          <Line text={strike.slice(1, -1)} who={who} />
        </s>
      );
    else out.push(tok);
    last = m.index! + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function WaText({ text, who }: { text: string; who?: WaWho | undefined }) {
  return (
    <div className="text-[13.5px] leading-[1.45] break-words whitespace-pre-wrap">
      {text.split('\n').map((l, i) => (
        <React.Fragment key={i}>
          {i > 0 && '\n'}
          <Line text={l} who={who} />
        </React.Fragment>
      ))}
    </div>
  );
}

/** the phone: a slim chat header, the bubble, the buttons */
export function WaPhone({
  body,
  imageUrl,
  headerType,
  footer,
  buttons,
  who,
  time,
  read,
  className,
}: {
  body: string;
  imageUrl?: string | null;
  headerType?: string | null;
  footer?: string | null;
  buttons?: unknown;
  who?: WaWho | undefined;
  time?: string | null;
  /** blue ticks: the contact opened it */
  read?: boolean;
  className?: string;
}) {
  const { text, buttons: btns } = splitButtons(body, buttons);
  const showImage = !!imageUrl && headerType !== 'text';
  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border bg-[#efeae2] shadow-sm dark:bg-[#0b141a]',
        className
      )}
    >
      <div className="flex shrink-0 items-center gap-2 bg-[#075e54] px-3 py-2 text-white">
        <span className="grid size-7 place-items-center rounded-full bg-white text-[10px] font-bold text-[#075e54]">
          SFJ
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[13px] font-semibold">SFJ Business Solutions</span>
          <span className="block text-[10px] text-white/75">Business account</span>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        <div className="relative max-w-[300px] rounded-lg rounded-tl-none bg-white p-1.5 shadow-sm dark:bg-[#202c33] dark:text-[#e9edef]">
          {showImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl!}
              alt=""
              loading="lazy"
              className="mb-1.5 w-full rounded-md bg-muted object-contain"
              // some header pictures imported from the WhatsApp app no longer exist there
              onError={e => (e.currentTarget.style.display = 'none')}
            />
          )}
          <div className="px-1">
            <WaText text={text} who={who} />
            {footer && <p className="mt-1 text-[11.5px] text-muted-foreground">{footer}</p>}
            <p className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-muted-foreground">
              {time ?? 'now'}
              {read !== undefined && (
                <CheckCheck
                  className={cn('size-3.5', read ? 'text-sky-500' : 'text-muted-foreground')}
                />
              )}
            </p>
          </div>
        </div>
        {btns.map((b, i) => (
          <a
            key={i}
            href={b.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'mt-1 flex max-w-[300px] items-center justify-center gap-1.5 rounded-lg bg-white py-1.5 text-[13px] font-medium text-sky-700 shadow-sm dark:bg-[#202c33] dark:text-sky-400',
              b.url ? 'hover:bg-sky-50 dark:hover:bg-[#2a3942]' : 'pointer-events-none'
            )}
            title={b.url ?? undefined}
          >
            <ExternalLink className="size-3.5" /> {b.label}
          </a>
        ))}
      </div>
    </div>
  );
}

/** "B2B · KaaS" - the BU the message is for and its service line (never mixed) */
const SL: Record<string, string> = {
  csr: 'CSR',
  kaas: 'KaaS',
  taas: 'TaaS',
  oem: 'OEM',
  all: 'All lines',
};
export function buSl(bu?: string | null, sl?: string | null) {
  const b = !bu ? null : bu.toUpperCase() === 'ALL' ? 'All BUs' : bu.toUpperCase();
  const s = !sl ? null : (SL[sl.toLowerCase()] ?? sl);
  return [b, s].filter(Boolean).join(' · ');
}
