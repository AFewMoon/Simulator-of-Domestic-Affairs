import type { PromiseDef } from '../../schema';

/** 每四年施政报告可选承诺；数值目标由引擎在下一份报告验收。 */
export const PROMISES: PromiseDef[] = [
  {
    id: 'livingFirst', title: '民生优先',
    desc: '四年内让民生指数再提高 6 点，把增长落到餐桌与屋檐下。',
    metric: 'living', op: 'gteDelta', target: 6, groupId: 'farmLaborers',
    reward: { politicalCapital: 8, stability: 2, groupApproval: 3 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  },
  {
    id: 'industryLeap', title: '工业跃升',
    desc: '四年内把工业产出提高 15%，让机器与铁路成为增长引擎。',
    metric: 'industrialOutput', op: 'gteDelta', target: 0.15, groupId: 'workers',
    reward: { politicalCapital: 8, stability: 2, groupApproval: 3 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  },
  {
    id: 'educationDrive', title: '教育兴国',
    desc: '四年内把教育指数提高 5 点，扩大学校与识字人口。',
    metric: 'education', op: 'gteDelta', target: 5, groupId: 'intellectuals',
    reward: { politicalCapital: 8, stability: 1, groupApproval: 4 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  },
  {
    id: 'fiscalAnchor', title: '财政整固',
    desc: '四年内不让债务占名义 GDP 的比重恶化超过 2 个百分点。',
    metric: 'debtRatio', op: 'lteDelta', target: 0.02, groupId: 'capitalists',
    reward: { politicalCapital: 8, stability: 2, groupApproval: 3 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  },
  {
    id: 'orderShield', title: '秩序安定',
    desc: '到下一份报告时全国稳定不低于 55，不出现秩序或财政崩盘。',
    metric: 'stability', op: 'gteAbs', target: 55, groupId: 'pettyBourgeois',
    reward: { politicalCapital: 8, stability: 2, groupApproval: 3 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  },
  {
    id: 'openPublishing', title: '开放言论',
    desc: '四年内把言论制度推进到“出版许可”或更高阶段。',
    metric: 'expressionStage', op: 'gteAbs', target: 3, groupId: 'intellectuals',
    reward: { politicalCapital: 8, stability: 1, groupApproval: 4 },
    penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
  }
];