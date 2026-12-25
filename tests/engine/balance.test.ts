import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import {
  advanceQuarter, createInitialState, commandResearchTech, commandDismissReport,
  diagnose, finishGame, selectSnapshot, techReqMet
} from '../../src/engine/index';
import { ALL_TECHS, CASES, normalizeScenarioPolicies, runInitial, runScenario } from '../helpers/goldenScenarios';

const registry = createBaseRegistry();
const BASE_BUDGET = {
  tax: 18, admin: 24, education: 8, research: 2, health: 2, welfare: 8,
  infrastructure: 8, agriInvestment: 4, industrialInvestment: 5, order: 2
};

/** 确定性预算探针：跳过事件与改革，自动研究可负担科技，用于比较预算项的边际效果。 */
function deterministicBudgetRun(overrides: Record<string, number> = {}) {
  const state = createInitialState(registry);
  Object.assign(state.policies, normalizeScenarioPolicies({ ...BASE_BUDGET, ...overrides }));
  for (let i = 0; i < 320; i++) {
    state.currentEvent = null;
    if (state.pendingReport) commandDismissReport(state);
    for (const id of ALL_TECHS) {
      if (state.techs.includes(id)) continue;
      const def = registry.getTech(id);
      if (def && techReqMet(state, def) && state.techPoints >= def.cost) {
        commandResearchTech(state, id, registry);
        break;
      }
    }
    advanceQuarter(state, registry);
  }
  if (!state.gameOver) finishGame(state, registry);
  const snapshot = selectSnapshot(state, registry);
  return { state, snapshot, metrics: snapshot.metrics };
}

test('v2.5 balance: political capital regeneration is a binding but playable pacing resource', () => {
  const initial = createInitialState(registry);
  initial.politicalCapital = 0;
  const res = advanceQuarter(initial, registry);
  assert.equal(res.ok, true);
  assert.ok(initial.politicalCapital >= 2.6 && initial.politicalCapital <= 3.4,
    `initial quarterly PC gain ${initial.politicalCapital}`);

  const mature = createInitialState(registry);
  mature.admin = 100;
  mature.education = 100;
  mature.stability = 100;
  mature.legitimacy = 100;
  mature.politicalCapital = 0;
  advanceQuarter(mature, registry);
  assert.ok(mature.politicalCapital >= 3.8 && mature.politicalCapital <= 4.8,
    `mature quarterly PC gain ${mature.politicalCapital}`);
  assert.ok(mature.politicalCapital >= initial.politicalCapital + 0.8);
});

test('v2.5 balance: living index is log-scaled and initial budget keeps a modest surplus', () => {
  const initial = runInitial() as Record<string, any>;
  const m = initial.metrics;
  assert.ok(m.living >= 99.9 && m.living <= 100.1, `initial living ${m.living}`);
  const netRatio = m.treasuryNet / Math.max(m.gdpNom, 1);
  assert.ok(netRatio >= 0.02 && netRatio <= 0.045, `initial treasuryNet/GDP ${netRatio}`);
  assert.ok(m.stateProfit > 0 && m.taxRevenue > 0);
});

test('v2.6 balance: all five ordinary endings are reachable with moderate growth', () => {
  const cooperative = runScenario(CASES.A) as Record<string, any>;
  assert.equal(cooperative.ending?.title, '协同现代化');
  assert.ok(cooperative.ending.annualGrowth >= 2.0 && cooperative.ending.annualGrowth <= 2.8,
    `balanced path growth ${cooperative.ending.annualGrowth}`);
  assert.ok(cooperative.metrics.living >= 150 && cooperative.metrics.living <= 220);
  assert.ok(cooperative.stability >= 60 && cooperative.metrics.gini <= 0.38);

  const divergence = runScenario(CASES.G) as Record<string, any>;
  assert.equal(divergence.ending?.title, '增长与分化');
  assert.ok(divergence.ending.annualGrowth <= 3.3, `max scenario growth ${divergence.ending.annualGrowth}`);

  const gradual = runScenario(CASES.noAction) as Record<string, any>;
  assert.equal(gradual.ending?.title, '渐进改良');
  assert.ok(gradual.ending.annualGrowth <= 1.2);
  assert.ok(gradual.metrics.living < 150);

  // 无选举新规则下，未改革且仅完成一半任期的渐进路径自然落在“未完成的腾飞”。
  const unfinished = runScenario({ policies: {}, reforms: [], techs: [], turns: 200 }) as Record<string, any>;
  assert.equal(unfinished.ending?.title, '未完成的腾飞');

  const stagnation = runScenario({
    policies: { tax: 45, education: 0, welfare: 0, infrastructure: 0, publicInvestment: 0, investmentAg: 50 },
    reforms: [], techs: [], turns: 320
  }) as Record<string, any>;
  assert.equal(stagnation.ending?.title, '停滞的任期');
  assert.ok(stagnation.ending.annualGrowth < 0.9);
});

test('v2.7 balance revision: budget items have readable marginal returns and public health no longer backfires', () => {
  const base = deterministicBudgetRun();
  const bm = base.metrics;
  assert.equal(base.state.ending?.title, '渐进改良');
  assert.ok(base.state.ending!.annualGrowth >= 0.8 && base.state.ending!.annualGrowth <= 1.1,
    `baseline growth ${base.state.ending!.annualGrowth}`);
  assert.ok(bm.living >= 110 && bm.living <= 120, `baseline living ${bm.living}`);
  assert.ok(base.state.stability >= 65 && base.state.stability <= 78, `baseline stability ${base.state.stability}`);

  // 卫生：基础覆盖后人口自然增长边际递减，更多预算转为生活质量与稳定收益。
  const health = deterministicBudgetRun({ health: 7 });
  assert.ok(health.metrics.living >= bm.living - 0.5, `health living ${health.metrics.living} vs ${bm.living}`);
  assert.ok(health.state.stability >= base.state.stability + 0.5, `health stability ${health.state.stability}`);
  assert.ok(health.metrics.gini <= bm.gini + 0.02, `health gini ${health.metrics.gini}`);

  // 教育：提升增长与科技节奏，但不会立刻扩大再分配。
  const education = deterministicBudgetRun({ education: 13 });
  assert.ok(education.metrics.living >= bm.living + 0.3, `education living ${education.metrics.living}`);
  assert.ok(education.state.ending!.annualGrowth >= base.state.ending!.annualGrowth + 0.04,
    `education growth ${education.state.ending!.annualGrowth}`);
  assert.ok(education.state.techs.length >= base.state.techs.length + 1, `education techs ${education.state.techs.length}`);

  // 基础设施与农业投资：改善增长与民生，但不能替代分配。
  const infrastructure = deterministicBudgetRun({ infrastructure: 13 });
  assert.ok(infrastructure.metrics.living >= bm.living + 2, `infrastructure living ${infrastructure.metrics.living}`);
  assert.ok(infrastructure.state.ending!.annualGrowth >= base.state.ending!.annualGrowth + 0.06,
    `infrastructure growth ${infrastructure.state.ending!.annualGrowth}`);
  const agri = deterministicBudgetRun({ agriInvestment: 9 });
  assert.ok(agri.metrics.living >= bm.living + 1, `agri living ${agri.metrics.living}`);

  // 福利：直接提升民生、压低基尼，而不是只买稳定。
  const welfare = deterministicBudgetRun({ welfare: 13 });
  assert.ok(welfare.metrics.living >= bm.living + 1, `welfare living ${welfare.metrics.living}`);
  assert.ok(welfare.metrics.gini <= bm.gini - 0.004, `welfare gini ${welfare.metrics.gini}`);
  assert.ok(welfare.state.stability >= base.state.stability + 0.3, `welfare stability ${welfare.state.stability}`);

  // 高税会拖累增长与民生，避免出现“税率越高越繁荣”。
  const highTax = deterministicBudgetRun({ tax: 40 });
  assert.ok(highTax.state.ending!.annualGrowth < base.state.ending!.annualGrowth - 0.1,
    `high tax growth ${highTax.state.ending!.annualGrowth}`);
  assert.ok(highTax.metrics.living < bm.living - 10, `high tax living ${highTax.metrics.living}`);
});

test('v2.7 balance revision: early-failure warnings surface before collapse and weak-state risks are explained', () => {
  const overspending = createInitialState(registry);
  Object.assign(overspending.policies, normalizeScenarioPolicies({
    tax: 30, admin: 20, education: 14, research: 8, health: 6, welfare: 16,
    infrastructure: 14, agriInvestment: 7, industrialInvestment: 14, order: 3
  }));
  let warned = false;
  for (let i = 0; i < 160 && !overspending.gameOver; i++) {
    overspending.currentEvent = null;
    if (overspending.pendingReport) commandDismissReport(overspending);
    advanceQuarter(overspending, registry);
    const snap = selectSnapshot(overspending, registry);
    const ratio = overspending.debt / Math.max(snap.economy.gdpNom, 1);
    if (!overspending.gameOver && ratio > 2.0) {
      const titles = diagnose(overspending, snap, registry).map((d) => d.title);
      assert.ok(titles.includes('濒临财政崩溃'), titles.join('、'));
      warned = true;
    }
  }
  assert.equal(warned, true, 'expected a 濒临财政崩溃 warning before the 250% failure line');
  assert.equal(overspending.gameOver, true);
  assert.equal(overspending.ending?.key, 'fiscalCollapse');
  assert.ok((overspending.ending?.years ?? 99) < 15);

  const fragile = createInitialState(registry);
  fragile.stability = 18;
  assert.ok(diagnose(fragile, selectSnapshot(fragile, registry), registry).some((d) => d.title === '秩序濒临崩溃'));

  const indebted = createInitialState(registry);
  const initialSnap = selectSnapshot(indebted, registry);
  indebted.debt = initialSnap.economy.gdpNom * 1.25;
  assert.ok(diagnose(indebted, selectSnapshot(indebted, registry), registry).some((d) => d.title === '债务危机加深'));

  const weak = createInitialState(registry);
  weak.admin = 18;
  assert.ok(diagnose(weak, selectSnapshot(weak, registry), registry).some((d) => d.title === '行政体系薄弱'));
});