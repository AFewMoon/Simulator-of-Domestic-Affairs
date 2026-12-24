import type { ViewContext } from '../context';
import type { ReportMetrics, StateReport } from '../../engine/types';
import { recommendedPromises } from '../../engine/systems/report';
import { fmt } from '../../shared/format';
import { badge, esc, explainBtn } from '../components/primitives';
import { portraitHTML } from '../components/portrait';
import { iconSVG } from '../svg/icons';

function deltaText(cur: number, prev: number, digits = 1, suffix = ''): { delta: string; tone: string } {
  const d = cur - prev;
  if (Math.abs(d) < 0.0001) return { delta: '持平', tone: 'neutral' };
  const up = d > 0;
  return {
    delta: `${up ? '+' : '−'}${fmt(Math.abs(d), digits)}${suffix}`,
    tone: up ? 'good' : 'bad'
  };
}

export function reportModal(ctx: ViewContext, reportId?: string): string {
  const { state, snapshot, content } = ctx;
  const report: StateReport | undefined = reportId
    ? state.reports.find((r) => r.id === reportId)
    : (state.pendingReport ?? state.reports[state.reports.length - 1]);
  if (!report) {
    return `<div class="modal-head"><div><h2>施政报告</h2></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div><div class="empty">尚无施政报告。每满 4 年（16 季）将在季度结算后发布一份。</div>`;
  }
  const prev: ReportMetrics = report.prevMetrics ?? report.metrics;
  const cur = report.metrics;
  const isPending = state.pendingReport?.id === report.id;

  const metricCards: Array<{ label: string; prev: string; cur: string; tone: string; delta: string; key?: string }> = [
    { label: '实际生产总值', prev: fmt(prev.gdp), cur: fmt(cur.gdp), ...deltaText(cur.gdp, prev.gdp, 1), key: 'kpi:gdp' },
    { label: '人均 GDP', prev: fmt(prev.gdpPerCapita, 1), cur: fmt(cur.gdpPerCapita, 1), ...deltaText(cur.gdpPerCapita, prev.gdpPerCapita, 1) },
    { label: '人口（万）', prev: fmt(prev.population, 0), cur: fmt(cur.population, 0), ...deltaText(cur.population, prev.population, 0) },
    { label: '民生指数', prev: fmt(prev.living), cur: fmt(cur.living), ...deltaText(cur.living, prev.living, 1), key: 'kpi:living' },
    { label: '全国稳定', prev: fmt(prev.stability), cur: fmt(cur.stability), ...deltaText(cur.stability, prev.stability, 1), key: 'kpi:stability' },
    { label: '国库', prev: fmt(prev.treasury), cur: fmt(cur.treasury), ...deltaText(cur.treasury, prev.treasury, 1), key: 'kpi:treasury' },
    { label: '债务率', prev: `${fmt(prev.debtRatio * 100, 1)}%`, cur: `${fmt(cur.debtRatio * 100, 1)}%`, ...deltaText(cur.debtRatio * 100, prev.debtRatio * 100, 1, ' 点') },
    { label: '吉尼系数', prev: fmt(prev.gini, 3), cur: fmt(cur.gini, 3), ...deltaText(cur.gini, prev.gini, 3) },
    { label: '出口', prev: fmt(prev.exports), cur: fmt(cur.exports), ...deltaText(cur.exports, prev.exports, 1) },
    { label: '教育', prev: fmt(prev.education), cur: fmt(cur.education), ...deltaText(cur.education, prev.education, 1) },
    { label: '行政', prev: fmt(prev.admin), cur: fmt(cur.admin), ...deltaText(cur.admin, prev.admin, 1) },
    { label: '工业产出', prev: fmt(prev.industrialOutput), cur: fmt(cur.industrialOutput), ...deltaText(cur.industrialOutput, prev.industrialOutput, 1) },
    { label: '城市化率', prev: `${fmt(prev.urbanization * 100, 1)}%`, cur: `${fmt(cur.urbanization * 100, 1)}%`, ...deltaText(cur.urbanization * 100, prev.urbanization * 100, 1, ' 点') },
    { label: '平均生产力', prev: fmt(prev.pfAvg), cur: fmt(cur.pfAvg), ...deltaText(cur.pfAvg, prev.pfAvg, 1) },
    { label: '已研究科技', prev: `${prev.techs} 项`, cur: `${cur.techs} 项`, ...deltaText(cur.techs, prev.techs, 0, ' 项') },
    { label: '言论制度阶段', prev: `第 ${prev.expressionStage} 阶`, cur: `第 ${cur.expressionStage} 阶`, ...deltaText(cur.expressionStage, prev.expressionStage, 0, ' 阶') }
  ];

  const outcome = report.promiseOutcome;
  const active = state.activePromise;
  const canChoose = isPending && !state.gameOver && !active;
  const recommended = recommendedPromises(state, snapshot, content);
  const recommendedIds = new Set(recommended.map((p) => p.id));
  const reportYear = report.year;
  const dismissedBtn = isPending
    ? `<button class="btn btn-primary" data-action="dismiss-report">阅毕，继续施政 →</button>`
    : '';

  const groupsHTML = report.groups.map((g) => {
    const def = content.groupMap[g.groupId];
    const tone = g.approvalDelta > 1 ? 'good' : g.approvalDelta < -1 ? 'bad' : 'neutral';
    return `<article class="report-group">
      ${portraitHTML(g.groupId, { size: 'mini', color: def?.color })}
      <div class="report-group-body">
        <div class="report-group-head"><strong>${esc(g.name)}</strong>${badge(g.mood, g.mood === '满意' || g.mood === '安稳' ? 'good' : g.mood === '观望' ? 'neutral' : 'bad')}</div>
        <div class="tiny muted">人口占比 ${fmt(g.popShare * 100, 1)}% · 支持 ${fmt(g.approval, 0)} <span class="${tone === 'good' ? 'delta-up' : tone === 'bad' ? 'delta-down' : ''}">(${g.approvalDelta >= 0 ? '+' : ''}${fmt(g.approvalDelta, 1)})</span> · 实际收入 ${g.incomeDeltaPct >= 0 ? '+' : ''}${fmt(g.incomeDeltaPct, 1)}% · 组织度 ${fmt(g.organization, 0)}</div>
        <blockquote class="report-voice">“${esc(g.sentiment)}”</blockquote>
        <div class="report-expect"><span class="tiny muted">期许</span>${esc(g.expectation)}</div>
      </div>
    </article>`;
  }).join('');

  const promiseSection = (() => {
    if (outcome) {
      return `<div class="report-promise ${outcome.fulfilled ? 'ok' : 'fail'}"><div class="report-promise-head"><strong>${outcome.fulfilled ? '上期承诺已兑现' : '上期承诺未兑现'}：${esc(outcome.title)}</strong>${badge(outcome.fulfilled ? '兑现' : '失信', outcome.fulfilled ? 'good' : 'bad')}</div><div class="small">${esc(outcome.summary)}</div><div class="tiny muted">${esc(outcome.rewardText)}</div></div>`;
    }
    if (active) {
      return `<div class="report-promise"><div class="report-promise-head"><strong>施政承诺施行中：${esc(active.title)}</strong>${badge(`至 ${active.dueYear} 年`, 'neutral')}</div><div class="small">${esc(active.desc)}</div><div class="tiny muted">到期自动验收并结算奖惩；新承诺须待下期报告。</div></div>`;
    }
    if (!canChoose) return '';
    const card = (id: string, compact = false) => {
      const def = content.getPromise(id);
      if (!def) return '';
      const rec = recommendedIds.has(def.id);
      const gname = def.groupId ? content.groupMap[def.groupId]?.name : '';
      return `<div class="promise-option ${compact ? 'compact' : ''} ${rec ? 'reco' : ''}">${rec ? badge('推荐', 'good') : ''}<strong>${esc(def.title)}</strong><p>${esc(def.desc)}</p><div class="tiny muted">${gname ? `关联群体：${esc(gname)} · ` : ''}任期：${reportYear}—${reportYear + 4} 年</div><button class="btn btn-small ${rec ? 'btn-dark' : ''}" data-action="choose-promise" data-promise="${esc(def.id)}">许下承诺</button></div>`;
    };
    return `<div class="report-promise-section"><div class="report-subhead"><strong>新一期施政承诺</strong><span class="tiny muted">任选一项（或跳过）；4 年后验收，兑现奖励、失信受罚</span></div><div class="promise-options">${recommended.map((p) => card(p.id)).join('')}</div><details class="details-more"><summary>查看全部 ${content.promises.length} 项承诺</summary><div class="details-body"><div class="promise-options all">${content.promises.map((p) => card(p.id, true)).join('')}</div></div></details></div>`;
  })();

  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico">${iconSVG('book')}</span><h2>${reportYear} 年施政报告</h2>${badge(`${report.periodLabel} 年`, 'neutral')}</div><p class="help-text">${esc(report.country)} · ${esc(report.centralOrgan)} · 每 4 年例行发布 · 第 ${report.turn} 季</p></div>${isPending ? '' : '<button class="close" data-action="close-modal" aria-label="关闭">×</button>'}</div>
    <div class="report-banner">${portraitHTML('narrator', { size: 'mini' })}<div><strong>《${esc(report.country)}四年施政纪要》</strong><div class="small">${esc(report.highlights[0] ?? '')}</div><div class="tiny muted">${esc(report.highlights[1] ?? '')}</div></div></div>
    <div class="report-metrics">${metricCards.map((m) => `<div class="report-metric"><span class="tiny muted">${esc(m.label)}${m.key ? ` ${explainBtn(m.key)}` : ''}</span><strong>${m.cur}</strong><div class="tiny"><span class="muted">${m.prev} → </span><span class="${m.tone === 'good' ? 'delta-up' : m.tone === 'bad' ? 'delta-down' : 'muted'}">${esc(m.delta)}</span></div></div>`).join('')}</div>
    <details class="details-more" open><summary>本期宏观变化摘要 <span class="small muted">${report.highlights.length} 条</span></summary><div class="details-body"><ul class="report-highlights">${report.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div></details>
    ${promiseSection}
    <div class="report-subhead" style="margin-top:12px"><strong>${report.groups.length} 类群体的感悟与期许</strong><span class="tiny muted">基于支持率、激进程度与实际收入变化生成</span></div>
    <div class="report-groups">${groupsHTML}</div>
    <div class="modal-foot report-foot"><span class="tiny muted">${isPending ? '阅读完毕后请继续施政；未关闭前不能推进下一季度。' : '历史报告仅供回看。'}</span>${dismissedBtn}</div>`;
}