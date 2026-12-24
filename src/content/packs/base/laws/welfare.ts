import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const WELFARE: LawGroupDef = {
  id: 'welfare', name: '福利制度', desc: '四档演进：从教会救济到普惠保障，影响福利支出效率、稳定与贫困群体支持。', icon: 'heart', defaultOption: 'parish',
  options: [
    { id: 'parish', name: '教会与邻里救济', stage: 1, effect: '福利支出效果 ×0.85', desc: '救贫依赖教会与乡邻互助。', prefs: P(-8, 0, 12, -4, 8, 4, 10), modifiers: [{ key: 'welfare.mult', op: 'set', value: 0.85 }] },
    { id: 'poor', name: '济贫法与公共慈善', stage: 2, effect: '福利支出效果 ×1.00 · 稳定 +1', desc: '地方政府设立济贫院与粥厂。', prefs: P(18, 10, -2, 20, 8, 12, 0), modifiers: [{ key: 'welfare.mult', op: 'set', value: 1.00 }, { key: 'welfare.stabilityBonus', op: 'add', value: 1 }] },
    { id: 'social', name: '社会保险', stage: 3, effect: '福利支出效果 ×1.15 · 稳定 +2', desc: '工伤、养老与失业保险覆盖正式就业者。', prefs: P(28, 18, -12, 34, 16, 22, -6), requirements: { admin: 42 }, modifiers: [{ key: 'welfare.mult', op: 'set', value: 1.15 }, { key: 'welfare.stabilityBonus', op: 'add', value: 2 }] },
    { id: 'universal', name: '普惠社会保障', stage: 4, effect: '福利支出效果 ×1.30 · 稳定 +3 · 组织成长 +0.05', desc: '全民医疗、教育与基本收入保障。', prefs: P(36, 30, -28, 38, 24, 30, -16), requirements: { admin: 52, education: 42 }, modifiers: [{ key: 'welfare.mult', op: 'set', value: 1.30 }, { key: 'welfare.stabilityBonus', op: 'add', value: 3 }, { key: 'expression.orgGrowthMod', op: 'add', value: 0.05 }] }
  ]
};