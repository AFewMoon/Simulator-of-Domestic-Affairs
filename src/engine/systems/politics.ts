import type { ContentRegistry, RelationDef } from '../../content/schema';
import type { GameState, RuleSnapshot } from '../types';
import { clamp } from '../../shared/format';
import { getCoreSectorIds } from '../sectorUtils';
import { getActiveRelation } from './production';
import { resolveRules } from '../rules/modifiers';
import { computeEconomy } from './economy';

export interface RelationPowerOverride {
  agriculture?: string;
  industry?: string;
}

export interface PowerResult {
  raw: Record<string, number>;
  shares: Record<string, number>;
  total: number;
  /** 当前经济收入贡献总量（税前总收入，用于无选举前二排序）。 */
  incomes: Record<string, number>;
  /** 各群体经济收入贡献占比（%）。 */
  incomeShares: Record<string, number>;
  /** 经济收入贡献前二群体（按收入总量降序、同分按注册表顺序）。 */
  topTwo: string[];
  /** 当前是否启用“仅经济收入前二分配权重”规则。 */
  incomeTopTwoRule: boolean;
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
  override?: RelationPowerOverride,
  incomeOverride?: Record<string, number>
): PowerResult {
  const law = rules.elections;
  const totalWealth = Object.values(state.groups).reduce((a, g) => a + Math.max(g.wealth, 0), 0) || 1;
  const groupIds = Object.keys(state.groups);
  const order = new Map(groupIds.map((id, index) => [id, index]));
  const incomes = incomeOverride ?? computeEconomy(state, content, rules, undefined, override).incomes;
  const totalIncome = groupIds.reduce((sum, k) => sum + Math.max(incomes[k] ?? 0, 0), 0) || 1;
  const incomeShares: Record<string, number> = {};
  groupIds.forEach((k) => {
    incomeShares[k] = Math.max(incomes[k] ?? 0, 0) / totalIncome * 100;
  });
  const topTwo = [...groupIds].sort((a, b) => {
    const diff = (incomes[b] ?? 0) - (incomes[a] ?? 0);
    return Math.abs(diff) > 1e-12 ? diff : (order.get(a) ?? 0) - (order.get(b) ?? 0);
  }).slice(0, 2);
  const topTwoSet = new Set(topTwo);
  const raw: Record<string, number> = {};
  const { agId, indId } = getCoreSectorIds(content);
  const agRel = getActiveRelation(state, agId, content, override?.agriculture);
  const indRel = getActiveRelation(state, indId, content, override?.industry);
  groupIds.forEach((k) => {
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
  const rawShares: Record<string, number> = {};
  groupIds.forEach((k) => { rawShares[k] = raw[k] / total * 100; });
  const shares: Record<string, number> = {};
  const applyTopTwo = (law.incomeTopTwoOnly ?? 0) > 0.5;
  if (applyTopTwo) {
    const cap = Math.max(0, law.incomeTopTwoCap ?? 100);
    const nonTopShares: Record<string, number> = {};
    let nonTopTotal = 0;
    groupIds.forEach((k) => {
      if (topTwoSet.has(k)) return;
      nonTopShares[k] = Math.min(rawShares[k], cap);
      nonTopTotal += nonTopShares[k];
    });
    if (nonTopTotal > 100) {
      const scale = 100 / nonTopTotal;
      groupIds.forEach((k) => { if (!topTwoSet.has(k)) nonTopShares[k] *= scale; });
      nonTopTotal = 100;
    }
    const leaderPool = Math.max(0, 100 - nonTopTotal);
    const topRawSum = topTwo.reduce((sum, k) => sum + raw[k], 0);
    groupIds.forEach((k) => {
      if (topTwoSet.has(k)) {
        shares[k] = topRawSum > 0 ? leaderPool * raw[k] / topRawSum : leaderPool / Math.max(topTwo.length, 1);
      } else {
        shares[k] = nonTopShares[k];
      }
    });
  } else {
    groupIds.forEach((k) => { shares[k] = rawShares[k]; });
  }
  // 君主专制等政体可设置地主与资本家合计份额下限；最后执行，覆盖选举与无选举分配。
  const eliteFloor = clamp(rules.regime.eliteMajorityFloor ?? 0, 0, 100);
  if (eliteFloor > 0) {
    const eliteIds = ['landlords', 'capitalists'].filter((k) => groupIds.includes(k));
    const eliteSum = eliteIds.reduce((sum, k) => sum + (shares[k] ?? 0), 0);
    const nonEliteIds = groupIds.filter((k) => !eliteIds.includes(k));
    const nonSum = nonEliteIds.reduce((sum, k) => sum + (shares[k] ?? 0), 0);
    if (eliteSum < eliteFloor && eliteSum > 0 && nonSum > 0) {
      const nonTarget = 100 - eliteFloor;
      eliteIds.forEach((k) => { shares[k] = (shares[k] ?? 0) / eliteSum * eliteFloor; });
      nonEliteIds.forEach((k) => { shares[k] = (shares[k] ?? 0) / nonSum * nonTarget; });
    }
  }
  return { raw, shares, total, incomes, incomeShares, topTwo, incomeTopTwoRule: applyTopTwo };
}

/** 实际政体形态标签：君主专制下无选举为纯粹君主专制，有选举为皇帝至上的二元制。 */
export function effectiveRegimeLabel(state: GameState): string {
  if (state.laws?.polity !== 'monarchyAbs') return '';
  const election = state.laws?.election ?? 'none';
  return election === 'none' ? '纯粹君主专制' : '皇帝至上的二元制';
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