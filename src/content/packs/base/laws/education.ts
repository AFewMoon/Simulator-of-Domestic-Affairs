import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const EDUCATION: LawGroupDef = {
  id: 'education', name: '教育制度', desc: '四档演进：从慈善私学到开放教育，影响教育成长、科技点与识字结构。', icon: 'book', defaultOption: 'charity',
  options: [
    { id: 'charity', name: '慈善与私立学校', stage: 1, effect: '教育成长 ×0.90', desc: '教育主要依靠教会与私人捐助。', prefs: P(-6, 0, 12, 4, 12, -8, 18), modifiers: [{ key: 'education.growthMult', op: 'set', value: 0.90 }] },
    { id: 'public', name: '公共教育', stage: 2, effect: '教育成长 ×1.10 · 科技点倍率 ×1.05', desc: '政府开办初等与师范学校。', prefs: P(18, 16, -4, 22, 18, 28, 4), modifiers: [{ key: 'education.growthMult', op: 'set', value: 1.10 }, { key: 'education.tpMult', op: 'mul', value: 1.05 }] },
    { id: 'compulsory', name: '义务教育', stage: 3, effect: '教育成长 ×1.25 · 科技点倍率 ×1.10', desc: '强制入学与公共财政保障。', prefs: P(28, 22, -12, 32, 24, 34, -6), requirements: { admin: 40 }, modifiers: [{ key: 'education.growthMult', op: 'set', value: 1.25 }, { key: 'education.tpMult', op: 'mul', value: 1.10 }, { key: 'education.growthMult', op: 'mul', value: 1.0 }] },
    { id: 'open', name: '开放教育与学术自由', stage: 4, effect: '教育成长 ×1.35 · 科技点倍率 ×1.18 · 组织成长 +0.08', desc: '大学自治、学术自由与终身学习体系。', prefs: P(30, 26, -20, 36, 30, 42, 4), requirements: { education: 45, admin: 45 }, modifiers: [{ key: 'education.growthMult', op: 'set', value: 1.35 }, { key: 'education.tpMult', op: 'mul', value: 1.18 }, { key: 'expression.orgGrowthMod', op: 'add', value: 0.08 }] }
  ]
};