import type { ViewContext } from '../context';
import { previewRelationPowers, effectiveRegimeLabel, reformCost, reformDuration, reformPassChance, reformSupportFloor, supportFor } from '../../engine/systems/politics';
import { effectiveWageShare, getActiveRelation, relationFit } from '../../engine/systems/production';
import { relationReqMet } from '../../engine/rules/requirements';
import { sectorArtSVG } from '../svg/sectorArt';
import { badge, bar, esc, explainBtn, pendingHTML, powerPreviewHTML, relationPowerTagsHTML } from '../components/primitives';

export function relationModal(ctx: ViewContext, sectorId: string): string {
  const { state, snapshot, content } = ctx;
  const current = state.sectors[sectorId]?.relation;
  const sectorDef = content.sectorMap[sectorId];
  const bucket = content.relationsBySector[sectorId] ?? {};
  const isAg = sectorDef?.role === 'agriculture';
  const art = sectorArtSVG(sectorDef?.art ?? (isAg ? 'farm' : 'factory'), state);
  const cd = state.relationCooldowns?.[sectorId] ?? 0;
  const regimeName = content.getLaw('polity', state.laws.polity)?.name ?? '—';
  const regimeForm = effectiveRegimeLabel(state);
  const regimeLabel = regimeForm ? `${regimeName}（${regimeForm}）` : regimeName;
  const electionName = content.getLaw('election', state.laws.election)?.name ?? '无选举（世袭任命）';
  const currentRelationsText = content.sectors.map((sector) => `${sector.name}「${getActiveRelation(state, sector.id, content).name}」`).join('、');
  const floor = reformSupportFloor('relation', sectorId);
  const baseDuration = Object.values(bucket)[0]?.duration ?? 3;
  const duration = reformDuration(baseDuration, snapshot.rules);
  return `<div class="modal-head"><div class="modal-title-row"><div class="sector-art sm">${art}</div><div><h2>调整${esc(sectorDef?.name ?? sectorId)}生产关系</h2><p class="help-text">承载条件：行政 / 教育；推行 ${duration} 季，改革后冷却 16 季。</p><div class="tiny muted">当前政体：${esc(regimeLabel)} · 当前选举制度：${esc(electionName)} · 现行生产关系：${esc(currentRelationsText)}。政体、选举与现行生产关系共同塑造权力份额。</div><div class="tiny muted" style="margin-top:3px">低于 ${floor}% 支持门槛的选项无法启动；每次尝试先扣全额政治资本，通过率 10%—90%，未通过不退资本并进入 2 季冷却。</div></div></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>${pendingHTML(state)}${cd > 0 ? `<div class="notice warn">本领域改革冷却中，剩余 ${cd} 季。</div>` : ''}<div class="option-grid">${Object.keys(bucket).map((id) => {
    const r = getActiveRelation(state, sectorId, content, id);
    const fit = relationFit(state, sectorId, id, content);
    const support = supportFor(state, 'relation', sectorId, id, content, snapshot.rules);
    const chance = reformPassChance(support);
    const cost = reformCost(support, snapshot.rules);
    const optionDuration = reformDuration(r.duration ?? 3, snapshot.rules);
    const isCurrent = id === current;
    const met = relationReqMet(state, r);
    const effShare = effectiveWageShare(state, sectorId, id, content, snapshot.rules);
    const blockedByCooldown = cd > 0 && !isCurrent;
    const lowSupport = !isCurrent && support < floor;
    const label = isCurrent ? '现行制度' : blockedByCooldown ? '冷却中' : !met ? '承载不足' : lowSupport ? '支持不足' : state.politicalCapital < cost ? '资本不足' : '推动改革';
    const topBadge = isCurrent ? badge('现行', 'good') : !met ? badge('承载不足', 'warn') : lowSupport ? badge('支持不足', 'warn') : badge(fit.label, fit.tone);
    const lowSupportNote = lowSupport ? `<div class="tiny" style="color:var(--red)">低于 ${floor}% 支持门槛，无法启动</div>` : '';
    const ownerName = r.owner === 'state' ? '公共财政' : (content.groupMap[r.owner]?.name ?? r.owner);
    const adminReq = r.requirements?.admin ?? 0;
    const eduReq = r.requirements?.education ?? 0;
    const distTags = Object.entries(r.distribution).map(([k, v]) => {
      const label = k === 'state' ? '国家' : k === 'retained' ? '留存' : (content.groupMap[k]?.name ?? k);
      return badge(`${label} ${Math.round(v * 100)}%`, 'neutral');
    }).join('');
    const powerTags = relationPowerTagsHTML(r, content);
    const preview = !isCurrent ? previewRelationPowers(state, content, sectorId, id) : null;
    return `<div class="option-card ${isCurrent ? 'current' : ''}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(r.name)} ${badge(`第 ${r.stage ?? 1} 阶`, 'neutral')}</h3>${topBadge}</div><p>${esc(r.desc)}</p>${powerTags}<div class="relation-summary"><div><span>当前适配 ${explainBtn(`prod:${isAg ? 'fitA' : 'fitI'}`)}</span><strong>${Math.round(fit.value * 100)}%</strong></div><div><span>适配区间</span><strong>${r.min}—${r.max}</strong></div><div><span>劳动份额 ${explainBtn(isAg ? 'prod:agRel' : 'prod:indRel')}</span><strong>${Math.round(effShare * 100)}%</strong></div><div><span>利润投资率</span><strong>${Math.round(r.investment * 100)}%</strong></div></div><div class="option-tags">${distTags}${badge(`创新 ×${r.innovation}`, 'neutral')}${adminReq ? badge(`行政 ${adminReq}`, state.admin >= adminReq ? 'good' : 'warn') : ''}${eduReq ? badge(`教育 ${eduReq}`, state.education >= eduReq ? 'good' : 'warn') : ''}${badge(`剩余归属：${ownerName}`, 'neutral')}</div>${preview ? powerPreviewHTML(content.groups, preview.before, preview.after, r.name) : ''}<div class="support-box"><span>权力加权支持 ${Math.round(support)}% · 通过概率 ${Math.round(chance * 100)}% ${explainBtn(`relation:${sectorId}:support:${id}`)}</span>${bar(support, support < 40 ? 'red' : support < 55 ? 'amber' : '')}${lowSupportNote}</div><div class="option-foot"><span class="tiny muted">政治资本 ${cost} · ${optionDuration} 季</span><button class="btn btn-small ${isCurrent || !met || blockedByCooldown || lowSupport ? '' : 'btn-dark'}" data-action="choose-relation" data-sector="${esc(sectorId)}" data-relation="${esc(id)}" ${isCurrent || !met || state.pendingReform || blockedByCooldown || lowSupport || state.politicalCapital < cost ? 'disabled' : ''}>${label}</button></div></div>`;
  }).join('')}</div>`;
}