import type { EventDef } from '../../../schema';

export const TAX_FARM_EVENT: EventDef = {
  id: 'taxFarm', title: '包税商拖欠', text: '包税商以灾荒为由拖欠解款，地方财政吃紧，商户与农民都抱怨重复征收。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 10 }, { path: 'laws.admin', op: 'eq', value: 'patronage' }] },
  choices: [
    { id: 'audit', label: '派员清查账册', effectText: '国库 +8 · 行政 +1 · 小市民支持 +2', effects: [
      { kind: 'resource', target: 'treasury', delta: 8 },
      { kind: 'resource', target: 'admin', delta: 1 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 2 }
    ] },
    { id: 'tolerate', label: '默许缓缴', effectText: '地主支持 +4 · 资本家支持 +3 · 工人/雇农支持 −2', effects: [
      { kind: 'group', group: 'landlords', field: 'approval', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 3 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -2 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -2 }
    ] }
  ]
};

export const LOCAL_GOV_EVENT: EventDef = {
  id: 'localGov', title: '地方自治请愿', text: '城镇商人、士绅与学者联名请求设立地方议会并公开预算。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 28 }, { path: 'groups.intellectuals.approval', op: 'gt', value: 40 }] },
  choices: [
    { id: 'pilot', label: '选择通商城市试办', effectText: '小市民/知识分子支持 +4 · 稳定 +1 · 行政 +1', effects: [
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 4 },
      { kind: 'resource', target: 'stability', delta: 1 },
      { kind: 'resource', target: 'admin', delta: 1 }
    ] },
    { id: 'reject', label: '以训政为由搁置', effectText: '地主支持 +4 · 资本家支持 +2 · 稳定 +1 · 小市民/知识分子支持 −2 · 激进 +1', effects: [
      { kind: 'group', group: 'landlords', field: 'approval', delta: 4 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 2 },
      { kind: 'resource', target: 'stability', delta: 1 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: -2 },
      { kind: 'group', group: 'intellectuals', field: 'radicalism', delta: 1 }
    ] }
  ]
};

export const ARMY_PAY_EVENT: EventDef = {
  id: 'armyPay', title: '军饷拖欠', text: '边军与地方团练数月未发饷，军官向朝廷施压，商人担心兵变。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 30 }, { path: 'stability', op: 'lt', value: 58 }] },
  choices: [
    { id: 'pay', label: '举债补发军饷', effectText: '国库 −16 · 稳定 +3 · 地主支持 +2', effects: [
      { kind: 'resource', target: 'treasury', delta: -16 },
      { kind: 'resource', target: 'stability', delta: 3 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 }
    ] },
    { id: 'demob', label: '裁撤老弱营伍', effectText: '国库 +4 · 稳定 −2 · 小市民支持 +2 · 军心不稳', effects: [
      { kind: 'resource', target: 'treasury', delta: 4 },
      { kind: 'resource', target: 'stability', delta: -2 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 2 }
    ] }
  ]
};

export const CONSTITUTION_EVENT: EventDef = {
  id: 'constitution', title: '制宪请愿', text: '各地商会、学会与报界联合递交请愿书，要求颁布宪法、召开议会。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 48 }, { path: 'laws.polity', op: 'in', value: ['monarchyAbs', 'dictatorship'] }] },
  choices: [
    { id: 'concede', label: '同意筹备立宪', effectText: '小市民/知识分子/工人支持 +5 · 稳定 +2 · 改革支持上升', effects: [
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 5 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 5 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 5 },
      { kind: 'resource', target: 'stability', delta: 2 }
    ] },
    { id: 'refuse', label: '以秩序优先拒绝', effectText: '地主支持 +6 · 资本家支持 +4 · 小市民/知识分子支持 −4 · 激进 +2', effects: [
      { kind: 'group', group: 'landlords', field: 'approval', delta: 6 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 4 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -4 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: -4 },
      { kind: 'group', group: 'intellectuals', field: 'radicalism', delta: 2 }
    ] }
  ]
};

export const CORRUPTION_EVENT: EventDef = {
  id: 'corruption', title: '官场贪墨案', text: '海关与工程账目曝出巨额贪墨，反对派要求问责，官员体系人人自危。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 80 }, { path: 'admin', op: 'lt', value: 50 }] },
  choices: [
    { id: 'prosecute', label: '公开查办并追缴', effectText: '国库 +12 · 行政 +2 · 小市民/工人支持 +4 · 官员体系不满', effects: [
      { kind: 'resource', target: 'treasury', delta: 12 },
      { kind: 'resource', target: 'admin', delta: 2 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: -3 }
    ] },
    { id: 'cover', label: '内部整顿', effectText: '稳定 +2 · 地主/资本家支持 +3 · 小市民支持 −1', effects: [
      { kind: 'resource', target: 'stability', delta: 2 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 3 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 3 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -1 }
    ] }
  ]
};

export const COUP_EVENT: EventDef = {
  id: 'coupPlot', title: '兵变密谋', text: '情报显示部分军官与失意政客串联，政局流言四起。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 60 }, { path: 'stability', op: 'lt', value: 42 }] },
  choices: [
    { id: 'purge', label: '清洗军中将校', effectText: '稳定 +5 · 政治资本 −7 · 地主/资本家支持 +2 · 工人激进 +2', effects: [
      { kind: 'resource', target: 'stability', delta: 5 },
      { kind: 'resource', target: 'politicalCapital', delta: -7 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 2 },
      { kind: 'group', group: 'workers', field: 'radicalism', delta: 2 }
    ] },
    { id: 'reform', label: '宣布改革让步', effectText: '政治资本 −6 · 工人/小市民/知识分子支持 +4 · 稳定 +2', effects: [
      { kind: 'resource', target: 'politicalCapital', delta: -6 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 4 },
      { kind: 'resource', target: 'stability', delta: 2 }
    ] }
  ]
};

export const FISCAL_CRISIS_EVENT: EventDef = {
  id: 'fiscalCrisis', title: '国债滞销', text: '公债在市场上无人问津，银行要求更高利息，财政官员提出紧急方案。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 70 }, { path: 'debt', op: 'gt', value: 700 }] },
  choices: [
    { id: 'austerity', label: '削减开支并加税', effectText: '国库 +16 · 稳定 −2 · 工人/小市民支持 −3', effects: [
      { kind: 'resource', target: 'treasury', delta: 16 },
      { kind: 'resource', target: 'stability', delta: -2 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -3 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -3 }
    ] },
    { id: 'default', label: '与债权人重组债务', effectText: '债务压力缓解 · 资本家支持 −5 · 稳定 −1', effects: [
      { kind: 'resource', target: 'treasury', delta: 18 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -5 },
      { kind: 'resource', target: 'stability', delta: -1 }
    ] }
  ]
};

export const DECADE_EVENT: EventDef = {
  id: 'decadeReview', title: '十年盘点', text: '又过一个十年，报刊与议会都在检讨增长、分配与制度承压。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 40 }, { path: 'groups.intellectuals.approval', op: 'gt', value: 42 }] },
  choices: [
    { id: 'invest', label: '继续投资教育与基建', effectText: '国库 −16 · 教育 +2 · 知识分子/工人支持 +2', effects: [
      { kind: 'resource', target: 'treasury', delta: -16 },
      { kind: 'resource', target: 'education', delta: 2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 2 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 2 }
    ] },
    { id: 'stability', label: '优先整顿秩序', effectText: '稳定 +2 · 行政 +1 · 地主/资本家支持 +2 · 知识分子支持 −2', effects: [
      { kind: 'resource', target: 'stability', delta: 2 },
      { kind: 'resource', target: 'admin', delta: 1 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: -2 }
    ] }
  ]
};