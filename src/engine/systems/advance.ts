import type { ContentRegistry } from '../../content/schema';
import type { CommandResult, GameState } from '../types';
import { clamp, fmt } from '../../shared/format';
import { addLog } from '../state';
import { currentMacro, settleSnapshot } from '../selectors';
import { resolveRules } from '../rules/modifiers';
import { computeEconomy, historyPoint, taxContributions } from './economy';
import { computePowers } from './politics';
import { getActiveRelation, getCapacities } from './production';
import { getCoreSectorIds } from '../sectorUtils';
import { techPointGain } from './tech';
import { completeReform } from './reforms';
import { triggerEvent } from './events';
import { finishGame } from './ending';
import { maybeGenerateReport } from './report';
import { diffIdentity, resolveIdentity } from '../identity';

const WELFARE_BIAS: Record<string, number> = {
  farmLaborers: 1.0, peasants: 0.85, workers: 1.0, pettyBourgeois: 0.35,
  intellectuals: 0.35, landlords: -0.15, capitalists: -0.25
};

const FERTILITY: Record<string, number> = {
  farmLaborers: 1.35, peasants: 1.25, landlords: 0.85, workers: 0.9,
  pettyBourgeois: 0.85, intellectuals: 0.7, capitalists: 0.7
};

const GROUP_ORDER = ['farmLaborers', 'peasants', 'landlords', 'workers', 'pettyBourgeois', 'intellectuals', 'capitalists'];

export function advanceQuarter(state: GameState, content: ContentRegistry): CommandResult {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  if (state.currentEvent) return { ok: false, reason: 'pending_event' };
  if (state.pendingReport) return { ok: false, reason: 'pending_report' };
  const identityBefore = resolveIdentity(state, content);

  // 冷却递减与临时修正到期清理。
  for (const map of [state.lawCooldowns, state.relationCooldowns, state.toolCooldowns]) {
    for (const k of Object.keys(map)) {
      map[k] = Math.max(0, (map[k] ?? 0) - 1);
      if (map[k] <= 0) delete map[k];
    }
  }
  state.modifiers = (state.modifiers ?? []).filter((m) => m.expiresTurn === undefined || m.expiresTurn > state.turn);

  const prev = currentMacro(state, content);
  const rules = resolveRules(state, content);
  const e = computeEconomy(state, content, rules, prev.gdp);
  const { agId, indId } = getCoreSectorIds(content);
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const agRel = getActiveRelation(state, agId, content);
  const indRel = getActiveRelation(state, indId, content);
  const eduShare = Math.max(0, state.policies.education ?? 0);
  const researchShare = Math.max(0, state.policies.research ?? 0);
  const healthShare = Math.max(0, state.policies.health ?? 0);
  const healthBeyondBasic = Math.max(0, healthShare - 3);
  const orderShare = Math.max(0, state.policies.order ?? 0);
  const welfareLevel = Math.max(0, state.policies.welfare ?? 0) * 0.22;
  const startYear = state.year;
  const startQuarter = state.quarter;

  // 实物市场：库存吸收差额，价格向目标缓慢调整。
  ag.stock = clamp(ag.stock + e.agOutput - e.foodDemand, 0, 90);
  ind.stock = clamp(ind.stock + e.indOutput - e.goodsDemand, 0, 90);
  const agPriceTarget = clamp(1 + (e.stockTarget - ag.stock) * 0.012 + 0.22 * (1 - e.agUtil), 0.78, 1.6);
  const indPriceTarget = clamp(1 + (e.stockTarget - ind.stock) * 0.012 + 0.22 * (1 - e.indUtil), 0.78, 1.7);
  ag.price = clamp(ag.price + (agPriceTarget - ag.price) * 0.22, 0.72, 2.1);
  ind.price = clamp(ind.price + (indPriceTarget - ind.price) * 0.22, 0.72, 2.3);

  // 资本形成受工业品供给约束，留存投资按投资倾向形成资本。
  ag.capital += (e.privateA + e.publicA) * e.investmentRealization * 0.007;
  ind.capital += (e.privateI + e.publicI) * e.investmentRealization * 0.009;

  ag.tech = clamp(
    ag.tech + (
      0.015 + eduShare * 0.0010 + researchShare * 0.0020 + state.education * 0.0006 + Math.max(0, e.fitA.value - 0.78) * 0.05
    ) * agRel.innovation * clamp(e.fitA.value, 0.45, 1) * rules.research.techGainA,
    1, 130
  );
  ind.tech = clamp(
    ind.tech + (
      0.019 + eduShare * 0.0012 + researchShare * 0.0025 + state.education * 0.0006 + Math.max(0, e.fitI.value - 0.78) * 0.055
    ) * indRel.innovation * clamp(e.fitI.value, 0.45, 1) * rules.research.techGainI,
    1, 130
  );

  const intelPop = state.groups.intellectuals?.pop ?? 0;
  state.education = clamp(
    state.education + clamp(
      ((eduShare * 0.25 - 1.2) * 0.07 + (intelPop / 200) * 0.035) * rules.education.growthMult -
      state.education * 0.0008,
      -0.25, 0.45
    ),
    0, 100
  );
  state.infrastructure = clamp(
    state.infrastructure + state.policies.infrastructure * 0.011 +
    (state.policies.agriInvestment + state.policies.industrialInvestment) * 0.0014 +
    (state.railLevel ?? 0) * 0.004 - state.infrastructure * 0.0015,
    0, 100
  );
  const adminFundingFactor = Math.min(1, e.adminFundingPct / 3.5);
  const adminTarget = 8 + (12 + state.education * 0.6 + eduShare * 1.0) * adminFundingFactor + e.adminFundingPct * 1.0;
  state.admin = clamp(
    state.admin + (adminTarget - state.admin) * 0.015 * rules.admin.growth - (indRel.adminDrag ?? 0),
    0, 100
  );

  state.techPoints = clamp((state.techPoints || 0) + techPointGain(state, rules), 0, 99999);

  // 国库与债务。
  state.treasury += e.treasuryNet;
  if (state.treasury < 0) { state.debt += -state.treasury; state.treasury = 0; }
  if (state.debt > 0 && state.treasury > 180) {
    const repay = Math.min(state.debt, (state.treasury - 180) * 0.25);
    state.debt -= repay;
    state.treasury -= repay;
  }

  // 人口自然增长：受民生、粮食、教育影响，各群体生育率不同；迁移前先做自然增长。
  const naturalRate = clamp(
    0.0007 + (e.living - 100) * 0.00002 + (state.education - 30) * 0.000005 - (1 - e.foodAccess) * 0.004 +
    healthShare * 0.00002,
    -0.0015, 0.0032
  );
  const popBefore = Object.values(state.groups).reduce((s, g) => s + g.pop, 0);
  Object.keys(state.groups).forEach((k) => {
    const g = state.groups[k];
    g.pop = Math.max(1, g.pop * (1 + naturalRate * (FERTILITY[k] ?? 1)));
  });
  const popGrowth = Object.values(state.groups).reduce((s, g) => s + g.pop, 0) - popBefore;

  const prePowers = computePowers(state, content, rules, undefined, e.incomes, taxContributions(e)).shares;
  const totalPopForRep = Object.values(state.groups).reduce((a, x) => a + x.pop, 0) || 1;
  const prevApprovals: Record<string, number> = {};
  const prevLiving: Record<string, number> = {};
  Object.keys(state.groups).forEach((k) => {
    const group = state.groups[k];
    const save = content.groupMap[k]?.save ?? 0;
    prevApprovals[k] = group.approval;
    const old = group.realIncome || e.realIncome[k];
    prevLiving[k] = old;
    const growth = clamp((e.realIncome[k] - old) / Math.max(old, 0.01) * 100, -30, 30);
    const level = clamp((e.realIncome[k] / Math.max(group.baselineReal, 0.001) - 1) * 35, -30, 30);
    let preference = 0;
    preference += (agRel.prefs[k] || 0) * 0.10;
    preference += (indRel.prefs[k] || 0) * 0.10;
    // 法律态度权重：只在当前有明确倾向（prefs 非零）的法律组之间均分，数值中性的制度不稀释态度合计 0.36。
    const activeLawDefs = Object.keys(state.laws)
      .map((law) => content.getLaw(law, state.laws[law]))
      .filter((def): def is NonNullable<typeof def> => !!def && Object.values(def.prefs ?? {}).some((v) => v !== 0));
    const lawWeight = 0.36 / Math.max(1, activeLawDefs.length);
    activeLawDefs.forEach((def) => {
      preference += (def.prefs[k] || 0) * lawWeight;
    });
    const popShare = group.pop / totalPopForRep * 100;
    const representation = (prePowers[k] - popShare) * 0.18;
    const taxMult = rules.tax.groupMult[k] ?? 1;
    const welfareBias = WELFARE_BIAS[k] ?? 0;
    let target = 50 + growth * 2.4 + level + preference + representation
      - Math.max(0, state.policies.tax - 15) * 0.35 * taxMult
      + welfareLevel * welfareBias * rules.welfare.mult
      + healthShare * 0.18 + healthBeyondBasic * 0.35
      - Math.max(0, orderShare - 6) * 0.7;
    target -= (1 - e.foodAccess) * 50 + (1 - e.goodsAccess) * 22 + e.unemployment[k] * 55;
    if (k === 'workers' || k === 'farmLaborers') target -= rules.labor.approvalPenalty;
    if (k === 'capitalists' || k === 'landlords') {
      target -= rules.tax.luxuryRate * 260 + rules.tax.wealthTax * 400;
      target -= rules.regime.coupRisk * 30;
    }
    if (k === 'pettyBourgeois') target -= rules.tax.luxuryRate * 120;
    group.approval = clamp(group.approval + (clamp(target, 0, 100) - group.approval) * 0.16, 0, 100);
    const repressionRad = rules.regime.repression * 2.5 + (k === 'workers' || k === 'farmLaborers' ? rules.regime.repression * 2 : 0);
    const radTarget = clamp(
      Math.max(0, 50 - group.approval) * 1.7 + Math.max(0, -preference) * 0.22 + e.unemployment[k] * 55 +
      (1 - e.foodAccess) * 35 - welfareLevel * (k === 'farmLaborers' || k === 'workers' ? 1.8 : 0.2) * rules.welfare.mult -
      healthShare * 0.16 + healthBeyondBasic * 0.30 - orderShare * 0.55 + Math.max(0, orderShare - 6) * 1.2 +
      rules.expression.radicalMod + repressionRad,
      0, 100
    );
    group.radicalism = clamp(group.radicalism + (radTarget - group.radicalism) * 0.12, 0, 100);
    let orgDelta = 0.015 + rules.expression.orgGrowthMod;
    if (k === 'workers' || k === 'farmLaborers') orgDelta += rules.labor.orgGrowth;
    orgDelta += agRel.orgGrowth?.[k] ?? 0;
    orgDelta += indRel.orgGrowth?.[k] ?? 0;
    if (k === 'intellectuals') orgDelta += state.education * 0.0015;
    orgDelta -= rules.regime.repression * (k === 'landlords' || k === 'capitalists' ? 0.005 : 0.025);
    group.organization = clamp(group.organization + orgDelta, 1, 100);
    const wealthLevy = e.wealthTaxPaid[k] || 0;
    group.wealth = Math.max(1, group.wealth + Math.max(0, e.disposable[k]) * save - e.taxPaid[k] * 0.035 - wealthLevy);
    group.realIncome = e.realIncome[k];
  });

  // 人口流动：工资差、岗位空缺与生产关系共同驱动，迁移过程人口守恒。
  const newCaps = getCapacities(state, content, prev.gdp);
  const move = (from: string, to: string, amount: number): number => {
    if (amount <= 0 || from === to) return 0;
    const f = state.groups[from];
    const t = state.groups[to];
    if (!f || !t) return 0;
    const actual = Math.min(amount, f.pop * 0.08);
    if (actual <= 0) return 0;
    f.pop -= actual;
    t.pop += actual;
    return actual;
  };
  const wageWorker = e.wageI / Math.max(e.laborI, 1);
  const wageFarmer = e.wageA / Math.max(e.laborA, 1);
  const wageRatio = clamp(wageWorker / Math.max(wageFarmer, 0.01), 0.2, 1.8);
  const rawVacancy = Math.max(0, newCaps[indId] - state.groups.workers.pop);
  const ruralPool = state.groups.farmLaborers.pop + state.groups.peasants.pop;
  let migration = Math.min(rawVacancy * 0.14, ruralPool * 0.004) * wageRatio *
    (1 + rules.labor.migrationBoost * 0.8) * (e.goodsAccess < 0.8 ? 0.5 : 1);
  let movedToWorkers = 0;
  if (migration > 0) {
    const fromLaborer = move('farmLaborers', 'workers', migration * 0.65);
    const fromPeasant = move('peasants', 'workers', migration * 0.35);
    movedToWorkers = fromLaborer + fromPeasant;
  }

  // 生产关系驱动的农业内部流动：小农/合作社吸引雇农成为自耕农；地主庄园/农产公司把小农推向雇农。
  let ruralUpgrade = 0;
  let ruralProletarian = 0;
  if (agRel.id === 'smallholder' || agRel.id === 'coop') {
    const share = agRel.id === 'coop' ? 0.0020 : 0.0014;
    ruralUpgrade = move('farmLaborers', 'peasants', state.groups.farmLaborers.pop * share);
  } else if (agRel.id === 'estate' || agRel.id === 'agriCorp') {
    const share = agRel.id === 'agriCorp' ? 0.0018 : 0.0010;
    ruralProletarian = move('peasants', 'farmLaborers', state.groups.peasants.pop * share);
  }

  // 工业岗位不足时，部分工人回流农业；若服务业岗位增加，少量工人转为小市民。
  const agRoom = Math.max(0, newCaps[agId] - (state.groups.farmLaborers.pop + state.groups.peasants.pop * 0.75));
  const indSurplus = Math.max(0, state.groups.workers.pop - newCaps[indId]);
  let backMigration = 0;
  if (agRoom > 0.01 && indSurplus > 0.01) {
    const back = Math.min(indSurplus * 0.07, agRoom * 0.08, state.groups.workers.pop * 0.005) *
      clamp(wageFarmer / Math.max(wageWorker, 0.01), 0.2, 1.5);
    const b1 = move('workers', 'farmLaborers', back * 0.6);
    const b2 = move('workers', 'peasants', back * 0.4);
    backMigration = b1 + b2;
  }
  let toPetty = 0;
  if (state.education >= 30 && state.groups.workers.pop > newCaps[indId] * 0.9 && state.policies.infrastructure >= 6) {
    toPetty = move('workers', 'pettyBourgeois', state.groups.workers.pop * 0.0008);
  } else if (state.groups.pettyBourgeois.radicalism > 30 && rawVacancy > 10) {
    const back = move('pettyBourgeois', 'workers', state.groups.pettyBourgeois.pop * 0.0008);
    toPetty = -back;
  }

  // 教育扩张将工人、小市民与自耕农子弟培养为知识分子。
  const profVacancy = Math.max(0, newCaps.intellectuals - state.groups.intellectuals.pop);
  const training = Math.min(profVacancy * 0.08, (state.education / 100) * 0.10);
  let trained = 0;
  if (training > 0) {
    trained += move('workers', 'intellectuals', training * 0.45);
    trained += move('pettyBourgeois', 'intellectuals', training * 0.30);
    trained += move('peasants', 'intellectuals', training * 0.15);
    trained += move('farmLaborers', 'intellectuals', training * 0.10);
  }

  // 全国政治态势。
  const powers = computePowers(state, content, rules, undefined, e.incomes, taxContributions(e)).shares;
  let weightedApproval = 0;
  let weightedRad = 0;
  let popUnrest = 0;
  let eliteApproval = 0;
  let elitePower = 0;
  Object.keys(state.groups).forEach((k) => {
    weightedApproval += state.groups[k].approval * powers[k] / 100;
    weightedRad += state.groups[k].radicalism * powers[k] / 100;
    popUnrest += state.groups[k].radicalism * state.groups[k].pop / 100;
    if (k === 'landlords' || k === 'capitalists') {
      eliteApproval += state.groups[k].approval * powers[k];
      elitePower += powers[k];
    }
  });
  const eliteApprovalAvg = elitePower > 0 ? eliteApproval / elitePower : 50;
  const popUnrestAvg = popUnrest / Math.max(totalPopForRep, 1);
  const fiscalStrain = Math.max(0, state.debt / Math.max(e.gdpNom, 1) - 0.6) * 16;
  const mismatch = (1 - e.fitA.value) * 28 + (1 - e.fitI.value) * 32;
  const coupPenalty = rules.regime.coupRisk * Math.max(0, 50 - eliteApprovalAvg) * 0.45;
  const repressionBonus = rules.regime.repression * 3.5;
  const targetStability =
    47 + weightedApproval * 0.35 - weightedRad * 0.25 - popUnrestAvg * 16 -
    (1 - e.foodAccess) * 25 - (1 - e.goodsAccess) * 12 - fiscalStrain - mismatch - coupPenalty -
    Math.max(0, 30 - state.admin) * 0.22 +
    welfareLevel * 0.30 * rules.welfare.mult + healthShare * 0.12 + healthBeyondBasic * 0.25 + orderShare * 0.18 + rules.welfare.stabilityBonus +
    rules.admin.stabilityBonus + rules.expression.stabilityBonus +
    rules.regime.stabilityBonus + repressionBonus;
  state.stability = clamp(state.stability + (clamp(targetStability, 0, 100) - state.stability) * 0.18, 0, 100);
  state.legitimacy = clamp((weightedApproval * 0.65 + state.stability * 0.35) * rules.regime.legitimacyMult, 0, 100);
  const pcGain = 1.4 + state.admin / 50 + state.legitimacy / 80;
  state.politicalCapital = clamp(state.politicalCapital + pcGain, 0, 100);

  // 结构化日志：季度经济快照、阶层动向与重大变化。
  addLog(state, `第 ${state.turn + 1} 季经济：生产总值 ${fmt(e.gdp)}，财政净额 ${e.treasuryNet >= 0 ? '+' : ''}${fmt(e.treasuryNet)}。`, '', {
    title: '季度经济快照',
    category: 'economy',
    details: [
      `实际产出 ${fmt(e.gdp)}（农业 ${fmt(e.agOutput)} + 工业 ${fmt(e.indOutput)} + 服务 ${fmt(e.serviceOutput)}），名义生产总值 ${fmt(e.gdpNom)}`,
      `人均生产总值 ${fmt(e.gdp * 100 / Math.max(totalPopForRep, 1), 1)} 元/年；物价指数 ${fmt(e.cpi, 2)}；民生指数 ${fmt(e.living)}`,
      `粮价 ${fmt(ag.price, 2)}、库存 ${fmt(ag.stock)}；工业品价格 ${fmt(ind.price, 2)}、库存 ${fmt(ind.stock)}`,
      `粮食满足率 ${Math.round(e.foodAccess * 100)}%；工业品满足率 ${Math.round(e.goodsAccess * 100)}%；投资落地 ${Math.round(e.investmentRealization * 100)}%`,
      `税收 ${fmt(e.taxRevenue)}（含财产税 ${fmt(e.wealthTaxRevenue)}、奢侈税 ${fmt(e.luxuryTaxRevenue)}）+ 国营上缴 ${fmt(e.stateProfit)}；总预算 ${fmt(e.totalBudget)}，支出 ${fmt(e.expenses)}（付息 ${fmt(e.spending.interest)}、行政 ${fmt(e.spending.admin)}、教育 ${fmt(e.spending.education)}、科研 ${fmt(e.spending.research)}、卫生 ${fmt(e.spending.health)}、福利 ${fmt(e.spending.welfare)}、基建 ${fmt(e.spending.infrastructure)}、农业投资 ${fmt(e.spending.agriInvestment)}、工业投资 ${fmt(e.spending.industrialInvestment)}、公共秩序 ${fmt(e.spending.order)}），结余 ${fmt(e.unallocatedBudget)}`,
      `出口需求 ${fmt(e.exports)}；家庭工业品需求 ${fmt(e.householdGoods)}；投资品需求 ${fmt(e.investmentGoods)}`,
      `国库 ${fmt(state.treasury)}；债务 ${fmt(state.debt)}；政治资本 +${fmt(pcGain, 1)}；合法性与稳定已更新`
    ],
    data: { gdp: Number(e.gdp.toFixed(2)), treasuryNet: Number(e.treasuryNet.toFixed(2)), foodAccess: Number(e.foodAccess.toFixed(3)), living: Number(e.living.toFixed(1)) }
  });

  const groupDetails = GROUP_ORDER.filter((k) => state.groups[k]).map((k) => {
    const g = state.groups[k];
    const dm = g.approval - (prevApprovals[k] ?? g.approval);
    return `${content.groupMap[k]?.name ?? k}：人口 ${fmt(g.pop, 0)} 万，支持 ${fmt(g.approval, 0)}（${dm >= 0 ? '+' : ''}${fmt(dm, 1)}），激进 ${fmt(g.radicalism, 0)}，组织 ${fmt(g.organization, 0)}，实际收入 ${fmt(g.realIncome, 1)} 元/年`;
  });
  addLog(state, `七类人群支持与组织度更新。`, '', {
    title: '阶层动向',
    category: 'society',
    details: groupDetails
  });

  if (popGrowth > 0.5) {
    addLog(state, `人口自然增长 ${fmt(popGrowth, 2)} 万，总人口 ${fmt(totalPopForRep, 0)} 万。`, '', { category: 'society', details: [`自然增长率 ${fmt(naturalRate * 400, 2)}%/年；民生 ${fmt(e.living)}，教育 ${fmt(state.education)}`] });
  }
  if (movedToWorkers > 0.2) {
    addLog(state, `工业岗位与工资差吸引 ${fmt(movedToWorkers, 2)} 万农业人口转入工业。`, '', { category: 'society', details: [`工业空缺 ${fmt(rawVacancy, 1)} 万；工资比（工/农）${fmt(wageRatio, 2)}；迁移促进倍率 ${fmt(1 + rules.labor.migrationBoost * 0.8, 2)}`] });
  }
  if (backMigration > 0.2) addLog(state, `工业岗位不足，${fmt(backMigration, 2)} 万工人回流农业。`, 'important', { category: 'society' });
  if (ruralUpgrade > 0.2) addLog(state, `${agRel.name}下，${fmt(ruralUpgrade, 2)} 万雇农转为自耕农。`, '', { category: 'society' });
  if (ruralProletarian > 0.2) addLog(state, `${agRel.name}下，${fmt(ruralProletarian, 2)} 万自耕农失去土地成为雇农。`, 'important', { category: 'society' });
  if (toPetty > 0.2) addLog(state, `城镇服务业吸纳 ${fmt(toPetty, 2)} 万工人转为小市民。`, '', { category: 'society' });
  if (trained > 0.2) addLog(state, `教育扩张培养 ${fmt(trained, 2)} 万知识分子。`, '', { category: 'society' });
  if (e.foodAccess < 0.90) addLog(state, '粮食供给不足：实际收入、支持率与稳定承压。', 'important', { category: 'crisis', details: [`粮食产出 ${fmt(e.agOutput)} + 库存 ${fmt(ag.stock)}，需求 ${fmt(e.foodDemand)}`] });
  if (e.investmentRealization < 0.88) addLog(state, '工业品短缺：部分投资未能落地，资本形成放缓。', 'important', { category: 'crisis' });

  // 改革在季度末完成，下一季度进入新经济演算。
  if (state.pendingReform) {
    state.pendingReform.remaining--;
    if (state.pendingReform.remaining <= 0) completeReform(state, content);
  }

  const settled = settleSnapshot(state, content, prev, prev.gdp);
  const endE = settled.economy;
  const endMetrics = settled.metrics;
  state.turn++;
  state.year = 1850 + Math.floor(state.turn / 4);
  state.quarter = state.turn % 4 + 1;
  state.history.push(historyPoint(state, endMetrics));

  if (state.turn % 4 === 0) {
    addLog(state, `年度盘点（${startYear}）：生产总值 ${fmt(endE.gdp)}，民生 ${fmt(endE.living)}，平均生产力 ${fmt(endMetrics.pfAvg)}。`, 'good', {
      title: `${startYear} 年度盘点`,
      category: 'milestone',
      details: [
        `人口 ${fmt(endMetrics.population, 0)} 万；人均生产总值 ${fmt(endE.gdp * 100 / Math.max(endMetrics.population, 1), 1)} 元/年；出口 ${fmt(endE.exports)}`,
        `阶层力量：${GROUP_ORDER.filter((k) => state.groups[k]).map((k) => `${content.groupMap[k]?.short ?? k} ${fmt(endMetrics.powers[k] ?? 0, 1)}%`).join('、')}`,
        `基尼 ${fmt(endMetrics.gini, 3)}；国库 ${fmt(state.treasury)}；债务/名义生产总值 ${fmt(state.debt / Math.max(endE.gdpNom, 1) * 100, 1)}%`,
        `农业 ${fmt(endE.agOutput)}（${agRel.name}，适配 ${Math.round(endE.fitA.value * 100)}%）；工业 ${fmt(endE.indOutput)}（${indRel.name}，适配 ${Math.round(endE.fitI.value * 100)}%）`,
        `科技点 ${fmt(state.techPoints, 0)} / 已研究 ${state.techs.length}/${content.techs.length}；教育 ${fmt(state.education)}，行政 ${fmt(state.admin)}，稳定 ${fmt(state.stability, 0)}`
      ]
    });
  }
  if (state.turn % 40 === 0) {
    addLog(state, `十年回望：${startYear + 1} 年代结束，民生 ${fmt(endE.living)}，七类人群结构已变化。`, 'important', {
      title: `${Math.floor(startYear / 10) * 10} 年代回望`, category: 'milestone',
      details: [
        `人口结构：${GROUP_ORDER.filter((k) => state.groups[k]).map((k) => `${content.groupMap[k]?.name ?? k} ${Math.round(state.groups[k].pop / Math.max(endMetrics.population, 1) * 100)}%`).join('、')}`,
        `铁路等级 ${state.railLevel}/5；农地指数 ${fmt(state.agLand)}；政体 ${content.getLaw('polity', state.laws.polity)?.name ?? '—'}`
      ]
    });
  }
  const identityAfter = resolveIdentity(state, content);
  const identityChanges = diffIdentity(identityBefore, identityAfter);
  if (identityChanges.length) {
    addLog(state, `国号与官制变更：${identityChanges[0]}${identityChanges.length > 1 ? ` 等 ${identityChanges.length} 项` : ''}`, 'important', {
      title: '国号与官制变更',
      category: 'politics',
      details: identityChanges
    });
  }
  maybeGenerateReport(state, content, settled);
  void startQuarter;

  if (state.stability <= 12) {
    finishGame(state, content, 'orderCrisis');
  } else if (state.debt > endE.gdpNom * 2.5) {
    finishGame(state, content, 'fiscalCollapse');
  } else if (state.turn >= state.maxTurns) {
    finishGame(state, content);
  } else if (state.turn % 3 === 0) {
    triggerEvent(state, content, endMetrics);
  }
  return { ok: true };
}