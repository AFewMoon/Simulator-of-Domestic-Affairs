import type { Effect } from '../../shared/dsl';
import type { ContentRegistry } from '../../content/schema';
import type { GameState } from '../types';
import { clamp, fmt } from '../../shared/format';
import { MODIFIER_KEYS } from '../../shared/modifierKeys';

export interface EffectOptions {
  fromRelation?: string;
  clampSectorTech?: boolean;
  targetGroup?: string;
  source?: 'tool' | 'event' | 'law' | 'tech';
  toolId?: string;
  label?: string;
}

export interface AppliedEffectLog {
  text: string;
  type: 'important' | 'good' | '';
}

export function applyEffect(
  state: GameState,
  effect: Effect,
  content: ContentRegistry,
  options: EffectOptions = {}
): AppliedEffectLog[] {
  const logs: AppliedEffectLog[] = [];
  switch (effect.kind) {
    case 'resource': {
      if (effect.target === 'treasury') state.treasury += effect.delta;
      else if (effect.target === 'stability') state.stability += effect.delta;
      else if (effect.target === 'politicalCapital') state.politicalCapital += effect.delta;
      else if (effect.target === 'education') state.education += effect.delta;
      else if (effect.target === 'admin') state.admin += effect.delta;
      else if (effect.target === 'techPoints') state.techPoints += effect.delta;
      break;
    }
    case 'group': {
      const g = state.groups[effect.group];
      if (g) g[effect.field] += effect.delta;
      break;
    }
    case 'groupTarget': {
      const groupId = options.targetGroup;
      if (!groupId) break;
      const g = state.groups[groupId];
      if (g) g[effect.field] += effect.delta;
      break;
    }
    case 'sectorTech': {
      const s = state.sectors[effect.sector];
      if (s) {
        s.tech += effect.delta;
        if (options.clampSectorTech) s.tech = clamp(s.tech, 1, 130);
      }
      break;
    }
    case 'stock': {
      const s = state.sectors[effect.sector];
      if (s) s.stock = Math.max(0, s.stock + effect.delta);
      break;
    }
    case 'price': {
      const s = state.sectors[effect.sector];
      if (s) s.price *= effect.multiplier;
      break;
    }
    case 'modifierAdd': {
      const expiresTurn = effect.duration ? state.turn + effect.duration : undefined;
      state.modifiers.push({
        id: `mod-${state.turn}-${state.modifiers.length}-${Math.floor(state.seed % 997)}`,
        label: effect.label ?? MODIFIER_KEYS[effect.modifier.key]?.label ?? '临时修正',
        modifiers: [effect.modifier],
        expiresTurn,
        source: options.source ?? 'event',
        toolId: options.toolId
      });
      break;
    }
    case 'wealthLevy': {
      if (effect.from && !options.fromRelation) break;
      if (effect.from && options.fromRelation && !effect.from.includes(options.fromRelation)) break;
      const g = state.groups[effect.group];
      if (g) g.wealth *= 1 - effect.share;
      break;
    }
    case 'landSettlement': {
      if (effect.from && !options.fromRelation) break;
      if (effect.from && options.fromRelation && !effect.from.includes(options.fromRelation)) break;
      const landlords = state.groups.landlords;
      const peasants = state.groups.peasants;
      const farmLaborers = state.groups.farmLaborers;
      if (!landlords || !peasants || !farmLaborers) break;
      const transfer = landlords.wealth * effect.transferShare;
      landlords.wealth -= transfer;
      peasants.wealth += transfer * effect.farmerShare;
      farmLaborers.wealth += transfer * (1 - effect.farmerShare);
      state.landAnnuity = (state.landAnnuity || 0) + landlords.wealth * effect.annuityRate;
      logs.push({
        text: `土地赎买安排：原地主让出 ${fmt(transfer)} 百万元土地资产，自耕农与雇农获得补偿；每年支付年金 ${fmt(state.landAnnuity)} 百万元，按季支付四分之一。`,
        type: 'important'
      });
      break;
    }
    case 'clearLandAnnuity': {
      if (effect.fromNot && options.fromRelation && effect.fromNot.includes(options.fromRelation)) break;
      if ((state.landAnnuity || 0) > 0) {
        logs.push({
          text: `土地关系转向大地产/公司经营，原每年 ${fmt(state.landAnnuity)} 百万元的赎买年金终止。`,
          type: 'important'
        });
        state.landAnnuity = 0;
      }
      break;
    }
    case 'agLand': {
      const before = state.agLand;
      state.agLand = clamp(state.agLand + effect.delta, 60, 180);
      logs.push({
        text: `农地指数由 ${before.toFixed(1)} 升至 ${state.agLand.toFixed(1)}（开垦/水利新增耕地，边际递减）。`,
        type: 'good'
      });
      break;
    }
    case 'railLevel': {
      const before = state.railLevel;
      state.railLevel = clamp(state.railLevel + effect.delta, 0, 5);
      if (state.railLevel !== before) {
        logs.push({ text: `铁路等级由 ${before} 级升至 ${state.railLevel} 级，市场整合与物流效率提高。`, type: 'good' });
      }
      break;
    }
    case 'popShift': {
      const from = state.groups[effect.from];
      const to = state.groups[effect.to];
      if (!from || !to || effect.from === effect.to) break;
      const moved = from.pop * effect.share;
      if (moved <= 0) break;
      from.pop -= moved;
      to.pop += moved;
      logs.push({
        text: `${content.groupMap[effect.from]?.name ?? effect.from} ${fmt(moved)} 万人转为${content.groupMap[effect.to]?.name ?? effect.to}。`,
        type: 'important'
      });
      break;
    }
  }
  return logs;
}

export function applyEffects(
  state: GameState,
  effects: Effect[],
  content: ContentRegistry,
  options: EffectOptions = {}
): AppliedEffectLog[] {
  const logs: AppliedEffectLog[] = [];
  for (const effect of effects) logs.push(...applyEffect(state, effect, content, options));
  return logs;
}