import type { CSSProperties } from 'react';

/** Inline style object that also accepts CSS custom properties. */
export type CSSVariables = CSSProperties & Record<`--${string}`, string | number>;
