import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import {
  advanceQuarter, commandResolveEvent, createInitialState, selectSnapshot, techPointGain, resolveRules, type GameState
} from '../../src/engine/index';

const registry = createBaseRegistry();
const fresh = (): GameState => createInitialState(registry);
const snap = (s: GameState) => selectSnapshot(s, registry);

test('budget model: tax sets the envelope, budget items are shares, and unallocated budget is kept', () => {
  assert.deepEqual(registry.policies.map((p) => p.key), [
    'tax', 'admin', 'education', 'research', 'health', 'welfare', 'infrastructure',
    'agriInvestment', 'industrialInvestment', 'order'
  ]);
  assert.equal(registry.getPolicy('tax')?.category, 'tax');
  assert.ok(registry.policies.filter((p) => p.key !== 'tax').every((p) => p.category === 'budget'));
  const s = fresh();
  const budgetSum = registry.policies.reduce((sum, p) => sum + (p.key === 'tax' ? 0 : s.policies[p.key]), 0);
  assert.ok(budgetSum <= 100 && budgetSum > 40, 'default budget shares leave a reserve');
  const e = snap(s).economy;
  assert.ok(Math.abs(e.totalBudget - (e.gdpNom * s.policies.tax / 100 + e.stateProfit)) < 1e-6);
  assert.ok(e.unallocatedBudget > 0, 'unallocated reserve exists');
  assert.ok(Math.abs(e.expenses - (e.spending.interest + e.spending.admin + e.spending.education + e.spending.research + e.spending.health + e.spending.welfare + e.spending.infrastructure + e.spending.agriInvestment + e.spending.industrialInvestment + e.spending.order)) < 1e-6);

  s.debt = 1000;
  const withDebt = snap(s).economy;
  assert.ok(Math.abs(withDebt.spending.interest - 15) < 1e-6, 'interest is debt × 1.5%');
  assert.ok(withDebt.totalBudget >= withDebt.expenses, 'budget allocations never exceed the envelope');

  // 过渡期或多目标合计超过 100% 时，按比例压缩，不突破总预算。
  for (const p of registry.policies) if (p.key !== 'tax') s.policies[p.key] = 30;
  const crowded = snap(s).economy;
  assert.ok(crowded.unallocatedBudget < 1e-6, 'over-subscribed budget leaves no reserve');
  assert.ok(crowded.expenses <= crowded.totalBudget + 1e-6, 'spending is capped at the budget envelope');
});

test('budget items are linked to distinct systems', () => {
  const base = snap(fresh()).economy;
  const withResearch = fresh(); withResearch.policies.research = 10;
  assert.ok(techPointGain(withResearch, resolveRules(withResearch, registry)) > techPointGain(fresh(), resolveRules(fresh(), registry)) + 0.5,
    'research budget raises tech point gain');

  const withAgri = fresh(); withAgri.policies.agriInvestment = 15;
  const withInd = fresh(); withInd.policies.industrialInvestment = 20;
  assert.ok(snap(withAgri).economy.publicA > base.publicA + 10, 'agri investment funds agricultural public capital');
  assert.ok(snap(withInd).economy.publicI > base.publicI + 10, 'industrial investment funds industrial public capital');

  const lowAdmin = fresh(); lowAdmin.policies.admin = 0;
  const highAdmin = fresh(); highAdmin.policies.admin = 40;
  assert.ok(snap(highAdmin).economy.collection > snap(lowAdmin).economy.collection, 'admin budget improves collection');

  const withHealth = fresh(); withHealth.policies.health = 12;
  assert.ok(snap(withHealth).economy.adminFundingPct >= 0);
  // 高教育预算加速教育存量；高科研预算加速科技积累。
  const eduA = fresh(); eduA.policies.education = 0;
  const eduB = fresh(); eduB.policies.education = 20;
  const indA = fresh(); indA.policies.industrialInvestment = 0;
  const indB = fresh(); indB.policies.industrialInvestment = 25;
  for (let i = 0; i < 4; i++) {
    for (const st of [eduA, eduB, indA, indB]) {
      if (st.currentEvent) commandResolveEvent(st, 0, registry);
      if (st.pendingReport) st.pendingReport = null;
      advanceQuarter(st, registry);
    }
  }
  assert.ok(eduB.education > eduA.education, 'education budget grows education stock');
  assert.ok(indB.sectors.industry.capital > indA.sectors.industry.capital, 'industrial investment grows industrial capital');
});

test('public order stabilizes but over-funding erodes support; welfare raises incomes', () => {
  const base = fresh();
  const highWelfare = fresh(); highWelfare.policies.welfare = 20;
  assert.ok(snap(highWelfare).economy.incomes.workers > snap(base).economy.incomes.workers, 'welfare transfers raise worker incomes');
  const orderA = fresh(); orderA.policies.order = 0;
  const orderB = fresh(); orderB.policies.order = 10;
  const orderTooHigh = fresh(); orderTooHigh.policies.order = 15;
  for (let i = 0; i < 8; i++) {
    for (const st of [orderA, orderB, orderTooHigh]) {
      if (st.currentEvent) commandResolveEvent(st, 0, registry);
      if (st.pendingReport) st.pendingReport = null;
      advanceQuarter(st, registry);
    }
  }
  assert.ok(orderB.stability > orderA.stability, 'public order budget raises stability');
  assert.ok(orderTooHigh.stability < orderB.stability, 'excessive public order spending becomes counterproductive');
});