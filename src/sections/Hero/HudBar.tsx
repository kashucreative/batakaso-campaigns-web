import { useId } from 'react';

export interface HudBarProps {
  className?: string;
}

const TICKS = Array.from({ length: 21 }, (_, index) => 250 + index * 15);

/**
 * One bar of the HUD frame: a horizontal light bar with a soft glow, end brackets and fine
 * technical ticks. Purely decorative. White comes from `currentColor`; lime from the accent token.
 */
export function HudBar({ className }: HudBarProps) {
  const id = `hud${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const accent = 'var(--color-accent)';

  return (
    <svg
      className={className}
      viewBox="0 0 800 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={accent} stopOpacity="0.3" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-line`} gradientUnits="userSpaceOnUse" x1="110" y1="0" x2="690" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="0.3" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="0.5" stopColor={accent} stopOpacity="1" />
          <stop offset="0.7" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>

      <ellipse cx="400" cy="18" rx="250" ry="15" fill={`url(#${id}-glow)`} />

      <g vectorEffect="non-scaling-stroke" strokeWidth="1">
        {/* The light bar, with a brighter lime core */}
        <path d="M110 18H690" stroke={`url(#${id}-line)`} vectorEffect="non-scaling-stroke" />
        <path
          d="M345 18H455"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* End brackets and outriggers */}
        <g stroke="currentColor" strokeOpacity="0.34">
          <path d="M96 9H82V27H96" vectorEffect="non-scaling-stroke" />
          <path d="M704 9H718V27H704" vectorEffect="non-scaling-stroke" />
          <path d="M18 18H62" strokeOpacity="0.2" vectorEffect="non-scaling-stroke" />
          <path d="M738 18H782" strokeOpacity="0.2" vectorEffect="non-scaling-stroke" />
          <path d="M300 27H500" strokeOpacity="0.18" strokeDasharray="2 7" vectorEffect="non-scaling-stroke" />
        </g>

        {/* Tick scale */}
        <g stroke="currentColor" strokeOpacity="0.26">
          {TICKS.map((x, index) => (
            <path
              key={x}
              d={`M${x} ${index % 5 === 0 ? 7 : 10}V13`}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      </g>

      {/* Brand pixels at the ends of the outriggers */}
      <rect x="66" y="15.5" width="5" height="5" fill={accent} fillOpacity="0.8" />
      <rect x="729" y="15.5" width="5" height="5" fill={accent} fillOpacity="0.8" />
    </svg>
  );
}
