import type { ViewContext } from '../context';
import { fmt, fmtCompactNumber } from '../../shared/format';
import { relationPowerFactor } from '../../engine/systems/politics';
import { badge, bar, esc, explainBtn } from '../components/primitives';
import { portraitHTML } from '../components/portrait';

export function groupModal(ctx: ViewContext, groupId: string): string {
  const { state, snapshot, content } = ctx;
  const def = content.groupMap[groupId];
  const g = state.groups[groupId];
  if (!def || !g) return '';
  const gm = snapshot.metrics.groups[groupId];
  const power = snapshot.metrics.powers[groupId] ?? 0;
  const powerFactor = relationPowerFactor(state, content, groupId);
  const powerFactorTitle = `农业：${powerFactor.agriculture.relationName} ×${fmtCompactNumber(powerFactor.agriculture.multiplier)}；工业：${powerFactor.industry.relationName} ×${fmtCompactNumber(powerFactor.industry.multiplier)}`;
  const popShare = g.pop / Math.max(snapshot.metrics.population, 1) * 100;

  // 当前制度下该群体的主要好恶，来自各法律选项的 prefs。
  const stances: Array<{ name: string; value: number }> = [];
  for (const group of content.lawGroups) {
    const law = content.getLaw(group.id, state.laws[group.id]);
    if (!law) continue;
    stances.push({ name: law.name, value: law.prefs[def.id] ?? 0 });
  }
  const likes = stances.filter((s) => s.value > 0).sort((a, b) => b.value - a.value).slice(0, 4);
  const dislikes = stances.filter((s) => s.value < 0).sort((a, b) => a.value - b.value).slice(0, 4);

  const historyReports = state.reports
    .map((r) => ({ report: r, entry: r.groups.find((x) => x.groupId === groupId) }))
    .filter((x) => Boolean(x.entry))
    .slice(-5)
    .reverse();
  const latest = historyReports[0]?.entry;
  const trendRows = historyReports.map(({ report, entry }) => `<div class="group-history-row"><span class="tiny muted">${report.year} 年</span><span>${badge(entry!.mood, entry!.mood === '满意' || entry!.mood === '安稳' ? 'good' : entry!.mood === '观望' ? 'neutral' : 'bad')}</span><span class="small">支持 ${fmt(entry!.approval, 0)}（${entry!.approvalDelta >= 0 ? '+' : ''}${fmt(entry!.approvalDelta, 1)}）</span><span class="small">收入 ${entry!.incomeDeltaPct >= 0 ? '+' : ''}${fmt(entry!.incomeDeltaPct, 1)}%</span><span class="small">激进 ${fmt(entry!.radicalism, 0)}</span></div>`).join('');

  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico" style="background:${esc(def.color)}"></span><h2>${esc(def.name)}档案</h2>${badge(`人口占比 ${fmt(popShare, 1)}%`, 'neutral')}</div><p class="help-text">${esc(def.role)}</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>
    <div class="group-profile">
      <div class="group-profile-art">${portraitHTML(def.id, { size: 'lg', color: def.color, showName: true })}</div>
      <div class="group-profile-main">
        <div class="group-profile-stats">
          <div><span class="tiny muted">政治权力 ${explainBtn(`group:${def.id}:power`)}</span><strong>${fmt(power)}%</strong><div class="tiny muted" title="${esc(powerFactorTitle)}">生产关系倍率 ×${fmtCompactNumber(powerFactor.total)}</div></div>
          <div><span class="tiny muted">支持率 ${explainBtn(`group:${def.id}:approval`)}</span><strong>${fmt(g.approval, 0)}</strong></div>
          <div><span class="tiny muted">激进程度 ${explainBtn(`group:${def.id}:radicalism`)}</span><strong>${fmt(g.radicalism, 0)}</strong></div>
          <div><span class="tiny muted">组织度 ${explainBtn(`group:${def.id}:organization`)}</span><strong>${fmt(g.organization, 0)}</strong></div>
          <div><span class="tiny muted">人口（万） ${explainBtn(`group:${def.id}:pop`)}</span><strong>${fmt(g.pop, 0)}</strong></div>
          <div><span class="tiny muted">财富 ${explainBtn(`group:${def.id}:wealth`)}</span><strong>${fmt(g.wealth)}</strong></div>
          <div><span class="tiny muted">人均实际收入 ${explainBtn(`group:${def.id}:real`)}</span><strong>${fmt(gm.real, 1)} 元</strong></div>
          <div><span class="tiny muted">食物支出占比</span><strong>${Math.round(def.consumption.food * 100)}%</strong></div>
        </div>
        <div class="dual-meter" style="margin-top:8px"><div><span>支持 ${fmt(g.approval, 0)}</span>${bar(g.approval)}</div><div><span>激进 ${fmt(g.radicalism, 0)}</span>${bar(g.radicalism, 'red')}</div></div>
      </div>
    </div>
    <div class="group-stances"><div><div class="tiny muted" style="margin-bottom:4px">现行制度中支持</div><div class="option-tags">${likes.length ? likes.map((s) => badge(`${s.name} +${s.value}`, 'good')).join('') : '<span class="tiny muted">暂无特别满意的现行制度</span>'}</div></div><div><div class="tiny muted" style="margin-bottom:4px">现行制度中不满</div><div class="option-tags">${dislikes.length ? dislikes.map((s) => badge(`${s.name} ${s.value}`, 'bad')).join('') : '<span class="tiny muted">暂无特别反对的现行制度</span>'}</div></div></div>
    ${latest ? `<div class="group-voice"><div class="report-subhead"><strong>最近一次施政报告中的声音</strong><span class="tiny muted">${historyReports[0].report.year} 年 · ${historyReports[0].report.country}</span></div><blockquote class="report-voice">“${esc(latest.sentiment)}”</blockquote><div class="report-expect"><span class="tiny muted">期许</span>${esc(latest.expectation)}</div></div><div class="group-history">${trendRows}</div>` : '<div class="empty">尚未发布施政报告；每 4 年报告中将记录该群体的感悟与期许。</div>'}
    <div class="modal-foot"><span class="tiny muted">群体态度会随制度、收入、税负与组织度变化，并通过支持率与激进程度反馈到稳定与改革。</span><button class="btn btn-small" data-action="close-modal">关闭</button></div>`;
}