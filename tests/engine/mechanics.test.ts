import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import {
  canUseTool, commandAdvanceTurn, commandChoosePromise, commandDismissReport, commandResearchTech, commandResolveEvent,
  commandSetPolicy, commandSetPolicyLock, commandSettle, commandStartReform, commandUseTool, completeReform, computeEconomy,
  createInitialState, effectiveWageShare, evaluateCondition, explainMetric, finishGame, maybeGenerateReport, recalculateSnapshot, reformCost,
  reformPassChance, reformRoll, REFORM_PASS_CHANCE_MAX, REFORM_PASS_CHANCE_MIN,
  REFORM_SUPPORT_FLOOR, reformSupportFloor, resolveIdentity, diffIdentity, resolveRules, selectSnapshot, supportFor, techPointGain, toolCost, type GameState
} from '../../src/engine/index';
import { describeEventChoice } from '../../src/content/format';
import type { ContentRegistry } from '../../src/content/schema';
import { startReformWithRoll } from '../helpers/reformAttempt';

const registry: ContentRegistry = createBaseRegistry();
const fresh = (over: Partial<GameState> = {}): GameState => Object.assign(createInitialState(registry), over);
const recalc = (s: GameState) => recalculateSnapshot(s, registry);
const tp = (s: GameState): number => techPointGain(s, resolveRules(s, registry));
const pendingTarget = (s: GameState): string | undefined => s.pendingReform?.target;

test('laws: 9 groups / 40 options, metadata and requirements', () => {
  assert.equal(registry.lawGroups.length, 9);
  for (const group of registry.lawGroups) {
    for (const law of group.options) {
      assert.ok(law.name && law.desc && law.effect && law.prefs, `law metadata ${group.id}.${law.id}`);
      for (const g of registry.groups) assert.equal(typeof law.prefs[g.id], 'number', `law prefs ${group.id}.${law.id}/${g.id}`);
    }
  }
  assert.equal(registry.counts.laws, 40);
  for (const group of registry.lawGroups) {
    const stages = group.options.map((o) => o.stage ?? 0);
    assert.ok(stages.every((s) => Number.isInteger(s) && s > 0), `stages positive ${group.id}`);
    assert.ok(stages.every((s, i) => i === 0 || s > stages[i - 1]), `stages ascending ${group.id}: ${stages.join(',')}`);
  }

  const s = fresh({ politicalCapital: 100, admin: 10, education: 10 });
  assert.equal(commandStartReform(s, 'law', 'education', 'open', registry).reason, 'requirement_unmet');
  assert.equal(s.pendingReform, null);
  assert.equal(commandStartReform(s, 'law', 'labor', 'factory', registry).reason, 'requirement_unmet');
  assert.equal(startReformWithRoll(s, 'law', 'polity', 'parliamentary', registry).ok, true);
  assert.equal(pendingTarget(s), 'parliamentary');

  for (const group of registry.lawGroups) {
    for (const law of group.options) {
      const st = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 80 });
      const current = st.laws[group.id] === law.id;
      const res = current
        ? commandStartReform(st, 'law', group.id, law.id, registry)
        : startReformWithRoll(st, 'law', group.id, law.id, registry);
      if (current) {
        assert.equal(res.ok, false);
        assert.equal(res.reason, 'same_as_current');
        assert.equal(st.pendingReform, null);
      } else {
        const support = supportFor(st, 'law', group.id, law.id, registry, resolveRules(st, registry));
        if (support < REFORM_SUPPORT_FLOOR) {
          assert.equal(res.ok, false, `blocked by support floor ${group.id}.${law.id}`);
          assert.equal(res.reason, 'support_too_low');
        } else {
          assert.equal(res.ok, true, `startReform ${group.id}.${law.id}`);
          assert.equal(st.pendingReform?.key, group.id);
          assert.equal(st.pendingReform?.target, law.id);
        }
      }
    }
  }
});

test('every law option changes rules or baseline observables', () => {
  for (const group of registry.lawGroups) {
    const observed: string[] = [];
    for (const law of group.options) {
      if (law.id === group.defaultOption) continue;
      const s = fresh({ admin: 60, education: 60, politicalCapital: 80 });
      const base = recalc(s);
      const before = JSON.stringify({
        gdp: base.economy.gdp, pfa: base.economy.pfa, ag: base.economy.agPotential,
        tax: base.economy.taxRevenue, adminCost: base.economy.spending.admin,
        stability: s.stability, org: s.groups.workers.organization, tp: tp(s), powers: base.metrics.powers,
        rules: base.rules
      });
      s.laws[group.id] = law.id;
      const after = recalc(s);
      const now = JSON.stringify({
        gdp: after.economy.gdp, pfa: after.economy.pfa, ag: after.economy.agPotential,
        tax: after.economy.taxRevenue, adminCost: after.economy.spending.admin,
        stability: s.stability, org: s.groups.workers.organization, tp: tp(s), powers: after.metrics.powers,
        rules: after.rules
      });
      if (before !== now) observed.push(law.id);
    }
    assert.equal(observed.length, group.options.length - 1, `law group every non-default option observable ${group.id}: ${observed.join(',')}`);
  }
});

test('laws: concrete mechanism chains including polity, proportional tax and prohibit', () => {
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.labor = 'ban'; const m1 = recalc(s1).metrics;
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.labor = 'bargaining'; const m2 = recalc(s2).metrics;
    assert.ok(m2.groups.workers.income > m1.groups.workers.income, 'bargaining raises working-class income');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.education = 'charity';
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.education = 'compulsory';
    for (let i = 0; i < 8; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.education > s1.education, 'compulsory education grows faster');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.research = 'guild'; s1.policies.education = 5;
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.research = 'openScience'; s2.policies.education = 5;
    for (let i = 0; i < 8; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.sectors.industry.tech > s1.sectors.industry.tech, 'open science grows tech faster');
    assert.ok(tp(s2) > tp(s1), 'open science yields more tech points');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.admin = 'patronage'; const m1 = recalc(s1);
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.admin = 'civil'; const m2 = recalc(s2);
    assert.ok(m2.economy.spending.admin < m1.economy.spending.admin, 'civil service lowers admin cost');
    for (let i = 0; i < 8; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.admin > s1.admin, 'civil service grows administrative capacity faster');
    assert.ok(recalc(s2).economy.taxRevenue > recalc(s1).economy.taxRevenue, 'higher admin capacity raises collection');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.welfare = 'parish';
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.welfare = 'universal';
    s1.policies.welfare = 5; s2.policies.welfare = 5;
    for (let i = 0; i < 6; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.groups.workers.approval > s1.groups.workers.approval, 'universal welfare raises approval');
    assert.ok(s2.stability > s1.stability, 'universal welfare raises stability');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.expression = 'prohibit';
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.expression = 'free';
    s1.policies.education = 5; s2.policies.education = 5;
    for (let i = 0; i < 6; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.groups.workers.radicalism < s1.groups.workers.radicalism, 'free expression lowers radicalism');
    assert.ok(s2.groups.workers.organization > s1.groups.workers.organization, 'free expression raises organization');
    const r1 = recalc(s1).rules.expression;
    assert.ok(r1.orgGrowthMod < 0 && r1.radicalMod > 0, 'prohibit suppresses organization and accumulates radicalism');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.polity = 'monarchyAbs'; const m1 = recalc(s1).metrics;
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.polity = 'parliamentary'; const m2 = recalc(s2).metrics;
    assert.ok(m2.powers.landlords > m1.powers.landlords && m2.powers.capitalists < m1.powers.capitalists, 'polity reweights the income top-two power shares');
    const s3 = fresh({ admin: 60, education: 60 }); s3.laws.polity = 'dictatorship'; const r3 = recalc(s3).rules;
    const s4 = fresh({ admin: 60, education: 60 }); s4.laws.polity = 'council'; const r4 = recalc(s4).rules;
    const support = 50;
    assert.ok(reformCost(support, r3) < reformCost(support, r4), 'dictatorship cheaper reform than council');
    assert.ok(r3.regime.repression > r4.regime.repression && r3.regime.legitimacyMult < r4.regime.legitimacyMult, 'regime profiles differ');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.laws.tax = 'poll';
    const s2 = fresh({ admin: 60, education: 60 }); s2.laws.tax = 'property';
    const w1 = s1.groups.capitalists.wealth;
    const w2 = s2.groups.capitalists.wealth;
    for (let i = 0; i < 8; i++) {
      if (s1.currentEvent) commandResolveEvent(s1, 0, registry);
      if (s2.currentEvent) commandResolveEvent(s2, 0, registry);
      commandAdvanceTurn(s1, registry);
      commandAdvanceTurn(s2, registry);
    }
    assert.ok(s2.groups.capitalists.wealth - w2 < s1.groups.capitalists.wealth - w1, 'property tax slows capitalist wealth accumulation');
    const s3 = fresh({ admin: 10, education: 60 }); s3.laws.tax = 'property'; const e3 = recalc(s3).economy;
    const s4 = fresh({ admin: 60, education: 60 }); s4.laws.tax = 'property'; const e4 = recalc(s4).economy;
    assert.ok(e3.taxRevenue < e4.taxRevenue, 'property tax collection penalty when admin low');
    const s5 = fresh({ admin: 60, education: 60 }); s5.laws.tax = 'proportional';
    assert.equal(recalc(s5).rules.tax.collectionMod, 0.12, 'proportional tax improves collection');
    assert.equal(registry.getLaw('tax', 'consumption'), undefined, 'indirect consumption tax replaced by proportional tax');
  }
});

test('technology tree: 24 nodes, prerequisites, costs, effects and maintenance', () => {
  assert.equal(registry.techs.length, 24);
  assert.equal(registry.techs.reduce((s, t) => s + t.cost, 0), 3120);
  assert.ok(registry.techs.every((t) => t.tier >= 1 && t.tier <= 8), 'three branches eight tiers');
  {
    const s = fresh({ techPoints: 10 });
    assert.equal(commandResearchTech(s, 'seed', registry).reason, 'insufficient_tech_points');
    s.techPoints = 100;
    assert.equal(commandResearchTech(s, 'fertilizer', registry).reason, 'prerequisite_unmet');
    const agTechBefore = s.sectors.agriculture.tech;
    assert.equal(commandResearchTech(s, 'seed', registry).ok, true);
    assert.ok(s.techs.includes('seed') && s.techPoints === 70, 'TP deducted and tech stored');
    assert.equal(s.sectors.agriculture.tech, agTechBefore + 2, 'seed grants +2 agricultural tech');
    assert.equal(resolveRules(s, registry).tech.effA, 0.04, 'seed gives +4% agricultural efficiency');
    assert.equal(commandResearchTech(s, 'fertilizer', registry).ok, true);
    assert.equal(commandResearchTech(s, 'seed', registry).reason, 'already_researched');
  }
  {
    const s = fresh({ techPoints: 10000, admin: 60, education: 60 });
    for (const t of [...registry.techs].sort((a, b) => a.tier - b.tier || a.cost - b.cost)) {
      const res = commandResearchTech(s, t.id, registry);
      assert.equal(res.ok, true, 'research ' + t.id + ' ' + res.reason);
    }
    const rules = resolveRules(s, registry);
    assert.equal(s.techs.length, 24);
    assert.ok(Math.abs(rules.tech.effA - 0.75) < 1e-9, 'effA sum=' + rules.tech.effA);
    assert.ok(Math.abs(rules.tech.effI - 0.86) < 1e-9, 'effI sum=' + rules.tech.effI);
    assert.ok(Math.abs(rules.tech.maintA - 0.16) < 1e-9 && Math.abs(rules.tech.maintI - 0.21) < 1e-9, 'maint sums');
    assert.ok(Math.abs(rules.tech.tpRate - 4.2) < 1e-9, 'tpRate sum=' + rules.tech.tpRate);
    assert.equal(s.techPoints, 10000 - 3120, 'total tech cost 3120');
    assert.ok(s.railLevel >= 0 && s.agLand >= 100 && s.education > 30, 'onResearch resource effects applied');
    const snap = selectSnapshot(s, registry);
    assert.ok(Number.isFinite(snap.economy.gdp) && Number.isFinite(snap.economy.agPotential) && Number.isFinite(snap.economy.indPotential), 'metrics finite with all techs');
  }
  {
    const control = fresh({ admin: 60, education: 60 }); control.techs = []; recalc(control);
    const withChem = fresh({ admin: 60, education: 60 }); withChem.techs = ['chem']; recalc(withChem);
    const eb = selectSnapshot(control, registry).economy;
    const ec = selectSnapshot(withChem, registry).economy;
    assert.ok(ec.indPotential > eb.indPotential, 'chem raises industrial potential');
    assert.ok(ec.maintenanceGoods < eb.maintenanceGoods, 'chem reduces maintenance goods demand');
    const base = fresh({ admin: 60, education: 60 }); recalc(base);
    const wtp = fresh({ admin: 60, education: 60 }); wtp.techs = ['publicEdu', 'lab', 'academy', 'extension', 'electric']; recalc(wtp);
    assert.ok(tp(wtp) > tp(base) + 0.15, 'tpRate nodes raise tech point gain');
  }
});

test('events: all 27 events resolve cleanly with consistent descriptive text', () => {
  assert.equal(registry.events.length, 27);
  for (const ev of registry.events) {
    assert.ok(ev.choices.length >= 2, 'event at least 2 choices ' + ev.id);
    for (const choice of ev.choices) {
      assert.ok(describeEventChoice(choice, registry).length > 0, `event choice description ${ev.id}.${choice.id}`);
    }
    for (let idx = 0; idx < ev.choices.length; idx++) {
      const s = fresh({ education: 50, admin: 60, techPoints: 40, treasury: 200, politicalCapital: 60 });
      s.currentEvent = ev.id;
      const res = commandResolveEvent(s, idx, registry);
      assert.equal(res.ok, true, `event resolved ${ev.id}#${idx}`);
      assert.equal(s.currentEvent, null);
      const m = selectSnapshot(s, registry).metrics;
      assert.ok(Number.isFinite(m.gdp) && Number.isFinite(s.stability) && Number.isFinite(s.techPoints), `event outcome finite ${ev.id}#${idx}`);
    }
  }
  {
    const s = fresh();
    const seq: string[] = [];
    for (let i = 0; i < 320; i++) {
      if (s.currentEvent) { seq.push(s.currentEvent); commandResolveEvent(s, 0, registry); }
      if (s.pendingReport) commandDismissReport(s);
      if (s.gameOver) break;
      commandAdvanceTurn(s, registry);
    }
    if (s.currentEvent) seq.push(s.currentEvent);
    let consecutive = 0;
    for (let i = 1; i < seq.length; i++) if (seq[i] === seq[i - 1]) consecutive++;
    assert.equal(consecutive, 0, 'events never consecutive');
    assert.ok(seq.length >= 15, 'events trigger across 320 turns, got ' + seq.length);
    assert.ok(new Set(seq).size >= 8, 'event variety, got ' + new Set(seq).size + ' types');
  }
  {
    const evById = (id: string) => registry.events.find((e) => e.id === id)!;
    const cond = (s: GameState, id: string) => evaluateCondition(evById(id).condition, { state: s, content: registry, metrics: selectSnapshot(s, registry).metrics });
    const sf = fresh({ turn: 10 });
    if (evById('factory')) {
      assert.equal(cond(sf, 'factory'), true, 'factory event available under workshop relation');
      sf.sectors.industry.relation = 'corporate';
      assert.equal(cond(sf, 'factory'), false, 'factory event suppressed once corporate relation is active');
    }
    const ss = fresh({ turn: 30, admin: 60 }); ss.groups.workers.organization = 50;
    if (evById('strike')) {
      assert.equal(cond(ss, 'strike'), true, 'strike event available with high worker organization');
      ss.laws.labor = 'factory';
      assert.equal(cond(ss, 'strike'), false, 'strike event suppressed under factory law');
    }
    const sp = fresh({ turn: 40, techs: ['seed', 'standard', 'publicEdu', 'fertilizer', 'steam'] });
    assert.equal(cond(sp, 'patent'), true, 'patent event available with enough techs');
    const sp2 = fresh({ turn: 40, techs: ['seed'] });
    assert.equal(cond(sp2, 'patent'), false, 'patent event requires 5 techs');
  }
});

test('policy chains: property tax, luxury tax, land annuity, AgriCorp and quarterly accounting', () => {
  {
    const s = fresh({ admin: 60, education: 60 }); s.laws.tax = 'property';
    const e = recalc(s).economy;
    const ep = recalc(fresh({ admin: 60, education: 60 })).economy;
    const wealthTaxSum = Object.values(e.wealthTaxPaid).reduce((a, b) => a + b, 0);
    assert.ok(e.wealthTaxRevenue > 0, 'property tax yields wealth-tax revenue');
    assert.ok(Math.abs(wealthTaxSum - e.wealthTaxRevenue) < 1e-9, 'wealth-tax revenue aggregation');
    assert.ok(e.taxRevenue > ep.taxRevenue, 'property tax revenue exceeds poll tax at high admin');
    const snap = selectSnapshot(s, registry);
    assert.ok(Math.abs(snap.metrics.economy.taxRevenue - e.taxRevenue) < 1e-9, 'metrics tax revenue includes wealth tax');
  }
  {
    const s1 = fresh({ admin: 60, education: 60 }); s1.sectors.agriculture.relation = 'smallholder'; s1.landAnnuity = 0;
    const s2 = fresh({ admin: 60, education: 60 }); s2.sectors.agriculture.relation = 'smallholder'; s2.landAnnuity = 3.2;
    const e1 = selectSnapshot(s1, registry).economy;
    const e2 = selectSnapshot(s2, registry).economy;
    const d = e2.incomes.landlords - e1.incomes.landlords;
    assert.ok(Math.abs(d - 0.8) < 0.03, 'land annuity is annual amount paid quarterly, got ' + d);
    const s3 = fresh({ admin: 60, education: 60 }); s3.sectors.agriculture.relation = 'smallholder'; s3.landAnnuity = 3.2;
    s3.pendingReform = { kind: 'relation', key: 'agriculture', target: 'estate', support: 60, cost: 12, name: '地主租佃庄园', remaining: 0, duration: 3 };
    completeReform(s3, registry);
    assert.ok(s3.sectors.agriculture.relation === 'estate' && s3.landAnnuity === 0, 'returning to estate cancels land annuity');
  }
  {
    const corp = fresh({ admin: 60, education: 60 }); corp.sectors.agriculture.relation = 'agriCorp'; recalc(corp);
    const estate = fresh({ admin: 60, education: 60 }); estate.sectors.agriculture.relation = 'estate'; recalc(estate);
    const ec = selectSnapshot(corp, registry).economy;
    const ee = selectSnapshot(estate, registry).economy;
    assert.ok(ec.distributionA.capitalists > 0, 'AgriCorp pays capitalists');
    assert.ok(ec.distributionA.retained > ee.distributionA.retained, 'AgriCorp retains more for investment');
    assert.ok(ec.privateA > ee.privateA, 'AgriCorp private investment higher');
    const coop = fresh({ admin: 60, education: 60 }); coop.sectors.agriculture.relation = 'coop'; recalc(coop);
    const ecp = selectSnapshot(coop, registry).economy;
    assert.ok(ecp.distributionA.peasants > 0 && ecp.distributionA.retained > 0, 'cooperative distributes to peasants and retained');
  }
});

test('policy toolbox: six tools, costs, cooldown, target group and special limits', () => {
  const tools = registry.tools.map((t) => t.id);
  assert.deepEqual(tools, ['luxuryTax', 'agitate', 'exportPromo', 'factoryJobs', 'reclaim', 'railway']);
  {
    const s = fresh(); const before = selectSnapshot(s, registry).economy;
    assert.equal(canUseTool(s, 'luxuryTax', registry).ok, true);
    const res = commandUseTool(s, 'luxuryTax', undefined, registry);
    assert.equal(res.ok, true);
    assert.equal(s.toolCooldowns.luxuryTax, 4);
    const checkCd = canUseTool(s, 'luxuryTax', registry);
    assert.equal(checkCd.ok, false);
    if (!checkCd.ok) assert.equal(checkCd.reason, 'cooldown');
    const after = selectSnapshot(s, registry).economy;
    assert.ok(after.luxuryTaxRevenue > before.luxuryTaxRevenue, 'luxury tax tool raises luxury tax revenue');
    assert.ok(s.politicalCapital < 45 && s.treasury < 180, 'tool consumes political capital and treasury');
    assert.ok(s.logs[0].category === 'tool' && s.logs[0].details.length > 0, 'tool logged in detail');
    assert.equal(s.toolHistory.at(-1)?.toolId, 'luxuryTax');
  }
  {
    const s = fresh();
    assert.equal(commandUseTool(s, 'agitate', undefined, registry).reason, 'invalid_target');
    assert.equal(commandUseTool(s, 'agitate', 'nobody', registry).reason, 'invalid_target');
    const before = s.groups.workers.approval;
    const res = commandUseTool(s, 'agitate', 'workers', registry);
    assert.equal(res.ok, true);
    assert.ok(s.groups.workers.approval > before + 5, 'agitate raises target approval');
    assert.ok(s.groups.workers.organization > 25.5, 'agitate raises target organization');
    assert.equal(s.toolHistory.at(-1)?.targetGroup, 'workers');
  }
  {
    const s = fresh();
    const before = selectSnapshot(s, registry).economy.exports;
    assert.equal(commandUseTool(s, 'exportPromo', undefined, registry).ok, true);
    assert.ok(selectSnapshot(s, registry).economy.exports > before * 1.5, 'export promotion raises export demand');
    assert.ok(selectSnapshot(s, registry).rules.trade.exportBoost >= 0.8, 'export boost active');
  }
  {
    const s = fresh();
    assert.equal(commandUseTool(s, 'factoryJobs', undefined, registry).ok, true);
    assert.ok(selectSnapshot(s, registry).rules.labor.migrationBoost > 0.9, 'factory jobs raises migration boost');
  }
  {
    const low = fresh({ admin: 10 });
    assert.equal(commandUseTool(low, 'reclaim', undefined, registry).reason, 'requirement_unmet');
    assert.equal(commandUseTool(low, 'railway', undefined, registry).reason, 'requirement_unmet');
    const s = fresh({ admin: 45 });
    const landBefore = s.agLand;
    assert.equal(commandUseTool(s, 'reclaim', undefined, registry).ok, true);
    assert.equal(s.agLand, landBefore + 4, 'reclaim raises agLand by 4');
    assert.equal(commandUseTool(s, 'reclaim', undefined, registry).reason, 'cooldown');
    assert.equal(commandUseTool(s, 'railway', undefined, registry).ok, true);
    assert.equal(s.railLevel, 1, 'railway raises railLevel by 1');
    s.toolCooldowns.railway = 0; s.railLevel = 5;
    assert.equal(commandUseTool(s, 'railway', undefined, registry).reason, 'tool_unavailable');
    assert.equal(toolCost(12, selectSnapshot(s, registry).rules) > 0, true);
  }
  {
    const s = fresh(); s.currentEvent = 'seed';
    assert.equal(commandUseTool(s, 'exportPromo', undefined, registry).reason, 'pending_event');
    const poor = fresh({ politicalCapital: 0 });
    assert.equal(commandUseTool(poor, 'exportPromo', undefined, registry).reason, 'insufficient_capital');
    const broke = fresh({ treasury: 0 });
    assert.equal(commandUseTool(broke, 'exportPromo', undefined, registry).reason, 'insufficient_treasury');
  }
});

test('fiscal policy changes: deduct capital and take effect immediately', () => {
  const s = fresh({ politicalCapital: 80 });
  const pc0 = s.politicalCapital;
  const budgetBefore = computeEconomy(s, registry, resolveRules(s, registry)).totalBudget;
  assert.equal(commandSetPolicy(s, 'tax', 25, registry).ok, true);
  assert.equal(s.policies.tax, 25, 'effective rate changes immediately');
  assert.ok(s.politicalCapital < pc0, 'political capital deducted on submission');
  assert.equal('policyTargets' in s, false, 'no target field');
  assert.equal('policyPlans' in s, false, 'no pending plan field');
  assert.ok(s.logs.some((l) => l.title.includes('预算调整') && l.text.includes('立即生效')), 'adjustment logged');
  const budgetAfter = computeEconomy(s, registry, resolveRules(s, registry)).totalBudget;
  assert.ok(budgetAfter > budgetBefore, 'new tax rate feeds economy immediately');

  const pc1 = s.politicalCapital;
  assert.equal(commandSetPolicy(s, 'tax', 25, registry).reason, 'same_as_target');
  assert.equal(s.politicalCapital, pc1, 'same-value submission costs nothing');
  assert.equal(commandSetPolicy(s, 'education', Number.NaN, registry).ok, false);
  assert.equal(commandSetPolicy(s, 'unknown', 1, registry).ok, false);

  assert.equal(commandSetPolicyLock(s, 'tax', true, registry).ok, true);
  assert.equal(s.policyLocks.tax, true);
  assert.equal(commandSetPolicy(s, 'tax', 20, registry).reason, 'policy_locked');
  assert.equal(s.policies.tax, 25, 'locked policy unchanged');
  assert.equal(commandSetPolicyLock(s, 'tax', false, registry).ok, true);
  const pc2 = s.politicalCapital;
  assert.equal(commandSetPolicy(s, 'tax', 20, registry).ok, true);
  assert.equal(s.policies.tax, 20);
  assert.ok(s.politicalCapital < pc2);
});

test('fiscal policy changes: budget cap, tax exclusion and insufficient capital', () => {
  const s = fresh({ politicalCapital: 80 });
  s.policies = {
    ...s.policies,
    admin: 41, education: 25, research: 5, health: 5, welfare: 5, infrastructure: 5,
    agriInvestment: 4, industrialInvestment: 4, order: 2
  };
  assert.equal(commandSetPolicy(s, 'education', 30, registry).reason, 'budget_exceeded');
  assert.equal(s.policies.education, 25, 'over-budget adjustment is not applied');
  assert.equal(s.politicalCapital, 80, 'rejected adjustment costs no capital');
  assert.equal(commandSetPolicy(s, 'tax', 30, registry).ok, true, 'tax rate does not consume the 100% budget cap');
  assert.equal(s.policies.tax, 30);

  const poor = fresh({ politicalCapital: 0 });
  const eduBefore = poor.policies.education;
  assert.equal(commandSetPolicy(poor, 'education', 12, registry).reason, 'insufficient_capital');
  assert.equal(poor.policies.education, eduBefore);
});

test('reforms, cooldowns, wage share and quarter-end snapshot consistency', () => {
  {
    const s = fresh({ politicalCapital: 100, admin: 10, education: 10 });
    assert.equal(commandStartReform(s, 'relation', 'industry', 'stateInd', registry).reason, 'requirement_unmet');
    assert.equal(s.pendingReform, null);
    const s2 = fresh({ politicalCapital: 100, admin: 100, education: 100 });
    assert.equal(startReformWithRoll(s2, 'relation', 'industry', 'stateInd', registry).ok, true);
    assert.equal(s2.pendingReform?.target, 'stateInd');
    const s3 = fresh({ politicalCapital: 100, admin: 100, education: 100 });
    assert.equal(startReformWithRoll(s3, 'relation', 'agriculture', 'agriCorp', registry).ok, true);
    assert.equal(s3.pendingReform?.target, 'agriCorp');
    const s4 = fresh({ politicalCapital: 100, admin: 100, education: 100 });
    assert.equal(commandStartReform(s4, 'relation', 'agriculture', 'estate', registry).reason, 'same_as_current');
    assert.equal(s4.pendingReform, null);
  }
  {
    const s = fresh({ politicalCapital: 100, admin: 100, education: 100 });
    assert.equal(startReformWithRoll(s, 'law', 'education', 'public', registry).ok, true);
    assert.equal(commandStartReform(s, 'law', 'admin', 'exam', registry).reason, 'pending_reform');
    s.pendingReform!.remaining = 0;
    completeReform(s, registry);
    assert.equal(s.lawCooldowns.education, 8, 'law group cooldown 8 quarters');
    assert.equal(commandStartReform(s, 'law', 'education', 'compulsory', registry).reason, 'cooldown');
    assert.equal(startReformWithRoll(s, 'law', 'admin', 'exam', registry).ok, true, 'other law group not blocked by group cooldown');
  }
  {
    const s = fresh({ politicalCapital: 100, admin: 100, education: 100 });
    assert.equal(startReformWithRoll(s, 'relation', 'agriculture', 'smallholder', registry).ok, true);
    s.pendingReform!.remaining = 0;
    completeReform(s, registry);
    assert.equal(s.relationCooldowns.agriculture, 16, 'relation cooldown 16 quarters');
    assert.equal(commandStartReform(s, 'relation', 'agriculture', 'agriCorp', registry).reason, 'cooldown');
    assert.equal(startReformWithRoll(s, 'relation', 'industry', 'corporate', registry).ok, true, 'other sector available');
  }
  {
    const s = fresh();
    const rules = resolveRules(s, registry);
    const ban = fresh({ admin: 60, education: 60 }); ban.laws.labor = 'ban'; ban.sectors.industry.relation = 'corporate';
    const bar = fresh({ admin: 60, education: 60 }); bar.laws.labor = 'bargaining'; bar.sectors.industry.relation = 'corporate';
    const shareBan = effectiveWageShare(ban, 'industry', 'corporate', registry, resolveRules(ban, registry));
    const shareBar = effectiveWageShare(bar, 'industry', 'corporate', registry, resolveRules(bar, registry));
    assert.ok(shareBar > shareBan + 0.05, 'bargaining raises industrial effective wage share');
    assert.ok(shareBan > 0 && shareBan < 1);
    const supportA = supportFor(s, 'law', 'polity', 'constitutional', registry, rules);
    const supportB = supportFor(s, 'law', 'polity', 'parliamentary', registry, rules);
    assert.ok(Number.isFinite(supportA) && Number.isFinite(supportB));
  }
  {
    const s = fresh();
    assert.equal(commandAdvanceTurn(s, registry).ok, true);
    const snap = selectSnapshot(s, registry);
    const e = computeEconomy(s, registry, snap.rules, s.reference?.capacityGdp ?? 100);
    assert.ok(Math.abs(snap.metrics.gdp - e.gdp) < 1e-6, 'quarter-end metrics gdp matches snapshot economy');
    assert.ok(Math.abs(snap.metrics.economy.taxRevenue - e.taxRevenue) < 1e-6, 'quarter-end metrics tax matches snapshot economy');
    assert.ok(Number.isFinite(snap.metrics.gdpNom) && Math.abs(snap.metrics.gdpNom - e.gdpNom) < 1e-6, 'nominal gdp in metrics');
    assert.equal(snap.metrics.population > 6480, true, 'population grows');
    assert.ok(snap.metrics.exports > 0 && Number.isFinite(snap.metrics.exports));
    assert.ok(s.logs.length >= 5, 'multi-entry quarterly log, got ' + s.logs.length);
    const economyLog = s.logs.find((l) => l.category === 'economy');
    assert.ok(economyLog && economyLog.details.length >= 5 && economyLog.data?.gdp !== undefined, 'structured detailed economy log');
    assert.ok(s.logs.some((l) => l.category === 'society' && l.details.length >= 7), 'per-group society log details');
  }
});

test('reform support floor: low weighted support blocks non-polity reforms, polity group is exempt', () => {
  assert.equal(REFORM_SUPPORT_FLOOR, 25);
  assert.equal(reformSupportFloor('law', 'polity'), 0);
  assert.equal(reformSupportFloor('law', 'labor'), 25);
  assert.equal(reformSupportFloor('relation', 'industry'), 25);

  const mk = (over: Partial<GameState> = {}): GameState =>
    fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70, ...over });

  // 政体影响支持力度：君主专制下禁止结社支持高于君主立宪。
  const monarchy = mk();
  const supportMonarchy = supportFor(monarchy, 'law', 'labor', 'ban', registry, resolveRules(monarchy, registry));
  assert.ok(supportMonarchy >= REFORM_SUPPORT_FLOOR, `monarchy ban support ${supportMonarchy}`);
  assert.equal(startReformWithRoll(monarchy, 'law', 'labor', 'ban', registry).ok, true);

  const constitutional = mk();
  constitutional.laws.polity = 'constitutional';
  const supportConst = supportFor(constitutional, 'law', 'labor', 'ban', registry, resolveRules(constitutional, registry));
  assert.ok(supportConst < supportMonarchy, `constitutional ban support ${supportConst} < monarchy ${supportMonarchy}`);

  // 选举制度影响门槛：普选制下禁止结社低于 25%，不扣资本、不改稳定。
  const universalBan = mk();
  universalBan.laws.polity = 'constitutional';
  universalBan.laws.election = 'universal';
  const supportUniversalBan = supportFor(universalBan, 'law', 'labor', 'ban', registry, resolveRules(universalBan, registry));
  assert.ok(supportUniversalBan < REFORM_SUPPORT_FLOOR, `universal ban support ${supportUniversalBan}`);
  const pcBefore = universalBan.politicalCapital;
  const stabBefore = universalBan.stability;
  const blocked = commandStartReform(universalBan, 'law', 'labor', 'ban', registry);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'support_too_low');
  assert.equal(universalBan.pendingReform, null);
  assert.equal(universalBan.politicalCapital, pcBefore, 'no capital charged when below floor');
  assert.equal(universalBan.stability, stabBefore, 'no stability loss when below floor');

  // 选举制度影响：同一改革在地产选举制可启动，在普选制下低于门槛。
  const landed = mk(); landed.laws.polity = 'constitutional'; landed.laws.election = 'landed';
  const universal = mk(); universal.laws.polity = 'constitutional'; universal.laws.election = 'universal';
  const supportLanded = supportFor(landed, 'law', 'labor', 'ban', registry, resolveRules(landed, registry));
  const supportUniversal = supportFor(universal, 'law', 'labor', 'ban', registry, resolveRules(universal, registry));
  assert.ok(supportLanded >= REFORM_SUPPORT_FLOOR && supportUniversal < REFORM_SUPPORT_FLOOR, `landed ${supportLanded}, universal ${supportUniversal}`);
  assert.equal(startReformWithRoll(landed, 'law', 'labor', 'ban', registry).ok, true);
  assert.equal(commandStartReform(universal, 'law', 'labor', 'ban', registry).reason, 'support_too_low');

  // 政体组豁免：低支持的独裁专制改革仍可启动。
  const toDict = mk();
  toDict.laws.polity = 'constitutional';
  const dictSupport = supportFor(toDict, 'law', 'polity', 'dictatorship', registry, resolveRules(toDict, registry));
  assert.ok(dictSupport < REFORM_SUPPORT_FLOOR, `dictatorship support ${dictSupport}`);
  assert.equal(startReformWithRoll(toDict, 'law', 'polity', 'dictatorship', registry).ok, true);

  // 生产关系同样受门槛约束：地主占绝对权力时，工人合作社无法启动。
  const elite = mk();
  elite.laws.polity = 'constitutional';
  elite.laws.election = 'landed';
  elite.groups.landlords.pop = 1_000_000;
  elite.groups.landlords.wealth = 1_000_000_000;
  const coopSupport = supportFor(elite, 'relation', 'industry', 'coopInd', registry, resolveRules(elite, registry));
  assert.ok(coopSupport < REFORM_SUPPORT_FLOOR, `coopInd support under elite capture ${coopSupport}`);
  assert.equal(commandStartReform(elite, 'relation', 'industry', 'coopInd', registry).reason, 'support_too_low');
});

test('reform pass chance is monotonic and clamped; reformRoll is deterministic and stays in [0,1)', () => {
  assert.equal(REFORM_PASS_CHANCE_MIN, 0.1);
  assert.equal(REFORM_PASS_CHANCE_MAX, 0.9);
  assert.equal(reformPassChance(0), 0.1);
  assert.equal(reformPassChance(5), 0.1);
  assert.ok(Math.abs(reformPassChance(25) - 0.25) < 1e-9);
  assert.ok(Math.abs(reformPassChance(50) - 0.5) < 1e-9);
  assert.ok(Math.abs(reformPassChance(75) - 0.75) < 1e-9);
  assert.equal(reformPassChance(90), 0.9);
  assert.equal(reformPassChance(100), 0.9);
  assert.ok(reformPassChance(25) < reformPassChance(50) && reformPassChance(50) < reformPassChance(75), 'probability rises with support');

  const roll = reformRoll(20261224, 0, 'law', 'labor', 'ban');
  assert.equal(roll, reformRoll(20261224, 0, 'law', 'labor', 'ban'), 'same inputs are deterministic');
  assert.ok(roll >= 0 && roll < 1, `roll ${roll} in [0,1)`);
  assert.notEqual(roll, reformRoll(20261224, 1, 'law', 'labor', 'ban'), 'turn changes roll');
  assert.notEqual(roll, reformRoll(20261224, 0, 'law', 'labor', 'factory'), 'target changes roll');
  assert.notEqual(roll, reformRoll(20261224, 0, 'relation', 'labor', 'ban'), 'kind changes roll');
  assert.notEqual(roll, reformRoll(20261225, 0, 'law', 'labor', 'ban'), 'seed changes roll');
  for (let turn = 0; turn < 20; turn++) {
    const r = reformRoll(20261224, turn, 'law', 'labor', 'ban');
    assert.ok(r >= 0 && r < 1, `roll turn ${turn} in range`);
  }
});

test('reform rejection spends full capital, preserves stability and pending, sets 2-quarter cooldown, then allows retry', () => {
  const s = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
  const rules = resolveRules(s, registry);
  const support = supportFor(s, 'law', 'education', 'public', registry, rules);
  const cost = reformCost(support, rules);
  const seedBefore = s.seed;
  const stabilityBefore = s.stability;
  const logsBefore = s.logs.length;

  const rejected = startReformWithRoll(s, 'law', 'education', 'public', registry, 'fail');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'reform_rejected');
  assert.equal(s.seed, seedBefore, 'roll must not advance event seed');
  assert.equal(s.politicalCapital, 100 - cost, 'full political capital is spent before the roll');
  assert.equal(s.stability, stabilityBefore, 'failure does not reduce stability');
  assert.equal(s.pendingReform, null, 'failure does not start a pending reform');
  assert.equal(s.lawCooldowns.education, 2, 'failed group enters 2-quarter cooldown');
  assert.equal(s.logs.length, logsBefore + 1, 'failure writes a log entry');
  const failLog = s.logs.find((l) => l.title.includes('改革未获通过'));
  assert.ok(failLog, 'rejection log exists');
  assert.equal(failLog!.category, 'reform');
  assert.match(failLog!.text, /通过概率/);
  assert.match(failLog!.text, /政治资本/);
  assert.match(failLog!.details.join(' '), /失败不退/);
  assert.match(failLog!.details.join(' '), /冷却 2 季/);

  const capitalAfterReject = s.politicalCapital;
  const cooldownAttempt = commandStartReform(s, 'law', 'education', 'public', registry);
  assert.equal(cooldownAttempt.ok, false);
  assert.equal(cooldownAttempt.reason, 'cooldown');
  assert.equal(s.politicalCapital, capitalAfterReject, 'cooldown rejection charges nothing');

  for (let i = 0; i < 2; i++) {
    if (s.currentEvent) commandResolveEvent(s, 0, registry);
    assert.equal(commandAdvanceTurn(s, registry).ok, true);
  }
  assert.equal(s.lawCooldowns.education ?? 0, 0, 'cooldown expires after 2 quarters');
  if (s.currentEvent) commandResolveEvent(s, 0, registry);
  const retry = startReformWithRoll(s, 'law', 'education', 'public', registry, 'pass');
  assert.equal(retry.ok, true, 'retry allowed after cooldown');
  assert.equal(pendingTarget(s), 'public');
});

test('reform pass path: low-support pass still costs stability and logs chance; floor and polity rules hold', () => {
  const s = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
  const rules = resolveRules(s, registry);
  const support = supportFor(s, 'law', 'labor', 'bargaining', registry, rules);
  const cost = reformCost(support, rules);
  const seedBefore = s.seed;
  const stabilityBefore = s.stability;
  const passed = startReformWithRoll(s, 'law', 'labor', 'bargaining', registry, 'pass');
  assert.equal(passed.ok, true);
  assert.equal(s.seed, seedBefore, 'pass also does not advance event seed');
  assert.equal(s.politicalCapital, 100 - cost);
  assert.ok(support < 45 && support >= REFORM_SUPPORT_FLOOR, `low-support but eligible bargaining ${support}`);
  assert.ok(s.stability < stabilityBefore, 'low-support passing reform still costs stability');
  assert.equal(s.pendingReform?.target, 'bargaining');
  assert.ok(Math.abs((s.pendingReform?.support ?? 0) - support) < 1e-9);
  const startLog = s.logs.find((l) => l.title.includes('启动改革'));
  assert.ok(startLog);
  assert.match(startLog!.text, /通过概率/);
  assert.match(startLog!.details.join(' '), /表决通过/);

  // 支持率门槛先于掷值：低于 25% 不扣资本、不冷却、不写日志。
  const blocked = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
  blocked.laws.polity = 'constitutional';
  blocked.laws.election = 'universal';
  const blockedSupport = supportFor(blocked, 'law', 'labor', 'ban', registry, resolveRules(blocked, registry));
  assert.ok(blockedSupport < REFORM_SUPPORT_FLOOR);
  const pcBefore = blocked.politicalCapital;
  const logsBefore = blocked.logs.length;
  const seedBeforeBlocked = blocked.seed;
  const low = commandStartReform(blocked, 'law', 'labor', 'ban', registry);
  assert.equal(low.reason, 'support_too_low');
  assert.equal(blocked.politicalCapital, pcBefore);
  assert.equal(blocked.lawCooldowns.labor ?? 0, 0);
  assert.equal(blocked.logs.length, logsBefore);
  assert.equal(blocked.seed, seedBeforeBlocked);

  // 政体组豁免 25% 门槛，但仍参与通过概率判定：失败同样扣全额资本并冷却 2 季。
  const polity = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
  polity.laws.polity = 'constitutional';
  const polityRules = resolveRules(polity, registry);
  const politySupport = supportFor(polity, 'law', 'polity', 'dictatorship', registry, polityRules);
  assert.ok(politySupport < REFORM_SUPPORT_FLOOR, `polity support ${politySupport} below 25% but exempt`);
  const polityCost = reformCost(politySupport, polityRules);
  const polityStability = polity.stability;
  const politySeed = polity.seed;
  const polityRejected = startReformWithRoll(polity, 'law', 'polity', 'dictatorship', registry, 'fail');
  assert.equal(polityRejected.ok, false);
  assert.equal(polityRejected.reason, 'reform_rejected');
  assert.equal(polity.politicalCapital, 100 - polityCost);
  assert.equal(polity.stability, polityStability);
  assert.equal(polity.pendingReform, null);
  assert.equal(polity.lawCooldowns.polity, 2);
  assert.equal(polity.seed, politySeed);
});

test('value explanations: every key family returns formula, terms and current value', () => {
  const s = fresh({ politicalCapital: 90, admin: 55, education: 55, treasury: 300 });
  const snap = selectSnapshot(s, registry);
  const keys = [
    'kpi:gdp', 'kpi:living', 'kpi:treasury', 'kpi:stability', 'kpi:politicalCapital', 'kpi:techPoints',
    'prod:agPotential', 'prod:indPotential', 'prod:agOutput', 'prod:indOutput', 'prod:service', 'prod:laborA', 'prod:laborI',
    'prod:pfA', 'prod:pfI', 'prod:fitA', 'prod:fitI', 'prod:agRel', 'prod:indRel', 'prod:agriLand', 'prod:railLevel',
    'market:food', 'market:goods', 'market:cpi', 'fin:taxRevenue', 'fin:stateProfit', 'fin:expenses', 'fin:treasuryNet',
    'fin:debt', 'fin:collection', 'tech:effA', 'tech:effI',
    ...registry.groups.flatMap((g) => ['income', 'tax', 'real', 'index', 'approval', 'radicalism', 'organization', 'power', 'wealth', 'unemployment', 'pop'].map((m) => `group:${g.id}:${m}`)),
    ...registry.policies.map((p) => `policy:${p.key}`),
    ...registry.tools.map((t) => `tool:${t.id}`),
    ...registry.lawGroups.slice(0, 3).map((g) => `law:${g.id}:support:${g.options[g.options.length - 1].id}`),
    'relation:agriculture:support:agriCorp', 'relation:industry:support:corporate'
  ];
  for (const key of keys) {
    const ex = explainMetric(key, s, snap, registry);
    assert.ok(ex.title && ex.formula && ex.value, `explain ${key}`);
    assert.ok(ex.terms.length > 0, `explain terms ${key}`);
  }
  const ex = explainMetric('kpi:gdp', s, snap, registry);
  assert.ok(ex.terms.some((t) => t.label.includes('农业')));
  const unknown = explainMetric('nope', s, snap, registry);
  assert.ok(unknown.formula.length > 0);
});

test('endings, early settlement and 80-year tenure', () => {
  {
    const s = fresh();
    for (let i = 0; i < 320; i++) {
      if (s.currentEvent) commandResolveEvent(s, 0, registry);
      if (s.pendingReport) commandDismissReport(s);
      if (s.gameOver) break;
      commandAdvanceTurn(s, registry);
    }
    if (!s.gameOver) finishGame(s, registry);
    assert.ok(s.ending && s.ending.kind === 'full' && s.ending.years === 80, 'baseline full ending 80 years');
    assert.ok(['增长与分化', '渐进改良', '未完成的腾飞'].includes(s.ending!.title), 'baseline ending title=' + s.ending!.title);
    assert.ok(Number.isFinite(s.ending!.score) && s.ending!.score > 0 && s.ending!.score < 160, 'baseline score=' + s.ending!.score);
  }
  {
    const s = fresh();
    for (let i = 0; i < 4; i++) { if (s.currentEvent) commandResolveEvent(s, 0, registry); commandAdvanceTurn(s, registry); }
    assert.equal(commandSettle(s, registry).ok, true);
    assert.ok(s.ending!.kind === 'early' && s.ending!.years === 1 && s.ending!.endedEarly, 'early settle metadata');
    assert.ok(s.ending!.score < 80, 'early settle score discounted, got ' + s.ending!.score);
  }
  {
    const s = fresh();
    let guard = 0;
    while (!s.gameOver && guard < 400) {
      if (s.currentEvent) commandResolveEvent(s, 0, registry);
      if (s.pendingReport) commandDismissReport(s);
      commandAdvanceTurn(s, registry);
      guard++;
    }
    assert.ok(s.gameOver && s.ending!.kind === 'full' && s.turn === 320, 'auto finish at turn 320');
  }
});

test('v6 governance reports: every 4 years, pending gate, archive cap, group voices and baseline deltas', () => {
  const s = fresh();
  assert.equal(s.schemaVersion, 7);
  assert.equal(s.reports.length, 0);
  assert.ok(s.reportBaseline && s.reportBaseline.population > 6000, 'initial report baseline exists');
  for (let i = 0; i < 16; i++) {
    if (s.currentEvent) commandResolveEvent(s, 0, registry);
    assert.equal(commandAdvanceTurn(s, registry).ok, true);
  }
  assert.equal(s.turn, 16);
  assert.ok(s.pendingReport, 'report generated at turn 16');
  assert.equal(s.reports.length, 1);
  const r1 = s.reports[0];
  assert.equal(r1.year, 1854);
  assert.equal(r1.groups.length, 7);
  assert.equal(r1.groups.every((g) => g.sentiment.length > 5 && g.expectation.length > 5 && g.mood), true);
  assert.equal(r1.metrics.population > 6000, true);
  assert.ok(r1.highlights.length >= 5);
  assert.ok(r1.prevMetrics.gdp > 0);
  assert.equal(commandAdvanceTurn(s, registry).reason, 'pending_report');
  assert.equal(commandChoosePromise(s, 'not-a-promise', registry).ok, false);
  assert.equal(commandDismissReport(s).ok, true);
  assert.equal(s.pendingReport, null);
  assert.equal(commandDismissReport(s).ok, false);

  let guard = 0;
  while (s.turn < 320 && !s.gameOver && guard++ < 400) {
    if (s.currentEvent) commandResolveEvent(s, 0, registry);
    if (s.pendingReport) commandDismissReport(s);
    const res = commandAdvanceTurn(s, registry);
    if (!res.ok) break;
  }
  assert.equal(s.reports.length, 20, '20 reports over 80 years');
  assert.equal(s.reports[s.reports.length - 1].year, 1930);
  assert.ok(s.reports.every((r) => r.groups.length === 7 && r.highlights.length >= 5));
});

test('v6 policy promises: fulfilled rewards and broken penalties apply only at next report', () => {
  const reach16 = (): GameState => {
    const s = fresh();
    for (let i = 0; i < 16; i++) {
      if (s.currentEvent) commandResolveEvent(s, 0, registry);
      commandAdvanceTurn(s, registry);
    }
    assert.ok(s.pendingReport);
    return s;
  };
  // 兑现：教育指数目标
  {
    const s = reach16();
    assert.equal(s.pendingReport!.promiseOutcome, undefined);
    assert.equal(commandChoosePromise(s, 'educationDrive', registry).ok, true);
    assert.ok(s.activePromise && s.activePromise.promiseId === 'educationDrive' && s.activePromise.dueTurn === 32);
    assert.equal(commandChoosePromise(s, 'orderShield', registry).ok, false, 'one active promise at a time');
    commandDismissReport(s);
    s.politicalCapital = 40;
    for (let i = 0; i < 15; i++) {
      if (s.currentEvent) commandResolveEvent(s, 0, registry);
      if (s.pendingReport) commandDismissReport(s);
      assert.equal(commandAdvanceTurn(s, registry).ok, true);
    }
    s.education = Math.max(s.education, s.activePromise!.baseline.education + 20);
    if (s.currentEvent) commandResolveEvent(s, 0, registry);
    assert.equal(commandAdvanceTurn(s, registry).ok, true);
    assert.equal(s.turn, 32);
    const outcome = s.pendingReport!.promiseOutcome!;
    assert.equal(outcome.promiseId, 'educationDrive');
    assert.equal(outcome.fulfilled, true);
    assert.equal(s.activePromise, null);
    assert.ok(s.promiseHistory.length === 1 && s.promiseHistory[0].fulfilled);
    assert.ok(s.politicalCapital >= 48, 'fulfilled reward political capital, got ' + s.politicalCapital);
  }
  // 失信：直接构造到期承诺，验收时扣政治资本、稳定与群体支持
  {
    const s = reach16();
    assert.equal(commandChoosePromise(s, 'educationDrive', registry).ok, true);
    commandDismissReport(s);
    s.turn = 32;
    s.year = 1858;
    s.pendingReport = null;
    s.activePromise!.baseline.education = 9999;
    s.education = 20;
    s.politicalCapital = 50;
    s.stability = 60;
    s.groups.intellectuals.approval = 50;
    const failed = maybeGenerateReport(s, registry, selectSnapshot(s, registry));
    assert.ok(failed && failed.promiseOutcome);
    const outcome = failed!.promiseOutcome!;
    assert.equal(outcome.fulfilled, false);
    assert.match(outcome.rewardText, /政治资本 -4/);
    assert.match(outcome.rewardText, /稳定 -1/);
    assert.equal(s.politicalCapital, 46);
    assert.equal(s.stability, 59);
    assert.equal(s.groups.intellectuals.approval, 47);
    assert.equal(s.activePromise, null);
    assert.equal(s.promiseHistory.length, 1);
    assert.equal(s.promiseHistory[0].fulfilled, false);
    assert.ok(Array.isArray(failed!.nextPromiseIds) && failed!.nextPromiseIds.length === 3, 'broken promise still offers next-term goals');
  }
});

test('v2.7 reports: first report has no prior-goal review; later reports pair previous outcome with next-term goals; endpoints omit next goals', () => {
  const reach = (s: GameState, turns: number) => {
    for (let i = 0; i < turns; i++) {
      if (s.currentEvent) commandResolveEvent(s, 0, registry);
      assert.equal(commandAdvanceTurn(s, registry).ok, true);
    }
  };
  const s = fresh();
  reach(s, 16);
  assert.equal(s.turn, 16);
  const r1 = s.pendingReport!;
  assert.equal(r1.hadPromise, false);
  assert.equal(r1.promiseOutcome, undefined);
  assert.equal(r1.chosenPromiseId, undefined);
  assert.ok(Array.isArray(r1.nextPromiseIds) && r1.nextPromiseIds.length === 3, 'first report still offers next-term goals');
  assert.equal(recommendedIdsMatch(r1.nextPromiseIds!), true);
  const chosen = registry.getPromise('educationDrive')!;
  assert.equal(commandChoosePromise(s, 'educationDrive', registry).ok, true);
  assert.equal(r1.chosenPromiseId, 'educationDrive', 'chosen goal is stored on the report');
  commandDismissReport(s);

  s.politicalCapital = 40;
  reach(s, 15);
  s.education = Math.max(s.education, s.activePromise!.baseline.education + 20);
  reach(s, 1);
  assert.equal(s.turn, 32);
  const r2 = s.pendingReport!;
  assert.equal(r2.hadPromise, true);
  assert.ok(r2.promiseOutcome && r2.promiseOutcome.fulfilled, 'second report reviews the prior four-year goal');
  assert.equal(r2.promiseOutcome!.title, chosen.title);
  assert.ok(Array.isArray(r2.nextPromiseIds) && r2.nextPromiseIds.length === 3, 'second report also offers next-term goals');
  assert.equal(commandChoosePromise(s, 'orderShield', registry).ok, true);
  assert.equal(r2.chosenPromiseId, 'orderShield');
  commandDismissReport(s);

  // 提前终局：稳定崩溃同期的报告不再抛出下期目标。
  const early = fresh({ turn: 16, year: 1854 });
  early.stability = 5;
  const earlyReport = maybeGenerateReport(early, registry, selectSnapshot(early, registry));
  assert.ok(earlyReport, 'report generated at terminal quarter');
  assert.equal(earlyReport!.nextPromiseIds, undefined, 'terminal early report offers no next-term goals');

  // 任期末份报告（第 320 季）不再设定下期目标。
  const fin = fresh({ turn: 319, year: 1929, quarter: 4 });
  assert.equal(commandAdvanceTurn(fin, registry).ok, true);
  assert.equal(fin.turn, 320);
  assert.ok(fin.pendingReport, 'final report generated');
  assert.equal(fin.pendingReport!.nextPromiseIds, undefined, 'last report has no next-term goals');
  assert.equal(fin.ending?.kind, 'full');
});

function recommendedIdsMatch(ids: string[]): boolean {
  return ids.every((id) => Boolean(registry.getPromise(id))) && new Set(ids).size === ids.length;
}

test('v2.5 identity: three fixed country tiers with matching institutions', () => {
  const expected = {
    empire: {
      country: '澜川帝国',
      centralOrgan: '帝国内阁',
      ministries: {
        agriculture: '农政厅', industry: '工务局', finance: '度支司',
        education: '学政司', labor: '劳工统制局', welfare: '济贫事务处'
      }
    },
    republic: {
      country: '澜川共和国',
      centralOrgan: '共和国内阁',
      ministries: {
        agriculture: '农业部', industry: '工业部', finance: '财政部',
        education: '教育部', labor: '劳工局', welfare: '公共慈善厅'
      }
    },
    socialist: {
      country: '澜川社会主义共和国',
      centralOrgan: '人民委员会',
      ministries: {
        agriculture: '农业与土地部', industry: '工业与交通部', finance: '财政与计划署',
        education: '国民教育部', labor: '劳动与社会事务部', welfare: '社会保障部'
      }
    }
  };
  const tiers: Array<['empire' | 'republic' | 'socialist', string[]]> = [
    ['empire', ['dictatorship', 'monarchyAbs', 'constitutional']],
    ['republic', ['presidential', 'semiPresidential', 'parliamentary']],
    ['socialist', ['council']]
  ];
  for (const [tier, polities] of tiers) {
    for (const polity of polities) {
      const s = fresh();
      s.laws.polity = polity;
      const id = resolveIdentity(s, registry);
      assert.equal(id.country, expected[tier].country, `country ${polity}`);
      assert.equal(id.centralOrgan, expected[tier].centralOrgan, `organ ${polity}`);
      assert.deepEqual(id.ministries, expected[tier].ministries, `ministries ${polity}`);
      assert.equal(id.changeSummary[0], `国号：${expected[tier].country}`);
    }
  }

  const s = fresh();
  const base = resolveIdentity(s, registry);
  s.turn = 300;
  s.railLevel = 5;
  s.sectors.agriculture.relation = 'agriCorp';
  s.sectors.industry.relation = 'stateInd';
  s.laws.labor = 'factory';
  s.laws.welfare = 'universal';
  s.laws.expression = 'free';
  const unchanged = resolveIdentity(s, registry);
  assert.equal(unchanged.country, base.country);
  assert.equal(unchanged.centralOrgan, base.centralOrgan);
  assert.deepEqual(unchanged.ministries, base.ministries);
  assert.equal(unchanged.eraLabel, '现代转型');

  s.laws.polity = 'constitutional';
  assert.deepEqual(diffIdentity(base, resolveIdentity(s, registry)), []);
  s.laws.polity = 'presidential';
  const republic = resolveIdentity(s, registry);
  const diffs = diffIdentity(base, republic);
  assert.ok(diffs.some((d) => d.includes('国号：澜川帝国 → 澜川共和国')));
  assert.ok(diffs.some((d) => d.includes('中央机构：帝国内阁 → 共和国内阁')));
  assert.equal(diffs.length, 8);
  s.laws.polity = 'council';
  const socialist = resolveIdentity(s, registry);
  assert.equal(socialist.country, '澜川社会主义共和国');
  assert.ok(diffIdentity(republic, socialist).length > 0);
});