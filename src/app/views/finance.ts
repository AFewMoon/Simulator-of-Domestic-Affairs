import type { ViewContext } from '../context';
import type { PolicyDef, ToolDef } from '../../content/schema';
import { fmt } from '../../shared/format';
import { computeEconomy } from '../../engine/systems/economy';
import { currentMacro } from '../../engine/selectors';
import { resolveIdentity } from '../../engine/identity';
import { canUseTool } from '../../engine/systems/tools';
import { toolCost } from '../../engine/systems/politics';
import { describeEffects } from '../../shared/effectTargets';
import { namingFromRegistry } from '../../content/format';
import { iconSVG } from '../svg/icons';
import { badge, budgetPreviewHTML, esc, explainBtn, trend } from '../components/primitives';

const LOCK_REASONS: Record<string, string> = {
  cooldown: '冷却中', requirement_unmet: '承载不足', insufficient_capital: '政治资本不足',
  insufficient_treasury: '国库不足', tool_unavailable: '已达上限', not_found: '不可用'
};

export function policyControlHTML(def: PolicyDef, value: number, locked: boolean): string {
  const step = def.step < 1 ? 1 : 0;
  return `<div class="policy ${locked ? 'locked' : ''}"><div class="policy-head"><div><strong>${esc(def.title)} ${explainBtn(`policy:${def.key}`)}</strong><div class="tiny muted">${esc(def.help)}</div></div><div class="policy-controls"><input class="policy-num" type="number" min="${def.min}" max="${def.max}" step="${def.step}" value="${value}" data-policy-num="${esc(def.key)}" aria-label="${esc(def.title)}数值" ${locked ? 'disabled' : ''}><span class="small muted">${esc(def.unit)}</span><button type="button" class="lock-btn ${locked ? 'locked' : ''}" data-action="toggle-policy-lock" data-policy="${esc(def.key)}" aria-pressed="${locked}" title="${locked ? '点击解锁' : '锁定防止误触'}">${locked ? '已锁定' : '锁定'}</button></div></div><input type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${value}" data-policy="${esc(def.key)}" aria-label="${esc(def.title)}" ${locked ? 'disabled' : ''}><div class="range-labels"><span>${fmt(def.min, step)}${esc(def.unit)}</span><span id="policy-value-${esc(def.key)}" class="policy-value-inline">${fmt(value, step)}${esc(def.unit)}</span><span>${fmt(def.max, step)}${esc(def.unit)}</span></div></div>`;
}

function toolCardHTML(tool: ToolDef, ctx: ViewContext): string {
  const { state, snapshot, content, ui } = ctx;
  const check = canUseTool(state, tool.id, content);
  const cost = toolCost(tool.costPolitical, snapshot.rules);
  const cooldown = state.toolCooldowns[tool.id] ?? 0;
  const target = ui?.toolTargets?.[tool.id] || 'workers';
  const naming = namingFromRegistry(content);
  const effects = describeEffects([
    ...(tool.onActivate ?? []),
    ...tool.modifiers.map((m) => ({ kind: 'modifierAdd' as const, modifier: m, duration: tool.duration, label: tool.name }))
  ], naming);
  const blockedByTurn = state.gameOver ? '任期已结束' : state.currentEvent ? '先处理事件' : '';
  const disabled = !check.ok || !!blockedByTurn;
  const reason = blockedByTurn || (!check.ok ? (cooldown > 0 ? `冷却 ${cooldown} 季` : LOCK_REASONS[check.reason ?? ''] ?? '不可用') : '');
  const targetSelect = tool.targetKind === 'group'
    ? `<select class="tool-target" data-tool-target="${esc(tool.id)}" aria-label="目标群体">${content.groups.map((g) => `<option value="${esc(g.id)}" ${g.id === target ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>`
    : '';
  return `<div class="tool-card ${disabled ? 'disabled' : ''}"><div class="tool-head"><div><strong>${esc(tool.name)}</strong> ${explainBtn(`tool:${tool.id}`)}</div>${badge(tool.category === 'fiscal' ? '财政' : tool.category === 'political' ? '政治' : tool.category === 'trade' ? '贸易' : tool.category === 'labor' ? '劳动' : tool.category === 'agriculture' ? '农业' : '基建', 'neutral')}</div><p class="tiny muted">${esc(tool.desc)}</p><div class="tiny tool-effect">${esc(effects || '立即生效')}</div><div class="tool-foot"><span class="tiny muted">政治 ${fmt(cost, 0)} · 国库 ${fmt(tool.costTreasury)} · 持续 ${tool.duration} 季 / 冷却 ${tool.cooldown} 季${cooldown > 0 ? ` · 剩 ${cooldown} 季` : ''}</span><div class="tool-actions">${targetSelect}<button class="btn btn-small ${disabled ? '' : 'btn-dark'}" data-action="use-tool" data-tool="${esc(tool.id)}" ${disabled ? 'disabled' : ''}>${reason || '启用'}</button></div></div></div>`;
}

export function financeView(ctx: ViewContext): string {
  const { state, snapshot, content, ui } = ctx;
  // 预算/财政摘要按“当前政策 + 最新展示快照GDP”实时试算，下一季才真正生效。
  const e = computeEconomy(state, content, snapshot.rules, currentMacro(state, content).gdp);
  const m = snapshot.metrics;
  const adminLaw = content.getLaw('admin', state.laws.admin);
  const taxLaw = content.getLaw('tax', state.laws.tax);
  const regimeLaw = content.getLaw('polity', state.laws.polity);
  const identity = resolveIdentity(state, content);
  return `<div class="section-intro"><div><h2>财政、分配与人口</h2><p>${esc(identity.ministries.finance)}掌预算，${esc(identity.ministries.labor)}与${esc(identity.ministries.welfare)}分理劳工福利；调整于下一季生效，锁定后可防误触。</p></div>${badge(`按当前设置预计净额 ${e.treasuryNet >= 0 ? '+' : ''}${fmt(e.treasuryNet)}`, e.treasuryNet >= 0 ? 'good' : 'bad')}</div>
    <div class="grid-2"><div class="card"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('coin')}</span><h3>预算杠杆</h3></div><span class="small muted">可直接输入数字 · % 或占比</span></div><div class="policy-grid">
      ${content.policies.map((p) => policyControlHTML(p, state.policies[p.key] ?? p.defaultValue, !!state.policyLocks?.[p.key])).join('')}
    </div><div class="budget" id="budget-preview">${budgetPreviewHTML(e)}</div></div>
    <div class="card card-flat"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('chart')}</span><h3>财政与分配</h3></div>${badge(`基尼 ${fmt(m.gini, 2)}`, m.gini > 0.42 ? 'bad' : 'neutral')}</div>
      <div class="metric-row"><span class="muted">人口 / 人均 GDP</span><strong>${fmt(m.population, 0)} 万 / ${fmt(m.gdp * 100 / Math.max(m.population, 1), 0)} 元 ${explainBtn('kpi:living')}</strong></div>
      <div class="metric-row"><span class="muted">国库 / 债务 ${explainBtn('fin:debt')}</span><strong>${fmt(state.treasury)} / ${fmt(state.debt)}</strong></div>
      <div class="metric-row"><span class="muted">税收收入 ${explainBtn('fin:taxRevenue')}</span><strong>${fmt(e.taxRevenue)}</strong></div>
      <div class="metric-row"><span class="muted">征收效率 ${explainBtn('fin:collection')}</span><strong>${fmt(Math.min(1.25, Math.max(0.45, 0.75 + state.admin / 200 + snapshot.rules.tax.collectionMod + snapshot.rules.tech.collection)) * snapshot.rules.tax.collectionMul, 2)}</strong></div>
      <div class="metric-row"><span class="muted">财产与遗产税 / 奢侈税</span><strong>${fmt(e.wealthTaxRevenue)} / ${fmt(e.luxuryTaxRevenue)}</strong></div>
      <div class="metric-row"><span class="muted">国营剩余上缴 ${explainBtn('fin:stateProfit')}</span><strong>${fmt(e.stateProfit)}</strong></div>
      <div class="metric-row"><span class="muted">行政固定支出 ${explainBtn('fin:expenses')}</span><strong>${fmt(e.spending.admin)}</strong></div>
      <div class="metric-row"><span class="muted">知识服务产出 ${explainBtn('prod:service')}</span><strong>${fmt(e.serviceOutput)}</strong></div>
      ${state.landAnnuity > 0 ? `<div class="metric-row"><span class="muted">土地赎买年金（年额 · 按季支付）</span><strong>${fmt(state.landAnnuity)}</strong></div>` : ''}
      <div class="tiny muted" style="margin-top:8px">政体：${esc(regimeLaw?.name ?? '—')} · 税制：${esc(taxLaw?.name ?? '—')} · 行政：${esc(adminLaw?.name ?? '—')}</div>
      <details class="details-more"><summary>分配与风险口径</summary><div class="details-body">CPI ${fmt(m.economy.cpi, 2)}。民生指数以七类人群开局实际收入为基准、按人口加权；产权改革与比例税制会通过下一次分配改变它。财产税与奢侈税进入国库并放缓财富集中，土地年金按年额记录、按季支付四分之一。<br>国库耗尽后自动举债；债务按名义产值衡量，超过 60% 开始损害稳定，超过 250% 将导致财政危机。</div></details>
    </div></div>
    <div class="card" style="margin-top:16px"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('landmark')}</span><h3>政策工具箱</h3></div><span class="small muted">消耗政治资本与国库，部分带冷却或目标群体</span></div><div class="tool-grid">${content.tools.map((t) => toolCardHTML(t, ctx)).join('')}</div></div>
    <div class="card" style="margin-top:16px"><details class="details-more details-inline"><summary>阶层收入、税负与岗位 <span class="small muted">${content.counts.groups} 类人群 · 点击数值查看计算</span></summary><div class="details-body table-wrap"><table><thead><tr><th>阶层</th><th class="num">人口（万）</th><th class="num">税前总收入</th><th class="num">税额</th><th class="num">人均实际收入</th><th class="num">民生指数</th><th class="num">失业率</th><th class="num">财富</th></tr></thead><tbody>${content.groups.map((def) => { const g = state.groups[def.id]; const x = m.groups[def.id]; const link = (metric: string, label: string) => `<button class="num-link" data-action="explain" data-explain="group:${def.id}:${metric}">${label}</button>`; return `<tr><td><strong>${esc(def.name)}</strong><div class="tiny muted">${esc(def.role)}</div></td><td class="num">${link('pop', fmt(g.pop))}</td><td class="num">${link('income', fmt(x.income))}</td><td class="num">${link('tax', fmt(x.tax))}</td><td class="num">${link('real', fmt(x.real, 2))}</td><td class="num">${link('index', trend(x.index - 100, '%'))}</td><td class="num">${link('unemployment', `${fmt(x.unemployment * 100, 0)}%`)}</td><td class="num">${link('wealth', fmt(g.wealth))}</td></tr>`; }).join('')}</tbody></table></div></details></div>`;
}