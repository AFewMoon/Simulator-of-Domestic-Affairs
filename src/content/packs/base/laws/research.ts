import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const RESEARCH: LawGroupDef = {
  id: 'research', name: '科研制度', desc: '四档演进：从行会传统到开放科学，影响技术增长、科技点与知识阶层。', icon: 'flask', defaultOption: 'guild',
  options: [
    { id: 'guild', name: '行会与工匠传统', stage: 1, effect: '技术增长 ×0.90 · 科技点 ×0.95', desc: '技艺口传心授，创新依赖经验积累。', prefs: P(4, 2, 6, 2, 12, -6, 4), modifiers: [{ key: 'research.techGainA', op: 'set', value: 0.90 }, { key: 'research.techGainI', op: 'set', value: 0.90 }, { key: 'research.tpMult', op: 'mul', value: 0.95 }] },
    { id: 'patent', name: '专利与奖励制度', stage: 2, effect: '工业技术增长 ×1.08 · 科技点 +0.2/季', desc: '以专利和奖金激励发明。', prefs: P(2, 4, 4, 8, 12, 18, 28), modifiers: [{ key: 'research.techGainI', op: 'set', value: 1.08 }, { key: 'research.tpFlat', op: 'add', value: 0.2 }] },
    { id: 'academy', name: '国家研究院', stage: 3, effect: '技术增长 ×1.15 · 科技点 ×1.10', desc: '国家资助研究院与工程实验室。', prefs: P(8, 8, 4, 14, 10, 32, 10), requirements: { education: 38 }, modifiers: [{ key: 'research.techGainA', op: 'set', value: 1.15 }, { key: 'research.techGainI', op: 'set', value: 1.15 }, { key: 'research.tpMult', op: 'mul', value: 1.10 }] },
    { id: 'openScience', name: '开放科学与公共实验室', stage: 4, effect: '技术增长 ×1.25 · 科技点 ×1.22 · 农业/工业产出率 +3%', desc: '论文公开、仪器共享与公共实验室网络。', prefs: P(16, 14, -10, 24, 12, 44, -12), requirements: { education: 48, admin: 42 }, modifiers: [{ key: 'research.techGainA', op: 'set', value: 1.25 }, { key: 'research.techGainI', op: 'set', value: 1.25 }, { key: 'research.tpMult', op: 'mul', value: 1.22 }, { key: 'tech.effA', op: 'add', value: 0.03 }, { key: 'tech.effI', op: 'add', value: 0.03 }] }
  ]
};