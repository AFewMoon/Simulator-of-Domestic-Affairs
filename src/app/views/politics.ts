import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { lawReqMet } from '../../engine/rules/requirements';
import { effectiveRegimeLabel } from '../../engine/systems/politics';
import { resolveIdentity } from '../../engine/identity';
import { iconSVG } from '../svg/icons';
import { badge, bar, esc, explainBtn, pendingHTML, sortGroupsByPower } from '../components/primitives';
import { portraitHTML } from '../components/portrait';

export function politicsView(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const powers = snapshot.metrics.powers;
  const orderedGroups = sortGroupsByPower(content.groups, powers);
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
  return `<div class="section-intro"><div><h2>法律与内部政治</h2><p>${content.counts.lawGroups} 组法律 · ${content.counts.laws} 项选择。政体「${esc(regime?.name ?? '—')}」· 选举制度「${esc(election?.name ?? '—')}」· 现行生产关系（${esc(relationSummary)}）。三者通过上层建筑倍率与权力份额决定改革支持与通过概率。${regimeForm ? '当前君主专制下地主与资本家合计至少三分之二（66.7%）。' : ''}</p></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${badge(`政治资本 ${fmt(state.politicalCapital, 0)} / 100`, 'neutral')}${badge(`合法性 ${fmt(state.legitimacy, 0)}`, state.legitimacy < 35 ? 'bad' : 'neutral')}</div></div>
    <div class="identity-card">
      ${portraitHTML('narrator', { size: 'sm' })}
      <div class="identity-main">
        <div class="identity-head"><span class="tiny muted">国号</span><strong>${esc(identity.country)}</strong><span class="tiny muted">·</span><span class="tiny muted">中央机构</span><strong>${esc(identity.centralOrgan)}</strong>${badge(identity.eraLabel, 'neutral')}${regimeForm ? badge(regimeForm, regimeForm.includes('二元') ? 'warn' : 'neutral') : ''}</div>
        <div class="ministry-grid">${ministries.map(([label, name]) => `<div class="ministry-chip"><span class="tiny muted">${label}</span><strong>${esc(name)}</strong></div>`).join('')}</div>
      </div>
    </div>
    ${pendingHTML(state)}<div class="law-grid">${content.lawGroups.map((group) => { const current = content.getLaw(group.id, state.laws[group.id]); if (!current) return ''; const met = lawReqMet(state, current); const cd = state.lawCooldowns?.[group.id] ?? 0; return `<div class="law-card"><div class="law-top"><span class="law-ico">${iconSVG(group.icon)}</span><span class="law-group">${esc(group.name)}</span></div><h3>${esc(current.name)} ${explainBtn(`law:${group.id}:support:${current.id}`)}</h3><div class="law-effect">${esc(current.effect)}</div>${met ? '' : '<div class="tiny" style="color:var(--red)">承载条件已不满足</div>'}${cd > 0 ? `<div class="tiny muted">改革冷却剩余 ${cd} 季</div>` : ''}<button class="btn btn-small" data-action="open-law" data-law="${esc(group.id)}" ${state.pendingReform || state.gameOver ? 'disabled' : ''}>推动法律改革</button></div>`; }).join('')}</div>
    ${activeModifiers.length ? `<details class="details-more"><summary>生效中的临时修正 <span class="small muted">${activeModifiers.length} 项</span></summary><div class="details-body"><div class="option-tags">${activeModifiers.map((m) => `<span class="badge neutral">${esc(m.label)}${m.expiresTurn !== undefined ? ` · 剩 ${Math.max(0, m.expiresTurn - state.turn)} 季` : ''}</span>`).join('')}</div></div></details>` : ''}
    <div class="card" style="margin-top:16px"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('users')}</span><h3>${content.counts.groups} 类人群</h3></div><span class="small muted">按政治权力从高到低</span></div><div class="group-grid">${orderedGroups.map((def) => { const g = state.groups[def.id]; const gm = snapshot.metrics.groups[def.id]; return `<div class="group-card"><button class="group-portrait-btn" data-action="open-group" data-group="${esc(def.id)}" aria-label="查看${esc(def.name)}档案">${portraitHTML(def.id, { size: 'sm', color: def.color })}</button><div class="group-head"><h3>${esc(def.name)}</h3><span class="dot" style="background:${def.color}"></span></div><div class="tiny muted group-role">${esc(def.role)}</div><div class="group-power"><span class="tiny muted" style="font-family:inherit;margin-right:3px">权力</span>${fmt(powers[def.id] ?? 0)}% ${explainBtn(`group:${def.id}:power`)}</div><div class="dual-meter"><div><span>支持 ${fmt(g.approval, 0)} ${explainBtn(`group:${def.id}:approval`)}</span>${bar(g.approval)}</div><div><span>激进 ${fmt(g.radicalism, 0)} ${explainBtn(`group:${def.id}:radicalism`)}</span>${bar(g.radicalism, 'red')}</div></div><div class="metric-row"><span class="tiny muted">组织度 ${explainBtn(`group:${def.id}:organization`)}</span><strong class="small">${fmt(g.organization, 0)}</strong></div><div class="metric-row"><span class="tiny muted">人口（万） ${explainBtn(`group:${def.id}:pop`)}</span><strong class="small">${fmt(g.pop, 0)}</strong></div><div class="metric-row"><span class="tiny muted">财富 ${explainBtn(`group:${def.id}:wealth`)}</span><strong class="small">${fmt(g.wealth)}</strong></div><div class="metric-row"><span class="tiny muted">人均实际收入 ${explainBtn(`group:${def.id}:real`)}</span><strong class="small">${fmt(gm.real, 1)} 元</strong></div><button class="btn btn-small group-profile-link" data-action="open-group" data-group="${esc(def.id)}">查看群体档案 →</button></div>`; }).join('')}</div></div>`;
}