import type { EventDef } from '../../../schema';

export const SCHOOLS_EVENT: EventDef = {
  id: 'schools', title: '兴学之争', text: '地方士绅与商人愿意捐资办学，但要求控制课程与用人。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 8 }, { path: 'groups.intellectuals.approval', op: 'gt', value: 45 }] },
  choices: [
    { id: 'match', label: '政府配套补助', effectText: '国库 −10 · 教育 +2 · 知识分子/小市民支持 +3', effects: [
      { kind: 'resource', target: 'treasury', delta: -10 },
      { kind: 'resource', target: 'education', delta: 2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 3 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 3 }
    ] },
    { id: 'private', label: '交由民间自办', effectText: '资本家/地主支持 +4 · 教育 +1', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 4 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 4 },
      { kind: 'resource', target: 'education', delta: 1 }
    ] }
  ]
};

export const RESEARCH_EVENT: EventDef = {
  id: 'research', title: '研究院提案', text: '学者联名请求设立国家研究院，实业家希望研究面向工艺。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 20 }, { path: 'techs.length', op: 'gte', value: 3 }] },
  choices: [
    { id: 'found', label: '拨款设立研究院', effectText: '国库 −16 · 科技点 +12 · 知识分子支持 +4', effects: [
      { kind: 'resource', target: 'treasury', delta: -16 },
      { kind: 'resource', target: 'techPoints', delta: 12 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 4 }
    ] },
    { id: 'industry', label: '由企业联合资助', effectText: '资本家支持 +4 · 工业技术 +1 · 农业技术 +1', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 4 },
      { kind: 'sectorTech', sector: 'industry', delta: 1 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 1 }
    ] }
  ]
};

export const INTELLECTUALS_EVENT: EventDef = {
  id: 'intellectuals', title: '文人论政', text: '报刊与学会批评财政与官场，知识分子要求扩大言论与学术空间。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 12 }, { path: 'laws.expression', op: 'eq', value: 'prohibit' }] },
  choices: [
    { id: 'relax', label: '放宽许可范围', effectText: '知识分子/小市民支持 +4 · 组织 +2 · 稳定 −1', effects: [
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 4 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'intellectuals', field: 'organization', delta: 2 },
      { kind: 'resource', target: 'stability', delta: -1 }
    ] },
    { id: 'censor', label: '加强查禁', effectText: '稳定 +2 · 地主支持 +2 · 知识分子支持 −4 · 激进 +2', effects: [
      { kind: 'resource', target: 'stability', delta: 2 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 2 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: -4 },
      { kind: 'group', group: 'intellectuals', field: 'radicalism', delta: 2 }
    ] }
  ]
};

export const PATENT_EVENT: EventDef = {
  id: 'patent', title: '专利之争', text: '发明人主张专利保护，工厂主希望免费仿制，学界担心知识被垄断。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 36 }, { path: 'techs.length', op: 'gte', value: 5 }] },
  choices: [
    { id: 'protect', label: '强化专利保护', effectText: '资本家/知识分子支持 +3 · 工业技术增长加快', effects: [
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 3 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 3 },
      { kind: 'sectorTech', sector: 'industry', delta: 1 }
    ] },
    { id: 'open', label: '缩短专利期限', effectText: '小市民/工人支持 +3 · 资本家支持 −3 · 科技点 +6', effects: [
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 3 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 3 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: -3 },
      { kind: 'resource', target: 'techPoints', delta: 6 }
    ] }
  ]
};

export const UNIVERSITIES_EVENT: EventDef = {
  id: 'universities', title: '大学扩招', text: '工业与行政都需要工程师、医生和教师，大学请求扩充经费与教席。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 120 }, { path: 'education', op: 'gte', value: 34 }] },
  choices: [
    { id: 'expand', label: '扩充理工与师范', effectText: '国库 −18 · 教育 +3 · 知识分子支持 +3 · 知识分子人口增长', effects: [
      { kind: 'resource', target: 'treasury', delta: -18 },
      { kind: 'resource', target: 'education', delta: 3 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 3 },
      { kind: 'popShift', from: 'pettyBourgeois', to: 'intellectuals', share: 0.03 }
    ] },
    { id: 'tuition', label: '提高学费自筹', effectText: '国库 +8 · 教育 +1 · 工人/雇农支持 −3', effects: [
      { kind: 'resource', target: 'treasury', delta: 8 },
      { kind: 'resource', target: 'education', delta: 1 },
      { kind: 'group', group: 'workers', field: 'approval', delta: -3 },
      { kind: 'group', group: 'farmLaborers', field: 'approval', delta: -3 }
    ] }
  ]
};

export const SCIENCE_EVENT: EventDef = {
  id: 'scienceDrive', title: '科学救国', text: '知识界发起科学普及与实业调查运动，呼吁政府设立公共实验室。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 200 }, { path: 'techs.length', op: 'gte', value: 12 }] },
  choices: [
    { id: 'fund', label: '设立公共实验室', effectText: '国库 −20 · 科技点 +16 · 农业技术 +1 · 工业技术 +1', effects: [
      { kind: 'resource', target: 'treasury', delta: -20 },
      { kind: 'resource', target: 'techPoints', delta: 16 },
      { kind: 'sectorTech', sector: 'agriculture', delta: 1 },
      { kind: 'sectorTech', sector: 'industry', delta: 1 }
    ] },
    { id: 'mobilize', label: '开展群众科普', effectText: '教育 +3 · 工人/自耕农支持 +4', effects: [
      { kind: 'resource', target: 'education', delta: 3 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'peasants', field: 'approval', delta: 4 }
    ] }
  ]
};

export const MEDIA_EVENT: EventDef = {
  id: 'radioEra', title: '广播与大众政治', text: '广播与画报进入城市与乡镇，舆论传播速度空前，政府面临新的沟通与管控选择。',
  condition: { all: [{ path: 'turn', op: 'gte', value: 240 }, { path: 'groups.pettyBourgeois.pop', op: 'gt', value: 450 }] },
  choices: [
    { id: 'public', label: '建立公共广播', effectText: '国库 −14 · 小市民/工人支持 +4 · 知识分子支持 +2', effects: [
      { kind: 'resource', target: 'treasury', delta: -14 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: 4 },
      { kind: 'group', group: 'workers', field: 'approval', delta: 4 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: 2 }
    ] },
    { id: 'control', label: '纳入审查体系', effectText: '稳定 +3 · 地主支持 +3 · 资本家支持 +2 · 小市民支持 −4 · 知识分子支持 −3 · 激进 +2', effects: [
      { kind: 'resource', target: 'stability', delta: 3 },
      { kind: 'group', group: 'landlords', field: 'approval', delta: 3 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 2 },
      { kind: 'group', group: 'pettyBourgeois', field: 'approval', delta: -4 },
      { kind: 'group', group: 'intellectuals', field: 'approval', delta: -3 },
      { kind: 'group', group: 'intellectuals', field: 'radicalism', delta: 2 }
    ] }
  ]
};