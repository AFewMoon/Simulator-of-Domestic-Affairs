import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import { validateRegistry } from '../../src/content/validate';
import { buildContentRegistry } from '../../src/content/registry';
import { BASE_PACK } from '../../src/content/packs/base/index';
import type { ContentPack } from '../../src/content/schema';
import {
  computePowers, createInitialState, effectiveRegimeLabel, eliteVetoPenalty, previewPowers, previewRelationPowers, reformPassChance,
  relationPowerFactor, resolveRules, supportFor, type GameState
} from '../../src/engine/index';

const registry = createBaseRegistry();
const fresh = (): GameState => createInitialState(registry);

test('all eight production relations declare superstructure power multipliers', () => {
  const relations = Object.values(registry.relationsBySector).flatMap((bucket) => Object.values(bucket));
  assert.equal(relations.length, 8);
  const expected: Record<string, Record<string, number>> = {
    estate: { landlords: 1.35, farmLaborers: 0.90 },
    smallholder: { peasants: 1.20 },
    coop: { peasants: 1.15, farmLaborers: 1.10 },
    agriCorp: { capitalists: 1.25 },
    workshop: { pettyBourgeois: 1.10 },
    corporate: { capitalists: 1.25 },
    coopInd: { workers: 1.35, capitalists: 0.85 },
    stateInd: { workers: 1.2, intellectuals: 1.1, capitalists: 0.8 }
  };
  for (const rel of relations) {
    assert.ok(rel.power && Object.keys(rel.power).length > 0, `power declared for ${rel.id}`);
    assert.deepEqual(rel.power, expected[rel.id], `power multipliers for ${rel.id}`);
    const amplified = Object.entries(rel.power ?? {}).filter(([, value]) => value > 1).map(([key]) => key);
    assert.ok(amplified.length > 0, `at least one group amplified in ${rel.id}`);
    if (rel.owner !== 'state') {
      if (rel.id === 'workshop') {
        assert.ok(amplified.includes('pettyBourgeois'), 'workshop amplifies craftsmen / petty bourgeoisie');
      } else {
        assert.ok((rel.power?.[rel.owner] ?? 0) > 1, `owner ${rel.owner} amplified in ${rel.id}`);
      }
    }
  }
  assert.deepEqual(validateRegistry(registry).filter((i) => i.level === 'error'), []);
});

test('computePowers reflects estate, smallholder, cooperative and industrial relations in power shares', () => {
  // 非君主专制下沿用上层建筑倍率直接进入权力份额（普选制不受 5% 封顶）。
  const shares = (ag?: string, ind?: string) => {
    const s = fresh();
    s.laws.polity = 'constitutional';
    s.laws.election = 'universal';
    if (ag) s.sectors.agriculture.relation = ag;
    if (ind) s.sectors.industry.relation = ind;
    return computePowers(s, registry, resolveRules(s, registry)).shares;
  };
  const estate = shares('estate', 'workshop');
  const coopAg = shares('coop', 'workshop');
  const small = shares('smallholder', 'workshop');
  const corporate = shares('estate', 'corporate');
  const coopInd = shares('estate', 'coopInd');
  const stateInd = shares('estate', 'stateInd');

  assert.ok(estate.landlords > coopAg.landlords, `estate landlords ${estate.landlords} > coop ${coopAg.landlords}`);
  assert.ok(coopAg.farmLaborers > estate.farmLaborers, 'coop removes estate penalty and boosts farm laborers');
  assert.ok(coopAg.peasants > estate.peasants, 'coop boosts peasants instead of suppressing them');
  assert.ok(small.peasants > coopAg.peasants, 'smallholder gives peasants the strongest share');
  assert.ok(coopInd.workers > corporate.workers, `coopInd workers ${coopInd.workers} > corporate ${corporate.workers}`);
  assert.ok(stateInd.workers > corporate.workers, 'state industry boosts workers over corporate');
  assert.ok(stateInd.intellectuals > coopInd.intellectuals, 'state industry boosts intellectuals');
  assert.ok(stateInd.capitalists < coopInd.capitalists, 'state industry compresses capitalists');

  const s = fresh();
  const landlordFactor = relationPowerFactor(s, registry, 'landlords');
  assert.equal(landlordFactor.agriculture.multiplier, 1.35);
  assert.equal(landlordFactor.industry.multiplier, 1);
  assert.equal(landlordFactor.total, 1.35);
  s.sectors.industry.relation = 'coopInd';
  const workerFactor = relationPowerFactor(s, registry, 'workers');
  assert.equal(workerFactor.agriculture.multiplier, 1);
  assert.equal(workerFactor.industry.multiplier, 1.35);
  assert.equal(workerFactor.total, 1.35);
});

test('no election routes superstructure power to the economic-income top two, driven by agricultural and industrial relations', () => {
  const power = (ag?: string, ind?: string) => {
    const s = fresh();
    s.laws.polity = 'constitutional';
    if (ag) s.sectors.agriculture.relation = ag;
    if (ind) s.sectors.industry.relation = ind;
    const p = computePowers(s, registry, resolveRules(s, registry));
    const total = Object.values(p.shares).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(total - 100) < 1e-6);
    assert.equal(p.incomeTopTwoRule, true);
    const incomeRanked = registry.groups
      .map((g) => ({ id: g.id, share: p.incomeShares[g.id] }))
      .sort((a, b) => b.share - a.share).slice(0, 2).map((r) => r.id);
    assert.deepEqual(p.topTwo, incomeRanked, 'top two equal income ranking');
    for (const g of registry.groups) {
      if (!p.topTwo.includes(g.id)) assert.ok(p.shares[g.id] <= 5 + 1e-9, `non-top-two ${g.id} capped under ${ag}/${ind}`);
    }
    return p;
  };

  const estate = power('estate', 'workshop');
  assert.deepEqual(estate.topTwo, ['landlords', 'capitalists']);
  assert.ok(estate.shares.landlords > 45, `estate landlords dominate superstructure ${estate.shares.landlords}`);

  const small = power('smallholder', 'workshop');
  assert.deepEqual(small.topTwo, ['peasants', 'workers']);
  assert.ok(small.shares.peasants > 45, 'smallholder farmers become the leading power');
  assert.ok(small.shares.landlords <= 5 + 1e-9, 'estate landlords fall to the cap after smallholder reform');

  const coop = power('coop', 'workshop');
  assert.deepEqual(coop.topTwo, ['peasants', 'farmLaborers']);
  assert.ok(coop.shares.farmLaborers > estate.shares.farmLaborers, 'agricultural coop lifts farm laborers into the top two');
  assert.ok(coop.shares.landlords <= 5 + 1e-9);

  const corporate = power('estate', 'corporate');
  assert.deepEqual(corporate.topTwo, ['landlords', 'workers']);
  const coopInd = power('estate', 'coopInd');
  assert.deepEqual(coopInd.topTwo, ['landlords', 'workers']);
  assert.ok(coopInd.shares.workers > corporate.shares.workers, 'worker coop expands labor power over corporate industry');
  assert.ok(coopInd.shares.capitalists <= 5 + 1e-9, 'capitalists drop to the cap under worker coop');

  const stateInd = power('estate', 'stateInd');
  assert.deepEqual(stateInd.topTwo, ['landlords', 'peasants']);
  assert.ok(stateInd.shares.peasants > corporate.shares.peasants, 'state industry shifts the second slot toward peasants');
  assert.ok(stateInd.shares.workers <= 5 + 1e-9);
});

test('agriculture and industry relation power multipliers multiply when both apply to the same group', () => {
  const pack = structuredClone(BASE_PACK) as ContentPack;
  pack.id = 'power-mult-test';
  const estate = pack.relations.find((r) => r.id === 'estate')!;
  estate.power = { ...(estate.power ?? {}), workers: 1.2 };
  const custom = buildContentRegistry([pack]);

  const base = createInitialState(registry); // estate + workshop
  const both = createInitialState(custom); // estate (workers ×1.2) + workshop
  both.sectors.industry.relation = 'coopInd'; // workers ×1.35
  const baseRaw = computePowers(base, registry, resolveRules(base, registry)).raw.workers;
  const bothRaw = computePowers(both, custom, resolveRules(both, custom)).raw.workers;
  assert.ok(Math.abs(bothRaw / baseRaw - 1.2 * 1.35) < 1e-9, `raw ratio ${bothRaw / baseRaw} should equal 1.62`);
});

test('previewRelationPowers is pure, matches applied shares and ranks top gainers under the none income-top-two rule', () => {
  const previewCase = (ag: string, ind: string, sector: 'agriculture' | 'industry', target: string, expectedTop: string) => {
    const s = fresh();
    s.laws.polity = 'constitutional';
    s.laws.election = 'none';
    s.sectors.agriculture.relation = ag;
    s.sectors.industry.relation = ind;
    const beforeJson = JSON.stringify(s);
    const preview = previewRelationPowers(s, registry, sector, target);
    assert.equal(JSON.stringify(s), beforeJson, `preview must not mutate state (${sector}:${target})`);

    const current = computePowers(s, registry, resolveRules(s, registry)).shares;
    for (const g of registry.groups) {
      assert.ok(Math.abs(preview.before[g.id] - current[g.id]) < 1e-9, `before equals current ${target}/${g.id}`);
      assert.ok(Number.isFinite(preview.after[g.id]), `after finite ${target}/${g.id}`);
    }
    assert.ok(Math.abs(Object.values(preview.before).reduce((a, b) => a + b, 0) - 100) < 1e-6);
    assert.ok(Math.abs(Object.values(preview.after).reduce((a, b) => a + b, 0) - 100) < 1e-6);

    const applied = structuredClone(s);
    if (sector === 'agriculture') applied.sectors.agriculture.relation = target;
    else applied.sectors.industry.relation = target;
    const actual = computePowers(applied, registry, resolveRules(applied, registry)).shares;
    for (const g of registry.groups) {
      assert.ok(Math.abs(actual[g.id] - preview.after[g.id]) < 1e-9, `preview matches applied ${target}/${g.id}`);
    }

    const top = registry.groups
      .map((g) => ({ id: g.id, delta: preview.after[g.id] - preview.before[g.id] }))
      .sort((a, b) => b.delta - a.delta)[0];
    assert.equal(top.id, expectedTop, `top gainer for ${target}: ${top.id} ${top.delta.toFixed(2)}`);
    assert.ok(top.delta > 0.05, `top gainer actually gains for ${target}`);
  };

  previewCase('estate', 'workshop', 'agriculture', 'smallholder', 'peasants');
  previewCase('smallholder', 'workshop', 'agriculture', 'estate', 'landlords');
  previewCase('estate', 'corporate', 'industry', 'coopInd', 'workers');
  previewCase('estate', 'corporate', 'industry', 'stateInd', 'peasants');
});

test('production relations shift weighted reform support, pass chance and elite veto', () => {
  const estate = fresh();
  estate.laws.polity = 'constitutional';
  estate.laws.election = 'universal';
  estate.sectors.agriculture.relation = 'estate';
  const coop = fresh();
  coop.laws.polity = 'constitutional';
  coop.laws.election = 'universal';
  coop.sectors.agriculture.relation = 'coop';
  const estateRules = resolveRules(estate, registry);
  const coopRules = resolveRules(coop, registry);

  const smallholderPrefs = registry.getRelation('agriculture', 'smallholder')!.prefs;
  const supportEstate = supportFor(estate, 'relation', 'agriculture', 'smallholder', registry, estateRules);
  const supportCoop = supportFor(coop, 'relation', 'agriculture', 'smallholder', registry, coopRules);
  assert.ok(supportCoop > supportEstate, `smallholder support under coop ${supportCoop} > estate ${supportEstate}`);
  assert.ok(reformPassChance(supportCoop) > reformPassChance(supportEstate), 'higher relation-weighted support raises pass chance');

  const vetoEstate = eliteVetoPenalty(estate, smallholderPrefs, computePowers(estate, registry, estateRules).shares, estateRules);
  const vetoCoop = eliteVetoPenalty(coop, smallholderPrefs, computePowers(coop, registry, coopRules).shares, coopRules);
  assert.ok(vetoEstate > vetoCoop, `estate amplifies landlord veto ${vetoEstate} > coop ${vetoCoop}`);

  const corporate = fresh();
  corporate.laws.polity = 'constitutional';
  corporate.laws.election = 'universal';
  corporate.sectors.industry.relation = 'corporate';
  const coopInd = fresh();
  coopInd.laws.polity = 'constitutional';
  coopInd.laws.election = 'universal';
  coopInd.sectors.industry.relation = 'coopInd';
  const corpSupport = supportFor(corporate, 'law', 'labor', 'bargaining', registry, resolveRules(corporate, registry));
  const coopSupport = supportFor(coopInd, 'law', 'labor', 'bargaining', registry, resolveRules(coopInd, registry));
  assert.ok(coopSupport > corpSupport, `pro-worker reform support under coopInd ${coopSupport} > corporate ${corpSupport}`);
  assert.ok(reformPassChance(coopSupport) > reformPassChance(corpSupport), 'worker coop raises pro-worker pass chance');
});
test('production relations: cooperative agriculture is a later stage than agri-corporation', () => {
  const ag = registry.relationsBySector.agriculture;
  assert.deepEqual(Object.keys(ag), ['estate', 'smallholder', 'agriCorp', 'coop']);
  const agriCorp = ag.agriCorp;
  const coop = ag.coop;
  assert.ok((coop.stage ?? 0) > (agriCorp.stage ?? 0), 'coop comes after agriCorp');
  assert.ok((coop.requirements?.admin ?? 0) > (agriCorp.requirements?.admin ?? 0));
  assert.ok((coop.requirements?.education ?? 0) > (agriCorp.requirements?.education ?? 0));
  assert.ok(coop.innovation > agriCorp.innovation, 'coop has stronger long-run innovation');
  assert.ok(coop.ideal > agriCorp.ideal, 'coop has a higher productive-force ideal');
  assert.ok(coop.investment < agriCorp.investment, 'agriCorp keeps the capital-intensity advantage');
});

test('absolute monarchy allocates power by tax contribution under every election system with elite majority floor', () => {
  const options = ['none', 'landed', 'wealth', 'universal', 'democraticCentralism'];
  const base = createInitialState(registry);
  assert.equal(base.laws.polity, 'monarchyAbs');
  assert.equal(effectiveRegimeLabel(base), '纯粹君主专制');
  const baseP = computePowers(base, registry, resolveRules(base, registry));
  assert.equal(baseP.monarchyTaxRule, true);
  assert.equal(baseP.incomeTopTwoRule, false);
  for (const election of options) {
    const preview = previewPowers(base, registry, 'election', election);
    for (const shares of [preview.before, preview.after]) {
      const elite = shares.landlords + shares.capitalists;
      assert.ok(elite >= 66.7 - 1e-6, `${election}: elite sum ${elite} should be at least 66.7`);
      assert.ok(elite >= 100 * 2 / 3, `${election}: elite sum covers at least two thirds`);
      const total = Object.values(shares).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(total - 100) < 1e-6, `${election}: shares sum to 100`);
    }
    const applied = structuredClone(base);
    applied.laws.election = election;
    const actualP = computePowers(applied, registry, resolveRules(applied, registry));
    const actual = actualP.shares;
    assert.equal(actualP.monarchyTaxRule, true);
    for (const g of registry.groups) {
      assert.ok(Math.abs(actual[g.id] - baseP.shares[g.id]) < 1e-9, `${election}/${g.id} monarchy shares depend on tax contribution, not election`);
      assert.ok(Math.abs(actual[g.id] - preview.after[g.id]) < 1e-9, `${election}/${g.id} preview matches applied`);
    }
    assert.equal(effectiveRegimeLabel(applied), election === 'none' ? '纯粹君主专制' : '皇帝至上的二元制');
  }
  // 非君主专制政体不触发君主专制税收规则与精英多数保障。
  const republic = structuredClone(base);
  republic.laws.polity = 'constitutional';
  republic.laws.election = 'universal';
  const rP = computePowers(republic, registry, resolveRules(republic, registry));
  assert.equal(rP.monarchyTaxRule, false);
  assert.ok(rP.shares.landlords + rP.shares.capitalists < 50, 'constitutional polity is not bound by the monarchy floor');
  assert.equal(effectiveRegimeLabel(republic), '');
});
