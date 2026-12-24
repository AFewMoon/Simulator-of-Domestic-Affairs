import type { ViewContext } from '../context';
import { reformCost, reformDuration, supportFor } from '../../engine/systems/politics';
import { effectiveWageShare, getActiveRelation, relationFit } from '../../engine/systems/production';
import { relationReqMet } from '../../engine/rules/requirements';
import { sectorArtSVG } from '../svg/sectorArt';
import { badge, bar, esc, explainBtn, pendingHTML } from '../components/primitives';

export function relationModal(ctx: ViewContext, sectorId: string): string {
  const { state, snapshot, content } = ctx;
  const current = state.sectors[sectorId]?.relation;
  const sectorDef = content.sectorMap[sectorId];
  const bucket = content.relationsBySector[sectorId] ?? {};
  const isAg = sectorDef?.role === 'agriculture';
  const art = sectorArtSVG(sectorDef?.art ?? (isAg ? 'farm' : 'factory'), state);
  const cd = state.relationCooldowns?.[sectorId] ?? 0;
  return `<div class="modal-head"><div class="modal-title-row"><div class="sector-art sm">${art}</div><div><h2>调整${esc(sectorDef?.name ?? sectorId)}生产关系</h2><p class="help-text">承载条件须先满足行政/教育；改革后冷却 16 季（4 年）。当前政体：${esc(content.getLaw('polity', state.laws.polity)?.name ?? '—')}。</p></div></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>${pendingHTML(state)}${cd > 0 ? `<div class="notice warn">本领域改革冷却中，剩余 ${cd} 季。</div>` : ''}<div class="option-grid">${Object.keys(bucket).map((id) => {
    const r = getActiveRelation(state, sectorId, content, id);
    const fit = relationFit(state, sectorId, id, content);
    const support = supportFor(state, 'relation', sectorId, id, content, snapshot.rules);
    const cost = reformCost(support, snapshot.rules);
    const duration = reformDuration(r.duration ?? 3, snapshot.rules);
    const isCurrent = id === current;
    const met = relationReqMet(state, r);
    const effShare = effectiveWageShare(state, sectorId, id, content, snapshot.rules);
    const blockedByCooldown = cd > 0 && !isCurrent;
    const label = isCurrent ? '现行制度' : blockedByCooldown ? '冷却中' : !met ? '承载不足' : state.politicalCapital < cost ? '资本不足' : '推动改革';
    const ownerName = r.owner === 'state' ? '公共财政' : (content.groupMap[r.owner]?.name ?? r.owner);
    const adminReq = r.requirements?.admin ?? 0;
    const eduReq = r.requirements?.education ?? 0;
    const distTags = Object.entries(r.distribution).map(([k, v]) => {
      const label = k === 'state' ? '国家' : k === 'retained' ? '留存' : (content.groupMap[k]?.name ?? k);
      return badge(`${label} ${Math.round(v * 100)}%`, 'neutral');
    }).join('');
    return `<div class="option-card ${isCurrent ? 'current' : ''}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${esc(r.name)}</h3>${isCurrent ? badge('现行', 'good') : !met ? badge('承载不足', 'warn') : badge(fit.label, fit.tone)}</div><p>${esc(r.desc)}</p><div class="relation-summary"><div><span>当前适配 ${explainBtn(`prod:${isAg ? 'fitA' : 'fitI'}`)}</span><strong>${Math.round(fit.value * 100)}%</strong></div><div><span>适配区间</span><strong>${r.min}—${r.max}</strong></div><div><span>劳动份额 ${explainBtn(isAg ? 'prod:agRel' : 'prod:indRel')}</span><strong>${Math.round(effShare * 100)}%</strong></div><div><span>利润投资率</span><strong>${Math.round(r.investment * 100)}%</strong></div></div><div class="option-tags">${distTags}${badge(`创新 ×${r.innovation}`, 'neutral')}${adminReq ? badge(`行政 ${adminReq}`, state.admin >= adminReq ? 'good' : 'warn') : ''}${eduReq ? badge(`教育 ${eduReq}`, state.education >= eduReq ? 'good' : 'warn') : ''}${badge(`剩余归属：${ownerName}`, 'neutral')}</div><div class="support-box"><span>权力加权支持 ${Math.round(support)}% ${explainBtn(`relation:${sectorId}:support:${id}`)}</span>${bar(support, support < 40 ? 'red' : support < 55 ? 'amber' : '')}</div><div class="option-foot"><span class="tiny muted">政治资本 ${cost} · ${duration} 季</span><button class="btn btn-small ${isCurrent || !met || blockedByCooldown ? '' : 'btn-dark'}" data-action="choose-relation" data-sector="${esc(sectorId)}" data-relation="${esc(id)}" ${isCurrent || !met || state.pendingReform || blockedByCooldown || state.politicalCapital < cost ? 'disabled' : ''}>${label}</button></div></div>`;
  }).join('')}</div>`;
}