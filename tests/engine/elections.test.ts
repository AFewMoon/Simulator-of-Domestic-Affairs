import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import {
  commandStartReform, computePowers, createInitialState, explainMetric, previewPowers,
  recalculateSnapshot, reformPassChance, REFORM_SUPPORT_FLOOR, resolveRules, supportFor, type GameState
} from '../../src/engine/index';
import { startReformWithRoll } from '../helpers/reformAttempt';

const registry = createBaseRegistry();
const fresh = (over: Partial<GameState> = {}): GameState => Object.assign(createInitialState(registry), over);

test('election law: five staged options, default none is numerically neutral', () => {
  const group = registry.getLawGroup('election');
  assert.ok(group, 'election law group exists');
  assert.equal(group!.defaultOption, 'none');
  assert.deepEqual(group!.options.map((o) => o.id), ['none', 'landed', 'wealth', 'universal', 'democraticCentralism']);
  assert.deepEqual(group!.options.map((o) => o.stage), [1, 2, 3, 4, 5]);

  const base = recalculateSnapshot(fresh(), registry);
  const explicit = fresh();
  explicit.laws.election = 'none';
  const explicitSnap = recalculateSnapshot(explicit, registry);
  assert.deepEqual(explicitSnap.metrics.powers, base.metrics.powers);
  assert.equal(explicitSnap.rules.elections.groupMult.landlords, 1);
  assert.equal(explicitSnap.rules.elections.groupMult.workers, 1);
  assert.equal(explicitSnap.rules.elections.popWeight, base.rules.elections.popWeight);
  // 无选举沿用政体权重：换成议会制时仍由政体的权重决定，不被默认档覆盖。
  const parl = fresh();
  parl.laws.polity = 'parliamentary';
  const parlSnap = recalculateSnapshot(parl, registry);
  assert.notDeepEqual(parlSnap.metrics.powers, base.metrics.powers);
  assert.equal(parlSnap.rules.elections.popWeight, registry.getLaw('polity', 'parliamentary')!.modifiers.find((m) => m.key === 'elections.popWeight')!.value);
});

test('election preview: landed favors landlords then peasants, wealth favors capitalists then petty bourgeoisie, democratic centralism favors workers then farm laborers', () => {
  const s = fresh();
  const before = JSON.stringify(s);
  const check = (lawId: string, expectedTop: [string, string]) => {
    const preview = previewPowers(s, registry, 'election', lawId);
    assert.equal(JSON.stringify(s), before, 'preview must not mutate state ' + lawId);
    const sumBefore = Object.values(preview.before).reduce((a, b) => a + b, 0);
    const sumAfter = Object.values(preview.after).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sumBefore - 100) < 1e-6 && Math.abs(sumAfter - 100) < 1e-6, 'shares sum to 100');
    const ranked = registry.groups
      .map((g) => ({ id: g.id, delta: preview.after[g.id] - preview.before[g.id] }))
      .sort((a, b) => b.delta - a.delta);
    assert.deepEqual(ranked.slice(0, 2).map((r) => r.id), expectedTop, `top gainers ${lawId}: ` + ranked.map((r) => `${r.id} ${r.delta.toFixed(1)}`).join(', '));

    const applied = structuredClone(s);
    applied.laws.election = lawId;
    const actual = computePowers(applied, registry, resolveRules(applied, registry)).shares;
    for (const g of registry.groups) {
      assert.ok(Math.abs(actual[g.id] - preview.after[g.id]) < 1e-9, `preview matches applied ${lawId}/${g.id}`);
    }
  };

  check('landed', ['landlords', 'peasants']);
  check('wealth', ['capitalists', 'pettyBourgeois']);
  check('universal', ['farmLaborers', 'peasants']);
  check('democraticCentralism', ['workers', 'farmLaborers']);

  const none = previewPowers(s, registry, 'election', 'none');
  for (const g of registry.groups) {
    assert.ok(Math.abs(none.after[g.id] - none.before[g.id]) < 1e-9, `none keeps share ${g.id}`);
  }
});

test('election law changes weighted reform support and power explanations', () => {
  const landed = fresh();
  landed.laws.election = 'landed';
  const universal = fresh();
  universal.laws.election = 'universal';
  const supportUniversalUnderLanded = supportFor(landed, 'law', 'election', 'universal', registry, resolveRules(landed, registry));
  const supportUniversalUnderUniversal = supportFor(universal, 'law', 'election', 'universal', registry, resolveRules(universal, registry));
  assert.ok(supportUniversalUnderUniversal > supportUniversalUnderLanded + 10,
    `universal support ${supportUniversalUnderLanded} -> ${supportUniversalUnderUniversal}`);

  const laborLanded = supportFor(landed, 'law', 'labor', 'bargaining', registry, resolveRules(landed, registry));
  const dc = fresh();
  dc.laws.election = 'democraticCentralism';
  const laborDc = supportFor(dc, 'law', 'labor', 'bargaining', registry, resolveRules(dc, registry));
  assert.ok(laborDc > laborLanded, `pro-worker reform support under democratic centralism ${laborDc} > landed ${laborLanded}`);

  landed.laws.election = 'landed';
  const snap = recalculateSnapshot(landed, registry);
  const exp = explainMetric('group:landlords:power', landed, snap, registry);
  assert.match(exp.summary, /选举制度/);
  assert.match(exp.notes.join(' '), /地产选举制/);
  assert.match(exp.formula, /人群选举倍率/);
  assert.ok(exp.terms.some((t) => /人群选举倍率/.test(t.label)));
  assert.ok(exp.terms.some((t) => /地产选举制/.test(t.note ?? '')));
});

test('election system moves another policy across the reform support floor', () => {
  const make = (election: string): GameState => {
    const s = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
    s.laws.election = election;
    return s;
  };
  const landed = make('landed');
  const universal = make('universal');
  const landedSupport = supportFor(landed, 'law', 'labor', 'ban', registry, resolveRules(landed, registry));
  const universalSupport = supportFor(universal, 'law', 'labor', 'ban', registry, resolveRules(universal, registry));
  assert.ok(landedSupport >= REFORM_SUPPORT_FLOOR, `landed support ${landedSupport}`);
  assert.ok(universalSupport < REFORM_SUPPORT_FLOOR, `universal support ${universalSupport}`);
  assert.ok(landedSupport - universalSupport > 10, 'election system shifts support by more than 10 points');
  assert.ok(reformPassChance(landedSupport) > reformPassChance(universalSupport), 'higher weighted support gives higher pass chance');
  assert.equal(startReformWithRoll(landed, 'law', 'labor', 'ban', registry).ok, true);
  assert.equal(commandStartReform(universal, 'law', 'labor', 'ban', registry).reason, 'support_too_low');
  assert.equal(universal.pendingReform, null);
});

test('election options unlock by administrative and educational capacity', () => {
  const low = fresh({ politicalCapital: 100 });
  assert.equal(low.education < 35, true, '初始教育低于普选门槛');
  assert.equal(commandStartReform(low, 'law', 'election', 'universal', registry).reason, 'requirement_unmet');
  assert.equal(startReformWithRoll(low, 'law', 'election', 'wealth', registry).ok, true, '初始条件可启动资产选举制');
  const high = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 80 });
  assert.equal(startReformWithRoll(high, 'law', 'election', 'universal', registry).ok, true);
  assert.equal(high.pendingReform?.key, 'election');
  assert.equal(high.pendingReform?.target, 'universal');
});