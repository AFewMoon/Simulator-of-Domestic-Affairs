import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import {
  allocateMonarchyShares, computePowers, createInitialState, effectiveRegimeLabel,
  explainMetric, previewPowers, resolveRules, selectSnapshot
} from '../../src/engine/index';

const registry = createBaseRegistry();
const allGroups = registry.groups.map((g) => g.id);
const raw = Object.fromEntries(allGroups.map((id) => [id, 100 / allGroups.length]));

const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
const sum = (record: Record<string, number>) => Object.values(record).reduce((a, b) => a + b, 0);

test('monarchy allocation: tax shares drive power; near ties follow landlord > capitalist > petty bourgeoisie > peasant priority', () => {
  const taxes = {
    farmLaborers: 5,
    peasants: 19.0,
    landlords: 19.5,
    workers: 10,
    pettyBourgeois: 20.2,
    intellectuals: 6.3,
    capitalists: 20.0
  };
  const alloc = allocateMonarchyShares(allGroups, raw, taxes, 0);
  assert.equal(alloc.usedFallback, false);
  assert.equal(alloc.taxShares.pettyBourgeois, 20.2);
  assert.equal(alloc.taxShares.landlords, 19.5);
  // 20.2 / 20.0 / 19.5 相差不超过 1 个百分点，按优先序排列并严格递减。
  assert.ok(alloc.shares.landlords > alloc.shares.capitalists, 'landlords rank above capitalists inside the near tie');
  assert.ok(alloc.shares.capitalists > alloc.shares.pettyBourgeois, 'capitalists rank above petty bourgeoisie inside the near tie');
  assert.ok(alloc.shares.pettyBourgeois > alloc.shares.peasants, 'petty bourgeoisie stays above the lower tax bracket');
  assert.ok(alloc.shares.peasants > alloc.shares.workers);
  assert.ok(alloc.shares.workers > alloc.shares.intellectuals);
  assert.ok(alloc.shares.intellectuals > alloc.shares.farmLaborers);
  assert.ok(close(sum(alloc.shares), 100, 1e-6), 'shares sum to 100');
  assert.ok(close(alloc.shares.landlords + alloc.shares.capitalists + alloc.shares.pettyBourgeois, 20.2 + 20.0 + 19.5, 1e-6), 'near tie keeps its combined tax share');
  assert.deepEqual(alloc.taxRank.slice(0, 4), ['pettyBourgeois', 'capitalists', 'landlords', 'peasants'], 'taxRank reflects actual tax contribution order');
});

test('monarchy allocation: clear tax gaps are not inverted by priority and are deterministic', () => {
  const taxes = {
    farmLaborers: 15,
    peasants: 15,
    landlords: 5,
    workers: 20,
    pettyBourgeois: 10,
    intellectuals: 10,
    capitalists: 25
  };
  const a = allocateMonarchyShares(allGroups, raw, taxes, 0);
  const b = allocateMonarchyShares(allGroups, raw, taxes, 0);
  assert.deepEqual(a.shares, b.shares, 'allocation is deterministic');
  assert.ok(a.shares.capitalists > a.shares.workers, 'higher tax share outranks lower tax share when gaps exceed 1 point');
  assert.ok(a.shares.workers > a.shares.farmLaborers, 'workers keep their higher tax-based share');
  assert.ok(a.shares.peasants > a.shares.farmLaborers, 'priority order lifts peasants above farm laborers in an exact tax tie');
  assert.ok(a.shares.peasants > a.shares.pettyBourgeois, 'petty bourgeoisie is not lifted above a 5-point tax gap');
  assert.ok(a.shares.pettyBourgeois > a.shares.intellectuals, 'priority order lifts petty bourgeoisie above intellectuals in an exact tax tie');
  assert.ok(a.shares.intellectuals > a.shares.landlords, 'landlords are not lifted above a 5-point tax gap');
  assert.ok(close(sum(a.shares), 100, 1e-6));
  assert.equal(a.taxShares.landlords, 5);
  // 同为非优先群体的精确同分，按注册顺序排列。
  const plain = allocateMonarchyShares(
    ['farmLaborers', 'workers', 'intellectuals'],
    { farmLaborers: 30, workers: 30, intellectuals: 20 },
    { farmLaborers: 40, workers: 40, intellectuals: 20 },
    0
  );
  assert.ok(plain.shares.farmLaborers > plain.shares.workers, 'registry order breaks ties between non-priority groups');
  assert.ok(plain.shares.workers > plain.shares.intellectuals);
});

test('monarchy allocation: zero tax revenue falls back to raw shares while preserving the elite majority floor', () => {
  const rawShares = {
    farmLaborers: 5,
    peasants: 15,
    landlords: 25,
    workers: 15,
    pettyBourgeois: 10,
    intellectuals: 10,
    capitalists: 20
  };
  const alloc = allocateMonarchyShares(allGroups, rawShares, {}, 66.7);
  assert.equal(alloc.usedFallback, true);
  assert.ok(close(sum(alloc.shares), 100, 1e-6));
  assert.ok(close(alloc.shares.landlords + alloc.shares.capitalists, 66.7, 1e-6), 'elite majority floor applies in fallback');
  assert.ok(alloc.shares.landlords + alloc.shares.capitalists >= 100 * 2 / 3, 'elite majority floor is at least two thirds');
  assert.ok(close(allGroups.filter((id) => id !== 'landlords' && id !== 'capitalists').reduce((s, id) => s + alloc.shares[id], 0), 33.3, 1e-6), 'other groups are compressed to one third');
  assert.ok(alloc.shares.landlords > alloc.shares.capitalists, 'fallback keeps raw ordering inside the elite block');

  // 精英合计低于下限时按原比例放大到 66.7%（三分之二），其余群体按原比例压缩到 33.3%。
  const taxes = { farmLaborers: 5, peasants: 25, landlords: 8, workers: 30, pettyBourgeois: 10, intellectuals: 10, capitalists: 12 };
  const lifted = allocateMonarchyShares(allGroups, raw, taxes, 66.7);
  assert.ok(close(lifted.shares.landlords + lifted.shares.capitalists, 66.7, 1e-6));
  assert.ok(close(lifted.shares.landlords, 66.7 * 8 / 20, 1e-6), 'elite shares scale proportionally inside the floor');
  assert.ok(close(lifted.shares.capitalists, 66.7 * 12 / 20, 1e-6));
  assert.ok(close(sum(lifted.shares), 100, 1e-6));
  assert.ok(lifted.shares.workers > lifted.shares.peasants, 'non-elite ordering still follows compressed tax shares');
});

test('absolute monarchy: every election keeps identical tax-based shares and the same majority; preview is pure', () => {
  const base = createInitialState(registry);
  assert.equal(base.laws.polity, 'monarchyAbs');
  const baseRules = resolveRules(base, registry);
  const baseP = computePowers(base, registry, baseRules);
  assert.equal(baseP.monarchyTaxRule, true);
  assert.equal(baseP.incomeTopTwoRule, false);
  assert.ok(close(sum(baseP.taxShares), 100, 1e-6), 'tax shares sum to 100');
  assert.ok(sum(baseP.taxContributions) > 0, 'tax contributions are positive');
  assert.ok(baseP.shares.landlords + baseP.shares.capitalists >= 66.7 - 1e-6);
  assert.ok(baseP.shares.landlords + baseP.shares.capitalists >= 100 * 2 / 3, 'initial monarchy keeps the elite two-thirds floor');
  const beforeJson = JSON.stringify(base);
  for (const election of ['none', 'landed', 'wealth', 'universal', 'democraticCentralism']) {
    const preview = previewPowers(base, registry, 'election', election);
    assert.equal(JSON.stringify(base), beforeJson, 'previewPowers must not mutate state');
    for (const g of registry.groups) {
      assert.ok(close(preview.before[g.id], baseP.shares[g.id], 1e-9));
      assert.ok(close(preview.after[g.id], baseP.shares[g.id], 1e-9), `${election} should not change ${g.id}`);
    }
  }
  const landed = structuredClone(base);
  landed.laws.election = 'landed';
  const landedP = computePowers(landed, registry, resolveRules(landed, registry));
  for (const g of registry.groups) {
    assert.ok(close(landedP.shares[g.id], baseP.shares[g.id], 1e-9), `landed=${g.id}`);
  }
  assert.equal(effectiveRegimeLabel(base), '纯粹君主专制');
  assert.equal(effectiveRegimeLabel(landed), '皇帝至上的二元制');
});

test('monarchy power responds to tax contributions changed by tax law and production relations; explainer describes taxes', () => {
  const base = createInitialState(registry);
  const baseRules = resolveRules(base, registry);
  const baseP = computePowers(base, registry, baseRules);
  const boostedP = computePowers(base, registry, baseRules, undefined, undefined, {
    ...baseP.taxContributions,
    landlords: baseP.taxContributions.landlords * 2
  });
  assert.ok(boostedP.shares.landlords > baseP.shares.landlords, 'higher tax contribution raises landlord power');
  assert.ok(close(boostedP.shares.landlords + boostedP.shares.capitalists, 66.7, 1e-6), 'higher tax contribution keeps the elite floor');

  const property = structuredClone(base);
  property.laws.tax = 'property';
  const propertyP = computePowers(property, registry, resolveRules(property, registry));
  assert.ok(propertyP.taxContributions.landlords > baseP.taxContributions.landlords, 'property tax raises landlord tax contribution');
  assert.ok(propertyP.taxContributions.capitalists > baseP.taxContributions.capitalists, 'property tax raises capitalist tax contribution');
  assert.ok(propertyP.taxShares.landlords > baseP.taxShares.landlords, 'property tax raises landlord tax share');
  assert.ok(propertyP.shares.landlords > propertyP.shares.capitalists, 'landlord remains the leading power under property tax');
  assert.ok(propertyP.shares.landlords + propertyP.shares.capitalists >= 66.7 - 1e-6, 'elite floor holds under property tax');

  const smallholder = structuredClone(base);
  smallholder.sectors.agriculture.relation = 'smallholder';
  const smallholderP = computePowers(smallholder, registry, resolveRules(smallholder, registry));
  assert.ok(smallholderP.taxShares.landlords < baseP.taxShares.landlords, 'smallholder agriculture lowers landlord tax share');
  assert.ok(smallholderP.shares.landlords < baseP.shares.landlords, 'lower tax share lowers landlord power');
  assert.ok(close(sum(propertyP.shares), 100, 1e-6));
  assert.ok(close(sum(smallholderP.shares), 100, 1e-6));

  const republic = structuredClone(base);
  republic.laws.polity = 'constitutional';
  republic.laws.election = 'universal';
  const republicP = computePowers(republic, registry, resolveRules(republic, registry));
  assert.equal(republicP.monarchyTaxRule, false);
  assert.ok(republicP.shares.landlords + republicP.shares.capitalists < 50, 'non-monarchy polity skips the elite floor');

  const snap = selectSnapshot(base, registry);
  const landlordEx = explainMetric('group:landlords:power', base, snap, registry);
  assert.ok(landlordEx.terms.some((t) => t.label === '税收贡献' && /百万元/.test(t.value)));
  assert.ok(landlordEx.terms.some((t) => t.label === '税收贡献占比' && /%/.test(t.value) && /税收贡献排名第/.test(t.note ?? '')));
  assert.ok(landlordEx.terms.some((t) => t.label === '近似档优先规则' && /地主 > 资本家 > 小市民 > 自耕农/.test(t.note ?? '')));
  assert.ok(landlordEx.terms.some((t) => t.label === '精英多数下限' && /66\.7/.test(t.value) && /三分之二/.test(t.value)));
  assert.match(landlordEx.summary, /税收贡献/);
  assert.match(landlordEx.summary, /三分之二/);
  const reformEx = explainMetric('law:labor:support:bargaining', base, snap, registry);
  assert.match(reformEx.formula, /税收贡献/);
  assert.match(reformEx.summary, /税收贡献/);
  assert.ok(reformEx.terms.some((t) => t.label === '君主专制分配规则'));
});