import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { getActiveRelation } from '../../engine/systems/production';
import { medalSVG } from '../svg/medal';
import { badge, esc } from '../components/primitives';

export function endingModal(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const e = state.ending;
  if (!e) return '';
  const m = snapshot.metrics;
  const kindLabel = e.kind === 'forced' ? '提前终止' : e.kind === 'early' ? '提前结算' : '任期届满';
  const tone = e.kind === 'forced' ? 'red' : (e.score >= 85 || e.title === '协同现代化') ? 'green' : e.score >= 70 ? 'amber' : 'gray';
  const agId = content.sectors.find((s) => s.role === 'agriculture')?.id ?? 'agriculture';
  const indId = content.sectors.find((s) => s.role === 'industry')?.id ?? 'industry';
  const agRel = getActiveRelation(state, agId, content);
  const indRel = getActiveRelation(state, indId, content);
  return `<div class="modal-head"><div><div style="display:flex;gap:9px;align-items:center;flex-wrap:wrap"><h2>${esc(e.title)}</h2>${badge(kindLabel, e.kind === 'full' ? 'good' : e.kind === 'early' ? 'warn' : 'bad')}</div><p class="help-text">${esc(e.text)}</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div><div class="ending-summary"><div class="ending-score">${e.score}<span style="font-size:16px;color:var(--muted)"> / 综合</span></div><div class="ending-medal">${medalSVG(tone)}</div></div><div class="ending-metrics"><div><span>已施政年数</span><strong>${fmt(e.years || 0, 1)} 年</strong></div><div><span>平均生产力</span><strong>${fmt(m.pfAvg)}</strong></div><div><span>民生指数</span><strong>${fmt(m.living)}</strong></div><div><span>全国稳定</span><strong>${fmt(state.stability, 0)}</strong></div><div><span>债务 / 产值</span><strong>${fmt(state.debt / Math.max(m.gdpNom || m.gdp, 1) * 100, 0)}%</strong></div></div><div class="notice">${kindLabel} · 年均实际增长 ${fmt(e.annualGrowth || 0, 2)}% · 累计增长 ${fmt(e.totalGrowth || 0, 1)}% · 基尼 ${fmt(m.gini, 2)} · 人口 ${fmt(m.population, 0)} 万<br>农业：${esc(agRel.name)} · 工业：${esc(indRel.name)} · 政体：${esc(content.getLaw('polity', state.laws.polity)?.name ?? '—')} · 科技 ${(state.techs || []).length}/${content.techs.length} · 铁路 ${state.railLevel}/5</div><div style="display:flex;gap:9px;justify-content:flex-end"><button class="btn" data-action="close-modal">回看历史</button><button class="btn btn-dark" data-action="restart">再次施政</button></div>`;
}