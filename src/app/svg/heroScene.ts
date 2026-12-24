import type { GameState } from '../../engine/types';
import { eraOf } from './era';

export function heroSceneSVG(state?: GameState | null): string {
  const era = state ? eraOf(state) : null;
  const p = era?.palettes ?? {
    skyTop: '#cfe0d6', skyBottom: '#f2eddc', hillFar: '#bfd3c5', hillNear: '#a4bea9',
    water: '#9dbfc4', sun: '#efd9a4', field: '#d8c38c', fieldDark: '#c5ae76', accent: '#b38a4a'
  };
  const phase = era?.phase ?? 0;
  const year = state?.year ?? 1850;
  const rail = era?.rail ?? 0;
  const agLand = era?.agLand ?? 100;
  const techs = era?.techs ?? 0;
  const agRel = era?.agRelation ?? 'estate';
  const indRel = era?.indRelation ?? 'workshop';
  const sunX = 1010 - phase * 58;
  const sunY = 66 - phase * 5;
  const factoryCount = Math.min(4, 1 + Math.floor(phase * 0.9) + Math.floor(rail / 2));
  const smokeOpacity = Math.max(0, 0.82 - phase * 0.13);
  const farms: string[] = [];
  for (let i = 0; i < factoryCount; i++) {
    const x = 660 + i * 44;
    const h = 20 + (i % 2) * 9 + phase * 2;
    farms.push(`<rect x="${x}" y="${118 - h}" width="32" height="${h}" fill="#4d6f7e" opacity="${0.92 - i * 0.06}"/>`);
    farms.push(`<rect x="${x + 6}" y="${76 - i * 3}" width="7" height="${42 + i * 3}" fill="#3e5d6d"/>`);
    farms.push(`<g fill="#f3f2e8" opacity="${smokeOpacity}"><circle cx="${x + 9.5}" cy="${68 - i * 3}" r="5"/><circle cx="${x + 18}" cy="${60 - i * 3}" r="6"/><circle cx="${x + 28}" cy="${54 - i * 3}" r="4.2"/></g>`);
  }
  const towers: string[] = [];
  if (phase >= 2 || techs >= 5) {
    for (let i = 0; i < 3; i++) {
      const x = 840 + i * 30;
      const h = 34 + i * 12 + phase * 3;
      towers.push(`<rect x="${x}" y="${126 - h}" width="18" height="${h}" fill="#5c7b86" opacity=".55"/>`);
      towers.push(`<g fill="#efdca7" opacity=".55">${[0, 1, 2, 3].map((r) => `<rect x="${x + 3}" y="${132 - h + r * 9}" width="4" height="4"/><rect x="${x + 10}" y="${132 - h + r * 9}" width="4" height="4"/>`).join('')}</g>`);
    }
  }
  const poles: string[] = [];
  if (phase >= 3) {
    for (let i = 0; i < 3; i++) {
      const x = 1020 + i * 46;
      poles.push(`<path d="M${x} 126V92M${x - 8} 98h16M${x - 5} 105h10" stroke="#5f6f6c" stroke-width="2" fill="none" opacity=".65"/><path d="M${x} 98Q${x + 23} 102 ${x + 46} 98" stroke="#7b8a86" stroke-width="1.2" fill="none" opacity=".6"/>`);
    }
  }
  const railway = rail > 0 ? `<g opacity=".85"><path d="M0 132H1200" stroke="#7f725c" stroke-width="2"/><path d="M0 136H1200" stroke="#93856c" stroke-width="1.2"/>${Array.from({ length: 28 }, (_, i) => i * 44).map((x) => `<path d="M${x} 130v8" stroke="#6f6350" stroke-width="2.4"/>`).join('')}<g transform="translate(${520 + (year % 50) * 9} 118)"><rect x="0" y="4" width="64" height="10" rx="2" fill="#334e57"/><rect x="8" y="-4" width="24" height="9" rx="2" fill="#3f5f6a"/><rect x="36" y="-2" width="12" height="7" rx="1" fill="#3f5f6a"/><circle cx="12" cy="15" r="4" fill="#263c44"/><circle cx="26" cy="15" r="4" fill="#263c44"/><circle cx="48" cy="15" r="4" fill="#263c44"/><circle cx="58" cy="15" r="4" fill="#263c44"/></g></g>` : '';
  const farmHouse = agRel === 'agriCorp'
    ? `<g><rect x="250" y="92" width="112" height="30" fill="#cfc4a8"/><path d="M244 92 306 72l62 20z" fill="#7f6a4f"/><rect x="272" y="62" width="16" height="34" rx="8" fill="#b8a98a"/><rect x="300" y="100" width="18" height="22" fill="#8f7c5d"/><rect x="326" y="100" width="18" height="22" fill="#8f7c5d"/><path d="M264 102v20M282 102v20M348 102v20" stroke="#9b8a6b" stroke-width="2.4" opacity=".7"/></g>`
    : agRel === 'coop'
      ? `<g><rect x="260" y="96" width="88" height="26" fill="#d8ccb0"/><path d="M250 96 304 76l54 20z" fill="#8a6a4d"/><path d="M304 62v16" stroke="#7d6a4d" stroke-width="2"/><path d="M304 64l14 4-14 4z" fill="#a3483d"/><path d="M270 102v18M284 102v18M298 102v18M312 102v18M326 102v18" stroke="#9b8a6b" stroke-width="2.2" opacity=".7"/></g>`
      : `<g><rect x="258" y="96" width="92" height="26" fill="#d8ccb0"/><path d="M248 96 304 76 360 96Z" fill="#b29d78"/><rect x="296" y="82" width="16" height="8" rx="4" fill="#8f7c5d"/><path d="M266 102v18M279 102v18M292 102v18M305 102v18M318 102v18M331 102v18M344 102v18" stroke="#9b8a6b" stroke-width="2.4" opacity=".7"/><path d="M250 122h108" stroke="#9b8a6b" stroke-width="2"/></g>`;
  const irrigation = agLand > 108 || techs >= 2
    ? `<path d="M0 127C180 120 330 131 520 124" stroke="${p.water}" stroke-width="3.5" fill="none" opacity=".7"/><path d="M120 137C340 131 560 138 800 130" stroke="${p.water}" stroke-width="2.4" fill="none" opacity=".55"/>`
    : '';
  const windmill = phase >= 1 || techs >= 3
    ? `<g transform="translate(590 76)" opacity=".8"><path d="M0 0V34" stroke="#7d6a4d" stroke-width="2.4"/><g stroke="#b8a887" stroke-width="2" stroke-linecap="round"><path d="M0 4 12 -8M0 4 -12 -8M0 4 4 -12M0 4 -4 -12"/></g></g>`
    : '';
  const agriStyle = indRel === 'stateInd' ? '#5e6f7e' : indRel === 'coopInd' ? '#5b7a6c' : indRel === 'corporate' ? '#42677a' : '#58717e';
  return `<div class="hero-scene era-${phase}" aria-hidden="true">
    <svg viewBox="0 0 1200 140" preserveAspectRatio="xMidYMax slice" role="presentation">
      <defs>
        <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.skyTop}"/><stop offset="1" stop-color="${p.skyBottom}"/></linearGradient>
        <linearGradient id="heroRiver" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.water}"/><stop offset=".55" stop-color="#bcd5d2"/><stop offset="1" stop-color="${p.water}"/></linearGradient>
      </defs>
      <rect width="1200" height="140" fill="url(#heroSky)"/>
      <circle cx="${sunX}" cy="${sunY}" r="${Math.max(16, 21 - phase * 1.2)}" fill="${p.sun}" opacity=".85"/>
      ${phase >= 4 ? `<g stroke="#9aa7a1" stroke-width="1.4" opacity=".5"><path d="M80 36q18-10 36 0 16-6 28 2h-72z"/><path d="M440 28q22-10 42 0 18-7 32 2h-90z"/></g>` : ''}
      <path d="M0 86C120 62 220 78 340 70 460 62 540 84 660 76 780 68 870 52 990 66 1080 77 1140 68 1200 72V140H0Z" fill="${p.hillFar}" opacity=".75"/>
      <path d="M0 104C150 86 250 98 390 94 540 90 650 106 790 98 920 90 1040 98 1200 90V140H0Z" fill="${p.hillNear}" opacity=".78"/>
      <path d="M0 120C180 108 360 126 580 118 800 110 1000 126 1200 114V136C1000 142 800 128 580 134 360 140 180 124 0 136Z" fill="url(#heroRiver)" opacity=".9"/>
      ${farmHouse}
      ${windmill}
      ${towers.join('')}
      ${farms.join('')}
      ${poles.join('')}
      <g>
        <rect x="482" y="100" width="76" height="26" fill="#e6d4a6"/>
        <path d="M474 100 520 82 566 100Z" fill="#8b5c4b"/>
        <rect x="516" y="90" width="8" height="8" rx="4" fill="#f2e4bf"/>
        <rect x="490" y="108" width="10" height="10" fill="${agriStyle}"/><rect x="512" y="108" width="10" height="10" fill="${agriStyle}"/><rect x="534" y="108" width="10" height="10" fill="${agriStyle}"/>
        ${phase >= 1 ? `<path d="M544 82v-15" stroke="#7d6a4d" stroke-width="1.5"/><path d="M544 69l13 4-13 4z" fill="#a3483d"/>` : ''}
      </g>
      <g fill="#5f7d61"><circle cx="614" cy="112" r="${9 + phase}" /><circle cx="632" cy="116" r="${6 + phase}"/><rect x="612" y="118" width="3" height="12" fill="#6f5a43"/><circle cx="902" cy="114" r="${8 + phase}"/><circle cx="920" cy="118" r="${5 + phase}"/><rect x="900" y="120" width="3" height="10" fill="#6f5a43"/></g>
      <path d="M0 134 320 122 392 140H0Z" fill="${p.field}"/>
      <path d="M0 134 320 122 330 126 0 140Z" fill="${p.fieldDark}" opacity=".7"/>
      <path d="M18 133 300 124M60 136 330 127M120 139 350 130" stroke="${p.fieldDark}" stroke-width="1" opacity=".65"/>
      ${irrigation}
      <path d="M872 126 1200 116V140H820Z" fill="${p.field}"/>
      <path d="M900 129 1200 121M870 135 1200 126M900 139 1200 132" stroke="${p.fieldDark}" stroke-width="1" opacity=".7"/>
      ${railway}
      <g stroke="#d9b46e" stroke-width="2" stroke-linecap="round" fill="none">
        <path d="M40 136V112"/><path d="M40 117c-4 0-6-2-6-5 4 0 6 2 6 5Z" fill="#d9b46e"/><path d="M40 117c4 0 6-2 6-5-4 0-6 2-6 5Z" fill="#d9b46e"/>
        <path d="M54 138V116"/><path d="M54 121c-3.6 0-5.4-1.8-5.4-4.5 3.6 0 5.4 1.8 5.4 4.5Z" fill="#d9b46e"/><path d="M54 121c3.6 0 5.4-1.8 5.4-4.5-3.6 0-5.4 1.8-5.4 4.5Z" fill="#d9b46e"/>
      </g>
      <path d="M0 140h1200" stroke="#937f5e" stroke-width="1.5" opacity=".55"/>
    </svg>
    <div class="hero-caption">澜川 · ${year} · ${era?.label ?? '农耕王朝'}${rail > 0 ? ` · 铁路 ${rail} 级` : ''}</div>
  </div>`;
}