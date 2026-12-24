import type { GameState } from '../../engine/types';
import { eraOf } from './era';

/** sector/art 键：industry/factory 使用工业图，其余使用农业图；随年代、生产关系、铁路与农地指数演化。 */
export function sectorArtSVG(kind: string, state?: GameState | null): string {
  const era = state ? eraOf(state) : null;
  const phase = era?.phase ?? 0;
  const agRel = state?.sectors.agriculture?.relation ?? 'estate';
  const indRel = state?.sectors.industry?.relation ?? 'workshop';
  const agLand = state?.agLand ?? 100;
  const rail = state?.railLevel ?? 0;
  const techs = state?.techs?.length ?? 0;

  if (kind === 'industry' || kind === 'factory') {
    const sky = phase === 0 ? '#e7eef0' : phase <= 2 ? '#dfe7e7' : '#d9e5e8';
    const ground = phase >= 3 ? '#c2ced0' : '#cfdadb';
    const wall = indRel === 'stateInd' ? '#4b6478' : indRel === 'coopInd' ? '#4f7567' : indRel === 'corporate' ? '#456c80' : '#5a7b84';
    const roof = indRel === 'stateInd' ? '#3a5265' : indRel === 'coopInd' ? '#3f6154' : indRel === 'corporate' ? '#35596b' : '#496a73';
    const chimneys = indRel === 'workshop' ? 1 : indRel === 'corporate' ? 3 + Math.min(2, rail) : indRel === 'stateInd' ? 3 : 2;
    const big = indRel === 'workshop' ? 0.72 : indRel === 'coopInd' ? 0.92 : 1.02;
    const stack: string[] = [];
    for (let i = 0; i < chimneys; i++) {
      const x = 58 + i * 15;
      const h = (indRel === 'workshop' ? 14 : 22) + (i % 2) * 4 + phase;
      stack.push(`<rect x="${x}" y="${46 - h}" width="6.5" height="${h}" fill="${roof}"/>`);
      if (phase >= 1 || indRel !== 'workshop') {
        stack.push(`<g fill="#f3f2e8" opacity="${Math.max(0.2, 0.78 - phase * 0.12)}"><circle cx="${x + 3}" cy="${39 - h}" r="${4 + phase * 0.3}"/><circle cx="${x + 9}" cy="${32 - h}" r="${5 + phase * 0.3}"/></g>`);
      }
    }
    const hallWidth = Math.round(54 * big);
    const hallX = Math.round(48 - (indRel === 'workshop' ? 2 : 6));
    const saw = Math.round(13 * big);
    const roofPath = `M${hallX} ${54 - (indRel === 'workshop' ? 4 : 10)}` + Array.from({ length: 4 }, (_, i) => `l${saw / 2} -${Math.round(saw * 0.55)} ${saw / 2} ${Math.round(saw * 0.55)}`).join('');
    const train = rail > 0
      ? `<g transform="translate(${6 + (rail % 2) * 2} 62)"><rect x="0" y="0" width="34" height="6" rx="1.5" fill="#35525c"/><rect x="5" y="-4" width="13" height="5" rx="1.5" fill="#456773"/><circle cx="8" cy="8" r="2.6" fill="#263c44"/><circle cx="18" cy="8" r="2.6" fill="#263c44"/><circle cx="28" cy="8" r="2.6" fill="#263c44"/></g><path d="M0 70h120" stroke="#7d715c" stroke-width="1.6"/><path d="M0 68.5h120" stroke="#9b8d73" stroke-width="1"/>`
      : '';
    const wires = phase >= 3
      ? `<g stroke="#6b7c80" stroke-width="1.2" fill="none" opacity=".7"><path d="M104 56V38M112 56V40"/><path d="M98 40h20M102 46h12"/><path d="M20 58Q60 44 104 38"/></g>`
      : '';
    const extraTower = phase >= 4
      ? `<rect x="12" y="40" width="16" height="24" fill="#6d8791" opacity=".7"/><g fill="#f0dea9" opacity=".7"><rect x="15" y="44" width="4" height="4"/><rect x="21" y="44" width="4" height="4"/><rect x="15" y="51" width="4" height="4"/><rect x="21" y="51" width="4" height="4"/></g>`
      : '';
    return `<svg viewBox="0 0 120 76" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="76" fill="${sky}"/>
      <circle cx="24" cy="19" r="10" fill="#ecd9a8" opacity=".75"/>
      <path d="M0 58h120v18H0z" fill="${ground}"/>
      ${extraTower}
      ${stack.join('')}
      <path d="${roofPath}v${Math.round(18 * big)}h-${Math.round(48 * big)}z" fill="${wall}"/>
      <path d="${roofPath}" fill="none" stroke="${roof}" stroke-width="1.4" stroke-linejoin="round"/>
      <g fill="#f0dea9">${Array.from({ length: 5 }, (_, i) => `<rect x="${hallX + 5 + i * 9}" y="${48}" width="5" height="5" opacity=".9"/>`).join('')}</g>
      ${indRel === 'coopInd' ? `<path d="M84 44V30" stroke="#7d6a4d" stroke-width="1.6"/><path d="M84 31l11 3.5-11 3.5z" fill="#a3483d"/>` : ''}
      ${indRel === 'stateInd' ? `<circle cx="88" cy="44" r="6" fill="none" stroke="#e8d3a2" stroke-width="1.6"/><path d="M88 40v8M84 44h8" stroke="#e8d3a2" stroke-width="1.3"/>` : ''}
      ${indRel === 'corporate' ? `<rect x="84" y="42" width="14" height="10" fill="#e9dcb9"/><path d="M86 47h10" stroke="#a3483d" stroke-width="1.4"/>` : ''}
      <g stroke="#c49a58" stroke-width="2.2" fill="none" stroke-linecap="round">
        <circle cx="${indRel === 'workshop' ? 100 : 105}" cy="55" r="${indRel === 'workshop' ? 7 : 9}" fill="${sky}"/>
        <circle cx="${indRel === 'workshop' ? 100 : 105}" cy="55" r="3.2" fill="#c49a58" stroke="none"/>
        <path d="M${indRel === 'workshop' ? 100 : 105} 44v3.5M${indRel === 'workshop' ? 100 : 105} 62.5v3.5M${indRel === 'workshop' ? 90 : 93} 55h3.5M${indRel === 'workshop' ? 106.5 : 113.5} 55h3.5"/>
      </g>
      ${wires}
      ${train}
      <path d="M0 66h120" stroke="#b9c9cc" stroke-width="1" opacity=".7"/>
    </svg>`;
  }

  // 农业：庄园 / 小农 / 合作社 / 农产公司
  const isCorp = agRel === 'agriCorp';
  const isCoop = agRel === 'coop';
  const isSmall = agRel === 'smallholder';
  const sky = phase >= 3 ? '#e4ecdf' : '#eaf0e2';
  const fieldA = phase >= 2 && techs >= 4 ? '#b9c785' : '#b9cda2';
  const fieldB = phase >= 2 && techs >= 4 ? '#9eb56b' : '#a3bd86';
  const rows = agLand > 112 ? 5 : agLand > 104 ? 4 : 3;
  const cropRows = Array.from({ length: rows }, (_, i) => `<path d="M${4 + (i % 2) * 6} ${58 + i * 3.4}c18-4 38-3 56 1" />`).join('');
  const farmhouse = isCorp
    ? `<rect x="62" y="30" width="42" height="28" fill="#a57b52"/><path d="M56 32 83 15l27 17z" fill="#7f5739"/><rect x="73" y="42" width="18" height="16" fill="#5c4837"/><path d="M77 44h10v11h-10z" fill="#c7a273" opacity=".8"/><circle cx="96" cy="34" r="4" fill="#e8d3a2"/><path d="M60 42h-8v16h8z" fill="#c9b089"/>`
    : isCoop
      ? `<rect x="64" y="34" width="34" height="24" fill="#a57b52"/><path d="M59 36 81 19l22 17z" fill="#7f5739"/><path d="M81 26v14" stroke="#e9d8b8" stroke-width="1.6"/><path d="M81 27l11 3.5-11 3.5z" fill="#a3483d"/><rect x="73" y="46" width="16" height="12" fill="#5c4837"/>`
      : isSmall
        ? `<g><rect x="62" y="38" width="22" height="20" fill="#a57b52"/><path d="M58 40 73 27l15 13z" fill="#7f5739"/><rect x="69" y="48" width="8" height="10" fill="#5c4837"/><rect x="88" y="42" width="16" height="16" fill="#b58a5d"/><path d="M85 44 96 33l11 11z" fill="#7f5739"/><rect x="93" y="49" width="6" height="9" fill="#5c4837"/></g>`
        : `<rect x="64" y="34" width="34" height="24" fill="#a57b52"/><path d="M59 36 81 19l22 17z" fill="#7f5739"/><path d="M64 46h18v12H64z" fill="#bd9469"/><path d="M73 46h8v12h-8z" fill="#5c4837"/><rect x="70" y="49" width="14" height="1.4" fill="#e4d3b3" opacity=".7"/><circle cx="81" cy="29" r="2.6" fill="#e8d3a2"/>`;
  const extra = isCorp
    ? `<g><rect x="100" y="34" width="12" height="24" rx="2" fill="#d5c7a2"/><path d="M102 34h8v6h-8z" fill="#8f7c5d"/><path d="M36 50l8-3 8 3v8h-16z" fill="#5d6f52"/><circle cx="41" cy="57" r="3" fill="#3f4b3a"/><circle cx="48" cy="57" r="3" fill="#3f4b3a"/></g>`
    : isCoop
      ? `<path d="M34 50l8-3 8 3v8h-16z" fill="#6c7f5e"/><circle cx="39" cy="57" r="3" fill="#3f4b3a"/><circle cx="46" cy="57" r="3" fill="#3f4b3a"/>`
      : isSmall
        ? `<path d="M14 50h32v8H14z" fill="#8a9a76" opacity=".6"/><path d="M14 54h32" stroke="#6f7f5d" stroke-width="1"/>`
        : `<path d="M100 58V34c0-4 5-4 5 0v24z" fill="#d5c7a2"/>`;
  const irrigation = agLand > 108
    ? `<path d="M0 67c24-3 50 3 74-1 18-3 32 1 46-1" stroke="#8fb3ba" stroke-width="2" fill="none" opacity=".75"/>`
    : '';
  const greenhouse = techs >= 9
    ? `<g opacity=".8"><path d="M12 36c0-8 20-8 20 0v14H12z" fill="#d7e6d8" stroke="#8fa99a" stroke-width="1"/><path d="M17 36v14M22 36v14M27 36v14M12 42h20" stroke="#8fa99a" stroke-width=".8"/></g>`
    : '';
  return `<svg viewBox="0 0 120 76" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <rect width="120" height="76" fill="${sky}"/>
    <circle cx="95" cy="17" r="9" fill="#ead6a0" opacity=".9"/>
    <path d="M0 48c18-9 34-10 52-4 20 6 36-4 68-2v34H0z" fill="${fieldA}" opacity=".75"/>
    <path d="M0 56c22-6 42-5 60 0 20 5 40-4 60-2v22H0z" fill="${fieldB}" opacity=".85"/>
    <g fill="none" stroke="#86a46b" stroke-width="1.2" opacity=".8">${cropRows}</g>
    ${greenhouse}
    ${farmhouse}
    ${extra}
    <g stroke="#d9b46e" stroke-width="1.6" stroke-linecap="round" fill="none">
      <path d="M17 67V46"/><path d="M17 51c-4 0-6-2-6-5 4 0 6 2 6 5Z" fill="#d9b46e"/><path d="M17 51c4 0 6-2 6-5-4 0-6 2-6 5Z" fill="#d9b46e"/>
      <path d="M17 58c-4 0-6-2-6-5 4 0 6 2 6 5Z" fill="#d9b46e"/><path d="M17 58c4 0 6-2 6-5-4 0-6 2-6 5Z" fill="#d9b46e"/>
      <path d="M29 67V50"/><path d="M29 54c-3.4 0-5-1.7-5-4.2 3.4 0 5 1.7 5 4.2Z" fill="#d9b46e"/><path d="M29 54c3.4 0 5-1.7 5-4.2-3.4 0-5 1.7-5 4.2Z" fill="#d9b46e"/>
    </g>
    ${irrigation}
    <path d="M0 70h120" stroke="#8fa979" stroke-width="1" opacity=".7"/>
  </svg>`;
}