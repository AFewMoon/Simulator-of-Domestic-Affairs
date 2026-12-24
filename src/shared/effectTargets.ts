import type { Effect, ResourceTarget, GroupField } from './dsl';
import type { GroupId, SectorId } from './types';
import { fmtCompactNumber, signedNumber } from './format';

export const RESOURCE_LABELS: Record<ResourceTarget, string> = {
  treasury: '国库',
  stability: '稳定',
  politicalCapital: '政治资本',
  education: '教育',
  admin: '行政',
  techPoints: '科技点'
};

export const GROUP_FIELD_LABELS: Record<GroupField, string> = {
  approval: '支持',
  radicalism: '激进',
  organization: '组织'
};

export interface EffectNaming {
  groupName(id: GroupId): string;
  sectorName(id: SectorId): string;
  sectorPriceLabel(id: SectorId): string;
}

const percentText = (fraction: number): string => `${fmtCompactNumber(Math.abs(fraction) * 100)}%`;

/** 单一事实来源：事件选项说明与引擎日志共用同一份结构化效果描述。 */
export const describeEffect = (effect: Effect, naming: EffectNaming): string => {
  switch (effect.kind) {
    case 'resource':
      return `${RESOURCE_LABELS[effect.target]} ${signedNumber(effect.delta)}`;
    case 'group':
      return `${naming.groupName(effect.group)}${GROUP_FIELD_LABELS[effect.field]} ${signedNumber(effect.delta)}`;
    case 'groupTarget':
      return `目标群体${GROUP_FIELD_LABELS[effect.field]} ${signedNumber(effect.delta)}`;
    case 'sectorTech':
      return `${naming.sectorName(effect.sector)}技术 ${signedNumber(effect.delta)}`;
    case 'stock':
      return `${naming.sectorName(effect.sector)}库存 ${signedNumber(effect.delta)}`;
    case 'price': {
      const delta = (effect.multiplier - 1) * 100;
      return `${naming.sectorPriceLabel(effect.sector)} ${signedNumber(delta)}%`;
    }
    case 'modifierAdd':
      return `${effect.label ?? '临时修正'}（${effect.duration ? `${effect.duration} 季` : '持续'}）`;
    case 'wealthLevy':
      return `${naming.groupName(effect.group)}财富 −${percentText(effect.share)}`;
    case 'landSettlement':
      return `土地赎买安排（年金率 ${percentText(effect.annuityRate)}）`;
    case 'clearLandAnnuity':
      return '终止土地赎买年金';
    case 'agLand':
      return `农地指数 ${signedNumber(effect.delta)}`;
    case 'railLevel':
      return `铁路等级 ${signedNumber(effect.delta)}`;
    case 'popShift':
      return `${naming.groupName(effect.from)}转为${naming.groupName(effect.to)}（${Math.round(effect.share * 100)}%）`;
  }
};

export const describeEffects = (effects: Effect[], naming: EffectNaming): string =>
  effects.map((e) => describeEffect(e, naming)).join('，');