// File: WhatsAppIcon.tsx
// Path: src/components/icons/WhatsAppIcon.tsx
//
// The WhatsApp channel mark, drawn in the same stroke style as our lucide icons (lucide has none):
// a round speech bubble with its tail bottom-left and a handset inside. Takes size/colour like a
// lucide icon — inside a Button it is sized by the button's [&_svg] rules.

import type { SVGProps } from 'react';

export function WhatsAppIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      {...props}
    >
      <path d="M3.5 20.5l1.3-4.1A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 8.6c0 3.3 3.1 6.4 6.4 6.4l1.1-1.6-2-1-1 .9c-1-.5-2.2-1.7-2.7-2.7l.9-1-1-2z" />
    </svg>
  );
}
