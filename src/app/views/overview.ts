import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { getActiveRelation } from '../../engine/systems/production';
import { heroSceneSVG } from '../svg/heroScene';
import { iconSVG } from '../svg/icons';
import { eventHTML } from '../components/event';
import { diagnosisHTML } from '../components/diagnostics';
import { badge, esc, explainBtn, logsHTML, marketHTML, pendingHTML, powerHTML, relationCard } from '../components/primitives';

function coreLoopHTML(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const m = snapshot.metrics;
  const fit = (m.fitA.value + m.fitI.value) / 2 * 100;
  const ag = content.sectors.find((s) => s.role === 'agriculture') ?? content.sectors[0];
  const ind = content.sectors.find((s) => s.role === 'industry') ?? content.sectors[1];
  const agRel = ag ? getActiveRelation(state, ag.id, content) : undefined;
  const indRel = ind ? getActiveRelation(state, ind.id, content) : undefined;
  return `<div class="card"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('chart')}</span><h2>结构闭环</h2></div>${badge(fit >= 88 ? '关系总体适配' : fit >= 70 ? '存在结构性摩擦' : '关系明显失配', fit >= 88 ? 'good' : fit >= 70 ? 'warn' : 'bad')}</div>
    <div class="core-loop"><div class="loop-node"><strong>生产力 ${fmt(m.pfAvg)} ${explainBtn('prod:pfA')}</strong><span>技术 · 资本 · 教育 · 铁路</span></div><div class="loop-arrow">→</div><div class="loop-node"><strong>关系适配 ${fmt(fit, 0)}% ${explainBtn('prod:fitA')}</strong><span>${agRel?.name ?? '—'} / ${indRel?.name ?? '—'}</span></div><div class="loop-arrow">→</div><div class="loop-node"><strong>民生 ${fmt(m.living)} ${explainBtn('kpi:living')}</strong><span>分配 · 税负 · 短缺 · CPI</span></div><div class="loop-arrow">→</div><div class="loop-node"><strong>合法性 ${fmt(state.legitimacy)} ${explainBtn('kpi:stability')}</strong><span>权力 · 组织 · 政体</span></div></div></div>`;
}

export function overviewView(ctx: ViewContext): string {
  const { state } = ctx;
  const relationCards = ctx.content.sectors.map((sector) => relationCard(sector.id, ctx)).join('');
  const nextIn = 16 - (state.turn % 16);
  const lastReport = state.reports[state.reports.length - 1];
  const reportStrip = state.pendingReport
    ? `<div class="notice report-strip"><strong>待阅：${state.pendingReport.year} 年施政报告</strong><span class="small muted">请先查阅报告再推进下一季度</span><button class="btn btn-small btn-dark" data-action="open-report">查阅报告</button></div>`
    : state.activePromise
      ? `<div class="notice report-strip"><strong>施政承诺：${esc(state.activePromise.title)}</strong><span class="small muted">${state.activePromise.dueYear} 年验收 · 距下次报告 ${nextIn} 季</span></div>`
      : lastReport
        ? `<div class="notice report-strip"><strong>最近报告：${lastReport.year} 年</strong><span class="small muted">距下次施政报告还有 ${nextIn} 季</span><button class="btn btn-small" data-action="open-report">回看报告</button></div>`
        : `<div class="notice report-strip"><strong>首份施政报告</strong><span class="small muted">任期第 16 季（1854 年）发布，距发布还有 ${nextIn} 季</span></div>`;
  return `${eventHTML(ctx)}<div class="stack">${heroSceneSVG(ctx.state)}${coreLoopHTML(ctx)}${diagnosisHTML(ctx)}<div class="grid-even">${relationCards}</div><div class="grid-2"><div class="stack">${marketHTML(ctx)}${powerHTML(ctx)}</div><div class="card card-flat"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('book')}</span><h3>施政记录</h3></div><button class="btn btn-small" data-tab="history">全部历史</button></div>${reportStrip}${pendingHTML(state)}${logsHTML(state, 5)}</div></div></div>`;
}