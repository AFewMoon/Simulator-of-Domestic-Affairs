import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import { BASE_PACK } from '../../src/content/packs/base/index';
import { buildContentRegistry } from '../../src/content/registry';
import { validateRegistry } from '../../src/content/validate';
import type { ContentPack, LawDef, TechDef, EventDef } from '../../src/content/schema';
import { startReformWithRoll } from '../helpers/reformAttempt';

test('base content pack counts and static validation', () => {
  const registry = createBaseRegistry();
  assert.equal(registry.counts.groups, 7);
  assert.equal(registry.counts.sectors, 2);
  assert.equal(registry.counts.lawGroups, 9);
  assert.equal(registry.counts.laws, 40);
  assert.equal(registry.counts.techBranches, 3);
  assert.equal(registry.counts.techs, 24);
  assert.equal(registry.counts.events, 27);
  assert.equal(registry.counts.policies, 10);
  assert.equal(registry.counts.tools, 6);
  assert.equal(registry.counts.promises, 6);
  const errors = validateRegistry(registry).filter((i) => i.level === 'error');
  assert.deepEqual(errors, []);
  const techCost = registry.techs.reduce((sum, t) => sum + t.cost, 0);
  assert.equal(techCost, 3120);
  assert.deepEqual(registry.groups.map((g) => g.id), ['farmLaborers', 'peasants', 'landlords', 'workers', 'pettyBourgeois', 'intellectuals', 'capitalists']);
  assert.equal(registry.groups.reduce((s, g) => s + g.pop, 0), 6480);
  assert.deepEqual(registry.lawGroups.find((g) => g.id === 'polity')?.options.map((o) => o.name), ['独裁专制', '君主专制', '君主立宪制', '总统制', '半总统制', '议会制', '委员会制']);
  assert.deepEqual(registry.getLawGroup('election')?.options.map((o) => o.name), ['无选举（世袭任命）', '地产选举制', '资产选举制', '普选制', '民主集中制']);
  assert.deepEqual(registry.getLawGroup('election')?.options.map((o) => o.stage), [1, 2, 3, 4, 5]);
  assert.equal(registry.lawGroups.findIndex((g) => g.id === 'election'), registry.lawGroups.findIndex((g) => g.id === 'polity') + 1);
  assert.deepEqual(registry.getLawGroup('election')?.options[0].modifiers, [
    { key: 'elections.incomeTopTwoOnly', op: 'set', value: 1 },
    { key: 'elections.incomeTopTwoCap', op: 'set', value: 5 }
  ]);
  assert.deepEqual(registry.getLawGroup('tax')?.options.map((o) => o.id), ['poll', 'proportional', 'income', 'property']);
  assert.equal(registry.getLaw('expression', 'prohibit')?.name, '禁止出版');
  assert.deepEqual(registry.getLawGroup('expression')?.options.map((o) => o.id), ['prohibit', 'censorship', 'license', 'free']);
  assert.deepEqual(registry.getLawGroup('expression')?.options.map((o) => o.stage), [1, 2, 3, 4]);
  assert.equal(registry.getLaw('expression', 'censorship')?.name, '出版审查');
  assert.deepEqual(registry.getLawGroup('polity')?.options.map((o) => o.stage), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(registry.promises.length === 6 && registry.promises.every((p) => p.target > 0));
  assert.deepEqual(registry.getLawGroup('labor')?.options[0].modifiers.some((m) => m.key === 'labor.wageMod'), true);
  assert.ok(registry.getRelation('agriculture', 'agriCorp'), '农产公司');
  assert.deepEqual(registry.tools.map((t) => t.id), ['luxuryTax', 'agitate', 'exportPromo', 'factoryJobs', 'reclaim', 'railway']);
});

test('content validation reports broken references, modifiers, paths and prefs', () => {
  const broken = structuredClone(BASE_PACK) as ContentPack;
  broken.groups.push({ ...broken.groups[0] });
  broken.techs.push({ ...broken.techs[0] });
  const law = broken.lawGroups[0].options[0];
  law.modifiers = [{ key: 'not.a.key' as never, op: 'add', value: 1 }];
  delete (law.prefs as Partial<LawDef['prefs']>).farmLaborers;
  broken.events[0].condition = { path: 'groups.unknown.approval', op: 'gte', value: 1 };
  const registry = buildContentRegistry([broken]);
  const messages = validateRegistry(registry).filter((i) => i.level === 'error').map((i) => i.message).join('\n');
  assert.match(messages, /人群 ID 重复/);
  assert.match(messages, /科技 ID 重复/);
  assert.match(messages, /未知修正键/);
  assert.match(messages, /缺少人群/);
  assert.match(messages, /未知人群/);
});

test('extension pack: new law option, tech, event and tool work without engine or UI changes', async () => {
  const pack = structuredClone(BASE_PACK) as ContentPack;
  pack.id = 'test-ext';
  pack.version = '1.0.0';

  const prefs = { farmLaborers: 0, peasants: 0, landlords: 0, workers: 0, pettyBourgeois: 0, intellectuals: 0, capitalists: 0 };
  const extraLaw: LawDef = {
    id: 'testOption', name: '测试法选项', desc: '仅由测试内容包提供的选项。', effect: '稳定 +1',
    prefs, modifiers: [{ key: 'welfare.stabilityBonus', op: 'add', value: 1 }]
  };
  pack.lawGroups[0].options.push(extraLaw);

  const extraTech: TechDef = {
    id: 'testTech', branch: 'know', tier: 1, name: '测试科技', cost: 1, requires: [],
    desc: '测试科技描述。', onResearch: [{ kind: 'resource', target: 'education', delta: 1 }],
    modifiers: [{ key: 'tech.tpRate', op: 'add', value: 0.1 }]
  };
  pack.techs.push(extraTech);

  const extraEvent: EventDef = {
    id: 'testEvent', title: '测试事件', text: '测试事件文本。',
    condition: { path: 'turn', op: 'gte', value: 0 },
    choices: [
      { id: 'a', label: '选项甲', effects: [{ kind: 'resource', target: 'stability', delta: 1 }] },
      { id: 'b', label: '选项乙', effects: [{ kind: 'resource', target: 'stability', delta: -1 }] }
    ]
  };
  pack.events.push(extraEvent);
  pack.tools.push({
    id: 'testTool', name: '测试工具', desc: '测试用政策工具。', icon: 'coin', category: 'fiscal',
    costPolitical: 1, costTreasury: 1, duration: 2, cooldown: 1,
    onActivate: [], modifiers: [{ key: 'trade.exportBoost', op: 'add', value: 0.1 }]
  });
  assert.equal(validateRegistry(buildContentRegistry([pack])).filter((i) => i.level === 'error').length, 0);

  const { createInitialState, commandResearchTech, commandResolveEvent, commandAdvanceTurn, commandUseTool, selectSnapshot } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const { techView } = await import('../../src/app/views/tech');
  const { financeView } = await import('../../src/app/views/finance');
  const { eventHTML } = await import('../../src/app/components/event');

  const content = buildContentRegistry([pack]);
  const state = createInitialState(content);
  assert.equal(content.counts.laws, 41);
  assert.equal(content.counts.techs, 25);
  assert.equal(content.counts.events, 28);
  assert.equal(content.counts.tools, 7);

  state.techPoints = 10;
  const eduBefore = state.education;
  const research = commandResearchTech(state, 'testTech', content);
  assert.equal(research.ok, true);
  assert.equal(state.education, eduBefore + 1);
  assert.equal(selectSnapshot(state, content).rules.tech.tpRate, 0.1);

  state.politicalCapital = 100;
  state.treasury = 200;
  const reform = startReformWithRoll(state, 'law', pack.lawGroups[0].id, 'testOption', content);
  assert.equal(reform.ok, true);
  for (let i = 0; i < 6; i++) {
    if (state.currentEvent) commandResolveEvent(state, 0, content);
    assert.equal(commandAdvanceTurn(state, content).ok, true);
    if (state.laws.testOption === 'testOption' || state.laws.polity === 'testOption') break;
  }
  assert.equal(state.laws[pack.lawGroups[0].id], 'testOption');

  state.currentEvent = 'testEvent';
  const stabBefore = state.stability;
  const resolved = commandResolveEvent(state, 0, content);
  assert.equal(resolved.ok, true);
  assert.ok(state.stability >= stabBefore);
  assert.equal(state.currentEvent, null);

  state.treasury = 200; state.politicalCapital = 100;
  assert.equal(commandUseTool(state, 'testTool', undefined, content).ok, true);
  const snapAfterTool = selectSnapshot(state, content);
  assert.ok(snapAfterTool.economy.exports > 0);

  const ctx = { state, snapshot: selectSnapshot(state, content), content };
  assert.match(renderModal({ type: 'law', groupId: pack.lawGroups[0].id }, ctx)?.html ?? '', /测试法选项/);
  assert.match(renderModal({ type: 'report' }, ctx)?.html ?? '', /尚无施政报告/);
  assert.match(renderModal({ type: 'group', groupId: 'workers' }, ctx)?.html ?? '', /工人档案/);
  assert.match(renderModal({ type: 'explain', key: 'kpi:gdp' }, ctx)?.html ?? '', /计算逻辑/);
  assert.match(techView(ctx), /测试科技/);
  assert.match(financeView(ctx), /测试工具/);
  state.currentEvent = 'testEvent';
  assert.match(eventHTML(ctx), /测试事件/);
});

test('election law modal previews seven-group power redistribution and politics view names current election', async () => {
  const { createInitialState, selectSnapshot } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const { politicsView } = await import('../../src/app/views/politics');
  const content = createBaseRegistry();
  const state = createInitialState(content);
  const ctx = { state, snapshot: selectSnapshot(state, content), content };
  const html = renderModal({ type: 'law', groupId: 'election' }, ctx)?.html ?? '';
  assert.match(html, /选举制度改革/);
  assert.match(html, /当前选举制度：无选举（世袭任命）/);
  assert.match(html, /权力份额推演/);
  assert.match(html, /现行 → 普选制/);
  assert.match(html, /君主专制下政治权力按各群体税收贡献分配/);
  assert.match(html, /相对现行制度无人获益/);
  assert.doesNotMatch(html, /主要受益：自耕农/);
  assert.match(html, /合计 100%/);
  // 非君主专制政体下，不同选举制度仍会改变份额并标出主要受益群体。
  const republic = structuredClone(state);
  republic.laws.polity = 'constitutional';
  const republicHtml = renderModal({ type: 'law', groupId: 'election' }, { state: republic, snapshot: selectSnapshot(republic, content), content })?.html ?? '';
  assert.match(republicHtml, /主要受益：自耕农/);

  const page = politicsView({ ...ctx, ui: { logFilter: 'all', toolTargets: {} } } as any);
  assert.match(page, /选举制度「无选举（世袭任命）」/);
  assert.match(page, /按政治权力从高到低/);
  assert.doesNotMatch(page, /无选举（世袭任命）按各群体税前总收入贡献排名/);
  assert.doesNotMatch(page, /地产选举制让地主与自耕农拥有最高选举倍率/);
});

test('law and relation modals show current election and 25% support floor; low-support options are disabled', async () => {
  const { createInitialState, selectSnapshot, explainMetric } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const content = createBaseRegistry();

  const base = createInitialState(content);
  base.admin = 100; base.education = 100; base.politicalCapital = 100;
  const baseCtx = { state: base, snapshot: selectSnapshot(base, content), content };
  const baseLaw = renderModal({ type: 'law', groupId: 'labor' }, baseCtx)?.html ?? '';
  assert.match(baseLaw, /当前政体：/);
  assert.match(baseLaw, /当前选举制度：无选举（世袭任命）/);
  assert.match(baseLaw, /加权支持低于 25% 的选项无法启动/);
  assert.match(baseLaw, /通过概率/);
  assert.match(baseLaw, /未通过不退资本并进入 2 季冷却/);
  // 君主专制下地主与资本家合计占三分之二，重分劳动的「工厂法与工会保障」在初始结构即低于门槛；
  // 维护旧秩序的「禁止结社」仍可推动。
  const baseFactoryCard = baseLaw.split('<div class="option-card').find((chunk) => chunk.includes('data-target="factory"')) ?? '';
  assert.ok(baseFactoryCard.length > 0, 'factory card rendered');
  assert.match(baseFactoryCard, /支持不足/);
  assert.match(baseFactoryCard, /低于 25% 支持门槛，无法启动/);
  assert.match(baseFactoryCard, /disabled>支持不足</);
  const baseBanCard = baseLaw.split('<div class="option-card').find((chunk) => chunk.includes('data-target="ban"')) ?? '';
  assert.ok(baseBanCard.length > 0, 'ban card rendered');
  assert.doesNotMatch(baseBanCard, /支持不足/);
  assert.match(baseBanCard, /推动改革/);

  const universal = createInitialState(content);
  universal.admin = 100; universal.education = 100; universal.politicalCapital = 100;
  universal.laws.polity = 'constitutional';
  universal.laws.election = 'universal';
  const uniCtx = { state: universal, snapshot: selectSnapshot(universal, content), content };
  const html = renderModal({ type: 'law', groupId: 'labor' }, uniCtx)?.html ?? '';
  assert.match(html, /当前选举制度：普选制/);
  assert.match(html, /支持不足/);
  assert.match(html, /低于 25% 支持门槛，无法启动/);
  const banCard = html.split('<div class="option-card').find((chunk) => chunk.includes('data-target="ban"')) ?? '';
  assert.ok(banCard.length > 0, 'ban card rendered');
  assert.match(banCard, /通过概率 \d+%/);
  assert.match(banCard, /disabled>支持不足</);

  const rel = renderModal({ type: 'relation', sector: 'industry' } as any, uniCtx)?.html ?? '';
  assert.match(rel, /当前选举制度：普选制/);
  assert.match(rel, /低于 25% 支持门槛的选项无法启动/);
  assert.match(rel, /通过概率/);
  assert.match(rel, /未通过不退资本并进入 2 季冷却/);

  const snap = selectSnapshot(universal, content);
  const ex = explainMetric('law:labor:support:ban', universal, snap, content);
  if (!ex) throw new Error('explainMetric returned null');
  assert.ok(ex.terms.some((t) => t.label === '当前政体'));
  assert.ok(ex.terms.some((t) => t.label === '当前选举制度'));
  assert.ok(ex.terms.some((t) => t.label === '最低支持门槛' && t.note?.includes('无法启动')));
  assert.ok(ex.terms.some((t) => t.label === '通过概率' && t.value.endsWith('%')));
  assert.ok(ex.terms.some((t) => t.label === '失败代价' && /2 季冷却/.test(t.value)));
  assert.match(ex.summary, /无法启动/);
  assert.match(ex.summary, /通过概率/);
});

test('relation modal previews superstructure power shifts; cards, group modal and explainers expose relation multipliers', async () => {
  const { createInitialState, selectSnapshot, explainMetric } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const { relationCard } = await import('../../src/app/components/primitives');
  const { politicsView } = await import('../../src/app/views/politics');
  const content = createBaseRegistry();
  const state = createInitialState(content);
  const ctx = { state, snapshot: selectSnapshot(state, content), content };

  const agHtml = renderModal({ type: 'relation', sector: 'agriculture' } as any, ctx)?.html ?? '';
  assert.match(agHtml, /现行生产关系：/);
  assert.match(agHtml, /上层建筑倍率/);
  assert.match(agHtml, /地主 ×1\.35/);
  assert.match(agHtml, /雇农 ×0\.9/);
  assert.equal((agHtml.match(/class="power-preview"/g) ?? []).length, 3, 'three non-current agriculture relation previews');
  assert.equal((agHtml.match(/class="power-preview-row"/g) ?? []).length, 21, '7 groups × 3 previews');
  assert.match(agHtml, /主要受益/);
  assert.match(agHtml, /合计 100%/);
  assert.match(agHtml, /现行 → 自耕农小农制/);

  const indHtml = renderModal({ type: 'relation', sector: 'industry' } as any, ctx)?.html ?? '';
  assert.match(indHtml, /工人 ×1\.35/);
  assert.match(indHtml, /资本家 ×0\.85/);
  assert.match(indHtml, /生产关系共同塑造权力份额/);
  assert.equal((indHtml.match(/class="power-preview-row"/g) ?? []).length, 21, '7 groups × 3 previews');

  const agCard = relationCard('agriculture', ctx as any);
  assert.match(agCard, /上层建筑倍率/);
  assert.match(agCard, /地主 ×1\.35/);
  const indCard = relationCard('industry', ctx as any);
  assert.match(indCard, /小市民 ×1\.1/);

  const snap = selectSnapshot(state, content);
  const powerEx = explainMetric('group:landlords:power', state, snap, content);
  assert.ok(powerEx.terms.some((t) => t.label === '税收贡献' && /百万元/.test(t.value)));
  assert.ok(powerEx.terms.some((t) => t.label === '税收贡献占比' && /%/.test(t.value)));
  assert.ok(powerEx.terms.some((t) => t.label === '近似档优先规则'));
  assert.ok(powerEx.terms.some((t) => t.label === '精英多数下限' && /66\.7/.test(t.value) && /三分之二/.test(t.value)));
  assert.match(powerEx.summary, /税收贡献/);
  assert.match(powerEx.notes.join(' '), /税收贡献/);

  const relEx = explainMetric('relation:industry:support:coopInd', state, snap, content);
  assert.ok(relEx.terms.some((t) => t.label === '现行生产关系' && /农业/.test(t.value) && /工业/.test(t.value)));
  assert.match(relEx.formula, /税收贡献/);
  assert.match(relEx.summary, /现行生产关系/);
  assert.match(relEx.terms.find((t) => t.label === '当前选举制度')!.note ?? '', /君主专制/);

  // 非君主专制下解释器仍展示上层建筑倍率与生产关系倍率公式。
  const constState = structuredClone(state);
  constState.laws.polity = 'constitutional';
  constState.laws.election = 'universal';
  const constSnap = selectSnapshot(constState, content);
  const constPowerEx = explainMetric('group:landlords:power', constState, constSnap, content);
  assert.ok(constPowerEx.terms.some((t) => t.label === '农业关系倍率' && /地主租佃庄园/.test(t.note ?? '')));
  assert.ok(constPowerEx.terms.some((t) => t.label === '工业关系倍率' && /手工业作坊/.test(t.note ?? '')));
  assert.ok(constPowerEx.terms.some((t) => t.label === '合计生产关系倍率'));
  assert.match(constPowerEx.summary, /生产关系/);
  assert.match(constPowerEx.notes.join(' '), /地主租佃庄园放大地主/);
  const constRelEx = explainMetric('relation:industry:support:coopInd', constState, constSnap, content);
  assert.match(constRelEx.formula, /生产关系权力倍率/);
  assert.match(constRelEx.summary, /现行生产关系/);
  assert.match(constRelEx.notes.join(' '), /现行生产关系/);

  const groupHtml = renderModal({ type: 'group', groupId: 'workers' }, ctx)?.html ?? '';
  assert.match(groupHtml, /生产关系倍率 ×/);
  const page = politicsView({ ...ctx, ui: { logFilter: 'all', toolTargets: {} } } as any);
  assert.match(page, /现行生产关系（/);
  assert.match(page, /上层建筑倍率/);
  const lawHtml = renderModal({ type: 'law', groupId: 'labor' }, ctx)?.html ?? '';
  assert.match(lawHtml, /现行农业\/工业生产关系/);
});
test('v2.7 finance view exposes budget shares and applies policy changes immediately; monarchy regime label distinguishes none and elections', async () => {
  const { commandSetPolicy, createInitialState, selectSnapshot } = await import('../../src/engine/index');
  const { financeView } = await import('../../src/app/views/finance');
  const { politicsView } = await import('../../src/app/views/politics');
  const content = createBaseRegistry();
  const state = createInitialState(content);
  state.politicalCapital = 80;
  const ctx = { state, snapshot: selectSnapshot(state, content), content, ui: { logFilter: 'all', toolTargets: {} } } as any;
  const page = financeView(ctx);
  assert.match(page, /税率决定总预算规模/);
  assert.equal((page.match(/占总预算/g) ?? []).length >= 9, true, 'nine budget items labelled as share of total budget');
  assert.match(page, /data-policy="agriInvestment"/);
  assert.match(page, /data-policy="industrialInvestment"/);
  assert.doesNotMatch(page, /publicInvestment|investmentAg/);
  assert.match(page, /提交调整/);
  assert.match(page, /提交即扣政治资本并立即生效/);
  assert.match(page, /草稿仅预览；提交后立即生效/);
  assert.doesNotMatch(page, /审议|过渡生效/);

  assert.equal(commandSetPolicy(state, 'education', 12, content).ok, true);
  assert.equal(state.policies.education, 12, 'policy takes effect immediately');
  assert.ok(state.politicalCapital < 80, 'political capital deducted');
  assert.equal('policyPlans' in state, false, 'no pending plan created');
  const after = financeView({ ...ctx, snapshot: selectSnapshot(state, content) });
  assert.match(after, /id="policy-value-education"[^>]*>12\.0%/);
  assert.doesNotMatch(after, /data-policy="education"[^>]*disabled/);
  assert.doesNotMatch(after, /data-policy-num="education"[^>]*disabled/);
  assert.doesNotMatch(after, /审议中|过渡生效中|已付政治资本|未通过则维持原值/);
  assert.equal(commandSetPolicy(state, 'education', 12, content).reason, 'same_as_target');

  const politics = politicsView(ctx);
  assert.match(politics, /纯粹君主专制/);
  state.laws.election = 'landed';
  const dual = politicsView({ ...ctx, snapshot: selectSnapshot(state, content) });
  assert.match(dual, /皇帝至上的二元制/);
});

test('v2.7 copy cleanup: political power sorted high to low, no visible English jargon or duplicated explainer blocks', async () => {
  const { createInitialState, selectSnapshot, explainMetric } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const { overviewView } = await import('../../src/app/views/overview');
  const { productionView } = await import('../../src/app/views/production');
  const { techView } = await import('../../src/app/views/tech');
  const { financeView } = await import('../../src/app/views/finance');
  const { historyView } = await import('../../src/app/views/history');
  const { politicsView } = await import('../../src/app/views/politics');
  const { powerHTML } = await import('../../src/app/components/primitives');
  const content = createBaseRegistry();
  const state = createInitialState(content);
  const snapshot = selectSnapshot(state, content);
  const ctx = { state, snapshot, content, ui: { logFilter: 'all', toolTargets: {} } } as any;

  const expectedGroups = [...content.groups]
    .map((def, index) => ({ def, index, power: snapshot.metrics.powers[def.id] ?? 0 }))
    .sort((a, b) => b.power - a.power || a.index - b.index)
    .map((x) => x.def.name);
  const politics = politicsView(ctx);
  const cardGroups = [...politics.matchAll(/<div class="group-card">[\s\S]*?<div class="group-head"><h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(cardGroups, expectedGroups, '政治页人群卡应按当前政治权力降序');
  const cardPowers = [...politics.matchAll(/class="group-power">[\s\S]*?<\/span>([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.equal(cardPowers.length, content.groups.length);
  assert.deepEqual(cardPowers, [...cardPowers].sort((a, b) => b - a), '政治页权力数值应从高到低');

  const overview = powerHTML(ctx);
  const legendPowers = [...overview.matchAll(/class="power-legend-row">[\s\S]*?<strong>([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.equal(legendPowers.length, content.groups.length);
  assert.deepEqual(legendPowers, [...legendPowers].sort((a, b) => b - a), '总览政治力量图例应从高到低');

  const electionModal = renderModal({ type: 'law', groupId: 'election' }, ctx)?.html ?? '';
  const electionRows = [...electionModal.matchAll(/class="power-preview-row"[^>]*>[\s\S]*?<b class="pp-to">([\d.]+)%<\/b>/g)].map((m) => Number(m[1]));
  assert.equal(electionRows.length, 28);
  for (let i = 0; i < electionRows.length; i += 7) {
    const block = electionRows.slice(i, i + 7);
    assert.deepEqual(block, [...block].sort((a, b) => b - a), '选举推演每份份额应从高到低');
  }
  const relationModal = renderModal({ type: 'relation', sector: 'agriculture' } as any, ctx)?.html ?? '';
  const relationRows = [...relationModal.matchAll(/class="power-preview-row"[^>]*>[\s\S]*?<b class="pp-to">([\d.]+)%<\/b>/g)].map((m) => Number(m[1]));
  assert.equal(relationRows.length, 21);
  for (let i = 0; i < relationRows.length; i += 7) {
    const block = relationRows.slice(i, i + 7);
    assert.deepEqual(block, [...block].sort((a, b) => b - a), '生产关系推演每份份额应从高到低');
  }

  const helpModal = renderModal({ type: 'help' }, ctx)?.html ?? '';
  const texts = [
    overviewView(ctx), productionView(ctx), techView(ctx), financeView(ctx), historyView(ctx), politics,
    helpModal, electionModal, relationModal, renderModal({ type: 'law', groupId: 'labor' }, ctx)?.html ?? ''
  ];
  const banned = /\b(GDP|CPI|JSON|SVG|KPI)\b|raw|clamp\(|min\(|max\(|ln\(|\bT\d+\b/;
  for (const html of texts) {
    assert.doesNotMatch(html, banned, '玩家可见界面不应出现英文缩写或函数名');
    assert.doesNotMatch(html, /计算口径|分配与风险口径|改革支持率如何计算/);
  }
  const explainKeys = ['kpi:gdp', 'kpi:living', 'kpi:treasury', 'market:cpi', 'prod:laborA', 'prod:fitA', 'fin:taxRevenue', 'fin:collection', 'fin:debt', 'group:landlords:power', 'relation:industry:support:coopInd', 'policy:education', 'law:labor:support:ban'];
  for (const key of explainKeys) {
    const ex = explainMetric(key, state, snapshot, content);
    const blob = JSON.stringify(ex);
    assert.doesNotMatch(blob, banned, `解释器 ${key} 不应含英文缩写或函数名`);
  }
});

test('v2.7 four-year report modal pairs previous-goal verdict with next-term goals; endpoints and Gini colors follow rules', async () => {
  const {
    commandAdvanceTurn, commandChoosePromise, commandDismissReport, commandResolveEvent,
    createInitialState, selectSnapshot
  } = await import('../../src/engine/index');
  const { renderModal } = await import('../../src/app/modals/registry');
  const content = createBaseRegistry();
  const s = createInitialState(content);
  const advance = (turns: number) => {
    for (let i = 0; i < turns; i++) {
      if (s.currentEvent) commandResolveEvent(s, 0, content);
      assert.equal(commandAdvanceTurn(s, content).ok, true);
    }
  };
  const modal = (state = s, reportId?: string) => renderModal(
    { type: 'report', ...(reportId ? { reportId } : {}) } as any,
    { state, snapshot: selectSnapshot(state, content), content } as any
  )?.html ?? '';

  advance(16);
  assert.equal(s.turn, 16);
  assert.ok(s.pendingReport);
  const firstHtml = modal();
  assert.match(firstHtml, /后四年执政目标/);
  assert.match(firstHtml, /施政承诺 · 任选一项（或跳过）· 4 年后验收/);
  assert.match(firstHtml, /data-action="choose-promise"/);
  assert.doesNotMatch(firstHtml, /上期执政目标/, 'first report has no prior-goal review');

  const promise = content.getPromise('educationDrive')!;
  assert.equal(commandChoosePromise(s, 'educationDrive', content).ok, true);
  const chosenHtml = modal();
  assert.ok(chosenHtml.includes(`新一期执政目标已选定：${promise.title}`));
  assert.doesNotMatch(chosenHtml, /data-action="choose-promise"/, 'choices are replaced by the selected goal');
  commandDismissReport(s);

  s.politicalCapital = 40;
  advance(15);
  s.education = Math.max(s.education, s.activePromise!.baseline.education + 20);
  advance(1);
  assert.equal(s.turn, 32);
  const second = s.pendingReport!;
  const secondHtml = modal();
  assert.ok(secondHtml.includes(`上期执政目标已兑现：${promise.title}`), 'second report shows prior outcome');
  assert.match(secondHtml, /兑现奖励：/);
  assert.match(secondHtml, /后四年执政目标/, 'second report simultaneously offers next-term goals');
  assert.match(secondHtml, /data-action="choose-promise"/);

  const firstArchive = modal(s, s.reports[0].id);
  assert.ok(firstArchive.includes(`本期选定的下期执政目标：${promise.title}`), 'archive remembers the chosen next goal');

  commandDismissReport(s);
  const skippedArchive = modal(s, second.id);
  assert.ok(skippedArchive.includes('本期未设定下期执政目标'), 'skipped archive explains no next goal was chosen');
  assert.ok(skippedArchive.includes('已跳过'));
  assert.match(skippedArchive, /上期执政目标已兑现/);

  // 基尼系数下降为绿、上升为红（与越高越好的指标相反）。
  const colorState = structuredClone(s);
  const targetReport = colorState.reports.find((r) => r.id === second.id)!;
  const colorCtx = { state: colorState, snapshot: selectSnapshot(colorState, content), content } as any;
  const giniCard = (reportId: string) => {
    const html = renderModal({ type: 'report', reportId } as any, colorCtx)?.html ?? '';
    return html.split('<div class="report-metric">').find((chunk) => chunk.includes('基尼系数')) ?? '';
  };
  targetReport.prevMetrics.gini = 0.30;
  targetReport.metrics.gini = 0.35;
  assert.match(giniCard(targetReport.id), /class="delta-down">\+0\.050</, 'rising Gini is red');
  targetReport.prevMetrics.gini = 0.35;
  targetReport.metrics.gini = 0.30;
  assert.match(giniCard(targetReport.id), /class="delta-up">−0\.050</, 'falling Gini is green');
  targetReport.prevMetrics.gini = 0.30;
  targetReport.metrics.gini = 0.30;
  assert.match(giniCard(targetReport.id), /class="muted">持平</, 'unchanged Gini is neutral');

  // 任期末份报告不再抛出下期目标。
  const fin = createInitialState(content);
  fin.turn = 319;
  fin.year = 1929;
  fin.quarter = 4;
  assert.equal(commandAdvanceTurn(fin, content).ok, true);
  assert.equal(fin.turn, 320);
  assert.ok(fin.pendingReport);
  const lastHtml = modal(fin);
  assert.match(lastHtml, /任期结束，不再设定下期目标/);
  assert.doesNotMatch(lastHtml, /后四年执政目标/);
  assert.doesNotMatch(lastHtml, /data-action="choose-promise"/);
});
