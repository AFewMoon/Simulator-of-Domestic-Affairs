import type { ViewContext } from '../context';
import { previewPowers, effectiveRegimeLabel, reformCost, reformDuration, reformPassChance, reformSupportFloor, supportFor } from '../../engine/systems/politics';
import { getActiveRelation } from '../../engine/systems/production';
import { lawReqMet } from '../../engine/rules/requirements';
import { iconSVG } from '../svg/icons';
import { badge, bar, esc, explainBtn, pendingHTML, powerPreviewHTML } from '../components/primitives';

export function lawModal(ctx: ViewContext, groupId: string): string {
  const { state, snapshot, content } = ctx;
  const group = content.getLawGroup(groupId);
  if (!group) return '';
  const current = state.laws[groupId];
  const cd = state.lawCooldowns?.[groupId] ?? 0;
  const baseDuration = group.options[0]?.duration ?? 4;
  const duration = reformDuration(baseDuration, snapshot.rules);
  const regime = content.getLaw('polity', state.laws.polity);
  const election = content.getLaw('election', state.laws.election);
  const electionName = election?.name ?? '无选举（世袭任命）';
  const currentRelationsText = content.sectors.map((sector) => `${sector.name}「${getActiveRelation(state, sector.id, content).name}」`).join('、');
  const floor = reformSupportFloor('law', groupId);
  const floorNote = floor > 0
    ? `加权支持低于 ${floor}% 的选项无法启动，低于 45% 强推会损耗稳定。`
    : '政体变更可由强制力推动，不设支持门槛。';
  const regimeForm = effectiveRegimeLabel(state);
  const electionStateNote = groupId === 'election' && regimeForm
    ? `<div class="notice">当前实际政体形态：<strong>${esc(regimeForm)}</strong>（地主与资本家合计至少三分之二，即 66.7%）。君主专制下政治权力按各群体税收贡献分配：与档内最高占比相差不超过 1 个百分点的群体按「地主 > 资本家 > 小市民 > 自耕农」优先排序；改选举制度只改变形态标签，不改变权力份额。</div>`
    : '';
  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico">${iconSVG(group.icon)}</span><h2>${esc(group.name)}改革</h2></div><p class="help-text">${esc(group.desc)} 共 ${group.options.length} 项，按由落后到先进分阶排列。</p><div class="tiny muted">当前政体：${esc(regime?.name ?? '—')} · 当前选举制度：${esc(electionName)} · 现行农业/工业生产关系：${esc(currentRelationsText)}。</div><div class="tiny muted" style="margin-top:3px">推行约 ${duration} 季，改革后冷却 8 季；${floorNote}每次尝试先扣全额政治资本，按通过概率（10%—90%）判定，未通过不退资本并进入 2 季冷却。</div></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>
    ${electionStateNote}
    <div class="law-stages" aria-label="制度演进阶段">${group.options.map((o, i) => `<span class="law-stage ${o.id === current ? 'active' : ''}"><em>${o.stage ?? i + 1}</em>${esc(o.name)}</span>`).join('<i class="law-stage-arrow">→</i>')}</div>
    ${pendingHTML(state)}${cd > 0 ? `<div class="notice warn">本组法律改革冷却中，剩余 ${cd} 季。</div>` : ''}<div class="option-grid">${group.options.map((r) => {
    const support = supportFor(state, 'law', groupId, r.id, content, snapshot.rules);
    const chance = reformPassChance(support);
    const cost = reformCost(support, snapshot.rules);
    const optionDuration = reformDuration(r.duration ?? 4, snapshot.rules);
    const isCurrent = r.id === current;
    const lowSupport = !isCurrent && floor > 0 && support < floor;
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
    const label = isCurrent ? '现行法律' : blockedByCooldown ? '冷却中' : !met ? '承载不足' : lowSupport ? '支持不足' : state.politicalCapital >= cost ? '推动改革' : '资本不足';
    const topBadge = isCurrent ? badge('现行', 'good') : !met ? badge('承载不足', 'warn') : lowSupport ? badge('支持不足', 'warn') : '';
    const lowSupportNote = lowSupport ? `<div class="tiny" style="color:var(--red)">低于 ${floor}% 支持门槛，无法启动</div>` : '';
    const preview = groupId === 'election' && !isCurrent ? previewPowers(state, content, 'election', r.id) : null;
    return `<div class="option-card ${isCurrent ? 'current' : ''}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(r.name)}</h3><div class="option-stage-tags">${badge(`第 ${r.stage ?? group.options.indexOf(r) + 1} 阶`, 'neutral')}${topBadge}</div></div><p>${esc(r.desc)}</p><div class="law-effect">${esc(r.effect)}</div>${reqTags ? `<div class="option-tags">${reqTags}</div>` : ''}${preview ? powerPreviewHTML(content.groups, preview.before, preview.after, r.name) : ''}<div class="support-box"><span>权力加权支持 ${Math.round(support)}% · 通过概率 ${Math.round(chance * 100)}% ${explainBtn(`law:${groupId}:support:${r.id}`)}</span>${bar(support, support < 40 ? 'red' : support < 55 ? 'amber' : '')}${lowSupportNote}</div><div><div class="tiny muted">主要态度</div><div class="option-tags">${content.groups.map((g) => { const pref = r.prefs[g.id] ?? 0; return badge(`${g.name} ${pref > 0 ? '+' : ''}${pref}`, pref > 20 ? 'good' : pref < -20 ? 'bad' : 'neutral'); }).join('')}</div></div><div class="option-foot"><span class="tiny muted">政治资本 ${cost} · ${optionDuration} 季</span><button class="btn btn-small ${isCurrent || !met || blockedByCooldown || lowSupport ? '' : 'btn-dark'}" data-action="choose-law" data-law="${esc(groupId)}" data-target="${esc(r.id)}" ${isCurrent || state.pendingReform || !met || lowSupport || blockedByCooldown || state.politicalCapital < cost ? 'disabled' : ''}>${label}</button></div></div>`;
  }).join('')}</div>`;
}