import type { ContentRegistry, RelationDef } from '../../content/schema';
import type { GameState, RuleSnapshot } from '../types';
import { clamp } from '../../shared/format';
import { getCoreSectorIds } from '../sectorUtils';
import { getActiveRelation } from './production';
import { resolveRules } from '../rules/modifiers';

export interface RelationPowerOverride {
  agriculture?: string;
  industry?: string;
}

export interface RelationPowerFactor {
  agriculture: { relationId: string; relationName: string; multiplier: number };
  industry: { relationId: string; relationName: string; multiplier: number };
  total: number;
}

function relationPowerDetail(
  agRel: RelationDef,
  indRel: RelationDef,
  groupId: string
): RelationPowerFactor {
  const agMult = agRel.power?.[groupId] ?? 1;
  const indMult = indRel.power?.[groupId] ?? 1;
  return {
    agriculture: { relationId: agRel.id, relationName: agRel.name, multiplier: agMult },
    industry: { relationId: indRel.id, relationName: indRel.name, multiplier: indMult },
    total: agMult * indMult
  };
}

/** 某群体当前农业/工业生产关系给出的上层建筑权力倍率明细（纯函数）。 */
export function relationPowerFactor(
  state: GameState,
  content: ContentRegistry,
  groupId: string,
  override?: RelationPowerOverride
): RelationPowerFactor {
  const { agId, indId } = getCoreSectorIds(content);
  return relationPowerDetail(
    getActiveRelation(state, agId, content, override?.agriculture),
    getActiveRelation(state, indId, content, override?.industry),
    groupId
  );
}

export function computePowers(
  state: GameState,
  content: ContentRegistry,
  rules: RuleSnapshot,
  override?: RelationPowerOverride
): { raw: Record<string, number>; shares: Record<string, number>; total: number } {
  const law = rules.elections;
  const totalWealth = Object.values(state.groups).reduce((a, g) => a + Math.max(g.wealth, 0), 0) || 1;
  const raw: Record<string, number> = {};
  const { agId, indId } = getCoreSectorIds(content);
  const agRel = getActiveRelation(state, agId, content, override?.agriculture);
  const indRel = getActiveRelation(state, indId, content, override?.industry);
  Object.keys(state.groups).forEach((k) => {
    const g = state.groups[k];
    const wealth = Math.max(g.wealth, 0) / totalWealth;
    const mult = relationPowerDetail(agRel, indRel, k).total;
    const electionMult = law.groupMult?.[k] ?? 1;
    raw[k] = Math.max(
      0.1,
      (g.pop * law.popWeight + wealth * 60 * law.wealthWeight + g.organization * 0.35 * law.orgWeight) * electionMult * mult
    );
  });
  const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  const shares: Record<string, number> = {};
  Object.keys(raw).forEach((k) => { shares[k] = raw[k] / total * 100; });
  return { raw, shares, total };
}

/** 纯预览：不改动 state，返回目标生产关系推行前后各人群权力份额（%）。 */
export function previewRelationPowers(
  state: GameState,
  content: ContentRegistry,
  sectorId: string,
  relationId: string
): { before: Record<string, number>; after: Record<string, number> } {
  const sector = content.sectorMap[sectorId];
  if (!sector) throw new Error(`未知部门：${sectorId}`);
  const override: RelationPowerOverride = sector.role === 'agriculture'
    ? { agriculture: relationId }
    : { industry: relationId };
  const rules = resolveRules(state, content);
  return {
    before: computePowers(state, content, rules).shares,
    after: computePowers(state, content, rules, override).shares
  };
}

/** 纯预览：不改动 state，返回目标法律推行前后各人群权力份额（%）。 */
export function previewPowers(
  state: GameState,
  content: ContentRegistry,
  groupId: string,
  lawId: string
): { before: Record<string, number>; after: Record<string, number> } {
  const beforeRules = resolveRules(state, content);
  const afterRules = resolveRules(state, content, { overrideLaw: { groupId, lawId } });
  return {
    before: computePowers(state, content, beforeRules).shares,
    after: computePowers(state, content, afterRules).shares
  };
}

export function weightedGini(groups: GameState['groups'], incomes: Record<string, number>): number {
  const arr = Object.keys(groups)
    .map((k) => ({ pop: Math.max(groups[k].pop, 0), income: Math.max(incomes[k], 0) }))
    .filter((x) => x.pop > 0)
    .sort((a, b) => a.income - b.income);
  const pop = arr.reduce((a, x) => a + x.pop, 0);
  const sum = arr.reduce((a, x) => a + x.pop * x.income, 0);
  if (!pop || !sum) return 0;
  let weighted = 0;
  arr.forEach((x) => {
    arr.forEach((y) => {
      weighted += x.pop * y.pop * Math.abs(x.income - y.income);
    });
  });
  return clamp(weighted / (2 * pop * sum), 0, 1);
}

/** 精英否决：地主与资本家在加权权力中的反对强度会直接压低改革支持。 */
export function eliteVetoPenalty(
  state: GameState,
  prefs: Record<string, number>,
  shares: Record<string, number>,
  rules: RuleSnapshot
): number {
  const elite = ['landlords', 'capitalists'];
  const elitePower = elite.reduce((s, k) => s + (shares[k] ?? 0), 0);
  if (elitePower <= 0) return 0;
  const opposition = elite.reduce((s, k) => s + (shares[k] ?? 0) * Math.max(0, -(prefs[k] ?? 0)), 0) / elitePower;
  return rules.regime.eliteVeto * opposition * 0.35;
}

export function supportFor(
  state: GameState,
  kind: 'law' | 'relation',
  key: string,
  target: string,
  content: ContentRegistry,
  rules: RuleSnapshot
): number {
  const prefs = kind === 'relation'
    ? content.getRelation(key, target)?.prefs
    : content.getLaw(key, target)?.prefs;
  if (!prefs) return 50;
  const powers = computePowers(state, content, rules).shares;
  let support = 50;
  Object.keys(state.groups).forEach((k) => {
    support += (powers[k] ?? 0) / 100 * (prefs[k] || 0);
  });
  support -= eliteVetoPenalty(state, prefs, powers, rules);
  return clamp(support, 2, 98);
}

/** 非政体组改革的加权支持率准入门槛（%）；低于此值无法启动改革。 */
export const REFORM_SUPPORT_FLOOR = 25;

/** 政体变更允许以强制力推动，不设支持率门槛；其余法律组与生产关系改革均受 25% 门槛约束。 */
export function reformSupportFloor(kind: 'law' | 'relation', key: string): number {
  return kind === 'law' && key === 'polity' ? 0 : REFORM_SUPPORT_FLOOR;
}

/** 改革尝试通过概率的下限与上限（与加权支持率线性正相关）。 */
export const REFORM_PASS_CHANCE_MIN = 0.1;
export const REFORM_PASS_CHANCE_MAX = 0.9;

/** 通过概率 = clamp(支持率 / 100, 10%, 90%)；政体组同样参与判定。 */
export function reformPassChance(support: number): number {
  return clamp(support / 100, REFORM_PASS_CHANCE_MIN, REFORM_PASS_CHANCE_MAX);
}

export function reformCost(support: number, rules?: RuleSnapshot): number {
  const base = 12 + Math.max(0, 55 - support) * 0.65;
  if (!rules) return Math.round(base);
  const consensus = 1 + rules.regime.consensus * Math.max(0, 58 - support) / 100;
  return Math.round(base * rules.regime.reformCostMult * consensus);
}

export function reformDuration(base: number, rules: RuleSnapshot): number {
  return clamp(Math.round(base + rules.regime.reformDurationMod), 1, 8);
}

export function toolCost(base: number, rules: RuleSnapshot): number {
  return Math.max(0, Math.round(base * rules.regime.toolCostMult));
}