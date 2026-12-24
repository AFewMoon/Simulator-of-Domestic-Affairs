import type { GameState } from '../../engine/types';
import { eraOf } from './era';

export function emblemSVG(state?: GameState | null): string {
  const era = state ? eraOf(state) : null;
  const phase = era?.phase ?? 0;
  const progress = state ? Math.max(0, Math.min(1, state.turn / Math.max(1, state.maxTurns))) : 0;
  const C = 2 * Math.PI * 21.4;
  const ring = state ? `<circle cx="24" cy="24" r="21.4" fill="none" stroke="#e7c98f" stroke-width="2" stroke-dasharray="${(C * progress).toFixed(1)} ${C.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 24 24)" opacity=".9"/>` : '';
  const inner = phase === 0
    ? `<circle cx="24" cy="20" r="5" fill="none" stroke="#ecd9b3" stroke-width="1.5"/><circle cx="24" cy="20" r="2" fill="#ecd9b3"/><path d="M24 11v3M14.5 20h3M30.5 20h3M18 14l2 2M30 14l-2 2" stroke="#ecd9b3" stroke-width="1.4" stroke-linecap="round"/><path d="M12 32c3-2 5.2 2 8 0s5.2-2 8 0 5.2 2 8.2 0" fill="none" stroke="#d3b477" stroke-width="1.5" stroke-linecap="round"/>`
    : phase === 1
      ? `<circle cx="24" cy="21" r="6" fill="none" stroke="#ecd9b3" stroke-width="1.6"/><circle cx="24" cy="21" r="2.3" fill="#ecd9b3"/><path d="M24 12v3M24 27v3M15 21h3M30 21h3M17.6 14.6l2.1 2.1M28.3 25.3l2.1 2.1M30.4 14.6l-2.1 2.1M19.7 25.3l-2.1 2.1" stroke="#ecd9b3" stroke-width="1.5" stroke-linecap="round"/><path d="M12 34h24M15 37h18" stroke="#d3b477" stroke-width="1.4" stroke-linecap="round"/>`
      : phase === 2
        ? `<path d="M11 29 24 12l13 17" fill="none" stroke="#ecd9b3" stroke-width="1.7" stroke-linejoin="round"/><path d="M15 29v7M22 29v7M29 29v7M10 36h28" stroke="#ecd9b3" stroke-width="1.5" stroke-linecap="round"/><circle cx="24" cy="19" r="2.1" fill="#e7c98f"/><path d="M14 40c4-1.6 16-1.6 20 0" fill="none" stroke="#d3b477" stroke-width="1.4" stroke-linecap="round"/>`
        : phase === 3
          ? `<path d="M24 10l3 9 9 1.6-6.6 6 1.6 9L24 31l-7 4.6 1.6-9-6.6-6L21 19z" fill="none" stroke="#ecd9b3" stroke-width="1.5" stroke-linejoin="round"/><circle cx="24" cy="22" r="2.2" fill="#e7c98f"/><path d="M13 39c4-1.5 18-1.5 22 0" fill="none" stroke="#d3b477" stroke-width="1.4" stroke-linecap="round"/>`
          : `<circle cx="24" cy="20" r="7" fill="none" stroke="#ecd9b3" stroke-width="1.5"/><path d="M17 20h14M24 13c2.6 2 2.6 12 0 14M24 13c-2.6 2-2.6 12 0 14M12 38c4-2 8 2 12 0s8-2 12 0" fill="none" stroke="#ecd9b3" stroke-width="1.35" stroke-linecap="round"/>`;
  return `<svg class="emblem" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22.2" fill="#1d4a44" stroke="#d3b477" stroke-width="1.4"/>
    <circle cx="24" cy="24" r="18.8" fill="none" stroke="#d3b477" stroke-opacity=".5" stroke-width=".8" stroke-dasharray="1.2 2.4"/>
    ${inner}
    ${ring}
  </svg>`;
}