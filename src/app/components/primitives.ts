import type { ViewContext } from '../context';
import type { GroupDef, RelationDef } from '../../content/schema';
import type { EconomyDetail, LogEntry } from '../../engine/types';
import { clamp, fmt, fmtCompactNumber } from '../../shared/format';
import { effectiveWageShare, getActiveRelation, relationFit } from '../../engine/systems/production';
import { sectorArtSVG } from '../svg/sectorArt';
import { iconSVG } from '../svg/icons';
import { powerDonutSVG } from '../svg/charts';

export function esc(v: unknown): string {
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export function bar(value: number, color = '', max = 100): string {
  return `<div class="bar-track"><div class="bar-fill ${color}" style="width:${clamp(value / max * 100, 0, 100)}%"></div></div>`;
}

export function badge(text: string, tone = 'neutral'): string {
  return `<span class="badge ${tone}">${esc(text)}</span>`;
}

/** 生产关系对上层建筑的权力倍率标签（如“地主 ×1.35”）。 */
export function relationPowerTagsHTML(rel: RelationDef, content: ViewContext['content']): string {
  const entries = Object.entries(rel.power ?? {});
  if (!entries.length) return '';
  const tags = entries.map(([id, mult]) => {
    const name = content.groupMap[id]?.name ?? id;
    return badge(`${name} ×${fmtCompactNumber(mult)}`, mult > 1 ? 'good' : mult < 1 ? 'bad' : 'neutral');
  }).join('');
  return `<div class="option-tags relation-power-tags"><span class="tiny muted">上层建筑倍率</span>${tags}</div>`;
}

/** 按政治权力从高到低排列群体；数值并列时保持内容包原顺序。 */
export function sortGroupsByPower(groups: GroupDef[], powers: Record<string, number>): GroupDef[] {
  return groups
    .map((def, index) => ({ def, index, power: powers[def.id] ?? 0 }))
    .sort((a, b) => b.power - a.power || a.index - b.index)
    .map((x) => x.def);
}

/** 七类人群“现行 → 推行后”权力份额推演（选举制度与生产关系共用）。 */
export function powerPreviewHTML(
  groups: GroupDef[],
  before: Record<string, number>,
  after: Record<string, number>,
  targetName: string
): string {
  const rows = groups.map((def, index) => {
    const from = before[def.id] ?? 0;
    const to = after[def.id] ?? 0;
    return { def, from, to, delta: to - from, index };
  }).sort((a, b) => b.to - a.to || b.from - a.from || a.index - b.index);
  const topGainers = [...rows].filter((r) => r.delta > 0.05).sort((a, b) => b.delta - a.delta).slice(0, 2);
  const topLine = topGainers.length
    ? `主要受益：${topGainers.map((r) => `${esc(r.def.name)} <b>+${fmt(r.delta, 1)}</b>`).join('、')}`
    : '相对现行制度无人获益';
  return `<div class="power-preview" aria-label="权力份额推演">
      <div class="power-preview-head"><span>权力份额推演</span><span class="tiny muted">现行 → ${esc(targetName)}</span></div>
      <div class="power-preview-rows">${rows.map((r) => {
        const cls = r.delta > 0.05 ? 'up' : r.delta < -0.05 ? 'down' : 'flat';
        return `<div class="power-preview-row" style="background:linear-gradient(90deg,${r.def.color}33 ${Math.max(0, Math.min(100, r.to))}%,#f1f3ee ${Math.max(0, Math.min(100, r.to))}%)"><span class="pp-name"><i class="dot" style="background:${r.def.color}"></i>${esc(r.def.name)}</span><span class="pp-flow"><span class="pp-from">${fmt(r.from, 1)}%</span><span class="pp-arrow">→</span><b class="pp-to">${fmt(r.to, 1)}%</b></span><em class="pp-delta ${cls}">${r.delta > 0.05 ? '+' : ''}${fmt(r.delta, 1)}</em></div>`;
      }).join('')}</div>
      <div class="power-preview-foot">${topLine} · 合计 100%</div>
    </div>`;
}

export function trend(n: number, suffix = ''): string {
  if (Math.abs(n) < 0.05) return '<span class="muted">持平</span>';
  return `<span class="${n > 0 ? 'delta-up' : 'delta-down'}">${n > 0 ? '↑' : '↓'} ${fmt(Math.abs(n), 1)}${suffix}</span>`;
}

/** 可点击的“计算逻辑”入口：任何数值旁都可放置。 */
export function explainBtn(key: string, label = ''): string {
  return `<button type="button" class="explain-btn" data-action="explain" data-explain="${esc(key)}" title="查看计算逻辑" aria-label="查看计算逻辑">${label ? `<span>${esc(label)}</span>` : ''}?</button>`;
}

export function pendingHTML(state: ViewContext['state']): string {
  const p = state.pendingReform;
  if (!p) return '';
  const done = p.duration - p.remaining;
  return `<div class="pending"><div style="display:flex;justify-content:space-between;gap:10px"><strong>正在推行：${esc(p.name)}</strong><span class="small">还需 ${p.remaining} / ${p.duration} 季</span></div>${bar(done / p.duration * 100, 'amber')}<div class="tiny muted" style="margin-top:5px">启动支持 ${Math.round(p.support)}% · 政治资本 ${p.cost}</div></div>`;
}

export const LOG_CATEGORY_LABELS: Record<string, string> = {
  all: '全部', economy: '经济', fiscal: '财政', politics: '政治', society: '社会',
  reform: '改革', tech: '科技', event: '事件', tool: '工具', milestone: '里程碑', crisis: '危机', report: '施政报告'
};

function logItemHTML(l: LogEntry, expanded: boolean): string {
  const cat = l.category || 'milestone';
  const details = l.details?.length
    ? `<details class="log-details"${expanded ? ' open' : ''}><summary>展开明细（${l.details.length} 项）</summary><ul>${l.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></details>`
    : '';
  return `<li class="log-entry ${esc(l.type || '')} cat-${esc(cat)}"><div class="log-line"><span class="log-date">${esc(l.date || `第 ${l.turn} 季`)}</span><span class="log-cat">${esc(LOG_CATEGORY_LABELS[cat] ?? cat)}</span><strong class="log-title">${esc(l.title || '施政记录')}</strong></div><div class="log-text">${esc(l.text)}</div>${details}</li>`;
}

export function logsHTML(state: ViewContext['state'], limit = 7, opts: { full?: boolean; filter?: string } = {}): string {
  if (!state.logs.length) return '<div class="empty">尚无施政记录</div>';
  const filter = opts.filter && opts.filter !== 'all' ? opts.filter : '';
  const list = (filter ? state.logs.filter((l) => (l.category || 'milestone') === filter) : state.logs).slice(0, limit);
  if (!list.length) return '<div class="empty">该分类暂无记录</div>';
  return `<ul class="log-list">${list.map((l, i) => logItemHTML(l, !!opts.full && i < 3)).join('')}</ul>`;
}

/** 日志分类筛选条（历史页使用）。 */
export function logFilterHTML(active: string): string {
  return `<div class="log-filters">${Object.entries(LOG_CATEGORY_LABELS).map(([id, label]) => `<button class="chip ${active === id ? 'active' : ''}" data-action="filter-log" data-filter="${id}">${label}</button>`).join('')}</div>`;
}

/** 预算预览：可直接传入实时 computeEconomy 的结果，也可用于整页渲染。 */
export function budgetPreviewHTML(e: EconomyDetail): string {
  return `<div><span>法定总预算 ${explainBtn('fin:expenses')}</span><strong>${fmt(e.totalBudget)}</strong></div><div><span>税收及国营上缴 ${explainBtn('fin:taxRevenue')}</span><strong>${fmt(e.taxRevenue + e.stateProfit)}</strong></div><div><span>预算支出（含付息）</span><strong>${fmt(e.expenses)}</strong></div><div><span>预算结余</span><strong>${fmt(e.unallocatedBudget)}</strong></div><div><span>预计财政净额 ${explainBtn('fin:treasuryNet')}</span><strong class="${e.treasuryNet >= 0 ? 'delta-up' : 'delta-down'}">${e.treasuryNet >= 0 ? '+' : ''}${fmt(e.treasuryNet)}</strong></div>`;
}

export function relationCard(sectorId: string, ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const m = snapshot.metrics;
  const e = snapshot.economy;
  const x = state.sectors[sectorId];
  const sectorDef = content.sectorMap[sectorId];
  const r = getActiveRelation(state, sectorId, content);
  const fit = relationFit(state, sectorId, x.relation, content);
  const isAg = sectorDef?.role === 'agriculture';
  const effShare = effectiveWageShare(state, sectorId, x.relation, content, snapshot.rules);
  const output = isAg ? m.foodSupply : m.goodsSupply;
  const labor = isAg ? e.laborA : e.laborI;
  const title = sectorDef?.name ?? sectorId;
  const art = sectorArtSVG(sectorDef?.art ?? (isAg ? 'farm' : 'factory'), state);
  const fitKey = isAg ? 'prod:fitA' : 'prod:fitI';
  const relKey = isAg ? 'prod:agRel' : 'prod:indRel';
  const outKey = isAg ? 'prod:agOutput' : 'prod:indOutput';
  const laborKey = isAg ? 'prod:laborA' : 'prod:laborI';
  return `<article class="card card-flat">
    <div class="card-head"><div class="sector-title"><div class="sector-art">${art}</div><div><h3>${esc(title)}</h3><div class="sector-relation">${esc(r.name)} ${explainBtn(relKey)}</div></div></div>${badge(fit.label, fit.tone)}</div>
    ${relationPowerTagsHTML(r, content)}
    <div style="display:flex;justify-content:space-between;align-items:end;gap:12px"><div><div class="tiny muted">适配度 ${explainBtn(fitKey)}</div><div class="fit-number">${Math.round(fit.value * 100)}<span style="font-size:15px">%</span></div></div><div style="text-align:right"><div class="tiny muted">生产力 ${explainBtn(isAg ? 'prod:pfA' : 'prod:pfI')}</div><strong style="font-family:Georgia,serif;font-size:24px">${fmt(fit.pf)}</strong><div class="tiny muted">最适 ${r.ideal}</div></div></div>
    ${bar(fit.value * 100, fit.tone === 'bad' ? 'red' : fit.tone === 'warn' ? 'amber' : '')}
    <div class="sector-stats"><div class="mini-stat"><span>技术</span><strong>${fmt(x.tech)}</strong></div><div class="mini-stat"><span>资本</span><strong>${fmt(x.capital)}</strong></div><div class="mini-stat"><span>劳动 ${explainBtn(laborKey)}</span><strong>${fmt(labor)}</strong></div></div>
    <div class="metric-row"><span class="muted small">产出 ${explainBtn(outKey)} / 价格</span><strong>${fmt(output)} / ${fmt(x.price, 2)}</strong></div>
    <div class="metric-row"><span class="muted small">劳动份额（含劳动法） ${explainBtn(relKey)}</span><strong>${Math.round(effShare * 100)}%</strong></div>
    <div class="sector-foot"><span class="tiny muted">区间 ${r.min}—${r.max} · 创新 ×${r.innovation}</span><button class="btn btn-small" data-action="open-relation" data-sector="${sectorId}">调整生产关系</button></div>
  </article>`;
}

export function marketHTML(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const m = snapshot.metrics;
  const sectors = content.sectors;
  const agId = sectors.find((s) => s.role === 'agriculture')?.id ?? sectors[0]?.id ?? 'agriculture';
  const indId = sectors.find((s) => s.role === 'industry')?.id ?? sectors[1]?.id ?? 'industry';
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const markets = [
    {
      title: '粮食', key: 'market:food', access: m.foodAccess, supply: m.foodSupply, demand: m.foodDemand,
      supplyColor: '', price: ag?.price ?? 1, stock: ag?.stock ?? 0,
      tail: `满足 ${Math.round(m.foodAccess * 100)}%`
    },
    {
      title: '工业品', key: 'market:goods', access: m.goodsAccess, supply: m.goodsSupply, demand: m.goodsDemand,
      supplyColor: 'blue', price: ind?.price ?? 1, stock: ind?.stock ?? 0,
      tail: `投资落地 ${Math.round(m.economy.investmentRealization * 100)}%`
    }
  ];
  return `<div class="card card-flat"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('coin')}</span><h3>国内市场</h3></div><span class="tiny muted">物价指数 ${fmt(m.economy.cpi, 2)} ${explainBtn('market:cpi')} · 出口 ${fmt(m.exports)}</span></div>
    ${markets.map((mk) => {
      const maxV = Math.max(mk.supply, mk.demand, 1);
      return `<div class="market-item"><div class="market-head"><strong>${mk.title} ${explainBtn(mk.key)}</strong>${badge(mk.access >= 0.98 ? '供给充足' : mk.access >= 0.85 ? '轻度短缺' : '严重短缺', mk.access >= 0.98 ? 'good' : mk.access >= 0.85 ? 'warn' : 'bad')}</div><div class="supply-demand"><div><span class="tiny muted">产出 ${fmt(mk.supply)}</span>${bar(mk.supply, mk.supplyColor, maxV)}</div><div><span class="tiny muted">需求 ${fmt(mk.demand)}</span>${bar(mk.demand, 'amber', maxV)}</div></div><div class="market-values"><span>价格 ${fmt(mk.price, 2)}</span><span>库存 ${fmt(mk.stock)} · ${mk.tail}</span></div></div>`;
    }).join('')}</div>`;
}

export function powerHTML(ctx: ViewContext): string {
  const { snapshot, content } = ctx;
  const p = snapshot.metrics.powers;
  const orderedGroups = sortGroupsByPower(content.groups, p);
  const donut = powerDonutSVG(p, orderedGroups);
  return `<div class="card card-flat"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('users')}</span><h3>阶层政治力量</h3></div><button class="btn btn-small" data-tab="politics">查看政治</button></div>
    <div class="power-donut-wrap"><div class="power-donut">${donut}<div class="donut-center"><strong>权力</strong><span>分布</span></div></div><div class="power-legend">${orderedGroups.map((g) => `<div class="power-legend-row"><span class="dot" style="background:${g.color}"></span><span>${esc(g.name)}</span><strong>${fmt(p[g.id] ?? 0)}% ${explainBtn(`group:${g.id}:power`)}</strong></div>`).join('')}</div></div></div>`;
}