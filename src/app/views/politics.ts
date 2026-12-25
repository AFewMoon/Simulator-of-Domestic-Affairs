import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { lawReqMet } from '../../engine/rules/requirements';
import { REFORM_SUPPORT_FLOOR, effectiveRegimeLabel } from '../../engine/systems/politics';
import { resolveIdentity } from '../../engine/identity';
import { iconSVG } from '../svg/icons';
import { badge, bar, esc, explainBtn, pendingHTML } from '../components/primitives';
import { portraitHTML } from '../components/portrait';

export function politicsView(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const powers = snapshot.metrics.powers;
  const regime = content.getLaw('polity', state.laws.polity);
  const election = content.getLaw('election', state.laws.election);
  const regimeForm = effectiveRegimeLabel(state);
  const relationSummary = content.sectors.map((sector) => {
    const rel = content.getRelation(sector.id, state.sectors[sector.id]?.relation);
    return `${sector.name}「${rel?.name ?? '—'}」`;
  }).join('、');
  const identity = resolveIdentity(state, content);
  const activeModifiers = (state.modifiers ?? []).filter((m) => m.expiresTurn === undefined || m.expiresTurn > state.turn);
  const ministries: Array<[string, string]> = [
    ['农业', identity.ministries.agriculture],
    ['工业', identity.ministries.industry],
    ['财政', identity.ministries.finance],
    ['教育', identity.ministries.education],
    ['劳工', identity.ministries.labor],
    ['福利', identity.ministries.welfare]
  ];
  return `<div class="section-intro"><div><h2>法律与内部政治</h2><p>${content.counts.lawGroups} 组法律 · ${content.counts.laws} 项选择，按落后到先进分阶排序；政体「${esc(regime?.name ?? '—')}」决定基础权力权重与改革成本，选举制度「${esc(election?.name ?? '—')}」决定各人群的选举倍率与权重覆盖（无选举时权重只在经济收入贡献前二群体中分配，非前二群体各自份额≤5%），现行生产关系（${esc(relationSummary)}）通过上层建筑倍率放大或压缩特定阶层权力——三者共同决定各改革选项的权力加权支持与通过概率——加权支持低于 ${REFORM_SUPPORT_FLOOR}% 的选项无法启动（政体变更除外）；达到门槛后每次尝试先扣政治资本，按支持率对应的通过概率（10%–90%）判定，未通过不退资本并进入 2 季冷却。</p></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${badge(`政治资本 ${fmt(state.politicalCapital, 0)} / 100`, 'neutral')}${badge(`合法性 ${fmt(state.legitimacy, 0)}`, state.legitimacy < 35 ? 'bad' : 'neutral')}</div></div>
    <div class="identity-card">
      ${portraitHTML('narrator', { size: 'sm' })}
      <div class="identity-main">
        <div class="identity-head"><span class="tiny muted">国号</span><strong>${esc(identity.country)}</strong><span class="tiny muted">·</span><span class="tiny muted">中央机构</span><strong>${esc(identity.centralOrgan)}</strong>${badge(identity.eraLabel, 'neutral')}${regimeForm ? badge(regimeForm, regimeForm.includes('二元') ? 'warn' : 'neutral') : ''}</div>
        <div class="ministry-grid">${ministries.map(([label, name]) => `<div class="ministry-chip"><span class="tiny muted">${label}</span><strong>${esc(name)}</strong></div>`).join('')}</div>
        <div class="tiny muted">国号与部会名称只按现行政体归入帝国档 / 共和国档 / 社会主义共和国档；同档政体变化（如君主专制 → 君主立宪）不改变名称，跨档时写入历史日志。君主专制下地主与资本家权力之和保障为至少 50.1%：无选举时为“纯粹君主专制”，有选举时为“皇帝至上的二元制”。</div>
      </div>
    </div>
    ${pendingHTML(state)}<div class="law-grid">${content.lawGroups.map((group) => { const current = content.getLaw(group.id, state.laws[group.id]); if (!current) return ''; const met = lawReqMet(state, current); const cd = state.lawCooldowns?.[group.id] ?? 0; return `<div class="law-card"><div class="law-top"><span class="law-ico">${iconSVG(group.icon)}</span><span class="law-group">${esc(group.name)}</span></div><h3>${esc(current.name)} ${explainBtn(`law:${group.id}:support:${current.id}`)}</h3><div class="law-effect">${esc(current.effect)}</div>${met ? '' : '<div class="tiny" style="color:var(--red)">承载条件已不满足</div>'}${cd > 0 ? `<div class="tiny muted">改革冷却剩余 ${cd} 季</div>` : ''}<button class="btn btn-small" data-action="open-law" data-law="${esc(group.id)}" ${state.pendingReform || state.gameOver ? 'disabled' : ''}>推动法律改革</button></div>`; }).join('')}</div>
    ${activeModifiers.length ? `<details class="details-more"><summary>生效中的临时修正 <span class="small muted">${activeModifiers.length} 项</span></summary><div class="details-body"><div class="option-tags">${activeModifiers.map((m) => `<span class="badge neutral">${esc(m.label)}${m.expiresTurn !== undefined ? ` · 剩 ${Math.max(0, m.expiresTurn - state.turn)} 季` : ''}</span>`).join('')}</div></div></details>` : ''}
    <div class="card" style="margin-top:16px"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('users')}</span><h3>${content.counts.groups} 类人群</h3></div><span class="small muted">点击立绘查看群体档案 · 支持影响秩序，权力塑造改革</span></div><div class="group-grid">${content.groups.map((def) => { const g = state.groups[def.id]; const gm = snapshot.metrics.groups[def.id]; return `<div class="group-card"><button class="group-portrait-btn" data-action="open-group" data-group="${esc(def.id)}" aria-label="查看${esc(def.name)}档案">${portraitHTML(def.id, { size: 'sm', color: def.color })}</button><div class="group-head"><h3>${esc(def.name)}</h3><span class="dot" style="background:${def.color}"></span></div><div class="tiny muted group-role">${esc(def.role)}</div><div class="group-power"><span class="tiny muted" style="font-family:inherit;margin-right:3px">权力</span>${fmt(powers[def.id] ?? 0)}% ${explainBtn(`group:${def.id}:power`)}</div><div class="dual-meter"><div><span>支持 ${fmt(g.approval, 0)} ${explainBtn(`group:${def.id}:approval`)}</span>${bar(g.approval)}</div><div><span>激进 ${fmt(g.radicalism, 0)} ${explainBtn(`group:${def.id}:radicalism`)}</span>${bar(g.radicalism, 'red')}</div></div><div class="metric-row"><span class="tiny muted">组织度 ${explainBtn(`group:${def.id}:organization`)}</span><strong class="small">${fmt(g.organization, 0)}</strong></div><div class="metric-row"><span class="tiny muted">人口（万） ${explainBtn(`group:${def.id}:pop`)}</span><strong class="small">${fmt(g.pop, 0)}</strong></div><div class="metric-row"><span class="tiny muted">财富 ${explainBtn(`group:${def.id}:wealth`)}</span><strong class="small">${fmt(g.wealth)}</strong></div><div class="metric-row"><span class="tiny muted">人均实际收入 ${explainBtn(`group:${def.id}:real`)}</span><strong class="small">${fmt(gm.real, 1)} 元</strong></div><button class="btn btn-small group-profile-link" data-action="open-group" data-group="${esc(def.id)}">查看群体档案 →</button></div>`; }).join('')}</div></div>
    <details class="details-more"><summary>改革支持率如何计算</summary><div class="details-body">50% + 各阶层“权力份额 × 对该制度的态度” − 精英否决惩罚。政体决定人口/财富/组织在权力中的基础权重，也决定改革成本倍率、时长修正与共识门槛；选举制度（无选举、地产、资产、普选、民主集中制）用人群选举倍率与权重覆盖重新分配权力份额——无选举（世袭任命）按各群体税前总收入贡献排名，权重只在经济收入前二群体中分配，其余群体各自最终份额至多 5%（前二按 raw 比例分享剩余份额）；地产选举制让地主与自耕农拥有最高选举倍率，资产选举制让资本家与小市民获得最高权重，普选制利大人口群体，民主集中制先利工人与雇农。现行农业生产关系（${esc(relationSummary)}）通过“上层建筑倍率”直接放大或压缩特定阶层权力——例如地主租佃庄园放大地主、工人合作社放大工人、国营工业放大工人与知识分子；打开生产关系弹窗可预览改换关系后七类人群的权力份额变化。政体、选举制度与生产关系因此通过权力份额与精英否决影响每一项改革的加权支持与通过概率：加权支持低于 ${REFORM_SUPPORT_FLOOR}% 的选项无法启动（政体变更可由强制力推动，不设门槛）；达到门槛后每次尝试先扣全额政治资本，通过概率 = 加权支持率（下限 10%、上限 90%），未通过不退资本并进入 2 季冷却、不损耗稳定；通过后进入推行，45% 以上按常规成本推动，45% 以下仍可推行但会额外损耗稳定。法律组改革完成后冷却 8 季（2 年），生产关系改革完成后冷却 16 季（4 年）。</div></details>`;
}