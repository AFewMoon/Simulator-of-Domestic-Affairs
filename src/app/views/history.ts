import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { sparkline } from '../svg/charts';
import { iconSVG } from '../svg/icons';
import { explainBtn, logFilterHTML, logsHTML, badge, esc } from '../components/primitives';
import { portraitHTML } from '../components/portrait';

export function historyView(ctx: ViewContext): string {
  const { state, snapshot } = ctx;
  const h = state.history;
  const m = snapshot.metrics;
  const active = ctx.ui?.logFilter ?? 'all';
  const charts: Array<[string, number[], string, string, string]> = [
    ['生产总值', h.map((x) => x.gdp), '#27635c', fmt(m.gdp), 'kpi:gdp'],
    ['人口（万）', h.map((x) => x.population ?? m.population), '#5d7f89', fmt(m.population, 0), 'group:farmLaborers:pop'],
    ['民生指数', h.map((x) => x.living), '#a87522', fmt(m.living), 'kpi:living'],
    ['全国稳定', h.map((x) => x.stability), '#416a86', fmt(state.stability), 'kpi:stability'],
    ['平均生产力', h.map((x) => x.pf), '#87584c', fmt(m.pfAvg), 'prod:pfA'],
    ['出口需求', h.map((x) => x.exports ?? m.exports), '#4f7567', fmt(m.exports), 'market:goods'],
    ['科技点', h.map((x) => x.techPoints || 0), '#6d5c8f', fmt(state.techPoints, 0), 'kpi:techPoints']
  ];
  const filteredCount = active !== 'all' ? state.logs.filter((l) => l.category === active).length : state.logs.length;
  const reports = state.reports.slice().reverse();
  const reportsHTML = reports.length
    ? `<div class="report-archive">${reports.map((r) => {
        const gdpDelta = r.prevMetrics?.gdp ? (r.metrics.gdp / r.prevMetrics.gdp - 1) * 100 : 0;
        const isPending = state.pendingReport?.id === r.id;
        const moodSummary = r.groups.map((g) => `${g.name}${g.mood}`).join(' · ');
        return `<article class="report-archive-card"><div class="report-archive-head">${portraitHTML('narrator', { size: 'mini' })}<div><strong>${r.year} 年施政报告</strong><div class="tiny muted">${esc(r.country)} · ${esc(r.centralOrgan)} · ${esc(r.periodLabel)}</div></div>${isPending ? badge('待阅', 'warn') : r.promiseOutcome ? badge(r.promiseOutcome.fulfilled ? '承诺兑现' : '承诺失信', r.promiseOutcome.fulfilled ? 'good' : 'bad') : ''}</div><div class="report-archive-metrics"><span>GDP ${fmt(r.metrics.gdp)} <em class="${gdpDelta >= 0 ? 'delta-up' : 'delta-down'}">${gdpDelta >= 0 ? '+' : ''}${fmt(gdpDelta, 1)}%</em></span><span>民生 ${fmt(r.metrics.living)}</span><span>稳定 ${fmt(r.metrics.stability, 0)}</span><span>债务率 ${fmt(r.metrics.debtRatio * 100, 1)}%</span></div><div class="tiny muted report-archive-moods">${esc(moodSummary)}</div><div class="report-archive-foot"><span class="tiny muted">${esc(r.highlights[0] ?? '')}</span><button class="btn btn-small" data-action="open-report" data-report="${esc(r.id)}">查看报告</button></div></article>`;
      }).join('')}</div>`
    : '<div class="empty">尚无施政报告。任期每满 4 年（16 季），季度结算后将发布一份包含宏观变化与七类群体心声的施政报告。</div>';
  const promiseHTML = state.activePromise
    ? `<div class="notice report-promise-line"><strong>当前施政承诺：${esc(state.activePromise.title)}</strong> <span class="small muted">至 ${state.activePromise.dueYear} 年验收 · ${esc(state.activePromise.desc)}</span></div>`
    : '';
  return `<div class="section-intro"><div><h2>施政历史</h2><p>曲线各自比较开局区间，关注改革拐点；提前结算按年限折算。日志记录每季经济、阶层动向、改革、事件与工具。</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-small" data-action="export-json">导出 JSON</button><button class="btn btn-small" data-action="export-log">导出施政日志</button></div></div>
    <div class="card" style="margin-bottom:16px"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('book')}</span><h3>历次施政报告</h3></div><span class="small muted">每 4 年一份 · 保留最近 24 份</span></div>${promiseHTML}${reportsHTML}</div>
    <div class="charts">${charts.map((c) => `<div class="chart-box"><div class="chart-head"><span>${c[0]} ${explainBtn(c[4])}</span><strong>${c[3]}</strong></div>${sparkline(c[1], c[2])}<div class="tiny muted">开局 ${fmt(c[1][0] ?? 0, 0)} · 高 ${fmt(Math.max(...(c[1].length ? c[1] : [0])), 0)} · 低 ${fmt(Math.min(...(c[1].length ? c[1] : [0])), 0)}</div></div>`).join('')}</div><div class="card" style="margin-top:16px"><div class="card-head"><div class="title-row"><h3>完整日志</h3><span class="small muted">${filteredCount} / ${state.logs.length} 条 · 上限保留 ${state.logs.length >= 4000 ? '4000' : '最新记录'}</span></div>${logFilterHTML(active)}</div>${logsHTML(state, 400, { full: true, filter: active })}</div>`;
}