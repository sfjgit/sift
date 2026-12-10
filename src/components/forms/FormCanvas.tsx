// File: FormCanvas.tsx
// Path: src/components/forms/FormCanvas.tsx
//
// The shape a form should be when somebody has to sit and fill it in (10 Dec 2026).
//
// Three things were wrong with filling anything in here, and they compound:
//   • the controls are 32px tall with 14px text — fine to READ a dense table, tiring to TYPE in;
//   • a form stretched to the full width of a wide screen, so a row of fields ran a very long
//     way across and your eye had to travel back for every one of them;
//   • label, hint and value were all close to the same size, so nothing led the eye.
//
// So: a centred column with a cap on how wide it gets, and bigger controls and type inside it.
// On a narrow screen the cap does nothing and the form takes the width it has — that is the
// right answer there, and the cap is only ever a maximum.
//
// The sizing is scoped with descendant selectors on purpose. Making the base Input bigger would
// change every dense table and toolbar in the app, which is the opposite of what is wanted.

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** how far a line of fields is allowed to run before it is tiring to read back */
const WIDTH = {
  /** one column of fields — dialogs, a single record */
  comfortable: 'max-w-[680px]',
  /** two columns of fields side by side */
  wide: 'max-w-[880px]',
} as const;

export function FormCanvas({
  children,
  width = 'comfortable',
  className,
}: {
  children: ReactNode;
  width?: keyof typeof WIDTH;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'form-canvas mx-auto w-full',
        WIDTH[width],
        // controls you can comfortably hit and read
        '[&_input:not([type=checkbox]):not([type=radio])]:h-11',
        '[&_input:not([type=checkbox]):not([type=radio])]:px-3',
        '[&_input:not([type=checkbox]):not([type=radio])]:md:text-[15px]',
        '[&_textarea]:px-3 [&_textarea]:py-2.5 [&_textarea]:md:text-[15px]',
        // the pickers are buttons, not inputs — they have to match or the rows look broken
        '[&_button[role=combobox]]:h-11 [&_button[role=combobox]]:px-3',
        '[&_button[role=combobox]]:md:text-[15px]',
        '[&_[data-slot=multicombobox]]:min-h-11 [&_[data-slot=multicombobox]]:px-2',
        '[&_[data-slot=multicombobox]]:md:text-[15px]',
        // a label should lead the eye, a hint should not compete with the value
        '[&_label]:text-[14px] [&_label]:font-medium',
        '[&_.form-canvas-hint]:text-[12.5px]',
        className
      )}
    >
      {children}
    </div>
  );
}

/** a heading inside a form, for when one form holds more than one topic */
export function FormHeading({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mt-2 mb-1 border-b pb-1.5">
      <h4 className="text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
        {children}
      </h4>
      {hint && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
