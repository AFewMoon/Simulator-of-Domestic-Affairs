import type { ContentRegistry, RelationDef, SectorRole } from '../../content/schema';
import type { GameState, RelationFit, RuleSnapshot, Capacities } from '../types';
import { clamp } from '../../shared/format';
import { getCoreSectorIds } from '../sectorUtils';

/** 各部门可承载的劳动人口（万人）与知识服务岗位。 */
export function getCapacities(state: GameState, content: ContentRegistry, refGdp: number): Capacities {
  const { agId, indId } = getCoreSectorIds(content);
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const caps: Capacities = {};
  const agLand = clamp(state.agLand ?? 100, 60, 180);
  const rail = clamp(state.railLevel ?? 0, 0, 5);
  caps[agId] = 3300
    * Math.pow(agLand / 100, 0.35)
    * Math.pow(Math.max(ag.capital, 1) / 120, 0.28)
    * Math.pow(Math.max(ag.tech, 1) / 18, 0.04);
  caps[indId] = 880
    * Math.pow(Math.max(ind.capital, 1) / 80, 0.32)
    * Math.pow(Math.max(ind.tech, 1) / 16, 0.04)
    * (1 + rail * 0.025);
  caps.intellectuals = 220
    * Math.pow(Math.max(state.education, 5) / 28, 0.30)
    * Math.pow(Math.max(state.admin, 10) / 38, 0.12)
    * Math.pow(Math.max(refGdp || 2100, 500) / 2100, 0.10);
  return caps;
}

function sectorRole(sectorId: string, content: ContentRegistry): SectorRole {
  return content.sectorMap[sectorId]?.role ?? 'industry';
}

/** 农业有效劳动：雇农全职 + 自耕农六成折算；工业为工人人口。 */
export function sectorLaborPool(state: GameState, sectorId: string, content: ContentRegistry): number {
  const isAg = sectorRole(sectorId, content) === 'agriculture';
  if (isAg) {
    return Math.max((state.groups.farmLaborers?.pop ?? 0) + (state.groups.peasants?.pop ?? 0) * 0.6, 1);
  }
  return Math.max(state.groups.workers?.pop ?? 0, 1);
}

export function productiveForce(state: GameState, sectorId: string, content: ContentRegistry): number {
  const x = state.sectors[sectorId];
  const role = sectorRole(sectorId, content);
  const isAg = role === 'agriculture';
  const labor = sectorLaborPool(state, sectorId, content);
  const intensity = clamp(x.capital / labor * (isAg ? 80 : 55), 0, 100);
  const infra = clamp(state.infrastructure + (state.railLevel ?? 0) * 4, 0, 100);
  return x.tech * (isAg ? 0.55 : 0.50)
    + intensity * (isAg ? 0.20 : 0.25)
    + state.education * 0.15
    + infra * 0.10;
}

export function getActiveRelation(
  state: GameState,
  sectorId: string,
  content: ContentRegistry,
  relationId?: string
): RelationDef {
  const bucket = content.relationsBySector[sectorId] ?? {};
  const targetId = relationId ?? state.sectors[sectorId]?.relation;
  const rel = bucket[targetId];
  if (rel) return rel;
  const fallback = Object.values(bucket)[0];
  if (!fallback) throw new Error(`部门 ${sectorId} 没有可用生产关系`);
  return fallback;
}

export function relationFit(
  state: GameState,
  sectorId: string,
  relationId: string,
  content: ContentRegistry
): RelationFit {
  const r = getActiveRelation(state, sectorId, content, relationId);
  const pf = productiveForce(state, sectorId, content);
  let value = 1 - Math.abs(pf - r.ideal) * 0.0015;
  if (pf < r.min) value -= (r.min - pf) * 0.008;
  if (pf > r.max) value -= (pf - r.max) * 0.008;
  const adminReq = r.requirements?.admin ?? 0;
  const eduReq = r.requirements?.education ?? 0;
  if (state.admin < adminReq) value -= (adminReq - state.admin) * 0.0035;
  if (state.education < eduReq) value -= (eduReq - state.education) * 0.003;
  value = clamp(value, 0.38, 1.02);
  let label = '基本适配';
  let tone: RelationFit['tone'] = 'good';
  if (pf < r.min) { label = '承载不足'; tone = 'warn'; }
  if (pf > r.max) { label = '关系滞后'; tone = 'bad'; }
  if (state.admin < adminReq || state.education < eduReq) {
    label += ' · 条件不足';
    tone = 'warn';
  }
  return { value, pf, label, tone };
}

/**
 * 部门净收入的政治经济学分配：以生产关系 distribution 为基准，
 * 按现行劳动法在劳动者与资本/地主/国家之间重新划转份额，并归一化到 1。
 */
export function distributionFor(
  relation: RelationDef,
  sectorId: string,
  content: ContentRegistry,
  rules: RuleSnapshot
): Record<string, number> {
  const d: Record<string, number> = {};
  for (const [k, v] of Object.entries(relation.distribution ?? {})) d[k] = Math.max(0, Number(v) || 0);
  const isAg = sectorRole(sectorId, content) === 'agriculture';
  const shift = rules.labor.wageMod * (isAg ? 0.35 : 1) * 0.55;
  if (Math.abs(shift) > 1e-9) {
    const laborKeys = isAg ? ['farmLaborers', 'peasants'] : ['workers'];
    const laborWeights = isAg ? [0.65, 0.35] : [1];
    const donors = isAg ? ['landlords', 'state', 'capitalists', 'retained'] : ['capitalists', 'state', 'retained'];
    if (shift > 0) {
      let remaining = shift;
      for (const donor of donors) {
        const avail = Math.max(0, (d[donor] ?? 0) - 0.01);
        const take = Math.min(avail, remaining);
        if (take > 0) {
          d[donor] = (d[donor] ?? 0) - take;
          remaining -= take;
        }
        if (remaining <= 1e-9) break;
      }
      const granted = shift - remaining;
      laborKeys.forEach((k, i) => { d[k] = (d[k] ?? 0) + granted * laborWeights[i]; });
    } else {
      const takeTotal = Math.min(-shift, laborKeys.reduce((s, k, i) => s + (d[k] ?? 0) * laborWeights[i], 0));
      laborKeys.forEach((k, i) => { d[k] = Math.max(0, (d[k] ?? 0) - takeTotal * laborWeights[i]); });
      const recipient = isAg ? 'landlords' : 'capitalists';
      d[recipient] = (d[recipient] ?? 0) + takeTotal;
    }
  }
  const total = Object.values(d).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(d)) d[k] = d[k] / total;
  return d;
}

export function effectiveWageShare(
  state: GameState,
  sectorId: string,
  relationId: string,
  content: ContentRegistry,
  rules: RuleSnapshot
): number {
  const r = getActiveRelation(state, sectorId, content, relationId);
  const dist = distributionFor(r, sectorId, content, rules);
  const isAg = sectorRole(sectorId, content) === 'agriculture';
  const share = isAg
    ? (dist.farmLaborers ?? 0) + (dist.peasants ?? 0)
    : (dist.workers ?? 0);
  return clamp(share, 0.1, 0.92);
}