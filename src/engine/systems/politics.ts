import type { ContentRegistry, RelationDef } from '../../content/schema';
import type { GameState, RuleSnapshot } from '../types';
import { clamp } from '../../shared/format';
import { getCoreSectorIds } from '../sectorUtils';
import { getActiveRelation } from './production';
import { resolveRules } from '../rules/modifiers';
import { computeEconomy, taxContributions as collectTaxContributions } from './economy';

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
  /** 当前是否启用“仅经济收入前二分配权重”规则（君主专制改按税收贡献，不启用）。 */
  incomeTopTwoRule: boolean;
  /** 各群体实际税收贡献（所得税 + 财产与遗产税 + 奢侈税）。 */
  taxContributions: Record<string, number>;
  /** 各群体税收贡献占全国总税收的比例（%）。 */
  taxShares: Record<string, number>;
  /** 当前权力分配采用的税收贡献排名。 */
  taxRank: string[];
  /** 当前是否处于君主专制税收贡献分配规则。 */
  monarchyTaxRule: boolean;
}

/** 君主专制近似档内的优先序：地主 > 资本家 > 小市民 > 自耕农 > 其他群体（注册顺序）。 */
const MONARCHY_PRIORITY: Record<string, number> = {
  landlords: 0,
  capitalists: 1,
  pettyBourgeois: 2,
  peasants: 3
};
const MONARCHY_NEAR_GAP = 1;
const MONARCHY_TIE_STEP = 0.005;

/** 地主与资本家合计不低于下限（君主专制为三分之二，即 66.7%）；不足时按原比例放大，其余群体按原比例压缩。 */
function applyEliteMajorityFloor(shares: Record<string, number>, groupIds: string[], eliteFloor: number): void {
  const floor = clamp(eliteFloor, 0, 100);
  if (floor <= 0) return;
  const eliteIds = ['landlords', 'capitalists'].filter((k) => groupIds.includes(k));
  if (!eliteIds.length) return;
  const nonEliteIds = groupIds.filter((k) => !eliteIds.includes(k));
  if (!nonEliteIds.length) return;
  const eliteSum = eliteIds.reduce((sum, k) => sum + (shares[k] ?? 0), 0);
  const nonSum = nonEliteIds.reduce((sum, k) => sum + (shares[k] ?? 0), 0);
  if (eliteSum >= floor - 1e-9) return;
  if (eliteSum > 1e-12 && nonSum > 1e-12) {
    const nonTarget = 100 - floor;
    eliteIds.forEach((k) => { shares[k] = (shares[k] ?? 0) / eliteSum * floor; });
    nonEliteIds.forEach((k) => { shares[k] = (shares[k] ?? 0) / nonSum * nonTarget; });
  } else {
    eliteIds.forEach((k) => { shares[k] = floor / eliteIds.length; });
    nonEliteIds.forEach((k) => { shares[k] = (100 - floor) / nonEliteIds.length; });
  }
}

export interface MonarchyTaxAllocation {
  shares: Record<string, number>;
  taxShares: Record<string, number>;
  taxRank: string[];
  usedFallback: boolean;
}

/**
 * 君主专制权力分配（纯函数）：
 * 以税收贡献占比为初始份额；与档内最高占比相差不超过 1 个百分点的群体归入近似档，
 * 档内按地主 > 资本家 > 小市民 > 自耕农 > 其他（注册顺序）配置原有份额；
 * 同分时用 0.01 个百分点步长的确定性微调保持严格递减且总额不变；最后执行精英多数下限（三分之二，66.7%）。
 */
export function allocateMonarchyShares(
  groupIds: string[],
  rawShares: Record<string, number>,
  taxes: Record<string, number>,
  eliteFloor: number
): MonarchyTaxAllocation {
  const order = new Map(groupIds.map((id, index) => [id, index]));
  const taxPaid: Record<string, number> = {};
  let taxTotal = 0;
  groupIds.forEach((id) => {
    taxPaid[id] = Math.max(0, taxes[id] ?? 0);
    taxTotal += taxPaid[id];
  });
  const taxShares: Record<string, number> = {};
  groupIds.forEach((id) => {
    taxShares[id] = taxTotal > 1e-12 ? taxPaid[id] / taxTotal * 100 : 0;
  });
  const shares: Record<string, number> = {};

  if (taxTotal <= 1e-12) {
    let rawTotal = 0;
    groupIds.forEach((id) => { rawTotal += Math.max(0, rawShares[id] ?? 0); });
    groupIds.forEach((id) => {
      shares[id] = rawTotal > 1e-12
        ? Math.max(0, rawShares[id] ?? 0) / rawTotal * 100
        : 100 / Math.max(groupIds.length, 1);
    });
    applyEliteMajorityFloor(shares, groupIds, eliteFloor);
    const taxRank = [...groupIds].sort((a, b) =>
      (taxShares[b] ?? 0) - (taxShares[a] ?? 0) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
    return { shares, taxShares, taxRank, usedFallback: true };
  }

  const taxRank = [...groupIds].sort((a, b) =>
    taxShares[b] - taxShares[a] || (order.get(a) ?? 0) - (order.get(b) ?? 0));

  const sorted = [...groupIds].sort((a, b) =>
    taxShares[b] - taxShares[a] || (order.get(a) ?? 0) - (order.get(b) ?? 0));
  const blocks: string[][] = [];
  for (const id of sorted) {
    const last = blocks[blocks.length - 1];
    if (last && taxShares[last[0]] - taxShares[id] <= MONARCHY_NEAR_GAP + 1e-9) last.push(id);
    else blocks.push([id]);
  }
  const priority = (id: string): number => MONARCHY_PRIORITY[id] ?? 4;
  const base: Record<string, number> = {};
  for (const block of blocks) {
    const arranged = [...block].sort((a, b) =>
      priority(a) - priority(b) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
    const values = block.map((id) => taxShares[id]).sort((a, b) => b - a);
    const n = arranged.length;
    const offsets = arranged.map((_, i) => (n - 1 - 2 * i) * MONARCHY_TIE_STEP);
    const canPerturb = arranged.every((_, i) => values[i] + offsets[i] >= -1e-9);
    arranged.forEach((id, i) => {
      base[id] = Math.max(0, values[i] + (canPerturb ? offsets[i] : 0));
    });
  }
  const baseTotal = groupIds.reduce((sum, id) => sum + (base[id] ?? 0), 0);
  groupIds.forEach((id) => {
    shares[id] = baseTotal > 1e-9 ? (base[id] ?? 0) / baseTotal * 100 : 0;
  });
  applyEliteMajorityFloor(shares, groupIds, eliteFloor);
  return { shares, taxShares, taxRank, usedFallback: false };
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
  incomeOverride?: Record<string, number>,
  taxContributionOverride?: Record<string, number>
): PowerResult {
  const law = rules.elections;
  const totalWealth = Object.values(state.groups).reduce((a, g) => a + Math.max(g.wealth, 0), 0) || 1;
  const groupIds = Object.keys(state.groups);
  const order = new Map(groupIds.map((id, index) => [id, index]));
  const computedEconomy = incomeOverride
    ? undefined
    : computeEconomy(state, content, rules, undefined, override);
  const incomes = incomeOverride ?? computedEconomy!.incomes;
  const totalIncome = groupIds.reduce((sum, k) => sum + Math.max(incomes[k] ?? 0, 0), 0) || 1;
  const incomeShares: Record<string, number> = {};
  groupIds.forEach((k) => {
    incomeShares[k] = Math.max(incomes[k] ?? 0, 0) / totalIncome * 100;
  });
  const topTwo = [...groupIds].sort((a, b) => {
    const diff = (incomes[b] ?? 0) - (incomes[a] ?? 0);
    return Math.abs(diff) > 1e-12 ? diff : (order.get(a) ?? 0) - (order.get(b) ?? 0);
  }).slice(0, 2);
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
  const eliteFloor = clamp(rules.regime.eliteMajorityFloor ?? 0, 0, 100);
  const absoluteMonarchy = state.laws?.polity === 'monarchyAbs';
  let applyTopTwo = false;
  let monarchyTaxRule = false;
  const taxPaid: Record<string, number> = {};
  const taxShares: Record<string, number> = {};
  groupIds.forEach((k) => { taxPaid[k] = 0; taxShares[k] = 0; });
  let taxRank: string[] = [...groupIds];

  if (absoluteMonarchy) {
    const taxEconomy = computedEconomy ?? (taxContributionOverride
      ? undefined
      : computeEconomy(state, content, rules, undefined, override));
    const taxes = taxContributionOverride ?? (taxEconomy ? collectTaxContributions(taxEconomy) : {});
    const allocated = allocateMonarchyShares(groupIds, rawShares, taxes, eliteFloor);
    groupIds.forEach((k) => {
      shares[k] = allocated.shares[k] ?? 0;
      taxPaid[k] = Math.max(0, taxes[k] ?? 0);
      taxShares[k] = allocated.taxShares[k] ?? 0;
    });
    taxRank = allocated.taxRank;
    monarchyTaxRule = true;
  } else {
    applyTopTwo = (law.incomeTopTwoOnly ?? 0) > 0.5;
    if (applyTopTwo) {
      const topTwoSet = new Set(topTwo);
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
    // 其他政体若将来设置精英多数下限，仍按同一规则执行。
    applyEliteMajorityFloor(shares, groupIds, eliteFloor);
    if (taxContributionOverride || computedEconomy) {
      const taxes = taxContributionOverride ?? collectTaxContributions(computedEconomy!);
      let taxTotal = 0;
      groupIds.forEach((k) => {
        taxPaid[k] = Math.max(0, taxes[k] ?? 0);
        taxTotal += taxPaid[k];
      });
      groupIds.forEach((k) => { taxShares[k] = taxTotal > 1e-12 ? taxPaid[k] / taxTotal * 100 : 0; });
      taxRank = [...groupIds].sort((a, b) =>
        taxShares[b] - taxShares[a] || (order.get(a) ?? 0) - (order.get(b) ?? 0));
    }
  }
  return {
    raw,
    shares,
    total,
    incomes,
    incomeShares,
    topTwo,
    incomeTopTwoRule: applyTopTwo,
    taxContributions: taxPaid,
    taxShares,
    taxRank,
    monarchyTaxRule
  };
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