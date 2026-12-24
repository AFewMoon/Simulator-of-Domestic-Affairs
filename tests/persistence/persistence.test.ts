import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createBaseRegistry } from '../../src/content/index';
import { SAVE_FORMAT } from '../../src/persistence/saveSchema';
import {
  SAVE_KEY_V3, SAVE_KEY_V4, SAVE_KEY_V5, SAVE_KEY_V6, createMemoryStorage, createSaveRepository,
  isLegacyV3Save, isLegacyV4Envelope, isLegacyV5Envelope, isSaveEnvelope, reconcileState,
  migrateV3ToV5, migrateV4ToV5, migrateV5ToV6
} from '../../src/persistence/index';
import { commandAdvanceTurn, commandResolveEvent, commandUseTool, createInitialState, selectSnapshot } from '../../src/engine/index';
import type { GameState } from '../../src/engine/index';

const here = dirname(fileURLToPath(import.meta.url));
const fixtureDir = join(here, '..', 'fixtures');
const content = createBaseRegistry();
const v3Raw = JSON.parse(readFileSync(join(fixtureDir, 'v3-save.json'), 'utf8')) as Record<string, unknown>;
const popSum = (s: GameState): number => Object.values(s.groups).reduce((a, g) => a + g.pop, 0);
const v4StateFromCurrent = (): Record<string, unknown> => {
  const s = createInitialState(content);
  const g = s.groups;
  const farmers = {
    pop: g.farmLaborers.pop + g.peasants.pop,
    wealth: g.farmLaborers.wealth + g.peasants.wealth,
    approval: 46, radicalism: 14, organization: 18, realIncome: g.peasants.realIncome, baselineReal: g.peasants.baselineReal
  };
  const owners = {
    pop: g.pettyBourgeois.pop + 120, wealth: g.pettyBourgeois.wealth + g.capitalists.wealth,
    approval: 55, radicalism: 7, organization: 30, realIncome: g.pettyBourgeois.realIncome, baselineReal: g.pettyBourgeois.baselineReal
  };
  const legacy: Record<string, any> = JSON.parse(JSON.stringify(s));
  legacy.schemaVersion = 4;
  legacy.groups = { farmers, workers: g.workers, owners, landlords: g.landlords, intellectuals: g.intellectuals };
  legacy.laws = { suffrage: 'census', labor: 'tolerate', tax: 'consumption', expression: 'censorship', education: 'charity', research: 'guild', admin: 'patronage', welfare: 'parish' };
  legacy.techs = ['seed', 'standard', 'publicEdu'];
  legacy.treasury = s.treasury / 21; legacy.debt = s.debt / 21; legacy.landAnnuity = 0;
  legacy.sectors.agriculture.capital /= 2.4; legacy.sectors.agriculture.stock /= 2;
  legacy.sectors.industry.capital /= 2.4; legacy.sectors.industry.stock /= 2;
  legacy.history = legacy.history.map((h: any) => ({ ...h, gdp: h.gdp / 21, debt: h.debt / 21 }));
  if (s.reference) {
    legacy.reference = {
      current: { ...s.reference.current, gdp: s.reference.current.gdp / 21 },
      previous: s.reference.previous ? { ...s.reference.previous, gdp: s.reference.previous.gdp / 21 } : null,
      capacityGdp: s.reference.capacityGdp / 21
    };
  }
  delete legacy.policyLocks; delete legacy.lawCooldowns; delete legacy.relationCooldowns;
  delete legacy.toolCooldowns; delete legacy.toolHistory; delete legacy.agLand; delete legacy.railLevel; delete legacy.logSeq;
  return legacy;
};

test('v3 save migrates to v6: 7 groups at 64.8M, polity/tax/expression mapping, scaled economy, legacy key kept', () => {
  const storage = createMemoryStorage({ [SAVE_KEY_V3]: JSON.stringify(v3Raw) });
  const repo = createSaveRepository(storage, content);
  const loaded = repo.load();
  assert.ok(loaded);
  assert.equal(loaded!.migratedFrom, 'v3');
  const s = loaded!.state;
  assert.equal(s.schemaVersion, 6);
  assert.deepEqual(s.reports, []);
  assert.equal(s.pendingReport, null);
  assert.equal(s.activePromise, null);
  assert.ok(s.reportBaseline === null || typeof s.reportBaseline === 'object');
  assert.equal(Object.keys(s.groups).length, 7);
  assert.equal('farmers' in (s.groups as unknown as Record<string, unknown>), false);
  assert.equal('owners' in (s.groups as unknown as Record<string, unknown>), false);
  assert.equal('professionals' in (s.groups as unknown as Record<string, unknown>), false);
  assert.ok(s.groups.intellectuals.pop > 0 && s.groups.farmLaborers.pop > 0 && s.groups.peasants.pop > 0);
  assert.ok(Math.abs(popSum(s) - 6480) < 1e-3, 'migrated population 64.8M, got ' + popSum(s));
  assert.equal('metrics' in (s as unknown as Record<string, unknown>), false);
  assert.equal('tab' in (s as unknown as Record<string, unknown>), false);
  assert.equal('version' in (s as unknown as Record<string, unknown>), false);
  assert.equal(s.laws.polity, 'constitutional', 'suffrage census maps to constitutional polity');
  assert.equal(s.laws.election, 'none', '旧档无选举制度时补默认无选举');
  assert.equal('suffrage' in s.laws, false);
  assert.equal(s.laws.expression, 'prohibit', 'censorship maps to prohibit publication');
  assert.equal(s.laws.labor, 'ban');
  const legacyTreasury = (v3Raw.treasury as number) * 21;
  assert.ok(Math.abs(s.treasury - legacyTreasury) < 1e-6, 'treasury scaled ×21');
  assert.equal(s.agLand, 100);
  assert.equal(s.railLevel, 0);
  assert.deepEqual(s.policyLocks, {});
  assert.deepEqual(s.toolHistory, []);
  assert.equal(s.turn, 6);
  assert.ok(s.reference && Number.isFinite(s.reference.current.gdp) && s.reference.current.gdp > 100);
  assert.ok(s.logSeq >= s.logs.length);

  const storedV6 = JSON.parse(storage.getItem(SAVE_KEY_V6) || 'null');
  assert.equal(isSaveEnvelope(storedV6), true);
  assert.equal(storedV6.schemaVersion, 6);
  assert.ok(storage.getItem(SAVE_KEY_V3), 'old v3 key preserved');

  const snap = selectSnapshot(s, content);
  assert.ok(Math.abs(snap.metrics.gdp - s.reference!.current.gdp) / s.reference!.current.gdp < 1e-3, 'migrated snapshot gdp consistent');
  assert.ok(snap.metrics.population > 0 && snap.metrics.exports > 0 && Number.isFinite(snap.metrics.living));
  if (s.currentEvent) assert.equal(commandResolveEvent(s, 0, content).ok, true);
  assert.equal(commandAdvanceTurn(s, content).ok, true);
  const after = selectSnapshot(s, content);
  assert.ok(Number.isFinite(after.metrics.gdp) && Number.isFinite(after.metrics.living) && Number.isFinite(after.metrics.gini));
});

test('v4 envelope migrates to v6: 5 groups become 7, laws remapped, new fields defaulted, v6 written', () => {
  const legacyState = v4StateFromCurrent();
  assert.equal(isLegacyV4Envelope({ format: SAVE_FORMAT, schemaVersion: 4, state: legacyState }), true);
  const storage = createMemoryStorage({
    [SAVE_KEY_V4]: JSON.stringify({ format: SAVE_FORMAT, schemaVersion: 4, savedAt: new Date().toISOString(), content: { id: 'base', version: '4.0.0' }, state: legacyState })
  });
  const repo = createSaveRepository(storage, content);
  const loaded = repo.load();
  assert.ok(loaded);
  assert.equal(loaded!.migratedFrom, 'v4');
  const s = loaded!.state;
  assert.equal(s.schemaVersion, 6);
  assert.equal(s.pendingReport, null);
  assert.deepEqual(s.promiseHistory, []);
  assert.equal(Object.keys(s.groups).length, 7);
  assert.ok(Math.abs(popSum(s) - 6480) < 1e-3, 'v4 population rescaled to 64.8M, got ' + popSum(s));
  assert.equal(s.laws.polity, 'constitutional');
  assert.equal(s.laws.tax, 'proportional', 'indirect consumption tax maps to proportional tax');
  assert.equal(s.laws.expression, 'prohibit');
  assert.ok(Math.abs(s.treasury - (legacyState.treasury as number) * 21) < 1e-6, 'treasury rescaled ×21');
  assert.ok(Math.abs(s.sectors.agriculture.capital - (legacyState.sectors as any).agriculture.capital * 2.4) < 1e-6, 'sector capital rescaled');
  assert.equal(s.agLand, 100);
  assert.equal(s.railLevel, 0);
  assert.deepEqual(s.toolCooldowns, {});
  assert.deepEqual(s.lawCooldowns, {});
  assert.deepEqual(s.relationCooldowns, {});
  assert.deepEqual(s.toolHistory, []);
  assert.deepEqual(s.policyLocks, {});
  assert.ok(Array.isArray(s.techs) && s.techs.includes('seed'));
  const storedV6 = JSON.parse(storage.getItem(SAVE_KEY_V6) || 'null');
  assert.equal(isSaveEnvelope(storedV6), true);
  assert.ok(storage.getItem(SAVE_KEY_V4), 'old v4 key preserved');
  const snap = selectSnapshot(s, content);
  assert.ok(Number.isFinite(snap.metrics.gdp) && Number.isFinite(snap.metrics.living) && Math.abs(snap.metrics.living - 100) < 25);
  if (s.currentEvent) commandResolveEvent(s, 0, content);
  assert.equal(commandAdvanceTurn(s, content).ok, true);
});

test('v6 round-trip preserves state, governance fields and envelope metadata', () => {
  const state = createInitialState(content);
  for (let i = 0; i < 3; i++) {
    if (state.currentEvent) commandResolveEvent(state, 0, content);
    commandAdvanceTurn(state, content);
  }
  assert.equal(commandUseTool(state, 'exportPromo', undefined, content).ok, true);
  state.reports.push({
    id: 'R1850-T1', year: 1850, turn: 1, periodLabel: '1846—1850', country: '澜川帝国', centralOrgan: '内政署',
    metrics: state.reportBaseline!, prevMetrics: state.reportBaseline!,
    groups: [{ groupId: 'workers', name: '工人', popShare: 0.14, power: 10, approval: 50, approvalDelta: 0, radicalism: 10, radicalismDelta: 0, realIncome: 1, incomeDeltaPct: 0, organization: 20, mood: '观望', sentiment: '测试心声', expectation: '测试期许' }],
    highlights: ['测试摘要'], createdAtTurn: 1
  });
  const storage = createMemoryStorage();
  const repo = createSaveRepository(storage, content);
  repo.save(state);
  const raw = JSON.parse(storage.getItem(SAVE_KEY_V6) || 'null');
  assert.equal(isSaveEnvelope(raw), true);
  assert.equal(raw.schemaVersion, 6);
  assert.equal(raw.content.id, 'base');
  const loaded = repo.load();
  assert.ok(loaded);
  assert.equal(loaded!.migratedFrom, undefined);
  assert.deepEqual(loaded!.state, state);
  assert.equal(loaded!.state.toolHistory.length, 1);
  assert.ok(loaded!.state.toolCooldowns.exportPromo > 0);
  assert.equal(loaded!.state.reports.length, 1);
  assert.ok(loaded!.state.logs.length > 0 && loaded!.state.logs[0].details.length > 0);
  assert.equal(loaded!.warnings.length, 0);
  repo.clear();
  assert.equal(storage.getItem(SAVE_KEY_V6), null);
});

test('v5 envelope migrates to v6: governance defaults added, v6 written, v5 key preserved', () => {
  const state = createInitialState(content);
  for (let i = 0; i < 4; i++) {
    if (state.currentEvent) commandResolveEvent(state, 0, content);
    commandAdvanceTurn(state, content);
  }
  const v5State = JSON.parse(JSON.stringify(state)) as Record<string, any>;
  v5State.schemaVersion = 5;
  delete v5State.reports; delete v5State.pendingReport; delete v5State.reportBaseline;
  delete v5State.activePromise; delete v5State.promiseHistory;
  const envelope = { format: SAVE_FORMAT, schemaVersion: 5, savedAt: new Date().toISOString(), content: { id: 'base', version: '5.0.0' }, state: v5State };
  assert.equal(isLegacyV5Envelope(envelope), true);
  const storage = createMemoryStorage({
    [SAVE_KEY_V6]: '{broken',
    [SAVE_KEY_V5]: JSON.stringify(envelope)
  });
  const repo = createSaveRepository(storage, content);
  const loaded = repo.load();
  assert.ok(loaded);
  assert.equal(loaded!.migratedFrom, 'v5');
  const s = loaded!.state;
  assert.equal(s.schemaVersion, 6);
  assert.equal(s.turn, 4);
  assert.deepEqual(s.reports, []);
  assert.equal(s.pendingReport, null);
  assert.equal(s.activePromise, null);
  assert.deepEqual(s.promiseHistory, []);
  assert.ok(s.reportBaseline === null || typeof s.reportBaseline === 'object');
  assert.equal(s.laws.expression, state.laws.expression, 'v5 expression choice preserved');
  const stored = JSON.parse(storage.getItem(SAVE_KEY_V6) || 'null');
  assert.equal(isSaveEnvelope(stored), true);
  assert.equal(stored.schemaVersion, 6);
  assert.ok(storage.getItem(SAVE_KEY_V5), 'old v5 key preserved');
  const cloned = structuredClone(v5State) as Record<string, any>;
  cloned.schemaVersion = 5;
  const direct = migrateV5ToV6(cloned, content);
  assert.equal(direct.schemaVersion, 6);
  assert.equal(direct.turn, 4);
});

test('corrupt saves fall back cleanly through v5/v4 to v3 without throwing', () => {
  assert.equal(isLegacyV3Save({ version: 3 }), false);
  assert.equal(isSaveEnvelope({ format: SAVE_FORMAT, schemaVersion: 6 }), false);
  assert.equal(isLegacyV5Envelope({ format: SAVE_FORMAT, schemaVersion: 5, state: {} }), true);
  assert.equal(createSaveRepository(createMemoryStorage({ [SAVE_KEY_V6]: '{not json' }), content).load(), null);
  assert.equal(createSaveRepository(createMemoryStorage({ [SAVE_KEY_V6]: JSON.stringify({ format: 'x', schemaVersion: 6 }) }), content).load(), null);
  assert.equal(createSaveRepository(createMemoryStorage({ [SAVE_KEY_V5]: JSON.stringify({ format: 'x', schemaVersion: 5 }) }), content).load(), null);
  assert.equal(createSaveRepository(createMemoryStorage({ [SAVE_KEY_V4]: JSON.stringify({ format: 'x', schemaVersion: 4 }) }), content).load(), null);
  assert.equal(createSaveRepository(createMemoryStorage({ [SAVE_KEY_V3]: JSON.stringify({ version: 3 }) }), content).load(), null);
  const fallbackV3 = createSaveRepository(createMemoryStorage({
    [SAVE_KEY_V6]: 'corrupt', [SAVE_KEY_V5]: 'corrupt', [SAVE_KEY_V4]: 'corrupt', [SAVE_KEY_V3]: JSON.stringify(v3Raw)
  }), content).load();
  assert.equal(fallbackV3?.migratedFrom, 'v3');
  const fallbackV4 = createSaveRepository(createMemoryStorage({
    [SAVE_KEY_V6]: 'corrupt', [SAVE_KEY_V5]: 'corrupt',
    [SAVE_KEY_V4]: JSON.stringify({ format: SAVE_FORMAT, schemaVersion: 4, state: v4StateFromCurrent() }),
    [SAVE_KEY_V3]: JSON.stringify(v3Raw)
  }), content).load();
  assert.equal(fallbackV4?.migratedFrom, 'v4');
  const fallbackV5 = createSaveRepository(createMemoryStorage({
    [SAVE_KEY_V6]: 'corrupt',
    [SAVE_KEY_V5]: JSON.stringify({ format: SAVE_FORMAT, schemaVersion: 5, state: createInitialState(content) }),
    [SAVE_KEY_V4]: JSON.stringify({ format: SAVE_FORMAT, schemaVersion: 4, state: v4StateFromCurrent() })
  }), content).load();
  assert.equal(fallbackV5?.migratedFrom, 'v5');
});

test('reconcileState aligns v6 state after content removal, validates tools/locks/cooldowns/reports, picks defaults', () => {
  const state = migrateV3ToV5(v3Raw, content);
  state.techs = ['seed', 'removedTech'];
  state.eventHistory = ['machines', 'removedEvent', 'schools'];
  state.laws.polity = 'removed-option';
  (state.laws as Record<string, string>).removedGroup = 'x';
  state.pendingReform = { kind: 'law', key: 'polity', target: 'removed-option', support: 50, cost: 12, name: 'x', remaining: 2, duration: 4 };
  (state.groups as unknown as Record<string, unknown>).unknownGroup = { pop: 1, wealth: 1, approval: 50, radicalism: 0, organization: 10, realIncome: 1, baselineReal: 1 };
  (state.sectors as unknown as Record<string, unknown>).unknownSector = { relation: 'x', tech: 1, capital: 1, price: 1, stock: 1 };
  state.sectors.industry.relation = 'removedRelation';
  state.policyLocks = { tax: true, removedPolicy: true };
  state.lawCooldowns = { education: 3, removedLawGroup: 3 };
  state.relationCooldowns = { agriculture: 2, removedSector: 2 };
  state.toolCooldowns = { exportPromo: 2, removedTool: 2 };
  state.toolHistory = [
    { turn: 1, year: 1850, quarter: 1, toolId: 'exportPromo', name: '促进出口' },
    { turn: 2, year: 1850, quarter: 2, toolId: 'removedTool', name: '已移除工具' }
  ];
  state.modifiers = [
    { id: 'm1', label: 'x', toolId: 'exportPromo', modifiers: [{ key: 'trade.exportBoost', op: 'add', value: 0.8 }], expiresTurn: 4 },
    { id: 'm2', label: 'y', toolId: 'removedTool', modifiers: [{ key: 'trade.exportBoost', op: 'add', value: 0.1 }], expiresTurn: 4 },
    { id: 'm3', label: 'bad', modifiers: null as any }
  ];
  state.currentEvent = 'removedEvent';
  state.reports = [
    {
      id: 'good', year: 1854, turn: 16, periodLabel: '1850—1854', country: '澜川帝国', centralOrgan: '内政署',
      metrics: createInitialState(content).reportBaseline!, prevMetrics: createInitialState(content).reportBaseline!,
      groups: [{ groupId: 'workers', name: '工人', popShare: 0.1, power: 10, approval: 50, approvalDelta: 0, radicalism: 10, radicalismDelta: 0, realIncome: 1, incomeDeltaPct: 0, organization: 20, mood: '观望', sentiment: 'x', expectation: 'y' }],
      highlights: ['h'], createdAtTurn: 16
    },
    {
      id: 'badGroup', year: 1858, turn: 32, periodLabel: '1854—1858', country: '澜川帝国', centralOrgan: '内政署',
      metrics: createInitialState(content).reportBaseline!, prevMetrics: createInitialState(content).reportBaseline!,
      groups: [{ groupId: 'removedGroup', name: '未知', popShare: 0.1, power: 10, approval: 50, approvalDelta: 0, radicalism: 10, radicalismDelta: 0, realIncome: 1, incomeDeltaPct: 0, organization: 20, mood: '观望', sentiment: 'x', expectation: 'y' }],
      highlights: ['h'], createdAtTurn: 32
    }
  ] as any;
  state.pendingReport = state.reports[1];
  state.activePromise = { promiseId: 'removedPromise', title: 'x', desc: 'x', chosenTurn: 1, chosenYear: 1850, dueTurn: 17, dueYear: 1854, baseline: state.reportBaseline! };
  state.promiseHistory = [{ promiseId: 'removedPromise', title: 'x', fulfilled: true, summary: 'x', rewardText: 'x', appliedTurn: 17 }];
  const warnings = reconcileState(state, content);
  assert.equal(state.schemaVersion, 6);
  assert.deepEqual(state.reports.map((r) => r.id), ['good']);
  assert.equal(state.pendingReport, null, 'pending report pointing to removed report is cleared');
  assert.equal(state.activePromise, null, 'unknown promise cleared');
  assert.ok(warnings.length >= 6, 'warnings=' + warnings.length);
  assert.deepEqual(state.techs, ['seed']);
  assert.deepEqual(state.eventHistory, ['machines', 'schools']);
  assert.equal(state.laws.polity, 'monarchyAbs');
  assert.equal(state.laws.expression, 'prohibit');
  assert.equal('removedGroup' in state.laws, false);
  assert.equal(state.laws.election, 'none', '缺失的选举制度由 reconcile 补默认');
  assert.equal(state.pendingReform, null);
  assert.equal(state.currentEvent, null);
  assert.equal('unknownGroup' in (state.groups as unknown as Record<string, unknown>), false);
  assert.equal('unknownSector' in (state.sectors as unknown as Record<string, unknown>), false);
  assert.equal(state.sectors.industry.relation, 'workshop');
  assert.deepEqual(state.policyLocks, { tax: true });
  assert.deepEqual(state.lawCooldowns, { education: 3 });
  assert.deepEqual(state.relationCooldowns, { agriculture: 2 });
  assert.deepEqual(state.toolCooldowns, { exportPromo: 2 });
  assert.deepEqual(state.toolHistory.map((r) => r.toolId), ['exportPromo']);
  assert.deepEqual(state.modifiers.map((m) => m.id), ['m1']);
  assert.ok(Number.isFinite(selectSnapshot(state, content).metrics.gdp));
  if (state.currentEvent) assert.equal(commandResolveEvent(state, 0, content).ok, true);
  assert.equal(commandAdvanceTurn(state, content).ok, true);
});

test('v6 save from before election law loads with default none; unknown election option reconciles to none', () => {
  const storage = createMemoryStorage();
  const repo = createSaveRepository(storage, content);
  const original = createInitialState(content);
  repo.save(original);
  const envelope = JSON.parse(storage.getItem(SAVE_KEY_V6) || 'null');
  delete envelope.state.laws.election;
  storage.setItem(SAVE_KEY_V6, JSON.stringify(envelope));
  const loaded = repo.load();
  assert.ok(loaded);
  assert.equal(loaded!.state.laws.election, 'none');
  assert.ok(Math.abs(loaded!.state.groups.farmLaborers.pop - 2850) < 1e-9);

  loaded!.state.laws.election = 'removedElection';
  const warnings = reconcileState(loaded!.state, content);
  assert.equal(loaded!.state.laws.election, 'none');
  assert.ok(warnings.some((w) => /选举|election|法律/.test(w)), 'warnings=' + warnings.join(' | '));
});