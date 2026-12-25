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

test('election law: five staged options; none allocates power to economic-income top two with a 5% cap for others', () => {
  const group = registry.getLawGroup('election');
  assert.ok(group, 'election law group exists');
  assert.equal(group!.defaultOption, 'none');
  assert.deepEqual(group!.options.map((o) => o.id), ['none', 'landed', 'wealth', 'universal', 'democraticCentralism']);
  assert.deepEqual(group!.options.map((o) => o.stage), [1, 2, 3, 4, 5]);

  const s = fresh();
  s.laws.polity = 'constitutional';
  s.laws.election = 'none';
  const base = recalculateSnapshot(s, registry);
  const explicit = fresh();
  explicit.laws.polity = 'constitutional';
  explicit.laws.election = 'none';
  const explicitSnap = recalculateSnapshot(explicit, registry);
  assert.deepEqual(explicitSnap.metrics.powers, base.metrics.powers);
  assert.equal(explicitSnap.rules.elections.groupMult.landlords, 1);
  assert.equal(explicitSnap.rules.elections.groupMult.workers, 1);
  assert.equal(explicitSnap.rules.elections.incomeTopTwoOnly, 1);
  assert.equal(explicitSnap.rules.elections.incomeTopTwoCap, 5);

  const p = computePowers(s, registry, base.rules);
  assert.equal(p.incomeTopTwoRule, true);
  assert.deepEqual(p.topTwo, ['landlords', 'capitalists']);
  const incomeRanked = registry.groups
    .map((g) => ({ id: g.id, share: p.incomeShares[g.id] }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 2)
    .map((r) => r.id);
  assert.deepEqual(p.topTwo, incomeRanked, 'top two follow pre-tax income contribution');
  assert.ok(Math.abs(Object.values(p.incomeShares).reduce((a, b) => a + b, 0) - 100) < 1e-6, 'income shares sum to 100');

  const total = Object.values(p.shares).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 100) < 1e-6, 'power shares sum to 100');
  for (const g of registry.groups) {
    if (!p.topTwo.includes(g.id)) {
      assert.ok(p.shares[g.id] <= 5 + 1e-9, `non-top-two ${g.id} capped at 5% (${p.shares[g.id]})`);
    }
  }
  const topTwoSum = p.topTwo.reduce((sum, id) => sum + p.shares[id], 0);
  assert.ok(topTwoSum > 75, `top two receive the redistributed remainder (${topTwoSum})`);
  // 原始份额已低于 5% 的群体保留原始份额，不被强行抬到上限。
  const rawIntel = (p.raw.intellectuals / p.total) * 100;
  assert.ok(rawIntel < 5);
  assert.ok(Math.abs(p.shares.intellectuals - rawIntel) < 1e-9, 'sub-cap group keeps its raw share');

  // 无选举下仍沿用现行政体权重：君主立宪改变前二内部权重，但不改变前二名单与 5% 上限。
  const parl = fresh();
  parl.laws.polity = 'parliamentary';
  const parlSnap = recalculateSnapshot(parl, registry);
  assert.equal(parlSnap.rules.elections.incomeTopTwoOnly, 1);
  assert.equal(parlSnap.rules.elections.popWeight, registry.getLaw('polity', 'parliamentary')!.modifiers.find((m) => m.key === 'elections.popWeight')!.value);
  assert.notDeepEqual(parlSnap.metrics.powers, base.metrics.powers);
  const parlP = computePowers(parl, registry, parlSnap.rules);
  assert.deepEqual(parlP.topTwo, ['landlords', 'capitalists']);
  assert.ok(parlP.shares.landlords > p.shares.landlords && parlP.shares.capitalists < p.shares.capitalists,
    'polity weights rebalance shares inside the income top two');
  for (const g of registry.groups) {
    if (!parlP.topTwo.includes(g.id)) assert.ok(parlP.shares[g.id] <= 5 + 1e-9, `non-top-two cap holds under parliamentary polity (${g.id})`);
  }
});

test('election preview: non-none systems reweight groups; previewing none from universal restores income-top-two shares', () => {
  const s = fresh();
  s.laws.polity = 'constitutional';
  const before = JSON.stringify(s);
  const check = (lawId: string, expectedOrder: string[]) => {
    const preview = previewPowers(s, registry, 'election', lawId);
    assert.equal(JSON.stringify(s), before, 'preview must not mutate state ' + lawId);
    const sumBefore = Object.values(preview.before).reduce((a, b) => a + b, 0);
    const sumAfter = Object.values(preview.after).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sumBefore - 100) < 1e-6 && Math.abs(sumAfter - 100) < 1e-6, 'shares sum to 100');
    for (let i = 1; i < expectedOrder.length; i++) {
      const prev = expectedOrder[i - 1];
      const cur = expectedOrder[i];
      assert.ok(preview.after[prev] > preview.after[cur],
        `${lawId} share order ${prev} ${preview.after[prev].toFixed(1)} > ${cur} ${preview.after[cur].toFixed(1)}`);
    }

    const applied = structuredClone(s);
    applied.laws.election = lawId;
    const actual = computePowers(applied, registry, resolveRules(applied, registry)).shares;
    for (const g of registry.groups) {
      assert.ok(Math.abs(actual[g.id] - preview.after[g.id]) < 1e-9, `preview matches applied ${lawId}/${g.id}`);
    }
  };

  check('landed', ['peasants', 'landlords', 'farmLaborers', 'workers']);
  check('wealth', ['peasants', 'farmLaborers', 'pettyBourgeois', 'capitalists']);
  check('universal', ['farmLaborers', 'peasants', 'workers', 'pettyBourgeois']);
  check('democraticCentralism', ['farmLaborers', 'workers', 'peasants', 'pettyBourgeois']);

  const none = previewPowers(s, registry, 'election', 'none');
  for (const g of registry.groups) {
    assert.ok(Math.abs(none.after[g.id] - none.before[g.id]) < 1e-9, `none preview keeps current share ${g.id}`);
  }

  // 从普选制预览回到无选举：前二按收入夺回主导份额，其余群体各自 ≤5%，且与实装一致。
  const universal = fresh();
  universal.laws.polity = 'constitutional';
  universal.laws.election = 'universal';
  const uBefore = JSON.stringify(universal);
  const back = previewPowers(universal, registry, 'election', 'none');
  assert.equal(JSON.stringify(universal), uBefore, 'preview none must not mutate state');
  assert.ok(back.after.landlords > back.before.landlords && back.after.capitalists > back.before.capitalists,
    'income top two regain dominant shares from universal suffrage');
  for (const g of registry.groups) {
    if (g.id !== 'landlords' && g.id !== 'capitalists') {
      assert.ok(back.after[g.id] <= 5 + 1e-9, `non-top-two ${g.id} capped in none preview`);
    }
  }
  assert.ok(Math.abs(Object.values(back.after).reduce((a, b) => a + b, 0) - 100) < 1e-6);
  const backApplied = structuredClone(universal);
  backApplied.laws.election = 'none';
  const backActual = computePowers(backApplied, registry, resolveRules(backApplied, registry)).shares;
  for (const g of registry.groups) {
    assert.ok(Math.abs(backActual[g.id] - back.after[g.id]) < 1e-9, `none preview matches applied ${g.id}`);
  }
});

test('election law changes weighted reform support and power explanations', () => {
  const landed = fresh();
  landed.laws.polity = 'constitutional';
  landed.laws.election = 'landed';
  const universal = fresh();
  universal.laws.polity = 'constitutional';
  universal.laws.election = 'universal';
  const supportUniversalUnderLanded = supportFor(landed, 'law', 'election', 'universal', registry, resolveRules(landed, registry));
  const supportUniversalUnderUniversal = supportFor(universal, 'law', 'election', 'universal', registry, resolveRules(universal, registry));
  assert.ok(supportUniversalUnderUniversal > supportUniversalUnderLanded + 10,
    `universal support ${supportUniversalUnderLanded} -> ${supportUniversalUnderUniversal}`);

  const laborLanded = supportFor(landed, 'law', 'labor', 'bargaining', registry, resolveRules(landed, registry));
  const dc = fresh();
  dc.laws.polity = 'constitutional';
  dc.laws.election = 'democraticCentralism';
  const laborDc = supportFor(dc, 'law', 'labor', 'bargaining', registry, resolveRules(dc, registry));
  assert.ok(laborDc > laborLanded, `pro-worker reform support under democratic centralism ${laborDc} > landed ${laborLanded}`);

  const snap = recalculateSnapshot(landed, registry);
  const exp = explainMetric('group:landlords:power', landed, snap, registry);
  assert.match(exp.summary, /选举制度/);
  assert.match(exp.notes.join(' '), /地产选举制/);
  assert.match(exp.formula, /人群选举倍率/);
  assert.ok(exp.terms.some((t) => /人群选举倍率/.test(t.label)));
  assert.ok(exp.terms.some((t) => /地产选举制/.test(t.note ?? '')));

  // 君主专制按税收贡献分配权力：群体解释展示税收贡献、近似档规则与精英多数下限。
  const baseState = fresh();
  const baseSnap = recalculateSnapshot(baseState, registry);
  const landlordExp = explainMetric('group:landlords:power', baseState, baseSnap, registry);
  assert.ok(landlordExp.terms.some((t) => t.label === '税收贡献' && /百万元/.test(t.value)));
  assert.ok(landlordExp.terms.some((t) => t.label === '税收贡献占比' && /%/.test(t.value)));
  assert.ok(landlordExp.terms.some((t) => t.label === '近似档优先规则'));
  assert.ok(landlordExp.terms.some((t) => t.label === '精英多数下限' && /66\.7/.test(t.value) && /三分之二/.test(t.value)));
  assert.match(landlordExp.summary, /税收贡献/);
  const reformExp = explainMetric('law:labor:support:bargaining', baseState, baseSnap, registry);
  assert.match(reformExp.formula, /税收贡献/);
  assert.match(reformExp.summary, /税收贡献/);
  const electionTerm = reformExp.terms.find((t) => t.label === '当前选举制度');
  assert.ok(electionTerm && /君主专制/.test(electionTerm.note ?? ''));

  // 非君主专制的无选举仍按经济收入前二与 5% 上限分配，并在解释中显式出现。
  const repState = fresh();
  repState.laws.polity = 'constitutional';
  repState.laws.election = 'none';
  const repSnap = recalculateSnapshot(repState, registry);
  const repLandlordExp = explainMetric('group:landlords:power', repState, repSnap, registry);
  assert.ok(repLandlordExp.terms.some((t) => t.label === '经济收入贡献' && /%/.test(t.value)));
  assert.ok(repLandlordExp.terms.some((t) => t.label === '无选举分配规则' && t.value === '经济收入前二'));
  assert.match(repLandlordExp.formula, /无选举/);
  const repWorkerExp = explainMetric('group:workers:power', repState, repSnap, registry);
  assert.ok(repWorkerExp.terms.some((t) => t.label === '无选举分配规则' && t.value === '份额上限 5%'));
  const repReformExp = explainMetric('law:labor:support:bargaining', repState, repSnap, registry);
  assert.match(repReformExp.formula, /无选举/);
  assert.match(repReformExp.summary, /无选举/);
  assert.match(repReformExp.summary, /经济收入前二/);
  const repElectionTerm = repReformExp.terms.find((t) => t.label === '当前选举制度');
  assert.ok(repElectionTerm && /经济收入贡献前二/.test(repElectionTerm.note ?? ''));
});

test('election system moves another policy across the reform support floor', () => {
  const make = (election: string): GameState => {
    const s = fresh({ politicalCapital: 100, admin: 100, education: 100, stability: 70 });
    s.laws.polity = 'constitutional';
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