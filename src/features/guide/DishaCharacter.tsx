// File: DishaCharacter.tsx
// Path: src/features/guide/DishaCharacter.tsx
//
// Disha ("direction") — the guide's own character (25 Nov 2026): a round companion with a compass-needle
// antenna. Pure SVG + CSS, no images. Moods: idle (floats, blinks), talking (mouth moves, glow pulses),
// thinking (dots), happy (eyes smile). Motion stops for people who ask for reduced motion.

'use client';

import { useId } from 'react';
import { cn } from '@/lib/utils';

export type DishaMood = 'idle' | 'talking' | 'thinking' | 'happy';

const CSS = `
.disha { overflow: visible; }
.disha .d-body { animation: d-float 3.6s ease-in-out infinite; transform-origin: 50% 60%; }
.disha .d-eye { animation: d-blink 5.2s infinite; transform-origin: center; transform-box: fill-box; }
.disha .d-needle { animation: d-wobble 4s ease-in-out infinite; transform-origin: 50px 22px; }
.disha .d-glow { opacity: .35; }
.disha.talking .d-mouth { animation: d-talk .28s ease-in-out infinite alternate; transform-origin: center; transform-box: fill-box; }
.disha.talking .d-glow { animation: d-pulse 1s ease-in-out infinite; }
.disha.thinking .d-dot { animation: d-dots 1.2s ease-in-out infinite; }
.disha.thinking .d-dot:nth-child(2) { animation-delay: .2s; }
.disha.thinking .d-dot:nth-child(3) { animation-delay: .4s; }
@keyframes d-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
@keyframes d-blink { 0%,92%,100% { transform: scaleY(1) } 95% { transform: scaleY(.1) } }
@keyframes d-wobble { 0%,100% { transform: rotate(-8deg) } 50% { transform: rotate(10deg) } }
@keyframes d-talk { from { transform: scaleY(.35) } to { transform: scaleY(1.15) } }
@keyframes d-pulse { 0%,100% { opacity: .3 } 50% { opacity: .75 } }
@keyframes d-dots { 0%,100% { opacity: .25; transform: translateY(0) } 50% { opacity: 1; transform: translateY(-2px) } }
@media (prefers-reduced-motion: reduce) { .disha * { animation: none !important; } }
`;

export function DishaCharacter({
  mood = 'idle',
  size = 56,
  className,
}: {
  mood?: DishaMood;
  size?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const happy = mood === 'happy';
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn('disha', mood, className)}
      role="img"
      aria-label="Disha, your guide"
    >
      <style>{CSS}</style>
      <defs>
        <radialGradient id={`b${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#a5b4fc" />
          <stop offset="45%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </radialGradient>
        <radialGradient id={`g${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`n${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="50%" stopColor="#f43f5e" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
      </defs>
      <circle className="d-glow" cx="50" cy="58" r="46" fill={`url(#g${id})`} />
      <g className="d-body">
        {/* compass-needle antenna */}
        <g className="d-needle">
          <line
            x1="50"
            y1="30"
            x2="50"
            y2="22"
            stroke="#4338ca"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M50 6 L55 18 L50 22 L45 18 Z"
            fill={`url(#n${id})`}
            stroke="#4338ca"
            strokeWidth="1.2"
          />
        </g>
        {/* body */}
        <ellipse cx="50" cy="60" rx="33" ry="31" fill={`url(#b${id})`} />
        <ellipse cx="38" cy="45" rx="11" ry="7" fill="white" opacity="0.28" />
        {/* face plate */}
        <ellipse cx="50" cy="62" rx="24" ry="19" fill="#eef2ff" opacity="0.96" />
        {/* eyes */}
        {happy ? (
          <>
            <path
              d="M38 59 q4 -5 8 0"
              stroke="#1e1b4b"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M54 59 q4 -5 8 0"
              stroke="#1e1b4b"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <g className="d-eye">
              <ellipse cx="42" cy="59" rx="4.2" ry="5.2" fill="#1e1b4b" />
              <circle cx="43.5" cy="57" r="1.5" fill="white" />
            </g>
            <g className="d-eye">
              <ellipse cx="58" cy="59" rx="4.2" ry="5.2" fill="#1e1b4b" />
              <circle cx="59.5" cy="57" r="1.5" fill="white" />
            </g>
          </>
        )}
        {/* cheeks */}
        <ellipse cx="35" cy="67" rx="3.6" ry="2.2" fill="#fb7185" opacity="0.55" />
        <ellipse cx="65" cy="67" rx="3.6" ry="2.2" fill="#fb7185" opacity="0.55" />
        {/* mouth */}
        {mood === 'talking' ? (
          <ellipse className="d-mouth" cx="50" cy="70.5" rx="4" ry="3" fill="#be123c" />
        ) : (
          <path
            d="M45 69 q5 5 10 0"
            stroke="#be123c"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
        )}
        {/* little arms */}
        <ellipse cx="18" cy="66" rx="5" ry="8" fill="#6366f1" transform="rotate(20 18 66)" />
        <ellipse cx="82" cy="66" rx="5" ry="8" fill="#0ea5e9" transform="rotate(-20 82 66)" />
      </g>
      {mood === 'thinking' && (
        <g>
          <circle className="d-dot" cx="76" cy="26" r="3" fill="#6366f1" />
          <circle className="d-dot" cx="85" cy="20" r="3.5" fill="#6366f1" />
          <circle className="d-dot" cx="94" cy="13" r="4" fill="#6366f1" />
        </g>
      )}
    </svg>
  );
}
