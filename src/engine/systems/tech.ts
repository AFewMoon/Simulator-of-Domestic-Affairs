import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState, RuleSnapshot } from '../types';
import { addLog, normalizeState } from '../state';
import { recalculateSnapshot } from '../selectors';
import { applyEffects } from '../rules/effects';
import { techReqMet } from '../rules/requirements';
import { formatTechEffect } from '../../content/format';
import { fmt } from '../../shared/format';

export function techPointGain(state: GameState, rules: RuleSnapshot): number {
  const eduShare = Math.max(0, state.policies.education ?? 0);
  const researchShare = Math.max(0, state.policies.research ?? 0);
  const eduPart = (state.education / 70 + eduShare * 0.034) * rules.education.tpMult;
  const intelPart = 0.77 * Math.sqrt(Math.max(0, state.groups.intellectuals?.pop ?? 0) / 200);
  const raw = 0.34 + eduPart + intelPart + researchShare * 0.10 + rules.tech.tpRate * 0.17;
  return Math.max(0.2, raw * rules.research.tpMult + rules.research.tpFlat);
}

export function researchTech(state: GameState, techId: string, content: ContentRegistry): CommandResult {
  const def = content.getTech(techId);
  if (!state || state.gameOver) return { ok: false, reason: 'game_over' };
  if (!def) return { ok: false, reason: 'not_found' };
  if ((state.techs || []).includes(techId)) return { ok: false, reason: 'already_researched' };
  if (!techReqMet(state, def)) return { ok: false, reason: 'prerequisite_unmet' };
  if (state.techPoints < def.cost) return { ok: false, reason: 'insufficient_tech_points' };

  state.techPoints -= def.cost;
  state.techs = [...(state.techs || []), techId];
  const effectLogs = applyEffects(state, def.onResearch, content, { clampSectorTech: true, source: 'tech' });
  const branch = content.techBranches.find((b) => b.id === def.branch)?.name ?? def.branch;
  addLog(state, `研究完成《${def.name}》：${formatTechEffect(def)}。`, 'good', {
    title: `科技突破 · ${def.name}`,
    category: 'tech',
    details: [
      `分支 ${branch} · 第 ${def.tier} 层 · 花费 ${def.cost} 科技点（剩余 ${fmt(state.techPoints, 0)}）`,
      `持续效果：${formatTechEffect(def)}`,
      ...effectLogs.map((l) => l.text),
      `已研究 ${state.techs.length}/${content.techs.length} 个节点`
    ]
  });
  normalizeState(state, content);
  recalculateSnapshot(state, content);
  return { ok: true };
}