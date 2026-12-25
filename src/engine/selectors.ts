import type { ContentRegistry } from '../content/schema';
import type { GameState, MacroPoint, MacroReference, MetricsSnapshot, RuleSnapshot, WorldSnapshot } from './types';
import { resolveRules } from './rules/modifiers';
import { computeEconomy, makeMetrics, taxContributions } from './systems/economy';
import { computePowers } from './systems/politics';

export function macroPoint(metrics: MetricsSnapshot, stability: number): MacroPoint {
  return { gdp: metrics.gdp, living: metrics.living, stability };
}

export function selectSnapshot(state: GameState, content: ContentRegistry): WorldSnapshot {
  const rules = resolveRules(state, content);
  const ref = state.reference;
  const economy = computeEconomy(state, content, rules, ref ? ref.capacityGdp : 100);
  const powers = computePowers(state, content, rules, undefined, economy.incomes, taxContributions(economy)).shares;
  const metrics = makeMetrics(state, economy, ref ? ref.previous : null, content, rules, powers);
  return { rules, economy, metrics };
}

/** 取得“上一份展示快照”的宏观摘要；初始或缺失 reference 时按无历史口径推导。 */
export function currentMacro(state: GameState, content: ContentRegistry): MacroPoint {
  if (state.reference) return state.reference.current;
  const snap = selectSnapshot(state, content);
  return macroPoint(snap.metrics, state.stability);
}

export function buildReference(
  metrics: MetricsSnapshot,
  previous: MacroPoint | null,
  capacityGdp: number,
  stability: number
): MacroReference {
  return {
    current: macroPoint(metrics, stability),
    previous,
    capacityGdp
  };
}

/**
 * 命令执行后重算展示快照：口径与旧版 recalcMetrics 一致——先取上一快照，再以它为参考金与环比基准。
 */
export function recalculateSnapshot(
  state: GameState,
  content: ContentRegistry,
  suppliedRules?: RuleSnapshot
): WorldSnapshot {
  const prev = currentMacro(state, content);
  const rules = suppliedRules ?? resolveRules(state, content);
  const economy = computeEconomy(state, content, rules, prev.gdp);
  const powers = computePowers(state, content, rules, undefined, economy.incomes, taxContributions(economy)).shares;
  const metrics = makeMetrics(state, economy, prev, content, rules, powers);
  state.reference = buildReference(metrics, prev, prev.gdp, state.stability);
  return { rules, economy, metrics };
}

/** 以指定上一快照与参考金结算一份新快照（季度推进结束时使用，保持旧版 prev 口径）。 */
export function settleSnapshot(
  state: GameState,
  content: ContentRegistry,
  previous: MacroPoint,
  capacityGdp: number
): WorldSnapshot {
  const rules = resolveRules(state, content);
  const economy = computeEconomy(state, content, rules, capacityGdp);
  const powers = computePowers(state, content, rules, undefined, economy.incomes, taxContributions(economy)).shares;
  const metrics = makeMetrics(state, economy, previous, content, rules, powers);
  state.reference = buildReference(metrics, previous, capacityGdp, state.stability);
  return { rules, economy, metrics };
}