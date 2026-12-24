import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState, MetricsSnapshot } from '../types';
import { evaluateCondition } from '../rules/conditions';
import { pickWithSeed } from '../rng';
import { applyEffects } from '../rules/effects';
import { addLog, normalizeState } from '../state';
import { recalculateSnapshot } from '../selectors';
import { describeEventChoice } from '../../content/format';

export function triggerEvent(state: GameState, content: ContentRegistry, metrics: MetricsSnapshot): void {
  const recent = (state.eventHistory || []).slice(-5);
  const ctx = { state, content, metrics };
  let eligible = content.events.filter((e) => evaluateCondition(e.condition, ctx) && !recent.includes(e.id));
  if (!eligible.length) {
    eligible = content.events.filter((e) => evaluateCondition(e.condition, ctx) && (!state.lastEvent || e.id !== state.lastEvent));
  }
  if (!eligible.length) return;
  const picked = pickWithSeed(eligible, state.seed);
  if (!picked) return;
  state.seed = picked.seed;
  const event = picked.item;
  state.currentEvent = event.id;
  state.lastEvent = event.id;
  state.eventHistory = [...(state.eventHistory || []), event.id].slice(-6);
  addLog(state, `时局事件《${event.title}》等待决策。`, 'important', {
    title: `事件 · ${event.title}`,
    category: 'event',
    details: [
      `触发回合 ${state.year} Q${state.quarter}（第 ${state.turn} 季）`,
      event.text,
      `可选方案：${event.choices.map((c) => c.label).join(' / ')}`
    ]
  });
}

export function resolveEvent(state: GameState, index: number, content: ContentRegistry): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  const eventId = state.currentEvent;
  if (!eventId) return { ok: false, reason: 'invalid_choice' };
  const event = content.getEvent(eventId);
  if (!event) return { ok: false, reason: 'invalid_choice' };
  const choice = event.choices[index];
  if (!choice) return { ok: false, reason: 'invalid_choice' };
  const effectLogs = applyEffects(state, choice.effects, content, { source: 'event', label: event.title });
  normalizeState(state, content);
  recalculateSnapshot(state, content);
  addLog(state, `${event.title}：${choice.label}。${describeEventChoice(choice, content)}。`, 'good', {
    title: `事件决策 · ${event.title}`,
    category: 'event',
    details: [
      `方案：${choice.label}`,
      `直接后果：${describeEventChoice(choice, content)}`,
      ...effectLogs.map((l) => l.text),
      `处理后稳定 ${state.stability.toFixed(0)}，政治资本 ${state.politicalCapital.toFixed(0)}，国库 ${state.treasury.toFixed(1)}`
    ]
  });
  state.currentEvent = null;
  return { ok: true };
}