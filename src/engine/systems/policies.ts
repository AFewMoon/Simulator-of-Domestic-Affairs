import type { ContentRegistry, PolicyDef } from '../../content/schema';
import type { GameState, PolicyPlan, RuleSnapshot } from '../types';
import { clamp, fmt } from '../../shared/format';
import { addLog } from '../state';
import { policyRoll } from '../rng';

export function policyKind(def: PolicyDef): 'tax' | 'budget' {
  return def.category ?? (def.key === 'tax' ? 'tax' : 'budget');
}

export function policyChangeCost(def: PolicyDef, from: number, to: number, rules: RuleSnapshot): number {
  const span = Math.max(def.max - def.min, 1);
  const ratio = Math.min(1, Math.abs(to - from) / span);
  return Math.max(1, Math.round((2 + 9 * ratio) * rules.regime.reformCostMult));
}

export function policyPassChance(state: GameState, def: PolicyDef, from: number, to: number): number {
  const span = Math.max(def.max - def.min, 1);
  const ratio = Math.min(1, Math.abs(to - from) / span);
  return clamp(0.25 + state.admin / 250 + state.legitimacy / 300 + state.stability / 600 - 0.35 * ratio, 0.1, 0.9);
}

export function policyReviewQuarters(def: PolicyDef, rules: RuleSnapshot): number {
  return clamp(Math.round((def.reviewQuarters ?? 2) + rules.regime.reformDurationMod), 1, 4);
}

export function policyPhaseQuarters(def: PolicyDef, from: number, to: number): number {
  const span = Math.max(def.max - def.min, 1);
  const ratio = Math.min(1, Math.abs(to - from) / span);
  return clamp(Math.round((def.phaseQuarters ?? 3) + 4 * ratio), 2, 6);
}

export function budgetTargetSum(state: GameState, content: ContentRegistry, overrides: Record<string, number> = {}): number {
  return content.policies.reduce((sum, def) => {
    if (policyKind(def) !== 'budget') return sum;
    const value = overrides[def.key] ?? state.policyTargets?.[def.key] ?? state.policies[def.key] ?? def.defaultValue;
    return sum + Math.max(0, Number(value) || 0);
  }, 0);
}

/** 季度末推进政策审议与过渡；消费旧的 state.policies，审议期间有效值不变。 */
export function processPolicyPlans(state: GameState, content: ContentRegistry): void {
  if (!state.policyPlans) return;
  for (const key of Object.keys(state.policyPlans)) {
    const plan = state.policyPlans[key] as PolicyPlan;
    const def = content.getPolicy(key);
    if (!def) {
      delete state.policyPlans[key];
      continue;
    }
    plan.remaining -= 1;
    if (plan.phase === 'review') {
      if (plan.remaining > 0) continue;
      const roll = policyRoll(state.seed, state.turn, key, plan.to);
      if (roll < plan.passChance) {
        plan.phase = 'phasein';
        plan.remaining = plan.phaseTotal;
        addLog(state, `《${plan.name}》调整通过审议，将用 ${plan.phaseTotal} 季逐步生效。`, 'good', {
          title: `政策审议通过 · ${plan.name}`,
          category: 'fiscal',
          details: [
            `现行 ${fmt(plan.from, 1)} → 目标 ${fmt(plan.to, 1)}${def.unit}`,
            `通过概率 ${Math.round(plan.passChance * 100)}%，判定值 ${fmt(roll, 2)}`,
            `已耗政治资本 ${plan.cost}；过渡期间政策从原值向目标值平滑移动`
          ]
        });
      } else {
        addLog(state, `《${plan.name}》调整未获通过，政策维持 ${fmt(plan.from, 1)}${def.unit}。`, 'important', {
          title: `政策调整未通过 · ${plan.name}`,
          category: 'fiscal',
          details: [
            `拟调至 ${fmt(plan.to, 1)}${def.unit}；通过概率 ${Math.round(plan.passChance * 100)}%，判定值 ${fmt(roll, 2)}`,
            `已扣政治资本 ${plan.cost} 不退还；本季起可重新提交`
          ]
        });
        delete state.policyPlans[key];
        state.policyTargets[key] = state.policies[key];
      }
    } else {
      const total = Math.max(1, plan.phaseTotal);
      const progress = clamp((total - plan.remaining) / total, 0, 1);
      state.policies[key] = plan.remaining <= 0
        ? plan.to
        : plan.from + (plan.to - plan.from) * progress;
      if (plan.remaining <= 0) {
        state.policies[key] = plan.to;
        state.policyTargets[key] = plan.to;
        delete state.policyPlans[key];
        addLog(state, `《${plan.name}》调整已完全生效：${fmt(plan.to, 1)}${def.unit}。`, 'good', {
          title: `政策生效 · ${plan.name}`,
          category: 'fiscal',
          details: [`过渡 ${plan.phaseTotal} 季完成；现行值 ${fmt(plan.to, 1)}${def.unit}`]
        });
      }
    }
  }
}