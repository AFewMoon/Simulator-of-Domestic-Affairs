import { PORTRAIT_NAMES, PORTRAIT_URLS } from '../../content/packs/base/portraits';
import { esc } from './primitives';

const FALLBACK_COLORS: Record<string, [string, string, string]> = {
  farmLaborers: ['#d9c9a3', '#8a9a5b', '#6b4f2e'],
  peasants: ['#cfe0cf', '#4f7d5a', '#8a5a3c'],
  landlords: ['#e7d5bd', '#7b4a3a', '#5a3b2e'],
  workers: ['#cfdbe0', '#3e6a7a', '#2f4858'],
  pettyBourgeois: ['#e0e3c8', '#7a8b4a', '#7a5230'],
  intellectuals: ['#d8d7e8', '#585b8c', '#3d4266'],
  capitalists: ['#ead9b8', '#9a6b2f', '#4f3a22'],
  narrator: ['#d7e4df', '#27635c', '#c9a25b']
};

/** 无立绘或图片加载失败时的内联 SVG 角色剪影（原神式幻想服饰轮廓）。 */
function fallbackSVG(id: string): string {
  const [bg, cloth, accent] = FALLBACK_COLORS[id] ?? FALLBACK_COLORS.narrator;
  const head = `<circle cx="60" cy="52" r="21" fill="#f3d9c4"/><path d="M39 50c2-20 40-22 42 0-8-8-34-8-42 0z" fill="${accent}"/>`;
  let headgear = '';
  let body = `<path d="M26 138c2-36 16-52 34-52s32 16 34 52z" fill="${cloth}"/><path d="M60 86l-10 22 10 18 10-18z" fill="#f6f0e0"/>`;
  if (id === 'farmLaborers') headgear = `<ellipse cx="60" cy="34" rx="34" ry="9" fill="#c7a96b"/><path d="M42 34c4-15 32-15 36 0z" fill="#b89454"/>`;
  else if (id === 'peasants') headgear = `<path d="M38 42c4-18 40-18 44 0-8-4-36-4-44 0z" fill="#b65f4f"/><path d="M38 42c-5 8-4 18 1 24l5-3c-3-6-3-13-1-19z" fill="#b65f4f"/>`;
  else if (id === 'landlords') headgear = `<path d="M42 32h36v10H42z" fill="#4f3b2b"/><path d="M48 42h24v6H48z" fill="#4f3b2b"/><circle cx="60" cy="27" r="4" fill="#c9a25b"/>`;
  else if (id === 'workers') headgear = `<path d="M40 38c6-13 34-13 40 0z" fill="#3b5666"/><path d="M68 38h14c4 0 4 5 0 5H68z" fill="#3b5666"/>`;
  else if (id === 'pettyBourgeois') headgear = `<path d="M43 34c4-12 30-12 34 0v8H43z" fill="#6f5b3e"/><path d="M37 42h46v5H37z" fill="#6f5b3e"/>`;
  else if (id === 'intellectuals') headgear = `<circle cx="51" cy="52" r="7" fill="none" stroke="#3d4266" stroke-width="2"/><circle cx="69" cy="52" r="7" fill="none" stroke="#3d4266" stroke-width="2"/><path d="M58 52h4" stroke="#3d4266" stroke-width="2"/><path d="M42 38c4-14 32-14 36 0z" fill="#3d4266"/>`;
  else if (id === 'capitalists') headgear = `<path d="M46 25h28v15H46z" fill="#3c3024"/><path d="M34 40h52v6H34z" fill="#3c3024"/><path d="M46 33h28v3H46z" fill="#c9a25b"/>`;
  else if (id === 'narrator') headgear = `<path d="M38 48c2-22 42-24 44 0l-8 8c-6-12-22-14-30-4z" fill="#27635c"/><path d="M32 50c10 6 46 6 56 0" stroke="#c9a25b" stroke-width="3" fill="none"/>`;
  const prop = id === 'intellectuals'
    ? `<rect x="72" y="106" width="26" height="30" rx="2" fill="#f6f0e0" stroke="${accent}" stroke-width="2"/><path d="M78 114h14M78 120h14M78 126h9" stroke="${accent}" stroke-width="1.6"/>`
    : id === 'narrator'
      ? `<rect x="76" y="86" width="20" height="52" rx="6" fill="#f3e6c8" stroke="#c9a25b" stroke-width="2"/><path d="M82 98h8M82 106h8M82 114h8" stroke="#9b7c46" stroke-width="1.6"/>`
      : id === 'landlords' || id === 'capitalists'
        ? `<path d="M86 92v52" stroke="#c9a25b" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="88" r="5" fill="#c9a25b"/>`
        : '';
  return `<svg viewBox="0 0 120 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(PORTRAIT_NAMES[id] ?? id)} 剪影">
    <defs><linearGradient id="pg-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${cloth}" stop-opacity=".55"/></linearGradient></defs>
    <rect width="120" height="150" fill="url(#pg-${id})"/>
    <circle cx="60" cy="70" r="46" fill="#fff" opacity=".16"/>
    ${body}${head}${headgear}${prop}
    <path d="M8 142c22-9 82-9 104 0" stroke="#c9a25b" stroke-opacity=".55" stroke-width="2" fill="none"/>
  </svg>`;
}

export interface PortraitOptions {
  size?: 'sm' | 'md' | 'lg' | 'card' | 'mini';
  color?: string;
  showName?: boolean;
}

/** 立绘卡片：远程 WebP 加载失败时 .portrait-frame 加 missing 类显示内联剪影。 */
export function portraitHTML(id: string, opts: PortraitOptions = {}): string {
  const url = PORTRAIT_URLS[id] ?? '';
  const name = PORTRAIT_NAMES[id] ?? id;
  const size = opts.size ?? 'md';
  const style = opts.color ? ` style="--portrait-accent:${esc(opts.color)}"` : '';
  const img = url
    ? `<img class="portrait-img" src="${esc(url)}" alt="${esc(name)}立绘" loading="lazy" decoding="async" onerror="this.closest('.portrait-frame').classList.add('missing');this.remove();">`
    : '';
  const plate = opts.showName ? `<figcaption class="portrait-plate">${esc(name)}</figcaption>` : '';
  return `<figure class="portrait-frame portrait-${size}${url ? '' : ' missing'}"${style}>${fallbackSVG(id)}${img}${plate}</figure>`;
}