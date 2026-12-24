import type { ContentRegistry, LawDef, RelationDef } from '../../content/schema';
import type { CommandResult, GameState, PendingReform } from '../types';
import { clamp, fmt } from '../../shared/format';
import { addLog } from '../state';
import { applyEffects } from '../rules/effects';
import { lawReqMet, relationReqMet } from '../rules/requirements';
import { resolveRules } from '../rules/modifiers';
import { computePowers, reformCost, reformDuration, reformPassChance, reformSupportFloor, supportFor } from './politics';
import { reformRoll } from '../rng';
import { relationFit } from './production';

function supportBreakdown(
  state: GameState,
  prefs: Record<string, number>,
  content: ContentRegistry,
  rules: ReturnType<typeof resolveRules>
): string[] {
  const powers = computePowers(state, content, rules).shares;
  const rows = Object.keys(state.groups).map((k) => ({
    name: content.groupMap[k]?.name ?? k,
    power: powers[k] ?? 0,
    pref: prefs[k] ?? 0,
    contribution: (powers[k] ?? 0) / 100 * (prefs[k] ?? 0)
  }));
  rows.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return rows.slice(0, 4).map((r) => `${r.name}：权力 ${fmt(r.power, 1)}% × 态度 ${r.pref >= 0 ? '+' : ''}${r.pref} = ${r.contribution >= 0 ? '+' : ''}${fmt(r.contribution, 1)} 支持点`);
}

export function completeReform(state: GameState, content: ContentRegistry): void {
  const p = state.pendingReform;
  if (!p) return;
  const rules = resolveRules(state, content);
  if (p.kind === 'relation') {
    const old = state.sectors[p.key].relation;
    const oldName = content.getRelation(p.key, old)?.name ?? old;
    state.sectors[p.key].relation = p.target;
    const targetRel = content.getRelation(p.key, p.target);
    const effectLogs: string[] = [];
    if (targetRel?.onEnter) {
      const logs = applyEffects(state, targetRel.onEnter, content, { fromRelation: old, source: 'law' });
      for (const log of logs) {
        effectLogs.push(log.text);
        addLog(state, log.text, log.type, { category: 'reform', details: [`生产关系转换：${oldName} → ${p.name}`] });
      }
    }
    state.relationCooldowns[p.key] = 16;
    const fit = relationFit(state, p.key, p.target, content);
    addLog(state, `《${p.name}》推行完成：适配度 ${Math.round(fit.value * 100)}%，下一季起按新分配表重新分配。`, 'important', {
      title: `生产关系改革 · ${p.name}`,
      category: 'reform',
      details: [
        `${content.sectorMap[p.key]?.name ?? p.key}：${oldName} → ${p.name}（推行 ${p.duration} 季，耗政治资本 ${p.cost}）`,
        `当前适配度 ${Math.round(fit.value * 100)}%，生产力 ${fmt(fit.pf)}，最适 ${targetRel?.ideal ?? '—'}`,
        `净收入分配：${Object.entries(targetRel?.distribution ?? {}).map(([k, v]) => `${k === 'state' ? '国家' : k === 'retained' ? '留存投资' : (content.groupMap[k]?.name ?? k)} ${Math.round((v as number) * 100)}%`).join('、')}`,
        ...effectLogs,
        `该部门生产关系冷却 16 季（4 年）；当前政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}`
      ]
    });
  } else {
    const oldLaw = content.getLaw(p.key, state.laws[p.key]);
    state.laws[p.key] = p.target;
    state.lawCooldowns[p.key] = 8;
    const newLaw = content.getLaw(p.key, p.target) as LawDef | undefined;
    addLog(state, `《${p.name}》正式生效，权力与利益评价已重算。`, 'important', {
      title: `法律改革 · ${p.name}`,
      category: 'reform',
      details: [
        `${content.lawGroupMap[p.key]?.name ?? p.key}：${oldLaw?.name ?? '—'} → ${p.name}（推行 ${p.duration} 季，耗政治资本 ${p.cost}）`,
        `制度效果：${newLaw?.effect ?? '—'}`,
        `当前政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}；改革成本倍率 ×${fmt(rules.regime.reformCostMult, 2)}`,
        `该法律组冷却 8 季（2 年）`
      ]
    });
  }
  state.pendingReform = null;
}

export function startReform(
  state: GameState,
  kind: 'law' | 'relation',
  key: string,
  target: string,
  content: ContentRegistry
): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  if (state.pendingReform) return { ok: false, reason: 'pending_reform' };

  const targetDef = kind === 'relation'
    ? content.getRelation(key, target)
    : content.getLaw(key, target);
  if (!targetDef) return { ok: false, reason: 'not_found' };

  const cooldownCounter = kind === 'relation' ? state.relationCooldowns : state.lawCooldowns;
  if ((cooldownCounter[key] ?? 0) > 0) return { ok: false, reason: 'cooldown' };

  if (kind === 'relation') {
    const sector = state.sectors[key];
    if (!sector) return { ok: false, reason: 'not_found' };
    if (sector.relation === target) return { ok: false, reason: 'same_as_current' };
    if (!relationReqMet(state, targetDef)) return { ok: false, reason: 'requirement_unmet' };
  } else {
    if (state.laws[key] === target) return { ok: false, reason: 'same_as_current' };
    if (!lawReqMet(state, targetDef)) return { ok: false, reason: 'requirement_unmet' };
  }

  const rules = resolveRules(state, content);
  const support = supportFor(state, kind, key, target, content, rules);
  if (support < reformSupportFloor(kind, key)) return { ok: false, reason: 'support_too_low' };
  const cost = reformCost(support, rules);
  if (state.politicalCapital < cost) return { ok: false, reason: 'insufficient_capital' };
  const name = targetDef.name;
  const baseDuration = kind === 'relation' ? 3 : ((targetDef as LawDef).duration ?? 4);
  const duration = reformDuration(baseDuration, rules);
  const chance = reformPassChance(support);
  const roll = reformRoll(state.seed, state.turn, kind, key, target);
  state.politicalCapital -= cost;
  const prefs = (targetDef as LawDef | RelationDef).prefs;
  const regimeName = content.getLaw('polity', state.laws.polity)?.name ?? '—';

  if (roll >= chance) {
    if (kind === 'relation') state.relationCooldowns[key] = 2;
    else state.lawCooldowns[key] = 2;
    const scope = kind === 'relation' ? '该部门' : '该法律组';
    addLog(
      state,
      `推动《${name}》未获通过：权力加权支持 ${Math.round(support)}%，通过概率 ${Math.round(chance * 100)}%，掷值 ${(roll * 100).toFixed(1)} / 100；政治资本 ${cost} 已消耗（余 ${state.politicalCapital}），${scope}冷却 2 季。`,
      'important',
      {
        title: `改革未获通过 · ${name}`,
        category: 'reform',
        details: [
          `类型：${kind === 'relation' ? '生产关系' : '法律'}；权力加权支持 ${Math.round(support)}%；通过概率 ${Math.round(chance * 100)}%；掷值 ${(roll * 100).toFixed(1)} / 100`,
          `政治资本 -${cost}（余 ${state.politicalCapital}），失败不退；稳定未受损，未进入待决改革`,
          `${scope}冷却 2 季（冷却结束后可重新发起尝试）`,
          ...supportBreakdown(state, prefs, content, rules),
          `当前政体：${regimeName}；精英否决强度 ${fmt(rules.regime.eliteVeto, 2)}`
        ]
      }
    );
    return { ok: false, reason: 'reform_rejected' };
  }

  const stabilityLoss = support < 45 ? (45 - support) * 0.08 * (1 - rules.regime.consensus * 0.5) : 0;
  if (stabilityLoss > 0) state.stability = clamp(state.stability - stabilityLoss, 0, 100);
  const pending: PendingReform = { kind, key, target, support, cost, name, remaining: duration, duration };
  state.pendingReform = pending;
  addLog(
    state,
    `开始推动《${name}》：支持率 ${Math.round(support)}%，通过概率 ${Math.round(chance * 100)}%，耗政治资本 ${cost}，${duration} 季完成。${stabilityLoss > 0 ? ` 低支持改革损耗稳定 ${fmt(stabilityLoss, 1)}。` : ''}`,
    'reform',
    {
      title: `启动改革 · ${name}`,
      category: 'reform',
      details: [
        `类型：${kind === 'relation' ? '生产关系' : '法律'}；基础时长 ${baseDuration} 季 + 政体修正 ${rules.regime.reformDurationMod} 季 = ${duration} 季`,
        `表决通过：掷值 ${(roll * 100).toFixed(1)} / 100 ≤ 通过概率 ${Math.round(chance * 100)}%（= 权力加权支持率，下限 10%、上限 90%）`,
        `权力加权支持 ${Math.round(support)}%；改革成本 ${cost} 政治资本（政体倍率 ×${fmt(rules.regime.reformCostMult, 2)}，共识门槛 ${fmt(rules.regime.consensus, 2)}）`,
        ...supportBreakdown(state, prefs, content, rules),
        `当前政体：${regimeName}；精英否决强度 ${fmt(rules.regime.eliteVeto, 2)}`
      ]
    }
  );
  return { ok: true };
}