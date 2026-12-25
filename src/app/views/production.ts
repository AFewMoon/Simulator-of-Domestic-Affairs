import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { getActiveRelation } from '../../engine/systems/production';
import { resolveIdentity } from '../../engine/identity';
import { badge, esc, explainBtn, pendingHTML, relationCard } from '../components/primitives';

export function productionView(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const e = snapshot.economy;
  const rules = snapshot.rules;
  const agId = content.sectors.find((s) => s.role === 'agriculture')?.id ?? 'agriculture';
  const indId = content.sectors.find((s) => s.role === 'industry')?.id ?? 'industry';
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const agRel = getActiveRelation(state, agId, content);
  const indRel = getActiveRelation(state, indId, content);
  const relationCards = content.sectors.map((sector) => relationCard(sector.id, ctx)).join('');
  const shareRow = (label: string, value: number) => `<div><span>${label}</span><strong>${Math.round(value * 100)}%</strong></div>`;
  const identity = resolveIdentity(state, content);
  return `<div class="section-intro"><div><h2>生产与生产关系</h2><p>${esc(identity.ministries.agriculture)}与${esc(identity.ministries.industry)}分掌农工；以下为生产力区间与剩余归属。</p></div><button class="btn" data-action="help">查看玩法</button></div>
    ${pendingHTML(state)}<div class="grid-even">${relationCards}</div>
    <div class="grid-even" style="margin-top:16px">
      <div class="card card-flat"><div class="card-head"><h3>农业产出拆解 ${explainBtn('prod:agOutput')}</h3>${badge(`创新 ×${agRel.innovation}`, 'neutral')}</div>
        <div class="metric-row"><span>技术 / 资本 / 劳动 ${explainBtn('prod:laborA')}</span><strong>${fmt(ag.tech)} / ${fmt(ag.capital)} / ${fmt(e.laborA)}</strong></div>
        <div class="metric-row"><span>投入产出率加成 ${explainBtn('tech:effA')}</span><strong class="${rules.tech.effA ? 'delta-up' : 'muted'}">+${Math.round(rules.tech.effA * 100)}%</strong></div>
        <div class="metric-row"><span>产能利用率 / 潜在产出 ${explainBtn('prod:agPotential')}</span><strong>${fmt(e.agUtil * 100, 0)}% / ${fmt(e.agPotential)}</strong></div>
        <div class="metric-row"><span>农地指数 / 开垦 ${explainBtn('prod:agriLand')}</span><strong>${fmt(state.agLand, 1)}</strong></div>
        <div class="metric-row"><span>经营净剩余 ${explainBtn('prod:agRel')}</span><strong>${fmt(e.netRevenueA)}</strong></div>
        <div class="relation-summary">${shareRow('雇农', e.distributionA.farmLaborers ?? 0)}${shareRow('自耕农', e.distributionA.peasants ?? 0)}${shareRow('地主', e.distributionA.landlords ?? 0)}${shareRow('留存再投资', e.distributionA.retained ?? 0)}</div>
        <div class="split-mini"><span>私人留存投资<strong>${fmt(e.privateA)}</strong></span><span>农业投资<strong>${fmt(e.publicA)}</strong></span></div>
      </div>
      <div class="card card-flat"><div class="card-head"><h3>工业产出拆解 ${explainBtn('prod:indOutput')}</h3>${badge(`创新 ×${indRel.innovation}`, 'neutral')}</div>
        <div class="metric-row"><span>技术 / 资本 / 劳动 ${explainBtn('prod:laborI')}</span><strong>${fmt(ind.tech)} / ${fmt(ind.capital)} / ${fmt(e.laborI)}</strong></div>
        <div class="metric-row"><span>投入产出率加成 ${explainBtn('tech:effI')}</span><strong class="${rules.tech.effI ? 'delta-up' : 'muted'}">+${Math.round(rules.tech.effI * 100)}%</strong></div>
        <div class="metric-row"><span>产能利用率 / 潜在产出 ${explainBtn('prod:indPotential')}</span><strong>${fmt(e.indUtil * 100, 0)}% / ${fmt(e.indPotential)}</strong></div>
        <div class="metric-row"><span>铁路等级 ${explainBtn('prod:railLevel')}</span><strong>${state.railLevel} / 5</strong></div>
        <div class="metric-row"><span>经营净剩余 ${explainBtn('prod:indRel')}</span><strong>${fmt(e.netRevenueI)}</strong></div>
        <div class="relation-summary">${shareRow('工人', e.distributionI.workers ?? 0)}${shareRow('资本家', e.distributionI.capitalists ?? 0)}${shareRow('国家', e.distributionI.state ?? 0)}${shareRow('留存再投资', e.distributionI.retained ?? 0)}</div>
        <div class="split-mini"><span>私人留存投资<strong>${fmt(e.privateI)}</strong></span><span>工业投资<strong>${fmt(e.publicI)}</strong></span></div>
      </div>
    </div>
    <div class="card card-flat" style="margin-top:16px"><div class="card-head"><h3>服务与出口</h3><span class="tiny muted">知识服务按 56% / 44% 分给知识分子与小市民</span></div><div class="metric-row"><span>服务产出 ${explainBtn('prod:service')}</span><strong>${fmt(e.serviceOutput)}</strong></div><div class="metric-row"><span>出口需求 ${explainBtn('market:goods')}</span><strong>${fmt(e.exports)}</strong></div><div class="metric-row"><span>工业品总投资需求</span><strong>${fmt(e.investmentGoods)}</strong></div></div>`;
}