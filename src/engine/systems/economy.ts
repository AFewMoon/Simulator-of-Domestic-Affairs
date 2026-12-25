import type { ContentRegistry } from '../../content/schema';
import type {
  EconomyDetail,
  GameState,
  GroupMetric,
  MetricsSnapshot,
  RuleSnapshot
} from '../types';
import { clamp } from '../../shared/format';
import { getCoreSectorIds } from '../sectorUtils';
import {
  distributionFor, effectiveWageShare, getActiveRelation, getCapacities, relationFit
} from './production';

/** 预览生产关系时覆盖现行部门关系，避免写入 GameState。 */
export interface EconomyRelationOverride {
  agriculture?: string;
  industry?: string;
}

/** 百万元 / 万人 = 100 元/人；用于把总量口径换算成人均元/年。 */
export const PER_CAPITA_FACTOR = 100;

/** 按人口加权的收入基尼系数（0=绝对平均，1=绝对不均）。 */
export function weightedGini(groups: GameState['groups'], incomes: Record<string, number>): number {
  const arr = Object.keys(groups)
    .map((k) => ({ pop: Math.max(groups[k].pop, 0), income: Math.max(incomes[k], 0) }))
    .filter((x) => x.pop > 0)
    .sort((a, b) => a.income - b.income);
  const pop = arr.reduce((a, x) => a + x.pop, 0);
  const sum = arr.reduce((a, x) => a + x.pop * x.income, 0);
  if (!pop || !sum) return 0;
  let weighted = 0;
  arr.forEach((x) => {
    arr.forEach((y) => {
      weighted += x.pop * y.pop * Math.abs(x.income - y.income);
    });
  });
  return clamp(weighted / (2 * pop * sum), 0, 1);
}

/** 个体对数民生指数：以开局实际收入为 100，收入翻倍约 +38 点。 */
export function livingIndexFor(real: number, baseline: number): number {
  const ratio = Math.max(real / Math.max(baseline || real || 1, 0.001), 0.2);
  return 100 + 55 * Math.log(ratio);
}

/**
 * 民生指数：按人口加权的对数实际收入指数（开局 = 100）。
 * 采用对数刻度，收入翻倍约 +38 点，避免长任期里数值膨胀到上千后失去意义。
 */
function weightedLiving(groups: GameState['groups'], realIncome: Record<string, number>): number {
  let totalPop = 0;
  let index = 0;
  Object.keys(groups).forEach((k) => {
    const base = groups[k].baselineReal || realIncome[k] || 1;
    totalPop += groups[k].pop;
    index += groups[k].pop * livingIndexFor(realIncome[k], base);
  });
  return totalPop > 0 ? index / totalPop : 100;
}

export function computeEconomy(
  state: GameState,
  content: ContentRegistry,
  rules: RuleSnapshot,
  refGdp: number = state.reference?.capacityGdp ?? 2100,
  relationOverride?: EconomyRelationOverride
): EconomyDetail {
  const { agId, indId } = getCoreSectorIds(content);
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const ar = getActiveRelation(state, agId, content, relationOverride?.agriculture);
  const ir = getActiveRelation(state, indId, content, relationOverride?.industry);
  const fitA = relationFit(state, agId, ar.id, content);
  const fitI = relationFit(state, indId, ir.id, content);
  const caps = getCapacities(state, content, refGdp);
  const g = state.groups;
  const groupDefs = content.groupMap;
  const rail = clamp(state.railLevel ?? 0, 0, 5);
  const agLand = clamp(state.agLand ?? 100, 60, 180);
  // 公共卫生提高健康质量与生活水平；超过基础覆盖（3% 预算）后质量收益进一步增强，人口扩张的边际效应递减。
  const healthShare = Math.max(0, state.policies.health ?? 0);
  const healthLivingFactor = 1 + healthShare * 0.0075 + Math.max(0, healthShare - 3) * 0.0075;

  const agLaborPool = (g.farmLaborers?.pop ?? 0) + (g.peasants?.pop ?? 0) * 0.75;
  const laborA = Math.min(agLaborPool, caps[agId]);
  const laborI = Math.min(g.workers?.pop ?? 0, caps[indId]);
  const laborP = Math.min(g.intellectuals?.pop ?? 0, caps.intellectuals);
  const infraFactor = 0.75 + (state.infrastructure + rail * 5) / 120;
  const stockTarget = 20;

  const effA = Math.min(0.75, rules.tech.effA);
  const effI = Math.min(0.75, rules.tech.effI);
  const maintA = Math.min(0.5, rules.tech.maintA);
  const maintI = Math.min(0.5, rules.tech.maintI);

  const agPotential =
    1380 * (0.72 + ag.tech / 60) * Math.pow(Math.max(ag.capital, 0) / 120, 0.30) *
    Math.pow(Math.max(laborA, 0) / 3300, 0.55) * Math.pow(agLand / 100, 0.20) *
    infraFactor * fitA.value * (1 + effA);
  const indPotential =
    560 * (0.72 + ind.tech / 60) * Math.pow(Math.max(ind.capital, 0) / 80, 0.36) *
    Math.pow(Math.max(laborI, 0) / 820, 0.52) * (1 + rail * 0.025) *
    infraFactor * fitI.value * (1 + effI);
  const serviceOutput =
    260 * (0.70 + state.education / 120) * Math.pow(Math.max(laborP, 0) / 200, 0.55) *
    (0.85 + state.admin / 190) * (1 + rail * 0.03 * 0.4);
  const serviceKnowledge = serviceOutput * 0.56;
  const servicePetty = serviceOutput * 0.44;

  const popTotal = Object.values(g).reduce((a, x) => a + x.pop, 0) || 1;
  const rates = state.policies;
  const budgetWeights: Record<string, number> = {};
  let budgetWeightTotal = 0;
  for (const def of content.policies) {
    if (def.key === 'tax') continue;
    const value = Math.max(0, Number(rates[def.key]) || 0);
    budgetWeights[def.key] = value;
    budgetWeightTotal += value;
  }
  const budgetAllocScale = budgetWeightTotal > 100 ? 100 / budgetWeightTotal : 1;
  const distA = distributionFor(ar, agId, content, rules);
  const distI = distributionFor(ir, indId, content, rules);
  const wageShareA = effectiveWageShare(state, agId, ar.id, content, rules);
  const wageShareI = effectiveWageShare(state, indId, ir.id, content, rules);
  const cpi = Math.max(0.3, ag.price * 0.52 + ind.price * 0.33 + 0.15);

  function evaluate(agOutput: number, indOutput: number): EconomyDetail {
    const agRevenue = agOutput * ag.price;
    const indRevenue = indOutput * ind.price;
    const gdpNom = agRevenue + indRevenue + serviceOutput;
    const maintACost = ag.capital * 0.10 * ind.price * (1 - maintA);
    const maintICost = ind.capital * 0.10 * ind.price * (1 - maintI);
    const netRevenueA = Math.max(0, agRevenue - maintACost);
    const netRevenueI = Math.max(0, indRevenue - maintICost);
    const wageA = netRevenueA * wageShareA;
    const wageI = netRevenueI * wageShareI;
    const profitA = netRevenueA - wageA;
    const profitI = netRevenueI - wageI;
    // 留存收入中按生产关系投资倾向转化为私人投资，其余留存沉淀为现金/储蓄。
    const privateA = netRevenueA * (distA.retained ?? 0) * Math.min(1, ar.investment * 2.0);
    const privateI = netRevenueI * (distI.retained ?? 0) * Math.min(1, ir.investment * 2.0);

    const incomes: Record<string, number> = {};
    Object.keys(g).forEach((k) => { incomes[k] = 0; });
    Object.keys(g).forEach((k) => {
      if (k === 'farmLaborers' || k === 'peasants' || k === 'landlords' || k === 'capitalists') {
        incomes[k] += netRevenueA * (distA[k] ?? 0);
      }
      if (k === 'workers' || k === 'pettyBourgeois' || k === 'capitalists' || k === 'intellectuals') {
        incomes[k] += netRevenueI * (distI[k] ?? 0);
      }
    });
    let stateProfit = netRevenueA * (distA.state ?? 0) + netRevenueI * (distI.state ?? 0);
    incomes.intellectuals += serviceKnowledge;
    incomes.pettyBourgeois += servicePetty;

    // 土地赎买年金：年额按季支付 1/4，由自耕农/雇农收入转给原地主；仅小农/合作社等非地主经营时有效。
    let landAnnuityPaid = 0;
    if ((ar.owner === 'peasants' || ar.owner === 'state') && (state.landAnnuity || 0) > 0) {
      const payerKeys = ['peasants', 'farmLaborers'];
      const due = Math.min(
        state.landAnnuity / 4,
        payerKeys.reduce((s, k) => s + Math.max(0, incomes[k] ?? 0), 0) * 0.4
      );
      if (due > 0) {
        const peasantPay = Math.min(Math.max(0, incomes.peasants ?? 0), due * 0.7);
        const laborerPay = Math.min(Math.max(0, incomes.farmLaborers ?? 0), due - peasantPay);
        landAnnuityPaid = peasantPay + laborerPay;
        incomes.peasants -= peasantPay;
        incomes.farmLaborers -= laborerPay;
        incomes.landlords = (incomes.landlords ?? 0) + landAnnuityPaid;
      }
    }

    stateProfit = Math.max(0, stateProfit);
    // 总预算 = 名义 GDP × 税率 + 国营上缴（税率决定预算规模）；实际入库受征收效率约束，
    // 两者差额体现为财政盈余或赤字。付息是法定优先项，其余按有效占比分配。
    const totalBudget = gdpNom * rates.tax / 100 + stateProfit;
    const interest = state.debt * 0.015;
    const discretionaryBudget = Math.max(0, totalBudget - interest);
    const alloc = (key: string): number => discretionaryBudget * (budgetWeights[key] ?? 0) * budgetAllocScale / 100;
    const spending = {
      admin: alloc('admin'),
      education: alloc('education'),
      research: alloc('research'),
      health: alloc('health'),
      welfare: alloc('welfare'),
      infrastructure: alloc('infrastructure'),
      agriInvestment: alloc('agriInvestment'),
      industrialInvestment: alloc('industrialInvestment'),
      order: alloc('order'),
      interest
    };
    const allocatedBudget = spending.admin + spending.education + spending.research + spending.health +
      spending.welfare + spending.infrastructure + spending.agriInvestment + spending.industrialInvestment + spending.order;
    const unallocatedBudget = Math.max(0, discretionaryBudget - allocatedBudget);
    const adminFundingPct = (spending.admin / Math.max(rules.admin.costMult, 0.2)) / Math.max(gdpNom, 0.01) * 100;
    const collection = clamp(
      0.70 + state.admin / 220 + adminFundingPct * 0.025 + rules.tax.collectionMod + rules.tech.collection,
      0.45,
      1.25
    ) * rules.tax.collectionMul;
    Object.keys(g).forEach((k) => { incomes[k] += spending.welfare * g[k].pop / popTotal; });

    const taxPaid: Record<string, number> = {};
    const wealthTaxPaid: Record<string, number> = {};
    const luxuryTaxPaid: Record<string, number> = {};
    const disposable: Record<string, number> = {};
    const perCap: Record<string, number> = {};
    let taxRevenue = 0;
    let wealthTaxRevenue = 0;
    let luxuryTaxRevenue = 0;
    Object.keys(g).forEach((k) => {
      const mult = rules.tax.groupMult[k] ?? 1;
      taxPaid[k] = Math.max(0, incomes[k]) * rates.tax / 100 * mult * collection;
      // 财产与遗产税按财富存量年征 3%，按季预缴并受同一征收效率约束，收入进入国库。
      wealthTaxPaid[k] = (k === 'capitalists' || k === 'landlords')
        ? Math.max(0, g[k].wealth) * rules.tax.wealthTax * 0.25 * collection
        : 0;
      const luxuryProp = groupDefs[k]?.consumption?.luxury ?? 0;
      luxuryTaxPaid[k] = rules.tax.luxuryRate > 0
        ? Math.max(0, incomes[k]) * luxuryProp * rules.tax.luxuryRate * collection
        : 0;
      taxRevenue += taxPaid[k] + luxuryTaxPaid[k];
      wealthTaxRevenue += wealthTaxPaid[k];
      luxuryTaxRevenue += luxuryTaxPaid[k];
      disposable[k] = incomes[k] - taxPaid[k] - luxuryTaxPaid[k];
      perCap[k] = disposable[k] * PER_CAPITA_FACTOR / Math.max(g[k].pop, 0.1);
    });
    taxRevenue += wealthTaxRevenue;

    const publicA = spending.agriInvestment;
    const publicI = spending.industrialInvestment;
    const totalDisposable = Object.values(disposable).reduce((a, b) => a + b, 0);
    const preAccessReal: Record<string, number> = {};
    Object.keys(g).forEach((k) => { preAccessReal[k] = Math.max(perCap[k], 0) / cpi * healthLivingFactor; });
    const livingEst = weightedLiving(g, preAccessReal);
    // 粮食需求：人口 × 0.20 × 收入改善系数（百万单位，大体与粮价 1.0 时农业产出可比）。
    const foodDemand = popTotal * clamp(0.20 * (0.75 + 0.25 * livingEst / 100), 0.12, 0.38);
    let householdGoods = 0;
    Object.keys(g).forEach((k) => {
      const goodsProp = groupDefs[k]?.consumption?.goods ?? 0.2;
      householdGoods += Math.max(0, disposable[k]) * goodsProp / Math.max(ind.price, 0.25);
    });
    const maintenanceGoods =
      ag.capital * 0.10 * (1 - maintA) + ind.capital * 0.10 * (1 - maintI);
    const exports = indPotential * 0.045 * (1 + rules.trade.exportBoost) * (1 + rail * 0.03);
    const investmentGoods =
      (privateA + privateI + spending.agriInvestment + spending.industrialInvestment +
        spending.infrastructure * 0.55) / Math.max(ind.price, 0.25);
    const goodsDemand = householdGoods + maintenanceGoods + investmentGoods + exports;
    const expenses = Object.values(spending).reduce((a, b) => a + b, 0);
    return {
      agOutput, indOutput, agRevenue, indRevenue, gdp: agOutput + indOutput + serviceOutput, gdpNom,
      wageA, wageI, profitA, profitI, privateA, privateI, publicA, publicI,
      totalBudget, unallocatedBudget, adminFundingPct, stateProfit,
      netRevenueA, netRevenueI, distributionA: distA, distributionI: distI,
      incomes, taxPaid, wealthTaxPaid, wealthTaxRevenue, luxuryTaxPaid, luxuryTaxRevenue, taxRevenue,
      disposable, perCap, spending, collection,
      expenses, treasuryNet: taxRevenue + stateProfit - expenses, foodDemand, goodsDemand, householdGoods,
      maintenanceGoods, investmentGoods, exports, livingEst,
      serviceOutput, serviceKnowledge, servicePetty, agPotential, indPotential, agUtil: 0, indUtil: 0, fitA, fitI,
      laborA, laborI, laborP, caps, realIncome: {}, foodAccess: 0, goodsAccess: 0, investmentRealization: 0,
      living: 0, cpi, unemployment: {}, gini: 0, pfa: fitA.pf, pfi: fitI.pf, stockTarget, landAnnuityPaid
    };
  }

  // 需求决定实际产量：预期需求 + 库存缺口；需求不足时开工率下降，不无限堆积库存。
  let agOutput = agPotential;
  let indOutput = indPotential;
  let ev = evaluate(agOutput, indOutput);
  for (let i = 0; i < 8; i++) {
    const targetAg = clamp(ev.foodDemand + (stockTarget - ag.stock) * 0.30, agPotential * 0.35, agPotential);
    const targetInd = clamp(ev.goodsDemand + (stockTarget - ind.stock) * 0.30, indPotential * 0.35, indPotential);
    agOutput += (targetAg - agOutput) * 0.72;
    indOutput += (targetInd - indOutput) * 0.72;
    ev = evaluate(agOutput, indOutput);
  }
  const foodAccess = clamp((ev.agOutput + ag.stock) / Math.max(ev.foodDemand, 0.1), 0, 1);
  const goodsAccess = clamp((ev.indOutput + ind.stock) / Math.max(ev.goodsDemand, 0.1), 0, 1);
  const access = Math.min(foodAccess, goodsAccess);
  const realIncome: Record<string, number> = {};
  Object.keys(g).forEach((k) => {
    realIncome[k] = Math.max(0, ev.perCap[k] / Math.max(cpi, 0.2)) * (0.65 + 0.35 * access) * healthLivingFactor;
  });
  const living = weightedLiving(g, realIncome);
  const investmentRealization = clamp((ev.indOutput + ind.stock) / Math.max(ev.goodsDemand, 0.1), 0, 1);
  const unemployment: Record<string, number> = {};
  Object.keys(g).forEach((k) => {
    if (k === 'farmLaborers') unemployment[k] = clamp(1 - caps[agId] / Math.max(agLaborPool, 0.1), 0, 1);
    else if (k === 'peasants') unemployment[k] = 0.06;
    else if (k === 'workers') unemployment[k] = clamp(1 - caps[indId] / Math.max(g.workers.pop, 0.1), 0, 1);
    else if (k === 'intellectuals') unemployment[k] = clamp(1 - caps.intellectuals / Math.max(g.intellectuals.pop, 0.1), 0, 1);
    else if (k === 'pettyBourgeois') unemployment[k] = 0.05;
    else unemployment[k] = 0;
  });

  return Object.assign({}, ev, {
    serviceOutput, serviceKnowledge, servicePetty, agPotential, indPotential,
    agUtil: agOutput / Math.max(agPotential, 0.01),
    indUtil: indOutput / Math.max(indPotential, 0.01),
    fitA, fitI, laborA, laborI, laborP, caps, realIncome, foodAccess, goodsAccess, investmentRealization,
    living, cpi, unemployment, gini: weightedGini(g, realIncome), pfa: fitA.pf, pfi: fitI.pf, stockTarget
  });
}

/** 各群体实际税收贡献（所得税 + 财产与遗产税 + 奢侈税），供君主专制权力分配与解释器复用。 */
export function taxContributions(
  e: Pick<EconomyDetail, 'taxPaid' | 'wealthTaxPaid' | 'luxuryTaxPaid'>
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of Object.keys(e.taxPaid ?? {})) {
    out[k] = Math.max(0, (e.taxPaid[k] ?? 0) + (e.wealthTaxPaid?.[k] ?? 0) + (e.luxuryTaxPaid?.[k] ?? 0));
  }
  return out;
}

export function makeMetrics(
  state: GameState,
  e: EconomyDetail,
  prev: { gdp: number; living: number; stability: number } | null,
  content: ContentRegistry,
  rules: RuleSnapshot,
  powers: Record<string, number>
): MetricsSnapshot {
  const groupMetrics: Record<string, GroupMetric> = {};
  Object.keys(state.groups).forEach((k) => {
    groupMetrics[k] = {
      real: e.realIncome[k],
      index: livingIndexFor(e.realIncome[k], state.groups[k].baselineReal || e.realIncome[k]),
      nominal: e.perCap[k],
      tax: e.taxPaid[k] + (e.wealthTaxPaid[k] || 0) + (e.luxuryTaxPaid[k] || 0),
      income: e.incomes[k],
      unemployment: e.unemployment[k]
    };
  });
  const population = Object.values(state.groups).reduce((s, g) => s + g.pop, 0);
  return {
    gdp: e.gdp,
    gdpNom: e.gdpNom,
    gdpGrowth: prev ? (e.gdp / prev.gdp - 1) * 100 : 0,
    population,
    exports: e.exports,
    living: e.living,
    livingDelta: prev ? e.living - prev.living : 0,
    stability: state.stability,
    stabilityDelta: prev ? state.stability - prev.stability : 0,
    legitimacy: state.legitimacy,
    treasury: state.treasury,
    debt: state.debt,
    foodAccess: e.foodAccess,
    goodsAccess: e.goodsAccess,
    foodSupply: e.agOutput,
    foodDemand: e.foodDemand,
    goodsSupply: e.indOutput,
    goodsDemand: e.goodsDemand,
    pfa: e.pfa,
    pfi: e.pfi,
    pfAvg: (e.pfa + e.pfi) / 2,
    fitA: e.fitA,
    fitI: e.fitI,
    gini: e.gini,
    powers,
    groups: groupMetrics,
    economy: e
  };
}

export function historyPoint(state: GameState, metrics: MetricsSnapshot): GameState['history'][number] {
  return {
    turn: state.turn,
    year: state.year,
    quarter: state.quarter,
    gdp: metrics.gdp,
    living: metrics.living,
    stability: state.stability,
    pf: metrics.pfAvg,
    techPoints: state.techPoints || 0,
    debt: state.debt,
    population: metrics.population,
    exports: metrics.exports
  };
}