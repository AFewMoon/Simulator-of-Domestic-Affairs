import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState } from '../types';
import { fmt } from '../../shared/format';
import { addLog, normalizeState } from '../state';
import { recalculateSnapshot } from '../selectors';
import { applyEffects } from '../rules/effects';
import { checkRequirements } from '../rules/requirements';
import { resolveRules } from '../rules/modifiers';
import { toolCost } from './politics';

export function canUseTool(
  state: GameState,
  toolId: string,
  content: ContentRegistry
):
  | { ok: true; cost: number; rules: ReturnType<typeof resolveRules> }
  | { ok: false; reason: NonNullable<CommandResult['reason']>; cost?: number } {
  const tool = content.getTool(toolId);
  if (!tool) return { ok: false, reason: 'not_found' };
  const rules = resolveRules(state, content);
  const cost = toolCost(tool.costPolitical, rules);
  if ((state.toolCooldowns[toolId] ?? 0) > 0) return { ok: false, reason: 'cooldown', cost };
  if (!checkRequirements(state, tool.requirements).met) return { ok: false, reason: 'requirement_unmet', cost };
  if (state.politicalCapital < cost) return { ok: false, reason: 'insufficient_capital', cost };
  if (state.treasury < tool.costTreasury) return { ok: false, reason: 'insufficient_treasury', cost };
  if ((tool.id === 'railway') && (state.railLevel ?? 0) >= 5) return { ok: false, reason: 'tool_unavailable', cost };
  return { ok: true, cost, rules };
}

export function useTool(
  state: GameState,
  toolId: string,
  targetGroup: string | undefined,
  content: ContentRegistry
): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  const tool = content.getTool(toolId);
  if (!tool) return { ok: false, reason: 'not_found' };
  if (tool.targetKind === 'group') {
    if (!targetGroup || !content.groupMap[targetGroup]) return { ok: false, reason: 'invalid_target' };
  }
  const check = canUseTool(state, toolId, content);
  if (!check.ok) return { ok: false, reason: check.reason };
  if (state.currentEvent) return { ok: false, reason: 'pending_event' };
  const cost = check.cost;
  const rules = check.rules;

  state.politicalCapital -= cost;
  state.treasury -= tool.costTreasury;
  const effectLogs = applyEffects(state, tool.onActivate ?? [], content, {
    targetGroup,
    source: 'tool',
    toolId: tool.id,
    label: tool.name
  });
  const hasModifiers = (tool.modifiers?.length ?? 0) > 0;
  if (hasModifiers) {
    state.modifiers.push({
      id: `tool-${tool.id}-${state.turn}-${state.modifiers.length}`,
      label: tool.name,
      modifiers: tool.modifiers,
      expiresTurn: state.turn + tool.duration,
      source: 'tool',
      toolId: tool.id,
      ...(targetGroup ? { targetGroup } : {})
    });
  }
  if (tool.cooldown > 0) state.toolCooldowns[tool.id] = tool.cooldown;
  const targetName = targetGroup ? (content.groupMap[targetGroup]?.name ?? targetGroup) : undefined;
  state.toolHistory = [...(state.toolHistory ?? []), {
    toolId: tool.id, name: tool.name, turn: state.turn, year: state.year, quarter: state.quarter,
    ...(targetGroup ? { targetGroup } : {})
  }].slice(-200);
  addLog(
    state,
    `启用政策工具《${tool.name}》${targetName ? `（目标：${targetName}）` : ''}：耗政治资本 ${cost}、国库 ${tool.costTreasury}。`,
    'tool',
    {
      title: `政策工具 · ${tool.name}`,
      category: 'tool',
      details: [
        `成本：政治资本 ${cost}（基础 ${tool.costPolitical} × 政体倍率 ${fmt(rules.regime.toolCostMult, 2)}）+ 国库 ${fmt(tool.costTreasury)} 百万元`,
        `持续 ${tool.duration} 季${tool.cooldown ? `，冷却 ${tool.cooldown} 季` : ''}${targetName ? `；鼓动对象：${targetName}` : ''}`,
        ...effectLogs.map((l) => l.text),
        ...(hasModifiers ? [`生效修正：${tool.modifiers.map((m) => `${m.key} ${m.op ?? 'add'} ${m.value}`).join('、')}`] : []),
        `工具记录累计 ${state.toolHistory.length} 次；可用国库 ${fmt(state.treasury)}`
      ]
    }
  );
  normalizeState(state, content);
  recalculateSnapshot(state, content);
  return { ok: true };
}