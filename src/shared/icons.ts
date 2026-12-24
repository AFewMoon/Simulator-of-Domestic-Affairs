/** 内容包可引用的内联 SVG 图标键。新增图标时在此登记，由 app/svg/icons.ts 提供图形。 */
export const ICON_NAMES = [
  'home', 'wheat', 'gear', 'book', 'scales', 'coin', 'flask', 'chart', 'users', 'heart',
  'shield', 'ballot', 'handshake', 'speech', 'landmark'
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export const isIconName = (name: string): name is IconName =>
  (ICON_NAMES as readonly string[]).includes(name);