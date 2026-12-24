import type { EndingContent } from '../../schema';

export const ENDINGS: EndingContent = {
  labels: { full: '任期届满', early: '提前结算', forced: '提前终止' },
  endings: {
    cooperative: {
      title: '协同现代化',
      text: '生产力、分配与政治承载形成正反馈：增长未被少数集团独占，改革获得持续社会基础。'
    },
    growthDivergence: {
      title: '增长与分化',
      text: '资本与技术扩张，但分配、代表性或政治承载仍有缺口；繁荣能否持续，取决于下一轮改革。'
    },
    gradualReform: {
      title: '渐进改良',
      text: '秩序与生活改善明显，但深层矛盾被延后，而非彻底化解。'
    },
    unfinishedTakeoff: {
      title: '未完成的腾飞',
      text: '生产力与产出已向前，民生或政治承载未能同步；新关系仍需磨合或尚未建立。'
    },
    stagnation: {
      title: '停滞的任期',
      text: '财政、短缺与利益冲突耗尽改革窗口；旧关系未能释放生产力，新关系也未建立。'
    },
    orderCrisis: {
      title: '秩序危机',
      text: '社会支持、激进情绪与供给压力越过可维持边界。'
    },
    fiscalCollapse: {
      title: '财政崩溃',
      text: '债务超过经济承载能力，公共支出与投资失去信用。'
    }
  },
  earlySuffix: '本局在第 {years} 年提前结算，未完成改革不计入评价。'
};