import type { ViewContext } from '../context';
import type { TechDef } from '../../content/schema';
import { fmt } from '../../shared/format';
import { techReqMet } from '../../engine/rules/requirements';
import { techPointGain } from '../../engine/systems/tech';
import { formatTechEffect } from '../../content/format';
import { resolveIdentity } from '../../engine/identity';
import { iconSVG } from '../svg/icons';
import { badge, esc, explainBtn } from '../components/primitives';

function techCardHTML(def: TechDef, ctx: ViewContext): string {
  const { state, content } = ctx;
  const owned = (state.techs || []).includes(def.id);
  const reqOk = techReqMet(state, def);
  const afford = state.techPoints >= def.cost;
  const missing = (def.requires ?? []).filter((r) => !(state.techs || []).includes(r)).map((r) => content.getTech(r)?.name ?? r);
  let stateBadge: string;
  let btn: string;
  if (owned) {
    stateBadge = badge('已掌握', 'good');
    btn = '';
  } else if (!reqOk) {
    stateBadge = badge('前置未满足', 'neutral');
    btn = `<button class="btn btn-small" disabled>需「${esc(missing.join('、'))}」</button>`;
  } else if (!afford) {
    stateBadge = badge('点数不足', 'warn');
    btn = `<button class="btn btn-small" disabled>需 ${def.cost} 点</button>`;
  } else {
    stateBadge = badge('可研究', 'good');
    btn = `<button class="btn btn-small btn-dark" data-action="research-tech" data-tech="${esc(def.id)}">投入 ${def.cost} 点</button>`;
  }
  return `<div class="tech-card ${def.branch} ${owned ? 'owned' : ''}"><div class="tech-head"><span class="tech-tier">T${def.tier}</span>${stateBadge}</div><h4>${esc(def.name)}</h4><p>${esc(def.desc)}</p><div class="tech-effect">${esc(formatTechEffect(def, true))}</div>${btn ? `<div class="tech-foot">${btn}</div>` : ''}</div>`;
}

export function techView(ctx: ViewContext): string {
  const { state, snapshot, content } = ctx;
  const rules = snapshot.rules;
  const gain = techPointGain(state, rules);
  const total = content.techs.length;
  const owned = (state.techs || []).length;
  const intellectualsPop = state.groups.intellectuals?.pop ?? 0;
  const identity = resolveIdentity(state, content);
  return `<div class="section-intro"><div><h2>科技与投入产出</h2><p>${esc(identity.ministries.education)}主理学堂与科研；科技点来自教育、知识分子与科研制度，研究提效也推动旧关系滞后。</p></div><div class="tech-points"><span>可用科技点 ${explainBtn('kpi:techPoints')}</span><strong>${fmt(state.techPoints, 0)}</strong><span class="small muted">每季 +${fmt(gain, 1)}</span></div></div>
    <div class="tech-summary">
      <div><span>农业投入产出率 ${explainBtn('tech:effA')}</span><strong>+${Math.round(rules.tech.effA * 100)}%</strong><div class="tiny muted">潜在 ×${fmt(1 + rules.tech.effA, 2)} · 维护 −${Math.round(rules.tech.maintA * 100)}%</div></div>
      <div><span>工业投入产出率 ${explainBtn('tech:effI')}</span><strong>+${Math.round(rules.tech.effI * 100)}%</strong><div class="tiny muted">潜在 ×${fmt(1 + rules.tech.effI, 2)} · 维护 −${Math.round(rules.tech.maintI * 100)}%</div></div>
      <div><span>已研究节点</span><strong>${owned} / ${total}</strong><div class="tiny muted">教育 ${fmt(state.education, 0)} · 行政 ${fmt(state.admin, 0)} · 知识分子 ${fmt(intellectualsPop, 0)} 万</div></div>
    </div>
    <div class="tech-grid">${content.techBranches.map((b) => `<div class="tech-col"><div class="tech-col-head"><div class="branch-ico ${esc(b.id)}">${iconSVG(b.icon)}</div><div><h3>${esc(b.name)}</h3><p class="tiny muted">${esc(b.desc)}</p></div></div>${content.techs.filter((t) => t.branch === b.id).sort((x, y) => x.tier - y.tier).map((t) => techCardHTML(t, ctx)).join('')}</div>`).join('')}</div>
    <details class="details-more"><summary>计算口径</summary><div class="details-body"><div class="formula"><strong>科技点：</strong>每季 =（2.2 +（教育 ÷ 14 + 教育支出 × 0.5）× 教育制度倍率 + 知识分子人口 ÷ 25 + 科技节点加成）× 科研制度倍率 + 科研制度固定加成。<br><strong>投入产出率：</strong>直接乘在农业/工业潜在产出上；农业机械化、化学与冶金等还分别降低资本维护需求。科技升级会抬高生产力，从而把旧生产关系推向“滞后”区间。</div></div></details>`;
}