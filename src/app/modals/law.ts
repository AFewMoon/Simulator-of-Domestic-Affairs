import type { ViewContext } from '../context';
import { reformCost, reformDuration, supportFor } from '../../engine/systems/politics';
import { lawReqMet } from '../../engine/rules/requirements';
import { iconSVG } from '../svg/icons';
import { badge, bar, esc, explainBtn, pendingHTML } from '../components/primitives';

export function lawModal(ctx: ViewContext, groupId: string): string {
  const { state, snapshot, content } = ctx;
  const group = content.getLawGroup(groupId);
  if (!group) return '';
  const current = state.laws[groupId];
  const cd = state.lawCooldowns?.[groupId] ?? 0;
  const baseDuration = group.options[0]?.duration ?? 4;
  const duration = reformDuration(baseDuration, snapshot.rules);
  const regime = content.getLaw('polity', state.laws.polity);
  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico">${iconSVG(group.icon)}</span><h2>${esc(group.name)}改革</h2></div><p class="help-text">${esc(group.desc)} 共 ${group.options.length} 项，按由落后到先进分阶排列 · 推行约 ${duration} 季，改革后冷却 8 季；当前政体：${esc(regime?.name ?? '—')}。</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>
    <div class="law-stages" aria-label="制度演进阶段">${group.options.map((o, i) => `<span class="law-stage ${o.id === current ? 'active' : ''}"><em>${o.stage ?? i + 1}</em>${esc(o.name)}</span>`).join('<i class="law-stage-arrow">→</i>')}</div>
    ${pendingHTML(state)}${cd > 0 ? `<div class="notice warn">本组法律改革冷却中，剩余 ${cd} 季。</div>` : ''}<div class="option-grid">${group.options.map((r) => {
    const support = supportFor(state, 'law', groupId, r.id, content, snapshot.rules);
    const cost = reformCost(support, snapshot.rules);
    const optionDuration = reformDuration(r.duration ?? 4, snapshot.rules);
    const isCurrent = r.id === current;
    const met = lawReqMet(state, r);
    const adminReq = r.requirements?.admin ?? 0;
    const eduReq = r.requirements?.education ?? 0;
    const softAdmin = r.softRequirements?.admin ?? 0;
    const softEdu = r.softRequirements?.education ?? 0;
    const reqTags = [
      adminReq ? badge(`需行政 ${adminReq}`, state.admin >= adminReq ? 'good' : 'warn') : '',
      eduReq ? badge(`需教育 ${eduReq}`, state.education >= eduReq ? 'good' : 'warn') : '',
      softAdmin ? badge(`建议行政 ${softAdmin}`, state.admin >= softAdmin ? 'good' : 'warn') : '',
      softEdu ? badge(`建议教育 ${softEdu}`, state.education >= softEdu ? 'good' : 'warn') : ''
    ].join('');
    const blockedByCooldown = cd > 0 && !isCurrent;
    const label = isCurrent ? '现行法律' : blockedByCooldown ? '冷却中' : !met ? '承载不足' : state.politicalCapital >= cost ? '推动改革' : '资本不足';
    return `<div class="option-card ${isCurrent ? 'current' : ''}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(r.name)}</h3><div class="option-stage-tags">${badge(`第 ${r.stage ?? group.options.indexOf(r) + 1} 阶`, 'neutral')}${isCurrent ? badge('现行', 'good') : !met ? badge('承载不足', 'warn') : ''}</div></div><p>${esc(r.desc)}</p><div class="law-effect">${esc(r.effect)}</div>${reqTags ? `<div class="option-tags">${reqTags}</div>` : ''}<div class="support-box"><span>权力加权支持 ${Math.round(support)}% ${explainBtn(`law:${groupId}:support:${r.id}`)}</span>${bar(support, support < 40 ? 'red' : support < 55 ? 'amber' : '')}</div><div><div class="tiny muted">主要态度</div><div class="option-tags">${content.groups.map((g) => { const pref = r.prefs[g.id] ?? 0; return badge(`${g.name} ${pref > 0 ? '+' : ''}${pref}`, pref > 20 ? 'good' : pref < -20 ? 'bad' : 'neutral'); }).join('')}</div></div><div class="option-foot"><span class="tiny muted">政治资本 ${cost} · ${optionDuration} 季 ${explainBtn(`law:${groupId}:support:${r.id}`)}</span><button class="btn btn-small ${isCurrent ? '' : 'btn-dark'}" data-action="choose-law" data-law="${esc(groupId)}" data-target="${esc(r.id)}" ${isCurrent || state.pendingReform || !met || blockedByCooldown || state.politicalCapital < cost ? 'disabled' : ''}>${label}</button></div></div>`;
  }).join('')}</div>`;
}