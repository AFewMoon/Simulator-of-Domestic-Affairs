import type { ContentRegistry, PromiseDef } from '../../content/schema';
import type { GroupId } from '../../shared/types';
import type {
  CommandResult, GameState, GroupMood, GroupReport, PolicyPromise, PromiseOutcome,
  ReportMetrics, StateReport, WorldSnapshot
} from '../types';
import { clamp, fmt } from '../../shared/format';
import { addLog } from '../state';
import { resolveIdentity } from '../identity';

const GROUP_ORDER: GroupId[] = ['farmLaborers', 'peasants', 'landlords', 'workers', 'pettyBourgeois', 'intellectuals', 'capitalists'];

const VOICES: Record<GroupId, Record<'positive' | 'neutral' | 'negative', string[]>> = {
  farmLaborers: {
    positive: ['田里有了余粮，东家也肯涨些工钱，日子总算有盼头。', '只要风调雨顺、租子不涨，苦些累些也认了。'],
    neutral: ['一年忙到头，收成好不好还得看天，也看东家脸色。', '听说城里工厂招人，可故土难离，先看看再说。'],
    negative: ['租子一年比一年重，忙完一季还是两手空空。', '粮价一涨，先苦的就是我们这些没有地的人。']
  },
  peasants: {
    positive: ['几亩薄田能养活一家，今年粮价也还公道。', '孩子能读上书，地也保得住，心里就踏实。'],
    neutral: ['守着自家田地，不求大富，只盼别再摊派。', '新政听得一知半解，先看明年收成再说。'],
    negative: ['赋税与摊派压得人喘不过气，再这样只能卖地。', '农产公司一来，小户哪争得过他们。']
  },
  landlords: {
    positive: ['乡里秩序安稳，田租与祖产都还保得住。', '新法虽多，总算还讲些体面与规矩。'],
    neutral: ['世道在变，租佃与地价都要重新盘算。', '既怕佃户闹事，也怕官家伸手太重。'],
    negative: ['加税、减租、分地，再退让下去祖业就没了！', '政府不护田产，乡绅还有什么指望。']
  },
  workers: {
    positive: ['工钱涨了，工时也有人管，日子有了奔头。', '厂里肯听工人的话，累点也觉得值。'],
    neutral: ['机器一响就是十二个钟头，只盼工钱跟得上米价。', '工友们私下都在议论，要不要立个像样的工会。'],
    negative: ['工时太长、工钱太薄，出了工伤还没人管。', '物价飞涨，一家人挤在棚屋里，实在熬不下去。']
  },
  pettyBourgeois: {
    positive: ['市面热闹，生意好做，税也不算重。', '街坊们手里有余钱，小铺子自然有活路。'],
    neutral: ['生意时好时坏，只盼别再加新捐、别天天查执照。', '大厂开起来，手艺人既想沾光，又怕被挤垮。'],
    negative: ['苛捐杂税一轮接一轮，小本买卖快撑不住了。', '市面冷清，再这么下去只能关张去当工人。']
  },
  intellectuals: {
    positive: ['书报能印、学堂能办，思想总算有处安放。', '教育投入见长，做学问的人看到了希望。'],
    neutral: ['新知识来得太快，旧学问与新制度都在磨合。', '既想议政，又怕言多必失。'],
    negative: ['这也不许写、那也不许讲，办学与出版处处受制。', '学费与经费都紧，读书人空有抱负无处施展。']
  },
  capitalists: {
    positive: ['市场扩大、产权有保障，投资自然更有信心。', '铁路与港口都在动工，实业正逢其时。'],
    neutral: ['税负与工潮都让人不安，但机会也前所未有。', '只盼政策别朝令夕改，让我们能安心算账。'],
    negative: ['加税、限产、工潮此起彼伏，这样下去谁还敢投资？', '政府与工人都在挤压利润，资本只能外流。']
  }
};

function voiceOf(groupId: GroupId, mood: GroupMood, turn: number): string {
  const bucket = mood === '满意' || mood === '安稳' ? 'positive' : mood === '观望' ? 'neutral' : 'negative';
  const list = VOICES[groupId]?.[bucket] ?? ['时局在变，心里五味杂陈。'];
  return list[turn % list.length];
}

function moodOf(approval: number, radicalism: number): GroupMood {
  if (approval >= 65 && radicalism <= 25) return '满意';
  if (approval >= 55 && radicalism <= 45) return '安稳';
  if (approval >= 45) return '观望';
  if (approval >= 32) return '不满';
  return '愤怒';
}

function expectationFor(
  groupId: GroupId,
  state: GameState,
  content: ContentRegistry,
  snapshot: WorldSnapshot,
  metrics: ReportMetrics
): string {
  const e = snapshot.economy;
  const rules = snapshot.rules;
  const agRel = state.sectors.agriculture?.relation ?? 'estate';
  const expressionStage = metrics.expressionStage;
  if (e.foodAccess < 0.93) return '先把粮价与口粮稳住，别让人饿着肚子过日子。';
  if (groupId === 'farmLaborers') {
    if (agRel === 'estate' || agRel === 'agriCorp') return '盼减租、保障佃权，或者能有自己的小块土地。';
    return '盼开垦荒地、修水利，让收成卖个好价钱。';
  }
  if (groupId === 'peasants') {
    if (agRel === 'agriCorp') return '希望小农不被大公司吞并，贷款与农技有人管。';
    return '希望减轻摊派、兴修水利，稳住自家田产。';
  }
  if (groupId === 'landlords') {
    if (agRel === 'coop' || agRel === 'agriCorp') return '希望制度给田产留条活路，别把祖业一刀切掉。';
    return '希望维持乡里秩序，保护租佃与产权。';
  }
  if (groupId === 'workers') {
    if (expressionStage <= 2) return '盼允许工人结社发声，也盼工钱跟得上物价。';
    return '希望落实工时与安全标准，让工钱与尊严都涨一点。';
  }
  if (groupId === 'pettyBourgeois') {
    if (state.policies.tax >= 20 || rules.tax.luxuryRate > 0) return '盼减轻商税与杂捐，给小本生意留口气。';
    return '希望市面繁荣、交通便利，生意越做越稳。';
  }
  if (groupId === 'intellectuals') {
    if (expressionStage <= 2) return '希望放开出版与结社，让学堂和报纸能说真话。';
    if (state.education < 45) return '希望增加教育经费，让更多孩子读得起书。';
    return '希望学术自由与国家投入并重，让知识真正服务社会。';
  }
  if (groupId === 'capitalists') {
    if (rules.tax.wealthTax > 0 || rules.tax.luxuryRate > 0.02) return '希望稳定产权与税制，别让资本因恐惧而外流。';
    return '希望扩大出口、修铁路、护市场，让实业有利可图。';
  }
  return '希望日子更安稳一些。';
}

export function buildReportMetrics(state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): ReportMetrics {
  const m = snapshot.metrics;
  const e = snapshot.economy;
  const pop = m.population || 1;
  const urban = (state.groups.workers?.pop ?? 0) + (state.groups.pettyBourgeois?.pop ?? 0) + (state.groups.intellectuals?.pop ?? 0);
  const exprGroup = content.getLawGroup('expression');
  const exprIndex = exprGroup ? exprGroup.options.findIndex((o) => o.id === state.laws.expression) : 0;
  const exprStage = exprIndex >= 0 ? (exprGroup!.options[exprIndex].stage ?? exprIndex + 1) : 1;
  return {
    gdp: m.gdp,
    gdpPerCapita: m.gdp * 100 / pop,
    population: m.population,
    living: m.living,
    stability: state.stability,
    treasury: state.treasury,
    debtRatio: state.debt / Math.max(m.gdpNom, 1),
    gini: m.gini,
    exports: m.exports,
    education: state.education,
    admin: state.admin,
    techPoints: state.techPoints || 0,
    techs: state.techs.length,
    pfAvg: m.pfAvg,
    industrialOutput: e.indOutput,
    urbanization: urban / pop,
    expressionStage: exprStage
  };
}

function defaultMetrics(state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): ReportMetrics {
  const cur = buildReportMetrics(state, snapshot, content);
  const first = state.history[0];
  if (!first) return cur;
  return {
    ...cur,
    gdp: first.gdp,
    living: first.living,
    stability: first.stability,
    population: first.population ?? cur.population,
    exports: first.exports ?? cur.exports,
    techPoints: first.techPoints || cur.techPoints,
    gdpPerCapita: first.gdp * 100 / Math.max(first.population ?? cur.population, 1)
  };
}

function evaluatePromise(def: PromiseDef, state: GameState, content: ContentRegistry, current: ReportMetrics, baseline: ReportMetrics): PromiseOutcome {
  let actual = 0;
  let fulfilled = false;
  let targetText = '';
  switch (def.metric) {
    case 'living':
      actual = current.living - baseline.living;
      fulfilled = actual >= def.target;
      targetText = `民生指数提升 ${fmt(def.target, 0)}（实际 ${actual >= 0 ? '+' : ''}${fmt(actual, 1)}）`;
      break;
    case 'industrialOutput': {
      const base = Math.max(baseline.industrialOutput, 0.01);
      actual = (current.industrialOutput - base) / base;
      fulfilled = actual >= def.target;
      targetText = `工业产出增长 ${Math.round(def.target * 100)}%（实际 ${actual >= 0 ? '+' : ''}${fmt(actual * 100, 1)}%）`;
      break;
    }
    case 'education':
      actual = current.education - baseline.education;
      fulfilled = actual >= def.target;
      targetText = `教育指数提升 ${fmt(def.target, 0)}（实际 ${actual >= 0 ? '+' : ''}${fmt(actual, 1)}）`;
      break;
    case 'debtRatio':
      actual = current.debtRatio - baseline.debtRatio;
      fulfilled = actual <= def.target;
      targetText = `债务率恶化不超过 ${fmt(def.target * 100, 1)} 个百分点（实际 ${actual >= 0 ? '+' : ''}${fmt(actual * 100, 1)} 个百分点）`;
      break;
    case 'stability':
      actual = current.stability;
      fulfilled = actual >= def.target;
      targetText = `期末稳定不低于 ${fmt(def.target, 0)}（实际 ${fmt(actual, 1)}）`;
      break;
    case 'expressionStage':
      actual = current.expressionStage;
      fulfilled = actual >= def.target;
      targetText = `言论制度达到第 ${def.target} 阶段（实际第 ${actual} 阶段）`;
      break;
  }
  const rawApplied = fulfilled ? def.reward : def.penalty;
  // 承诺定义中 reward / penalty 均以正数幅度书写；失信时统一转为负向扣减。
  const dir = fulfilled ? 1 : -1;
  const applied = {
    politicalCapital: dir * (rawApplied.politicalCapital ?? 0),
    stability: dir * (rawApplied.stability ?? 0),
    groupApproval: dir * (rawApplied.groupApproval ?? 0)
  };
  if (applied.politicalCapital) state.politicalCapital = clamp(state.politicalCapital + applied.politicalCapital, 0, 100);
  if (applied.stability) state.stability = clamp(state.stability + applied.stability, 0, 100);
  if (applied.groupApproval && def.groupId && state.groups[def.groupId]) {
    state.groups[def.groupId].approval = clamp(state.groups[def.groupId].approval + applied.groupApproval, 0, 100);
  }
  const parts: string[] = [];
  if (applied.politicalCapital) parts.push(`政治资本 ${applied.politicalCapital > 0 ? '+' : ''}${applied.politicalCapital}`);
  if (applied.stability) parts.push(`稳定 ${applied.stability > 0 ? '+' : ''}${applied.stability}`);
  if (applied.groupApproval && def.groupId) {
    const gname = content.groupMap[def.groupId]?.name ?? def.groupId;
    parts.push(`${gname}支持 ${applied.groupApproval > 0 ? '+' : ''}${applied.groupApproval}`);
  }
  const rewardText = parts.join('、');
  const summary = `${def.title}：${fulfilled ? '兑现承诺' : '未能兑现'}——${targetText}`;
  return {
    promiseId: def.id,
    title: def.title,
    fulfilled,
    summary,
    rewardText: rewardText ? `${fulfilled ? '兑现奖励' : '失信后果'}：${rewardText}` : '无附加奖惩',
    appliedTurn: state.turn
  };
}

export function recommendedPromises(state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): PromiseDef[] {
  const metrics = buildReportMetrics(state, snapshot, content);
  const base = state.reportBaseline ?? metrics;
  const livingDelta = metrics.living - base.living;
  const eduDelta = metrics.education - base.education;
  const stabDelta = metrics.stability - base.stability;
  const debtDelta = metrics.debtRatio - base.debtRatio;
  const indPct = base.industrialOutput > 0 ? metrics.industrialOutput / base.industrialOutput - 1 : 0;
  // 推荐目标按最近四年的实际进度判断可行性：近期进度明显高于目标才给正分，刚踩线或已经轻松达标给低分。
  let score: Record<string, number> = {
    livingFirst: (livingDelta - 6.2) * 1.5,
    industryLeap: (indPct - 0.19) * 45,
    educationDrive: (eduDelta - 5.3) * 1.5,
    fiscalAnchor: metrics.debtRatio <= 0.15 ? -5 : (debtDelta <= 0.005 ? 4 : 4 - (debtDelta - 0.005) * 200),
    orderShield: metrics.stability >= 64 ? -5 : (metrics.stability >= 57 ? 1 - Math.max(0, -stabDelta) : (metrics.stability - 55) * 1.5),
    openPublishing: metrics.expressionStage >= 3 ? -6 : (metrics.expressionStage === 2 ? 4.5 : -8)
  };
  const recent = (state.promiseHistory ?? []).slice(0, 3);
  for (const outcome of recent) {
    if (!outcome.fulfilled) score[outcome.promiseId] = (score[outcome.promiseId] ?? 0) - 5;
  }
  const lastOutcome = recent[0];
  if (lastOutcome && !lastOutcome.fulfilled) {
    score[lastOutcome.promiseId] = (score[lastOutcome.promiseId] ?? 0) - 3;
  }
  return [...content.promises]
    .sort((a, b) => (score[b.id] ?? 0) - (score[a.id] ?? 0))
    .slice(0, 3);
}

function buildHighlights(state: GameState, content: ContentRegistry, current: ReportMetrics, prev: ReportMetrics): string[] {
  const out: string[] = [];
  const gdpPct = prev.gdp > 0 ? (current.gdp / prev.gdp - 1) * 100 : 0;
  out.push(`实际生产总值 ${fmt(prev.gdp)} → ${fmt(current.gdp)} 百万元（${gdpPct >= 0 ? '+' : ''}${fmt(gdpPct, 1)}%）`);
  out.push(`民生指数 ${fmt(prev.living)} → ${fmt(current.living)}；全国稳定 ${fmt(prev.stability)} → ${fmt(current.stability)}`);
  out.push(`人口 ${fmt(prev.population, 0)} → ${fmt(current.population, 0)} 万；城市化率 ${fmt(prev.urbanization * 100, 1)}% → ${fmt(current.urbanization * 100, 1)}%`);
  out.push(`工业产出 ${fmt(prev.industrialOutput)} → ${fmt(current.industrialOutput)}；出口 ${fmt(prev.exports)} → ${fmt(current.exports)}`);
  out.push(`债务/名义生产总值 ${fmt(prev.debtRatio * 100, 1)}% → ${fmt(current.debtRatio * 100, 1)}%；基尼系数 ${fmt(prev.gini, 3)} → ${fmt(current.gini, 3)}`);
  const polity = content.getLaw('polity', state.laws.polity)?.name ?? '—';
  out.push(`现行政体：${polity}；教育 ${fmt(current.education)}、行政 ${fmt(current.admin)}、已研究科技 ${current.techs} 项`);
  return out;
}

function buildGroupReports(state: GameState, content: ContentRegistry, snapshot: WorldSnapshot, prevReport: StateReport | undefined, metrics: ReportMetrics): GroupReport[] {
  const pop = metrics.population || 1;
  return GROUP_ORDER.filter((k) => state.groups[k] && content.groupMap[k]).map((k) => {
    const g = state.groups[k];
    const def = content.groupMap[k];
    const pm = snapshot.metrics.groups[k];
    const prevG = prevReport?.groups.find((x) => x.groupId === k);
    const prevApproval = prevG?.approval ?? def.initial.approval;
    const prevRad = prevG?.radicalism ?? def.initial.radicalism;
    const prevReal = prevG?.realIncome ?? g.baselineReal ?? g.realIncome;
    const mood = moodOf(g.approval, g.radicalism);
    return {
      groupId: k,
      name: def.name,
      popShare: g.pop / pop,
      power: snapshot.metrics.powers[k] ?? 0,
      approval: g.approval,
      approvalDelta: g.approval - prevApproval,
      radicalism: g.radicalism,
      radicalismDelta: g.radicalism - prevRad,
      realIncome: g.realIncome,
      incomeDeltaPct: (g.realIncome - prevReal) / Math.max(prevReal, 0.01) * 100,
      organization: g.organization,
      mood,
      sentiment: voiceOf(k, mood, state.turn),
      expectation: expectationFor(k, state, content, snapshot, metrics)
    };
  });
}

/** 在季度结算后调用；每到第 16 季生成报告、验收到期承诺并写入日志。 */
export function maybeGenerateReport(state: GameState, content: ContentRegistry, snapshot: WorldSnapshot): StateReport | null {
  if (state.turn % 16 !== 0) return null;
  const current = buildReportMetrics(state, snapshot, content);
  const prevMetrics = state.reportBaseline ?? defaultMetrics(state, snapshot, content);
  const hadPromise = Boolean(state.activePromise);
  let promiseOutcome: PromiseOutcome | undefined;
  if (state.activePromise) {
    const def = content.getPromise(state.activePromise.promiseId);
    if (def) {
      promiseOutcome = evaluatePromise(def, state, content, current, state.activePromise.baseline);
      state.promiseHistory.unshift(promiseOutcome);
      if (state.promiseHistory.length > 24) state.promiseHistory.length = 24;
      addLog(state, promiseOutcome.summary, promiseOutcome.fulfilled ? 'important' : 'crisis', {
        title: promiseOutcome.fulfilled ? '施政承诺兑现' : '施政承诺未兑现',
        category: 'politics',
        details: [`${state.activePromise.chosenYear} 年许下「${state.activePromise.title}」`, promiseOutcome.rewardText]
      });
    }
    state.activePromise = null;
  }
  const identity = resolveIdentity(state, content);
  const prevReport = state.reports[state.reports.length - 1];
  const year = state.year;
  const id = `R${year}-T${state.turn}`;
  const terminalQuarter = state.turn >= state.maxTurns || state.stability <= 12 || state.debt > snapshot.economy.gdpNom * 2.5;
  const nextPromiseIds = terminalQuarter
    ? undefined
    : recommendedPromises(state, snapshot, content).map((p) => p.id);
  const report: StateReport = {
    id,
    year,
    turn: state.turn,
    periodLabel: `${year - 4}—${year}`,
    country: identity.country,
    centralOrgan: identity.centralOrgan,
    metrics: current,
    prevMetrics,
    groups: buildGroupReports(state, content, snapshot, prevReport, current),
    highlights: buildHighlights(state, content, current, prevMetrics),
    promiseOutcome,
    hadPromise,
    ...(nextPromiseIds ? { nextPromiseIds } : {}),
    createdAtTurn: state.turn
  };
  state.reports.push(report);
  if (state.reports.length > 24) state.reports.splice(0, state.reports.length - 24);
  state.reportBaseline = current;
  state.pendingReport = report;
  addLog(state, `${year} 年施政报告：生产总值 ${fmt(current.gdp)}，民生 ${fmt(current.living)}，稳定 ${fmt(current.stability, 0)}。`, 'important', {
    title: `${year} 年施政报告`,
    category: 'report',
    details: [
      ...report.highlights,
      ...report.groups.map((g) => `${g.name}（${g.mood}）：${g.sentiment} 期许：${g.expectation}`),
      ...(promiseOutcome ? [promiseOutcome.summary, promiseOutcome.rewardText] : [])
    ],
    data: { gdp: Number(current.gdp.toFixed(2)), living: Number(current.living.toFixed(1)), stability: Number(current.stability.toFixed(1)) }
  });
  return report;
}

export function commandChoosePromise(state: GameState, promiseId: string, content: ContentRegistry): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  if (!state.pendingReport) return { ok: false, reason: 'not_found' };
  if (state.activePromise) return { ok: false, reason: 'pending_reform' };
  const def = content.getPromise(promiseId);
  if (!def) return { ok: false, reason: 'not_found' };
  const report = state.pendingReport;
  const promise: PolicyPromise = {
    promiseId: def.id,
    title: def.title,
    desc: def.desc,
    chosenTurn: state.turn,
    chosenYear: state.year,
    dueTurn: state.turn + 16,
    dueYear: state.year + 4,
    baseline: { ...report.metrics }
  };
  state.activePromise = promise;
  report.chosenPromiseId = def.id;
  addLog(state, `政府许下「${def.title}」承诺：${def.desc}`, 'important', {
    title: '施政承诺',
    category: 'politics',
    details: [
      `期限：${promise.chosenYear}—${promise.dueYear} 年（第 ${promise.dueTurn} 季验收）`,
      `验收基线：生产总值 ${fmt(report.metrics.gdp)}、民生 ${fmt(report.metrics.living)}、工业产出 ${fmt(report.metrics.industrialOutput)}、教育 ${fmt(report.metrics.education)}`,
      `兑现奖励：${[
        def.reward.politicalCapital ? `政治资本 +${def.reward.politicalCapital}` : '',
        def.reward.stability ? `稳定 +${def.reward.stability}` : '',
        def.reward.groupApproval && def.groupId ? `${content.groupMap[def.groupId]?.name ?? def.groupId}支持 +${def.reward.groupApproval}` : ''
      ].filter(Boolean).join('、')}`
    ]
  });
  return { ok: true };
}

export function commandDismissReport(state: GameState): CommandResult {
  if (!state.pendingReport) return { ok: false, reason: 'not_found' };
  state.pendingReport = null;
  return { ok: true };
}