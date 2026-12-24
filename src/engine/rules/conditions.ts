import type { Condition } from '../../shared/dsl';
import type { ContentRegistry } from '../../content/schema';
import type { GameState, MetricsSnapshot } from '../types';

export interface ConditionContext {
  state: GameState;
  metrics?: MetricsSnapshot | null;
  content: ContentRegistry;
}

const readPath = (path: string, state: GameState, metrics?: MetricsSnapshot | null): unknown => {
  if (path === 'techCount' || path === 'techs.length') return state.techs?.length ?? 0;
  if (path.startsWith('metrics.')) {
    if (metrics) return (metrics as unknown as Record<string, unknown>)[path.slice('metrics.'.length)];
    const key = path.slice('metrics.'.length);
    if (key === 'stability') return state.stability;
    if (key === 'legitimacy') return state.legitimacy;
    if (key === 'treasury') return state.treasury;
    if (key === 'debt') return state.debt;
    return undefined;
  }
  const segments = path.split('.');
  let cur: unknown = state;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
};

export function evaluateCondition(condition: Condition, ctx: ConditionContext): boolean {
  if ('all' in condition) return condition.all.every((c) => evaluateCondition(c, ctx));
  if ('any' in condition) return condition.any.some((c) => evaluateCondition(c, ctx));
  if ('not' in condition) return !evaluateCondition(condition.not, ctx);
  const actual = readPath(condition.path, ctx.state, ctx.metrics);
  const expected = condition.value;
  switch (condition.op) {
    case 'eq': return actual === expected;
    case 'ne': return actual !== expected;
    case 'gt': return typeof actual === 'number' && typeof expected === 'number' && actual > expected;
    case 'gte': return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
    case 'lt': return typeof actual === 'number' && typeof expected === 'number' && actual < expected;
    case 'lte': return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
    case 'in': return Array.isArray(expected) && expected.includes(actual);
    default: return false;
  }
}

export const readConditionPath = readPath;
export type { ContentRegistry };