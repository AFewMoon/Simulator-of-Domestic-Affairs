import type { LawGroupDef } from '../../../schema';
import type { Modifier } from '../../../../shared/dsl';
import { P } from '../prefs';

const taxMult = (
  farmLaborers: number, peasants: number, landlords: number, workers: number,
  pettyBourgeois: number, intellectuals: number, capitalists: number
): Modifier[] => [
  { key: 'tax.groupMult', op: 'set', group: 'farmLaborers', value: farmLaborers },
  { key: 'tax.groupMult', op: 'set', group: 'peasants', value: peasants },
  { key: 'tax.groupMult', op: 'set', group: 'landlords', value: landlords },
  { key: 'tax.groupMult', op: 'set', group: 'workers', value: workers },
  { key: 'tax.groupMult', op: 'set', group: 'pettyBourgeois', value: pettyBourgeois },
  { key: 'tax.groupMult', op: 'set', group: 'intellectuals', value: intellectuals },
  { key: 'tax.groupMult', op: 'set', group: 'capitalists', value: capitalists }
];

export const TAX: LawGroupDef = {
  id: 'tax', name: '税制', desc: '影响税负、征收效率与财富积累。', icon: 'coin', defaultOption: 'poll',
  options: [
    {
      id: 'poll', name: '土地与人头税', stage: 1,
      effect: '劳动者税负更高，征收最简单',
      desc: '按土地与人头摊派，普通劳动者承担更高税负。',
      prefs: P(-48, -38, 40, -42, -28, -6, 42),
      modifiers: taxMult(1.18, 1.12, 0.72, 1.12, 1.05, 1.0, 0.72)
    },
    {
      id: 'proportional', name: '比例税', stage: 2,
      effect: '所有收入按同一比例征税 · 征收效率 +12%',
      desc: '比例税制简单透明、税基广；名义平等，但低收入者实际负担更重。',
      prefs: P(-22, -8, 18, -26, 10, 12, 24),
      modifiers: [
        ...taxMult(0.95, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0),
        { key: 'tax.collectionMod', op: 'add', value: 0.12 }
      ]
    },
    {
      id: 'income', name: '累进所得税', stage: 3,
      effect: '高收入者税负更高 · 征收效率 −4%',
      desc: '按收入分档累进，需较强行政能力减少漏损。',
      prefs: P(34, 38, -62, 48, 12, 26, -68),
      modifiers: [
        ...taxMult(0.55, 0.65, 1.30, 0.58, 1.05, 0.95, 1.50),
        { key: 'tax.collectionMod', op: 'add', value: -0.04 }
      ]
    },
    {
      id: 'property', name: '财产与遗产税', stage: 4,
      effect: '财富存量年征 3% · 行政<45 时征收效率 ×0.82',
      desc: '对资产与遗产存量课税，抑制财富集中；需强行政。',
      prefs: P(48, 40, -92, 55, -8, 30, -96),
      softRequirements: { admin: 45 },
      modifiers: [
        ...taxMult(0.70, 0.72, 1.35, 0.75, 1.05, 1.0, 1.55),
        { key: 'tax.wealthTax', op: 'add', value: 0.03 },
        { key: 'tax.collectionMul', op: 'mul', value: 0.82, when: { path: 'admin', op: 'lt', value: 45 } }
      ]
    }
  ]
};