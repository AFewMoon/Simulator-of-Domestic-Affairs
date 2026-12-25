import type { EventDef } from '../../../schema';

export const MACHINES_EVENT: EventDef = {
  id: 'machines', title: '农机进田', text: '农产公司与大型庄园开始试用蒸汽脱粒机，雇农担心失业，自耕农则希望合购。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 8 }, { path: 'sectors.agriculture.tech', op: 'gte', value: 18 }] },
  choices: [
    { id: 'subsidy', label: '补贴合作社与自耕农合购', effectText: '国库 −12 · 自耕农支持 +5 · 农业技术 +1', effects: [
      { kind: 'resource', target: 'treasury', delta: -12 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 5 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 1 }
    ] },
    { id: 'let', label: '任由市场推广', effectText: '雇农支持 −4 · 资本家支持 +3 · 农业技术 +1 · 农业投入产出率 +2%（4 季）', effects: [
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 3 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 1 },
      { kind: 'modifierAdd', modifier: { key: 'tech.effA', op: 'add', value: 0.02 }, duration: 4, label: '机械推广' }
    ] }
  ]
};

export const GRAIN_EVENT: EventDef = {
  id: 'grain', title: '谷贱伤农', text: '丰收之年粮价走低，自耕农与地主都要求政府收购余粮。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 4 }, { path: 'groups.peasants.approval', op: 'lt', value: 60 }] },
  choices: [
    { id: 'buy', label: '设平粜仓收购', effectText: '国库 −10 · 自耕农/地主支持 +4 · 粮价企稳', effects: [
      { kind: 'resource', target: 'treasury', delta: -10 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 4 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 4 }
    ] },
    { id: 'export', label: '鼓励粮食外销', effectText: '出口需求 +20%（6 季） · 雇农支持 −2', effects: [
      { kind: 'modifierAdd', modifier: { key: 'trade.exportBoost', op: 'add', value: 0.20 }, duration: 6, label: '粮食外销' },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -2 }
    ] }
  ]
};

export const TENANCY_EVENT: EventDef = {
  id: 'tenancy', title: '佃租纠纷', text: '佃农抗缴加租，地主请求官府镇压，地方士绅则主张调解。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 16 }, { path: 'sectors.agriculture.relation', op: 'eq', value: 'estate' }] },
  choices: [
    { id: 'mediate', label: '设立租佃仲裁', effectText: '雇农支持 +5 · 地主支持 −4 · 自耕农支持 +2', effects: [
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: 5 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 2 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: -4 }
    ] },
    { id: 'suppress', label: '支持地主收租', effectText: '地主支持 +6 · 资本家支持 +2 · 稳定 +1 · 雇农支持 −5 · 雇农激进 +2', effects: [
      { kind: 'group', group: 'landlords', field: 'approval', delta: 6 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 2 },
      { kind: 'resource', target: 'stability', delta: 1 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -5 },
      { kind: 'group', group: 'farmLaborers', field: 'radicalism', delta: 2 }
    ] }
  ]
};

export const FAMINE_EVENT: EventDef = {
  id: 'famine', title: '灾荒缺粮', text: '水旱交加，粮食供给跌破警戒线，城市与乡村都出现抢购。',
  condition: { all: [{ path: 'metrics.foodAccess', op: 'lt', value: 0.92 }, { path: 'turn', op: 'gte', value: 12 }] },
  choices: [
    { id: 'relief', label: '开仓赈济', effectText: '国库 −18 · 雇农/工人支持 +5 · 稳定 +2', effects: [
      { kind: 'resource', target: 'treasury', delta: -18 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: 5 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 5 },
      { kind: 'resource', target: 'stability', delta: 2 }
    ] },
    { id: 'import', label: '举债进口粮食', effectText: '债务 +12 · 农业投入产出率 +4%（4 季） · 出口需求短期承压', effects: [
      { kind: 'resource', target: 'treasury', delta: 12 },
      { kind: 'modifierAdd', modifier: { key: 'trade.exportBoost', op: 'add', value: -0.15 }, duration: 3, label: '进口粮食' },
      { kind: 'modifierAdd', modifier: { key: 'tech.effA', op: 'add', value: 0.04 }, duration: 4, label: '粮食进口缓解' }
    ] }
  ]
};

export const RECLAIM_EVENT: EventDef = {
  id: 'reclaimDrive', title: '垦荒热潮', text: '失地雇农自发涌向边地开荒，地方请求拨款筑堤修渠。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 60 }, { path: 'groups.farmLaborers.pop', op: 'gt', value: 1200 }] },
  choices: [
    { id: 'fund', label: '拨款兴修垦务', effectText: '国库 −14 · 农地指数 +2 · 雇农支持 +3', effects: [
      { kind: 'resource', target: 'treasury', delta: -14 },
      { kind: 'agLand', delta: 2 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: 3 }
    ] },
    { id: 'tax', label: '向新垦地征税', effectText: '国库 +12 · 行政 +1 · 地主支持 +2 · 自耕农支持 −2', effects: [
      { kind: 'resource', target: 'treasury', delta: 12 },
      { kind: 'resource', target: 'admin', delta: 1 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: -2 }
    ] }
  ]
};

export const AGRI_CORP_EVENT: EventDef = {
  id: 'agriCorpDebate', title: '农产公司之争', text: '农产公司以高薪雇工并采用机械，粮商欢迎，雇农与小农担忧失地。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 100 }, { path: 'sectors.agriculture.tech', op: 'gte', value: 32 }] },
  choices: [
    { id: 'charter', label: '特许农产公司租地', effectText: '资本家支持 +5 · 地主支持 +2 · 雇农支持 −4 · 农业技术 +1', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 5 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -4 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 1 }
    ] },
    { id: 'limit', label: '限制租地上限', effectText: '雇农/自耕农支持 +4 · 资本家支持 −4', effects: [
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -4 }
    ] }
  ]
};