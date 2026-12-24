import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState } from '../types';
import { advanceQuarter } from './advance';
import { finishGame } from './ending';
import { resolveEvent } from './events';
import { researchTech } from './tech';
import { startReform } from './reforms';
import { commandChoosePromise as choosePromise, commandDismissReport as dismissReport } from './report';
import { useTool } from './tools';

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
  const raw = Number(value);
  if (!Number.isFinite(raw)) return { ok: false, reason: 'not_found' };
  const clamped = Math.max(def.min, Math.min(def.max, raw));
  const snapped = def.min + Math.round((clamped - def.min) / def.step) * def.step;
  state.policies[key] = Number(snapped.toFixed(4));
  return { ok: true };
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