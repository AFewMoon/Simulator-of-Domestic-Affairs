import type { TechBranchDef, TechDef } from '../../schema';

export const TECH_BRANCHES: TechBranchDef[] = [
  { id: 'ag', name: '农业技术', short: '农', desc: '农业技术、产出率与维护', icon: 'wheat', color: '#6f8450', accent: '#9db184' },
  { id: 'ind', name: '工业技术', short: '工', desc: '工业技术、产出率与维护', icon: 'gear', color: '#4e7183', accent: '#86a6b8' },
  { id: 'know', name: '共通知识', short: '知', desc: '教育、行政、科技点与认同', icon: 'book', color: '#655f87', accent: '#a39dc0' }
];

export const TECHS: TechDef[] = [
  // 农业技术 8 层
  {
    id: 'seed', branch: 'ag', tier: 1, name: '良种选育', cost: 30, requires: [],
    desc: '选育良种并检疫，提高单产。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 2 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.04 }]
  },
  {
    id: 'fertilizer', branch: 'ag', tier: 2, name: '化肥与轮作', cost: 50, requires: ['seed'],
    desc: '推广化肥与轮作，稳定地力。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 3 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.07 }]
  },
  {
    id: 'mechanization', branch: 'ag', tier: 3, name: '农业机械化', cost: 75, requires: ['fertilizer'],
    desc: '机械替代畜力，扩大规模并省维护。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 4 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.10 }, { key: 'tech.maintA', op: 'add', value: 0.08 }]
  },
  {
    id: 'extension', branch: 'ag', tier: 4, name: '农技推广体系', cost: 100, requires: ['mechanization'],
    desc: '农技站与培训铺到基层，让技术落地。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 4 }, { kind: 'resource', target: 'education', delta: 2 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.08 }, { key: 'tech.tpRate', op: 'add', value: 0.2 }]
  },
  {
    id: 'irrigation', branch: 'ag', tier: 5, name: '水利与排灌', cost: 135, requires: ['extension'],
    desc: '渠系、泵站与排灌工程降低旱涝损失。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 5 }, { kind: 'agLand', delta: 3 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.09 }, { key: 'tech.maintA', op: 'add', value: 0.04 }]
  },
  {
    id: 'agronomy', branch: 'ag', tier: 6, name: '农艺科研站', cost: 170, requires: ['irrigation'],
    desc: '土壤化验、病虫害防治与良种繁育体系化。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 6 }, { kind: 'resource', target: 'education', delta: 2 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.10 }, { key: 'tech.tpRate', op: 'add', value: 0.2 }]
  },
  {
    id: 'coldChain', branch: 'ag', tier: 7, name: '冷链与农产加工', cost: 215, requires: ['agronomy'],
    desc: '仓储、冷藏与加工延长产业链，提升农产品商品化。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 6 }, { kind: 'sectorTech', sector: 'industry', delta: 2 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.10 }, { key: 'trade.exportBoost', op: 'add', value: 0.10 }]
  },
  {
    id: 'greenRev', branch: 'ag', tier: 8, name: '绿色革命', cost: 265, requires: ['coldChain'],
    desc: '高产品种、平衡施肥与综合农技，农业潜力再上台阶。',
    onResearch: [{ kind: 'sectorTech', sector: 'agriculture', delta: 8 }, { kind: 'agLand', delta: 4 }],
    modifiers: [{ key: 'tech.effA', op: 'add', value: 0.14 }, { key: 'tech.maintA', op: 'add', value: 0.04 }]
  },

  // 工业技术 8 层
  {
    id: 'standard', branch: 'ind', tier: 1, name: '标准化生产', cost: 30, requires: [],
    desc: '统一零件与工序，为量产奠基。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 2 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.05 }]
  },
  {
    id: 'steam', branch: 'ind', tier: 2, name: '蒸汽动力与机械', cost: 50, requires: ['standard'],
    desc: '蒸汽机与机床进厂，提效增产。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 3 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.08 }]
  },
  {
    id: 'chem', branch: 'ind', tier: 3, name: '化学与冶金', cost: 75, requires: ['steam'],
    desc: '化学与冶金让设备更耐用、维护更少。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 4 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.10 }, { key: 'tech.maintI', op: 'add', value: 0.08 }]
  },
  {
    id: 'electric', branch: 'ind', tier: 4, name: '电气化', cost: 100, requires: ['chem'],
    desc: '电力与内燃机重塑工厂节拍。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 5 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.12 }, { key: 'tech.tpRate', op: 'add', value: 0.3 }]
  },
  {
    id: 'assemblyLine', branch: 'ind', tier: 5, name: '流水线与批量生产', cost: 135, requires: ['electric'],
    desc: '工序分解与传送带让单位成本骤降。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 6 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.10 }, { key: 'tech.maintI', op: 'add', value: 0.04 }]
  },
  {
    id: 'grid', branch: 'ind', tier: 6, name: '电网与内燃动力', cost: 170, requires: ['assemblyLine'],
    desc: '集中供电与内燃机扩大工厂选址与规模。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 6 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.11 }, { key: 'tech.tpRate', op: 'add', value: 0.3 }]
  },
  {
    id: 'heavyChem', branch: 'ind', tier: 7, name: '重化工与合成材料', cost: 215, requires: ['grid'],
    desc: '合成氨、塑料与合金支撑现代工业体系。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 7 }, { kind: 'sectorTech', sector: 'agriculture', delta: 2 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.12 }, { key: 'tech.maintI', op: 'add', value: 0.05 }]
  },
  {
    id: 'automation', branch: 'ind', tier: 8, name: '自动化与电子控制', cost: 265, requires: ['heavyChem'],
    desc: '继电器、仪表与自动线让生产进入精密控制时代。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 8 }],
    modifiers: [{ key: 'tech.effI', op: 'add', value: 0.15 }, { key: 'tech.maintI', op: 'add', value: 0.04 }]
  },

  // 共通知识 8 层
  {
    id: 'publicEdu', branch: 'know', tier: 1, name: '公共教育体系', cost: 30, requires: [],
    desc: '普及识字与技能，为科研输送人才。',
    onResearch: [{ kind: 'resource', target: 'education', delta: 2 }],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.2 }]
  },
  {
    id: 'adminSci', branch: 'know', tier: 2, name: '统计与行政科学', cost: 50, requires: ['publicEdu'],
    desc: '统计与档案改造行政，减少漏损。',
    onResearch: [{ kind: 'resource', target: 'admin', delta: 2 }],
    modifiers: [{ key: 'tech.collection', op: 'add', value: 0.04 }]
  },
  {
    id: 'lab', branch: 'know', tier: 3, name: '实验与专利制度', cost: 75, requires: ['publicEdu'],
    desc: '实验与专利制度，让发明扩散成生产力。',
    onResearch: [{ kind: 'sectorTech', sector: 'industry', delta: 1 }],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.3 }]
  },
  {
    id: 'academy', branch: 'know', tier: 4, name: '学术共同体', cost: 100, requires: ['lab'],
    desc: '学会、期刊与共同体，让知识持续积累。',
    onResearch: [
      { kind: 'resource', target: 'education', delta: 3 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 2 },
      { kind: 'sectorTech', sector: 'industry', delta: 2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 4 }
    ],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.4 }]
  },
  {
    id: 'publicHealth', branch: 'know', tier: 5, name: '公共卫生与国家统计', cost: 135, requires: ['academy'],
    desc: '疫病防治、人口登记与公共财政统计增强治理能力。',
    onResearch: [{ kind: 'resource', target: 'admin', delta: 3 }, { kind: 'resource', target: 'education', delta: 2 }],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.4 }, { key: 'welfare.mult', op: 'add', value: 0.05 }]
  },
  {
    id: 'massMedia', branch: 'know', tier: 6, name: '大众教育与传媒', cost: 170, requires: ['publicHealth'],
    desc: '报刊、图书馆与成人教育扩大公共讨论。',
    onResearch: [{ kind: 'resource', target: 'education', delta: 4 }],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.5 }, { key: 'expression.radicalMod', op: 'add', value: -0.05 }]
  },
  {
    id: 'managementSci', branch: 'know', tier: 7, name: '管理科学与运筹', cost: 215, requires: ['massMedia'],
    desc: '预算、统计与运筹方法进入政府与企业。',
    onResearch: [{ kind: 'resource', target: 'admin', delta: 4 }, { kind: 'sectorTech', sector: 'industry', delta: 2 }],
    modifiers: [{ key: 'tech.collection', op: 'add', value: 0.05 }, { key: 'tech.tpRate', op: 'add', value: 0.5 }]
  },
  {
    id: 'infoRev', branch: 'know', tier: 8, name: '信息与计算科学', cost: 265, requires: ['managementSci'],
    desc: '计算、通信与系统科学重塑科研和治理。',
    onResearch: [
      { kind: 'resource', target: 'education', delta: 4 },
      { kind: 'resource', target: 'admin', delta: 3 },
      { kind: 'sectorTech', sector: 'industry', delta: 3 }
    ],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.9 }, { key: 'tech.effA', op: 'add', value: 0.03 }, { key: 'tech.effI', op: 'add', value: 0.03 }]
  }
];