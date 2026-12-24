import type { ContentRegistry } from '../../src/content/schema';
import type { CommandResult, GameState } from '../../src/engine/types';
import {
  commandStartReform, reformPassChance, reformRoll, resolveRules, supportFor
} from '../../src/engine/index';

export type ReformRollOutcome = 'pass' | 'fail';

/**
 * 用确定性掷值搜索一个让本次尝试“必过/必败”的临时 seed，调用后恢复原 seed。
 * 生产逻辑本身不修改 state.seed；该辅助仅用于让单测稳定覆盖成功/失败路径。
 */
export function startReformWithRoll(
  state: GameState,
  kind: 'law' | 'relation',
  key: string,
  target: string,
  content: ContentRegistry,
  outcome: ReformRollOutcome = 'pass'
): CommandResult {
  const support = supportFor(state, kind, key, target, content, resolveRules(state, content));
  const chance = reformPassChance(support);
  const originalSeed = state.seed;
  let chosen: number | null = null;
  for (let seed = 1; seed < 200000; seed++) {
    const roll = reformRoll(seed, state.turn, kind, key, target);
    if ((outcome === 'pass' && roll < chance) || (outcome === 'fail' && roll >= chance)) {
      chosen = seed;
      break;
    }
  }
  if (chosen === null) throw new Error(`no ${outcome} seed for ${kind}:${key}:${target} (chance=${chance})`);
  state.seed = chosen;
  try {
    return commandStartReform(state, kind, key, target, content);
  } finally {
    state.seed = originalSeed;
  }
}