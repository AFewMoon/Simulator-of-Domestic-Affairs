import type { IconName } from '../../shared/icons';

const ICONS: Record<IconName, string> = {
  home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9h11v-9"/><path d="M10 19v-5h4v5"/>',
  wheat: '<path d="M12 21V8"/><path d="M12 10c-2.8 0-4.5-1.6-4.5-4 2.8 0 4.5 1.6 4.5 4Zm0 0c2.8 0 4.5-1.6 4.5-4-2.8 0-4.5 1.6-4.5 4Z"/><path d="M12 15c-2.8 0-4.5-1.6-4.5-4 2.8 0 4.5 1.6 4.5 4Zm0 0c2.8 0 4.5-1.6 4.5-4-2.8 0-4.5 1.6-4.5 4Z"/><path d="M12 6c-1.8-1.5-2.2-3.3-1.4-4.6 1.7.9 2.4 2.6 1.4 4.6Z"/>',
  gear: '<circle cx="12" cy="12" r="6.2"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  book: '<path d="M12 6.5C10 4.8 7.5 4.5 4 5v13c3.5-.5 6 0 8 1.5 2-1.5 4.5-2 8-1.5V5c-3.5-.5-6-.2-8 1.5Z"/><path d="M12 6.5v13"/>',
  scales: '<path d="M12 4v16M7 20h10M5 8h14"/><path d="M5 8 2.5 13a3 3 0 0 0 5 0L5 8ZM19 8l-2.5 5a3 3 0 0 0 5 0L19 8Z"/><circle cx="12" cy="5" r="1"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9 8.5l3 4 3-4M9 12h6M9 15h6M12 12v4.5"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="m7 15 4-4 3 2 5-6"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.4-3.2 2.4-5 5.5-5s5.1 1.8 5.5 5"/><circle cx="17" cy="9" r="2.3"/><path d="M16 14c2.7-.3 4.3 1.2 4.7 4"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-9.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 3.1C19.5 15.6 12 20 12 20Z"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.3 2.8 7.6 7 9.5 4.2-1.9 7-5.2 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  ballot: '<path d="M4 11h16v9H4z"/><path d="M8 11V6h8v5"/><path d="m10.2 8.5 1.2 1.2 2.4-2.4"/>',
  handshake: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.9-3.9a2 2 0 0 0-2.8 0l-1.7 1.7a1 1 0 0 1-1.4 0l-1.6-1.6a2 2 0 0 0-2.8 0L3 12"/><path d="m21 12-3-3"/><path d="m3 12 4.5-4.5"/><path d="M7.5 7.5 10 5l4 4"/>',
  speech: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12.5h5"/>',
  landmark: '<path d="M3 21h18M5 10h14M4 10 12 4l8 6M6 10v11M10 10v11M14 10v11M18 10v11"/>'
};

export function iconSVG(name: string, cls = ''): string {
  const body = ICONS[name as IconName] ?? ICONS.book;
  return `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}