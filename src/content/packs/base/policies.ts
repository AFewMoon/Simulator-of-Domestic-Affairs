import type { PolicyDef } from '../../schema';

/** 除综合税率外，所有支出项均为“占总预算的百分比”。 */
export const POLICIES: PolicyDef[] = [
  {
    key: 'tax', title: '综合税率', category: 'tax', min: 5, max: 45, step: 1, unit: '%', defaultValue: 18,
    help: '决定总预算规模，实际收入受税制、征收效率与经济水平影响', linkage: '总预算 = 税收（含财产税、奢侈税）+ 国营上缴', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'admin', title: '行政与治理', category: 'budget', min: 0, max: 45, step: 1, unit: '%', defaultValue: 24,
    help: '维持行政体系、征收能力与治理', linkage: '征收效率、行政能力目标；行政成本倍率降低资金效率', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'education', title: '教育', category: 'budget', min: 0, max: 30, step: 0.5, unit: '%', defaultValue: 8,
    help: '普及教育、培养知识分子与基础科研能力', linkage: '教育存量、知识分子、科技点、行政目标', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'research', title: '科研', category: 'budget', min: 0, max: 20, step: 0.5, unit: '%', defaultValue: 2,
    help: '资助实验室、技术推广与产业研发', linkage: '科技点、农业与工业技术扩散', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'health', title: '公共卫生', category: 'budget', min: 0, max: 20, step: 0.5, unit: '%', defaultValue: 2,
    help: '防疫、妇幼保健与基础医疗', linkage: '人口自然增长、健康与稳定', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'welfare', title: '社会福利', category: 'budget', min: 0, max: 30, step: 0.5, unit: '%', defaultValue: 8,
    help: '按人口转移，缓冲贫困与不满', linkage: '支持率、激进主义、稳定', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'infrastructure', title: '基础设施', category: 'budget', min: 0, max: 30, step: 0.5, unit: '%', defaultValue: 8,
    help: '交通、水利、市政与铁路配套', linkage: '基础设施存量、市场整合、投资品需求', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'agriInvestment', title: '农业投资', category: 'budget', min: 0, max: 25, step: 0.5, unit: '%', defaultValue: 4,
    help: '农田水利、农技推广与农业公共资本', linkage: '农业公共资本、农地改良、粮食供给', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'industrialInvestment', title: '工业投资', category: 'budget', min: 0, max: 30, step: 0.5, unit: '%', defaultValue: 5,
    help: '工厂、矿业、能源与工业公共资本', linkage: '工业公共资本、工业技术、就业与出口', reviewQuarters: 2, phaseQuarters: 3
  },
  {
    key: 'order', title: '公共秩序', category: 'budget', min: 0, max: 15, step: 0.5, unit: '%', defaultValue: 2,
    help: '治安、司法与秩序维护', linkage: '压低激进主义、提高稳定；占比过高损伤合法性与支持率', reviewQuarters: 2, phaseQuarters: 3
  }
];