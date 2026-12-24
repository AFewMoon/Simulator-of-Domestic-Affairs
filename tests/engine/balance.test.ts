import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import { advanceQuarter, createInitialState } from '../../src/engine/index';
import { CASES, runInitial, runScenario } from '../helpers/goldenScenarios';

const registry = createBaseRegistry();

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