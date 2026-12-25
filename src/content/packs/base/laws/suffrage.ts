import type { LawGroupDef, LawDef } from '../../../schema';
import type { Modifier } from '../../../../shared/dsl';
import { P } from '../prefs';

const regime = (
  pop: number, wealth: number, org: number,
  legitimacyMult: number, reformCostMult: number, reformDurationMod: number, toolCostMult: number,
  stabilityBonus: number, repression: number, eliteVeto: number, consensus: number, coupRisk: number,
  eliteMajorityFloor = 0
): Modifier[] => [
  { key: 'elections.popWeight', op: 'set', value: pop },
  { key: 'elections.wealthWeight', op: 'set', value: wealth },
  { key: 'elections.orgWeight', op: 'set', value: org },
  { key: 'regime.legitimacyMult', op: 'set', value: legitimacyMult },
  { key: 'regime.reformCostMult', op: 'set', value: reformCostMult },
  { key: 'regime.reformDurationMod', op: 'set', value: reformDurationMod },
  { key: 'regime.toolCostMult', op: 'set', value: toolCostMult },
  { key: 'regime.stabilityBonus', op: 'set', value: stabilityBonus },
  { key: 'regime.repression', op: 'set', value: repression },
  { key: 'regime.eliteVeto', op: 'set', value: eliteVeto },
  { key: 'regime.consensus', op: 'set', value: consensus },
  { key: 'regime.coupRisk', op: 'set', value: coupRisk },
  ...(eliteMajorityFloor > 0 ? [{ key: 'regime.eliteMajorityFloor' as const, op: 'set' as const, value: eliteMajorityFloor }] : [])
];

const law = (
  id: string, name: string, desc: string, effect: string,
  prefs: LawDef['prefs'], modifiers: Modifier[], extra: Partial<LawDef> = {}
): LawDef => ({ id, name, desc, effect, prefs, modifiers, ...extra });

export const POLITY: LawGroupDef = {
  id: 'polity', name: '政体', desc: '最高权力的组织方式：决定权力权重、改革阻力、工具成本与稳定性。', icon: 'landmark', defaultOption: 'monarchyAbs',
  options: [
    law('dictatorship', '独裁专制', '个人或军政府以高压手段集中权力，决策快但合法性脆弱。', '改革最快最省 · 合法性 ×0.55 · 稳定 −1 · 政变风险高',
      P(-35, -25, -10, -40, -30, -35, 10),
      regime(0.05, 1.25, 0.25, 0.55, 0.75, -1, 0.80, -1, 1.0, 0.30, 0.0, 0.08), { stage: 1 }),
    law('monarchyAbs', '君主专制', '君主掌握立法、行政与军队，依赖官僚与乡绅治理。', '默认政体 · 地主与资本权重高 · 合法性 ×0.75 · 精英否决强 · 地主与资本家合计至少占三分之二',
      P(0, 8, 40, -8, -2, -6, 18),
      regime(0.10, 1.30, 0.40, 0.75, 1.00, 0, 1.00, 0, 0.60, 0.50, 0.20, 0.04, 66.7), { stage: 2 }),
    law('constitutional', '君主立宪制', '君主统而不治，议会与内阁掌握实权，宪法保障基本权利。', '合法性 ×0.95 · 稳定 +2 · 改革阻力中等',
      P(6, 8, -18, 18, 22, 26, 8),
      regime(0.55, 0.90, 0.70, 0.95, 1.05, 0, 1.05, 2, 0.20, 0.35, 0.40, 0.02), { stage: 3 }),
    law('presidential', '总统制', '民选总统既是国家元首又是行政首脑，与议会相互制衡。', '改革成本 ×0.90 · 工具成本 ×0.90 · 总统权重高',
      P(8, 6, -22, 16, 22, 20, 12),
      regime(0.85, 0.55, 0.80, 1.05, 0.90, 0, 0.90, 0, 0.15, 0.15, 0.20, 0.05), { stage: 4 }),
    law('semiPresidential', '半总统制', '总统与总理分掌行政，议会多数决定内阁存续。', '合法性 ×1.00 · 共识门槛 0.35 · 改革成本适中',
      P(8, 6, -20, 18, 20, 22, 10),
      regime(0.80, 0.50, 0.85, 1.00, 1.00, 0, 1.00, 0, 0.15, 0.20, 0.35, 0.04), { stage: 5 }),
    law('parliamentary', '议会制', '政府由议会多数产生并对议会负责，内阁更迭依循宪制程序。', '改革成本 ×0.85 · 合法性 ×1.10 · 共识门槛高',
      P(12, 10, -26, 24, 24, 28, 6),
      regime(1.00, 0.35, 1.00, 1.10, 0.85, 0, 0.95, 1, 0.00, 0.25, 0.60, 0.03), { stage: 6 }),
    law('council', '委员会制', '合议制委员会集体行使最高行政权，强调协商与轮值。', '合法性 ×1.08 · 稳定 +1.5 · 改革更长更贵 · 共识门槛最高',
      P(14, 12, -24, 22, 26, 30, 4),
      regime(0.95, 0.30, 1.15, 1.08, 1.15, 1, 1.10, 1.5, 0.05, 0.10, 0.80, 0.02), { stage: 7 })
  ]
};