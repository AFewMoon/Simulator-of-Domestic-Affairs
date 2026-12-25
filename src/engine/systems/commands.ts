import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState } from '../types';
import { advanceQuarter } from './advance';
import { finishGame } from './ending';
import { resolveEvent } from './events';
import { researchTech } from './tech';
import { startReform } from './reforms';
import { commandChoosePromise as choosePromise, commandDismissReport as dismissReport } from './report';
import { useTool } from './tools';
import { resolveRules } from '../rules/modifiers';
import {
  budgetTargetSum, policyChangeCost, policyKind, policyPassChance, policyPhaseQuarters, policyReviewQuarters
} from './policies';

export const commandAdvanceTurn = (state: GameState, content: ContentRegistry): CommandResult =>
  advanceQuarter(state, content);

export const commandResearchTech = (state: GameState, techId: string, content: ContentRegistry): CommandResult =>
  researchTech(state, techId, content);

export const commandStartReform = (
  state: GameState,
  kind: 'law' | 'relation',
  key: string,
  target: string,
  content: ContentRegistry
): CommandResult => startReform(state, kind, key, target, content);

export const commandResolveEvent = (state: GameState, index: number, content: ContentRegistry): CommandResult =>
  resolveEvent(state, index, content);

export const commandChoosePromise = (state: GameState, promiseId: string, content: ContentRegistry): CommandResult =>
  choosePromise(state, promiseId, content);

export const commandDismissReport = (state: GameState): CommandResult => dismissReport(state);

export const commandUseTool = (
  state: GameState,
  toolId: string,
  targetGroup: string | undefined,
  content: ContentRegistry
): CommandResult => useTool(state, toolId, targetGroup, content);

export function commandSettle(state: GameState, content: ContentRegistry): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  finishGame(state, content);
  return { ok: true };
}

export function commandSetPolicy(
  state: GameState,
  key: string,
  value: number,
  content: ContentRegistry
): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  const def = content.getPolicy(key);
  if (!def) return { ok: false, reason: 'not_found' };
  if (state.policyLocks?.[key]) return { ok: false, reason: 'policy_locked' };
  if (state.policyPlans?.[key]) return { ok: false, reason: 'pending_policy' };
  const raw = Number(value);
  if (!Number.isFinite(raw)) return { ok: false, reason: 'not_found' };
  const clamped = Math.max(def.min, Math.min(def.max, raw));
  const snapped = Number((def.min + Math.round((clamped - def.min) / def.step) * def.step).toFixed(4));
  const current = state.policyTargets?.[key] ?? state.policies[key] ?? def.defaultValue;
  if (Math.abs(snapped - current) < 1e-9) return { ok: false, reason: 'same_as_target' };
  if (policyKind(def) === 'budget' && budgetTargetSum(state, content, { [key]: snapped }) > 100 + 1e-6) {
    return { ok: false, reason: 'budget_exceeded' };
  }
  const rules = resolveRules(state, content);
  const cost = policyChangeCost(def, current, snapped, rules);
  if (state.politicalCapital < cost) return { ok: false, reason: 'insufficient_capital' };
  state.politicalCapital = Math.max(0, state.politicalCapital - cost);
  if (!state.policyTargets) state.policyTargets = {};
  if (!state.policyPlans) state.policyPlans = {};
  state.policyTargets[key] = snapped;
  const reviewTotal = policyReviewQuarters(def, rules);
  const phaseTotal = policyPhaseQuarters(def, current, snapped);
  state.policyPlans[key] = {
    key,
    name: def.title,
    from: state.policies[key] ?? def.defaultValue,
    to: snapped,
    phase: 'review',
    remaining: reviewTotal,
    reviewTotal,
    phaseTotal,
    cost,
    passChance: policyPassChance(state, def, current, snapped),
    submittedTurn: state.turn
  };
  return { ok: true, notifications: [`已提交《${def.title}》调整，扣除政治资本 ${cost}`] };
}

export function commandSetPolicyLock(
  state: GameState,
  key: string,
  locked: boolean,
  content: ContentRegistry
): CommandResult {
  const def = content.getPolicy(key);
  if (!def) return { ok: false, reason: 'not_found' };
  if (!state.policyLocks) state.policyLocks = {};
  if (locked) state.policyLocks[key] = true;
  else delete state.policyLocks[key];
  return { ok: true };
}