import type { EventDef } from '../../../schema';

export const WAGES_EVENT: EventDef = {
  id: 'wages', title: '工资与工时', text: '工厂主延长工时，工人要求加薪；地方官担心罢工蔓延。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 6 }, { path: 'groups.workers.radicalism', op: 'gt', value: 14 }] },
  choices: [
    { id: 'arbitrate', label: '设立劳资调解会', effectText: '工人支持 +5 · 资本家支持 −3 · 激进 −2', effects: [
      { kind: 'group', group: 'workers', field: 'approval', delta: 5 },
      { kind: 'group', group: 'workers', field: 'radicalism', delta: -2 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -3 }
    ] },
    { id: 'police', label: '派警维持厂规', effectText: '资本家支持 +6 · 工人支持 −5 · 工人激进 +2 · 稳定 +1', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 6 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -5 },
      { kind: 'group', group: 'workers', field: 'radicalism', delta: 2 },
      { kind: 'resource', target: 'stability', delta: 1 }
    ] }
  ]
};

export const FACTORY_EVENT: EventDef = {
  id: 'factory', title: '新厂动工', text: '股份公司筹建大型纺织厂，需要征地、招募工人与地方配套。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 10 }, { path: 'sectors.industry.relation', op: 'eq', value: 'workshop' }] },
  choices: [
    { id: 'support', label: '给予地皮与减税', effectText: '国库 −8 · 资本家支持 +5 · 工业资本 +6', effects: [
      { kind: 'resource', target: 'treasury', delta: -8 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 5 },
      { kind: 'modifierAdd', modifier: { key: 'tech.effI', op: 'add', value: 0.02 }, duration: 6, label: '新厂投产' }
    ] },
    { id: 'conditions', label: '附带用工与安全条件', effectText: '工人支持 +5 · 资本家支持 −2 · 工业技术 +2', effects: [
      { kind: 'group', group: 'workers', field: 'approval', delta: 5 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -2 },
      { kind: 'sectorTech', sector: 'industry', delta: 2 }
    ] }
  ]
};

export const STRIKE_EVENT: EventDef = {
  id: 'strike', title: '大罢工', text: '矿区与纺织厂同时停工，工人组织纠察队，工厂主损失惨重。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 24 }, { path: 'groups.workers.organization', op: 'gt', value: 35 }, { not: { path: 'laws.labor', op: 'eq', value: 'factory' } }] },
  choices: [
    { id: 'negotiate', label: '促成集体谈判', effectText: '工人支持 +6 · 资本家支持 −4 · 稳定 +1', effects: [
      { kind: 'group', group: 'workers', field: 'approval', delta: 6 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -4 },
      { kind: 'resource', target: 'stability', delta: 1 }
    ] },
    { id: 'break', label: '招募工贼复工', effectText: '资本家支持 +6 · 工人支持 −4 · 工人激进 +3 · 工业投入产出率 +2%（4 季）', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 6 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -4 },
      { kind: 'group', group: 'workers', field: 'radicalism', delta: 3 },
      { kind: 'modifierAdd', modifier: { key: 'tech.effI', op: 'add', value: 0.02 }, duration: 4, label: '强行复工' }
    ] }
  ]
};

export const RAIL_EVENT: EventDef = {
  id: 'railBoom', title: '铁路投机', text: '银行与实业家争相认购铁路股票，城市商人期待统一市场。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 40 }, { path: 'sectors.industry.tech', op: 'gte', value: 24 }] },
  choices: [
    { id: 'guarantee', label: '政府担保铁路债', effectText: '国库 −12 · 资本家/小市民支持 +4 · 基建提升', effects: [
      { kind: 'resource', target: 'treasury', delta: -12 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 4 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'railLevel', delta: 1 }
    ] },
    { id: 'regulate', label: '严管投机与土地征用', effectText: '铁路等级 +1 · 工人/自耕农支持 +4 · 资本家支持 −3 · 稳定 +2 · 行政 +1', effects: [
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -3 },
      { kind: 'resource', target: 'stability', delta: 2 },
      { kind: 'resource', target: 'admin', delta: 1 },
      { kind: 'railLevel', delta: 1 }
    ] }
  ]
};

export const TRUST_EVENT: EventDef = {
  id: 'trust', title: '托拉斯垄断', text: '几家大公司兼并同行并操纵价格，小市民与工人抱怨物价，资本巨头称规模才有效率。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 150 }, { path: 'sectors.industry.tech', op: 'gte', value: 38 }] },
  choices: [
    { id: 'antiTrust', label: '制定反垄断法', effectText: '小市民/工人支持 +4 · 资本家支持 −5 · 工业产出率短期承压', effects: [
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -5 },
      { kind: 'modifierAdd', modifier: { key: 'tech.effI', op: 'add', value: -0.02 }, duration: 4, label: '反垄断调整' }
    ] },
    { id: 'allow', label: '允许规模集中', effectText: '资本家支持 +5 · 工业技术 +1 · 小市民支持 −3', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 5 },
      { kind: 'sectorTech', sector: 'industry', delta: 1 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -3 }
    ] }
  ]
};

export const UNION_EVENT: EventDef = {
  id: 'unionDrive', title: '产业工会运动', text: '跨厂工会联合会在工业城市成立，要求八小时工作制与工伤保障。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 90 }, { path: 'groups.workers.organization', op: 'gt', value: 30 }] },
  choices: [
    { id: 'recognize', label: '承认工会代表权', effectText: '工人支持 +6 · 组织 +4 · 资本家支持 −4', effects: [
      { kind: 'group', group: 'workers', field: 'approval', delta: 6 },
      { kind: 'group', group: 'workers', field: 'organization', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -4 }
    ] },
    { id: 'delay', label: '拖延并分化工会', effectText: '资本家支持 +5 · 稳定 +1 · 工人支持 −4 · 工人激进 +2', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 5 },
      { kind: 'resource', target: 'stability', delta: 1 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -4 },
      { kind: 'group', group: 'workers', field: 'radicalism', delta: 2 }
    ] }
  ]
};