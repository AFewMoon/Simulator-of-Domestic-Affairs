import type { PolicyDef } from '../../schema';

export const POLICIES: PolicyDef[] = [
  { key: 'tax', title: '综合税率', min: 5, max: 45, step: 1, unit: '%', defaultValue: 18, help: '受税制与征收效率影响' },
  { key: 'education', title: '教育支出', min: 0, max: 8, step: 0.5, unit: '%', defaultValue: 2, help: '提升教育、技术与行政' },
  { key: 'welfare', title: '社会福利', min: 0, max: 8, step: 0.5, unit: '%', defaultValue: 1.5, help: '按人口转移，缓冲不满' },
  { key: 'infrastructure', title: '基础设施', min: 0, max: 6, step: 0.5, unit: '%', defaultValue: 1.5, help: '提高生产力，消耗工业品' },
  { key: 'publicInvestment', title: '公共产业投资', min: 0, max: 8, step: 0.5, unit: '%', defaultValue: 1.5, help: '形成产业资本，受供给约束' },
  { key: 'investmentAg', title: '公共投资投向农业', min: 0, max: 100, step: 5, unit: '%', defaultValue: 45, help: '余额投向工业' }
];