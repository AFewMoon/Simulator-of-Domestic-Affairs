import type { Modifier, ModifierOp } from '../../shared/dsl';
import type { ContentRegistry } from '../../content/schema';
import type { GameState, RuleSnapshot } from '../types';
import { evaluateCondition } from './conditions';

export function createBaseRules(state: GameState, content: ContentRegistry): RuleSnapshot {
  const groupMult: Record<string, number> = {};
  for (const group of content.groups) groupMult[group.id] = 1;
  // 状态里可能存在内容包之外的人群时，也为其提供中性默认值。
  for (const id of Object.keys(state.groups)) if (groupMult[id] === undefined) groupMult[id] = 1;
  const electionGroupMult: Record<string, number> = {};
  for (const group of content.groups) electionGroupMult[group.id] = 1;
  for (const id of Object.keys(state.groups)) if (electionGroupMult[id] === undefined) electionGroupMult[id] = 1;
  return {
    elections: {
      popWeight: 0, wealthWeight: 0, orgWeight: 0, groupMult: electionGroupMult,
      incomeTopTwoOnly: 0, incomeTopTwoCap: 100
    },
    regime: {
      legitimacyMult: 1, reformCostMult: 1, reformDurationMod: 0, toolCostMult: 1,
      stabilityBonus: 0, repression: 0, eliteVeto: 0, consensus: 0, coupRisk: 0, eliteMajorityFloor: 0
    },
    labor: { wageMod: 0, orgGrowth: 0, approvalPenalty: 0, migrationBoost: 0 },
    tax: { groupMult, collectionMod: 0, collectionMul: 1, wealthTax: 0, luxuryRate: 0 },
    trade: { exportBoost: 0 },
    education: { growthMult: 1, tpMult: 1 },
    research: { techGainA: 1, techGainI: 1, tpMult: 1, tpFlat: 0 },
    admin: { growth: 1, costMult: 1, stabilityBonus: 0 },
    welfare: { mult: 1, stabilityBonus: 0 },
    expression: { orgGrowthMod: 0, radicalMod: 0, stabilityBonus: 0 },
    tech: { effA: 0, effI: 0, maintA: 0, maintI: 0, tpRate: 0, collection: 0 }
  };
}

function applyOp(current: number, op: ModifierOp | undefined, value: number): number {
  switch (op ?? 'add') {
    case 'set': return value;
    case 'mul': return current * value;
    case 'min': return Math.min(current, value);
    case 'max': return Math.max(current, value);
    case 'add':
    default: return current + value;
  }
}

function setNested(target: Record<string, unknown>, key: string, value: number): void {
  const parts = key.split('.');
  let cur: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    const next = cur[part];
    if (!next || typeof next !== 'object') return;
    cur = next as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
}

function readNested(target: Record<string, unknown>, key: string): number | undefined {
  const parts = key.split('.');
  let cur: unknown = target;
  for (const part of parts) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'number' ? cur : undefined;
}

export function applyModifier(rules: RuleSnapshot, modifier: Modifier): void {
  const bag = rules as unknown as Record<string, unknown>;
  if (modifier.key === 'tax.groupMult') {
    const group = modifier.group;
    if (!group) return;
    const current = rules.tax.groupMult[group] ?? 1;
    rules.tax.groupMult[group] = applyOp(current, modifier.op, modifier.value);
    return;
  }
  if (modifier.key === 'elections.groupMult') {
    const group = modifier.group;
    if (!group) return;
    const current = rules.elections.groupMult[group] ?? 1;
    rules.elections.groupMult[group] = applyOp(current, modifier.op, modifier.value);
    return;
  }
  const current = readNested(bag, modifier.key);
  if (current === undefined) return;
  setNested(bag, modifier.key, applyOp(current, modifier.op, modifier.value));
}

/**
 * 固定聚合顺序：基础值 → 科技持续修正（按已研究顺序）→ 生产关系 → 法律（按法律组顺序）→ 临时修正。
 * 生产关系自身结构数值由内容注册表提供，不在此重复叠加。
 */
export function resolveRules(
  state: GameState,
  content: ContentRegistry,
  options: { skipTemporary?: boolean; overrideLaw?: { groupId: string; lawId: string } } = {}
): RuleSnapshot {
  const rules = createBaseRules(state, content);
  const conditionCtx = { state, content, metrics: null };

  for (const techId of state.techs ?? []) {
    const tech = content.getTech(techId);
    if (!tech) continue;
    for (const modifier of tech.modifiers ?? []) {
      if (modifier.when && !evaluateCondition(modifier.when, conditionCtx)) continue;
      applyModifier(rules, modifier);
    }
  }

  for (const groupDef of content.lawGroups) {
    const activeId = options.overrideLaw?.groupId === groupDef.id
      ? options.overrideLaw.lawId
      : state.laws[groupDef.id];
    const law = content.getLaw(groupDef.id, activeId);
    if (!law) continue;
    for (const modifier of law.modifiers ?? []) {
      if (modifier.when && !evaluateCondition(modifier.when, conditionCtx)) continue;
      applyModifier(rules, modifier);
    }
  }

  if (!options.skipTemporary) {
    for (const active of state.modifiers ?? []) {
      if (active.expiresTurn !== undefined && active.expiresTurn <= state.turn) continue;
      for (const modifier of active.modifiers) {
        if (modifier.when && !evaluateCondition(modifier.when, conditionCtx)) continue;
        applyModifier(rules, modifier);
      }
    }
  }
  return rules;
}