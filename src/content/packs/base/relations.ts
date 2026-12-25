import type { RelationDef } from '../../schema';
import { P } from './prefs';

export const RELATIONS: RelationDef[] = [
  {
    id: 'estate', sector: 'agriculture', name: '地主租佃庄园', stage: 1, owner: 'landlords',
    desc: '土地集中于地主，雇农与佃农以劳役和地租换取耕种权。',
    ideal: 30, min: 15, max: 50, laborShare: 0.24, investment: 0.28, innovation: 0.90,
    distribution: { farmLaborers: 0.10, peasants: 0.14, landlords: 0.34, state: 0.06, capitalists: 0.06, retained: 0.30 },
    prefs: P(-20, -8, 34, -10, -4, -6, 10),
    power: { landlords: 1.35, farmLaborers: 0.90 },
    orgGrowth: { landlords: 0.3, farmLaborers: 0.5 },
    adminDrag: 2,
    onEnter: [
      { kind: 'landSettlement', transferShare: 0.32, farmerShare: 0.35, annuityRate: 0.06, from: ['smallholder', 'coop', 'agriCorp'] },
      { kind: 'clearLandAnnuity' },
      { kind: 'popShift', from: 'peasants', to: 'farmLaborers', share: 0.08 }
    ]
  },
  {
    id: 'smallholder', sector: 'agriculture', name: '自耕农小农制', stage: 2, owner: 'peasants',
    desc: '土地归农户所有或永佃，家庭经营，生产积极性高但抗风险弱。',
    ideal: 38, min: 22, max: 58, laborShare: 0.72, investment: 0.18, innovation: 1.00,
    distribution: { farmLaborers: 0.10, peasants: 0.62, landlords: 0.05, state: 0.06, capitalists: 0.02, retained: 0.15 },
    prefs: P(14, 36, -28, 10, 12, 6, -10),
    power: { peasants: 1.20 },
    orgGrowth: { peasants: 0.4, landlords: 0.2 },
    onEnter: [
      { kind: 'landSettlement', transferShare: 0.22, farmerShare: 0.65, annuityRate: 0.03, from: ['estate', 'agriCorp'] },
      { kind: 'popShift', from: 'farmLaborers', to: 'peasants', share: 0.14 }
    ]
  },
  {
    id: 'coop', sector: 'agriculture', name: '农业合作社', stage: 4, owner: 'peasants',
    desc: '土地与农机折股联合，按劳与按股分配，统一采购、科研与销售；需要更高行政与教育能力。',
    ideal: 76, min: 56, max: 96, laborShare: 0.80, investment: 0.24, innovation: 1.55,
    distribution: { farmLaborers: 0.33, peasants: 0.45, state: 0.08, retained: 0.14 },
    requirements: { admin: 52, education: 44 },
    prefs: P(28, 26, -40, 20, 8, 14, -22),
    power: { peasants: 1.15, farmLaborers: 1.10 },
    orgGrowth: { peasants: 0.7, farmLaborers: 0.9 },
    onEnter: [
      { kind: 'landSettlement', transferShare: 0.18, farmerShare: 0.75, annuityRate: 0.02, from: ['estate', 'smallholder', 'agriCorp'] },
      { kind: 'popShift', from: 'farmLaborers', to: 'peasants', share: 0.18 }
    ]
  },
  {
    id: 'agriCorp', sector: 'agriculture', name: '农产公司', stage: 3, owner: 'capitalists',
    desc: '资本租购连片土地，雇工经营，采用机械、化肥与商业化销售。',
    ideal: 68, min: 42, max: 90, laborShare: 0.30, investment: 0.42, innovation: 1.45,
    distribution: { farmLaborers: 0.18, peasants: 0.06, capitalists: 0.40, state: 0.04, retained: 0.32 },
    requirements: { admin: 45, education: 35 },
    prefs: P(-10, -18, 6, -4, 2, 8, 32),
    power: { capitalists: 1.25 },
    orgGrowth: { farmLaborers: 0.5, capitalists: 0.5 },
    onEnter: [
      { kind: 'landSettlement', transferShare: 0.15, farmerShare: 0.25, annuityRate: 0.015, from: ['estate', 'smallholder', 'coop'] },
      { kind: 'popShift', from: 'peasants', to: 'farmLaborers', share: 0.16 },
      { kind: 'popShift', from: 'farmLaborers', to: 'workers', share: 0.05 }
    ]
  },
  {
    id: 'workshop', sector: 'industry', name: '手工业作坊', stage: 1, owner: 'capitalists',
    desc: '行会师傅带徒工，手工工具与家族经营，规模有限。',
    ideal: 24, min: 12, max: 42, laborShare: 0.45, investment: 0.16, innovation: 0.95,
    distribution: { workers: 0.35, pettyBourgeois: 0.10, capitalists: 0.25, state: 0.05, retained: 0.25 },
    prefs: P(0, 2, 6, -6, 22, 0, 8),
    power: { pettyBourgeois: 1.10 },
    orgGrowth: { pettyBourgeois: 0.5, workers: 0.3 }
  },
  {
    id: 'corporate', sector: 'industry', name: '股份公司', stage: 2, owner: 'capitalists',
    desc: '有限责任与职业经理人，利润再投资驱动规模扩张。',
    ideal: 48, min: 30, max: 68, laborShare: 0.50, investment: 0.36, innovation: 1.25,
    distribution: { workers: 0.44, pettyBourgeois: 0.06, capitalists: 0.22, state: 0.05, retained: 0.23 },
    requirements: { admin: 40, education: 30 },
    prefs: P(6, 4, -2, 8, -6, 10, 34),
    power: { capitalists: 1.25 },
    orgGrowth: { workers: 0.6, intellectuals: 0.4 }
  },
  {
    id: 'coopInd', sector: 'industry', name: '工人合作社', stage: 3, owner: 'workers',
    desc: '工人共同持有并民主管理工厂，工资与利润共享。',
    ideal: 52, min: 34, max: 74, laborShare: 0.66, investment: 0.26, innovation: 1.05,
    distribution: { workers: 0.58, pettyBourgeois: 0.08, intellectuals: 0.04, capitalists: 0.04, state: 0.06, retained: 0.20 },
    requirements: { admin: 46, education: 36 },
    prefs: P(16, 12, -36, 38, 4, 16, -44),
    power: { workers: 1.35, capitalists: 0.85 },
    orgGrowth: { workers: 1.0 },
    onEnter: [{ kind: 'wealthLevy', group: 'capitalists', share: 0.06 }]
  },
  {
    id: 'stateInd', sector: 'industry', name: '国营工业', stage: 4, owner: 'state',
    desc: '工厂归公共所有，剩余上缴国库，按计划与市场结合经营。',
    ideal: 60, min: 40, max: 82, laborShare: 0.44, investment: 0.38, innovation: 1.10,
    distribution: { workers: 0.40, pettyBourgeois: 0.04, intellectuals: 0.04, state: 0.34, retained: 0.18 },
    requirements: { admin: 55, education: 40 },
    prefs: P(20, 12, -34, 26, 6, 12, -28),
    power: { workers: 1.2, intellectuals: 1.1, capitalists: 0.8 },
    orgGrowth: { workers: 0.8 },
    onEnter: [{ kind: 'wealthLevy', group: 'capitalists', share: 0.08 }]
  }
];