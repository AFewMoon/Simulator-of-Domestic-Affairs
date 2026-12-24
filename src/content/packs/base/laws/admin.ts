import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const ADMIN: LawGroupDef = {
  id: 'admin', name: '行政制度', desc: '四档演进：从庇护包税到专业文官与基层自治，影响征收效率、行政成本与稳定。', icon: 'landmark', defaultOption: 'patronage',
  options: [
    { id: 'patronage', name: '恩荫与包税制', stage: 1, effect: '行政成长 ×0.85 · 行政成本 ×1.15', desc: '官职与包税权由庇护网络分配，漏损严重。', prefs: P(-12, -4, 22, -10, 8, -6, 18), modifiers: [{ key: 'admin.growth', op: 'set', value: 0.85 }, { key: 'admin.costMult', op: 'mul', value: 1.15 }] },
    { id: 'exam', name: '科举与文官考试', stage: 2, effect: '行政成长 ×1.10 · 征收 +4%', desc: '以考试选拔常任文官。', prefs: P(16, 12, -8, 14, 10, 26, 2), modifiers: [{ key: 'admin.growth', op: 'set', value: 1.10 }, { key: 'tech.collection', op: 'add', value: 0.04 }] },
    { id: 'civil', name: '近代文官制度', stage: 3, effect: '行政成长 ×1.25 · 行政成本 ×0.90 · 稳定 +2', desc: '功绩制、预算公开与专业部门分工。', prefs: P(18, 12, -12, 20, 16, 30, 0), requirements: { education: 36 }, modifiers: [{ key: 'admin.growth', op: 'set', value: 1.25 }, { key: 'admin.costMult', op: 'mul', value: 0.90 }, { key: 'admin.stabilityBonus', op: 'add', value: 2 }] },
    { id: 'local', name: '地方自治与基层财政', stage: 4, effect: '行政成长 ×1.18 · 行政成本 ×0.95 · 组织成长 +0.06', desc: '地方议会与基层自治，税基更透明。', prefs: P(24, 24, -10, 18, 22, 20, 0), requirements: { admin: 42, education: 40 }, modifiers: [{ key: 'admin.growth', op: 'set', value: 1.18 }, { key: 'admin.costMult', op: 'mul', value: 0.95 }, { key: 'expression.orgGrowthMod', op: 'add', value: 0.06 }, { key: 'admin.stabilityBonus', op: 'add', value: 1 }] }
  ]
};