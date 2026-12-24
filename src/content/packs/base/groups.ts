import type { GroupDef } from '../../schema';

/** 七类人群；人口单位万人（合计 6,480 万），财富单位百万元（合计 9,450）。 */
export const GROUPS: GroupDef[] = [
  {
    id: 'farmLaborers', name: '雇农', short: '雇', color: '#9a7b4f', role: '无地或少量租地的农业雇工，靠出卖劳力为生',
    pop: 2850, wealth: 200, save: 0.01,
    consumption: { food: 0.62, goods: 0.16, luxury: 0.02, savings: 0.20 },
    initial: { pop: 2850, wealth: 200, approval: 48, radicalism: 18, organization: 18 }
  },
  {
    id: 'peasants', name: '自耕农', short: '农', color: '#6f8a4e', role: '拥有或租种小块土地的农户，是农业与乡村秩序的中坚',
    pop: 1850, wealth: 1150, save: 0.035,
    consumption: { food: 0.55, goods: 0.20, luxury: 0.03, savings: 0.22 },
    initial: { pop: 1850, wealth: 1150, approval: 52, radicalism: 12, organization: 15 }
  },
  {
    id: 'landlords', name: '地主', short: '地', color: '#7a5b43', role: '占有大量土地、收取地租的乡绅与贵族',
    pop: 130, wealth: 3600, save: 0.10,
    consumption: { food: 0.22, goods: 0.20, luxury: 0.20, savings: 0.38 },
    initial: { pop: 130, wealth: 3600, approval: 58, radicalism: 6, organization: 45 }
  },
  {
    id: 'workers', name: '工人', short: '工', color: '#4e7183', role: '工厂、矿山与运输业中的雇佣劳动者',
    pop: 920, wealth: 430, save: 0.02,
    consumption: { food: 0.48, goods: 0.26, luxury: 0.04, savings: 0.22 },
    initial: { pop: 920, wealth: 430, approval: 46, radicalism: 16, organization: 30 }
  },
  {
    id: 'pettyBourgeois', name: '小市民', short: '市', color: '#b08a4f', role: '店主、匠人、小商贩与城镇自由职业者',
    pop: 500, wealth: 950, save: 0.05,
    consumption: { food: 0.36, goods: 0.28, luxury: 0.08, savings: 0.28 },
    initial: { pop: 500, wealth: 950, approval: 50, radicalism: 10, organization: 25 }
  },
  {
    id: 'intellectuals', name: '知识分子', short: '知', color: '#655f87', role: '教师、医生、工程师、律师与公务人员',
    pop: 200, wealth: 520, save: 0.06,
    consumption: { food: 0.34, goods: 0.28, luxury: 0.10, savings: 0.28 },
    initial: { pop: 200, wealth: 520, approval: 56, radicalism: 10, organization: 50 }
  },
  {
    id: 'capitalists', name: '资本家', short: '资', color: '#8c4a3f', role: '工矿、商贸、金融与农业公司的资本所有者',
    pop: 30, wealth: 2600, save: 0.12,
    consumption: { food: 0.14, goods: 0.18, luxury: 0.28, savings: 0.40 },
    initial: { pop: 30, wealth: 2600, approval: 60, radicalism: 5, organization: 40 }
  }
];