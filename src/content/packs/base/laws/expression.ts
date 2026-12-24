import type { LawGroupDef } from '../../../schema';
import { P } from '../prefs';

export const EXPRESSION: LawGroupDef = {
  id: 'expression', name: '言论与结社', desc: '四档演进：从全面查禁到自由出版，影响组织成长、激进度与公共讨论。', icon: 'speech', defaultOption: 'prohibit',
  options: [
    {
      id: 'prohibit', name: '禁止出版', stage: 1, effect: '组织成长 −30% · 激进情绪积压 · 稳定 +1',
      desc: '查禁报刊、书籍与集会，舆论一律；不满转向地下积累。',
      prefs: P(-30, -14, 26, -34, -18, -36, 22),
      modifiers: [
        { key: 'expression.orgGrowthMod', op: 'add', value: -0.30 },
        { key: 'expression.radicalMod', op: 'add', value: 0.10 },
        { key: 'expression.stabilityBonus', op: 'add', value: 1 }
      ]
    },
    {
      id: 'censorship', name: '出版审查', stage: 2, effect: '组织成长 −20% · 激进度 −2% · 稳定 +1',
      desc: '允许合规报刊登记出版，但出版前须经审查机关删改，敏感议题受限。',
      prefs: P(-18, -8, 20, -22, -10, -24, 16),
      modifiers: [
        { key: 'expression.orgGrowthMod', op: 'add', value: -0.20 },
        { key: 'expression.radicalMod', op: 'add', value: -0.02 },
        { key: 'expression.stabilityBonus', op: 'add', value: 1 }
      ]
    },
    {
      id: 'license', name: '出版许可', stage: 3, effect: '组织成长 −10% · 激进度 −5% · 稳定 +1',
      desc: '出版与结社须经登记许可，取消逐篇事前审查，违法内容事后追责。',
      prefs: P(-12, -4, 16, -14, -6, -18, 12),
      modifiers: [
        { key: 'expression.orgGrowthMod', op: 'add', value: -0.10 },
        { key: 'expression.radicalMod', op: 'add', value: -0.05 },
        { key: 'expression.stabilityBonus', op: 'add', value: 1 }
      ]
    },
    {
      id: 'free', name: '出版与结社自由', stage: 4, effect: '组织成长 +15% · 激进度 −10% · 稳定 +2',
      desc: '报刊自由出版、结社自由登记，冲突进入公开渠道。',
      prefs: P(28, 18, -30, 36, 30, 40, -10),
      requirements: { education: 35 },
      modifiers: [
        { key: 'expression.orgGrowthMod', op: 'add', value: 0.15 },
        { key: 'expression.radicalMod', op: 'add', value: -0.10 },
        { key: 'expression.stabilityBonus', op: 'add', value: 2 }
      ]
    }
  ]
};