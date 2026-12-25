import type { ContentRegistry, PolicyDef } from '../../content/schema';
import type { GameState, RuleSnapshot } from '../types';

export function policyKind(def: PolicyDef): 'tax' | 'budget' {
  return def.category ?? (def.key === 'tax' ? 'tax' : 'budget');
}

export function policyChangeCost(def: PolicyDef, from: number, to: number, rules: RuleSnapshot): number {
  const span = Math.max(def.max - def.min, 1);
  const ratio = Math.min(1, Math.abs(to - from) / span);
  return Math.max(1, Math.round((2 + 9 * ratio) * rules.regime.reformCostMult));
}

export function budgetTargetSum(state: GameState, content: ContentRegistry, overrides: Record<string, number> = {}): number {
  return content.policies.reduce((sum, def) => {
    if (policyKind(def) !== 'budget') return sum;
    const value = overrides[def.key] ?? state.policies[def.key] ?? def.defaultValue;
    return sum + Math.max(0, Number(value) || 0);
  }, 0);
}