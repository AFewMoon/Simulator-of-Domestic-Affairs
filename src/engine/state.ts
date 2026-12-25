import type { ContentRegistry } from '../content/schema';
import type { GameState, LogCategory, LogEntry, MacroReference } from './types';
import { clamp } from '../shared/format';
import { selectSnapshot, buildReference } from './selectors';
import { makeMetrics, historyPoint } from './systems/economy';
import { resolveIdentity } from './identity';

export const MAX_LOGS = 4000;

export interface LogOptions {
  title?: string;
  category?: LogCategory;
  details?: string[];
  data?: Record<string, number | string>;
}

const CATEGORY_BY_TYPE: Record<string, LogCategory> = {
  important: 'milestone', reform: 'reform', tech: 'tech', event: 'event', tool: 'tool', crisis: 'crisis'
};

/** 追加一条结构化日志；旧签名 addLog(state, text, type) 保持兼容。 */
export function addLog(state: GameState, text: string, type: string = '', opts: LogOptions = {}): void {
  const seq = (state.logSeq ?? 0) + 1;
  state.logSeq = seq;
  const date = `${state.year} Q${state.quarter}`;
  const entry: LogEntry = {
    id: `L${seq}`,
    turn: state.turn,
    year: state.year,
    quarter: state.quarter,
    date,
    type,
    category: opts.category ?? CATEGORY_BY_TYPE[type] ?? 'economy',
    title: opts.title ?? text.slice(0, 22),
    text,
    details: opts.details ?? [],
    data: opts.data
  };
  state.logs.unshift(entry);
  if (state.logs.length > MAX_LOGS) state.logs.length = MAX_LOGS;
}

export function createInitialState(content: ContentRegistry): GameState {
  const init = content.initial;
  const state: GameState = {
    schemaVersion: 7,
    turn: init.turn,
    maxTurns: init.maxTurns,
    year: init.year,
    quarter: init.quarter,
    seed: init.seed,
    treasury: init.treasury,
    debt: init.debt,
    politicalCapital: init.politicalCapital,
    stability: init.stability,
    legitimacy: init.legitimacy,
    education: init.education,
    infrastructure: init.infrastructure,
    admin: init.admin,
    landAnnuity: init.landAnnuity,
    techPoints: init.techPoints,
    agLand: init.agLand,
    railLevel: init.railLevel,
    techs: [],
    eventHistory: [],
    currentEvent: null,
    lastEvent: null,
    pendingReform: null,
    gameOver: false,
    ending: null,
    policies: { ...content.defaultPolicies() },
    policyTargets: { ...content.defaultPolicies() },
    policyPlans: {},
    policyLocks: {},
    laws: { ...content.defaultLaws() },
    lawCooldowns: {},
    relationCooldowns: {},
    toolCooldowns: {},
    toolHistory: [],
    groups: {} as GameState['groups'],
    sectors: {} as GameState['sectors'],
    modifiers: [],
    reference: null,
    logs: [],
    logSeq: 0,
    history: [],
    reports: [],
    pendingReport: null,
    reportBaseline: null,
    activePromise: null,
    promiseHistory: []
  };
  for (const group of content.groups) {
    state.groups[group.id] = {
      ...group.initial,
      realIncome: 0,
      baselineReal: 0
    };
  }
  for (const sector of content.sectors) {
    state.sectors[sector.id] = { ...sector.initial };
  }
  const snap = selectSnapshot(state, content);
  Object.keys(state.groups).forEach((k) => {
    state.groups[k].realIncome = snap.economy.realIncome[k];
    state.groups[k].baselineReal = snap.economy.realIncome[k];
  });
  const initialMetrics = makeMetrics(state, snap.economy, null, content, snap.rules, snap.metrics.powers);
  state.reference = buildReference(initialMetrics, null, 100, state.stability);
  state.history = [historyPoint(state, initialMetrics)];
  const initPop = initialMetrics.population || 1;
  const initUrban = (state.groups.workers?.pop ?? 0) + (state.groups.pettyBourgeois?.pop ?? 0) + (state.groups.intellectuals?.pop ?? 0);
  const exprGroup = content.getLawGroup('expression');
  const exprIndex = exprGroup ? exprGroup.options.findIndex((o) => o.id === state.laws.expression) : 0;
  const exprStage = exprIndex >= 0 ? (exprGroup!.options[exprIndex].stage ?? exprIndex + 1) : 1;
  state.reportBaseline = {
    gdp: initialMetrics.gdp,
    gdpPerCapita: initialMetrics.gdp * 100 / initPop,
    population: initialMetrics.population,
    living: initialMetrics.living,
    stability: state.stability,
    treasury: state.treasury,
    debtRatio: state.debt / Math.max(initialMetrics.gdpNom, 1),
    gini: initialMetrics.gini,
    exports: initialMetrics.exports,
    education: state.education,
    admin: state.admin,
    techPoints: state.techPoints || 0,
    techs: state.techs.length,
    pfAvg: initialMetrics.pfAvg,
    industrialOutput: snap.economy.indOutput,
    urbanization: initUrban / initPop,
    expressionStage: exprStage
  };
  const initIdentity = resolveIdentity(state, content);
  addLog(
    state,
    `${initIdentity.country}·${initIdentity.centralOrgan}开始八十年施政。人口 6,480 万，先看结构、财政与七类人群。`,
    'important',
    {
      title: '履新开局',
      category: 'milestone',
      details: [
        `国号：${initIdentity.country}；中央机构：${initIdentity.centralOrgan}；${initIdentity.eraLabel}`,
        `人口 ${Object.values(state.groups).reduce((s, g) => s + g.pop, 0).toFixed(0)} 万人；实际生产总值 ${snap.metrics.gdp.toFixed(1)} 百万元`,
        `初始政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}；税制：${content.getLaw('tax', state.laws.tax)?.name ?? '—'}`,
        '点击任意带 ⓘ 的数值可查看计算逻辑；每一项改革、工具与事件都会记录在历史日志中。'
      ]
    }
  );
  return state;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function normalizeReference(raw: unknown): MacroReference | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (isFiniteNumber(obj.gdp) && isFiniteNumber(obj.living) && isFiniteNumber(obj.stability) && !obj.current) {
    return {
      current: { gdp: obj.gdp, living: obj.living, stability: obj.stability },
      previous: null,
      capacityGdp: isFiniteNumber(obj.capacityGdp) ? obj.capacityGdp : obj.gdp
    };
  }
  const current = obj.current as Record<string, unknown> | undefined;
  if (!current || !isFiniteNumber(current.gdp) || !isFiniteNumber(current.living) || !isFiniteNumber(current.stability)) {
    return null;
  }
  const prevRaw = obj.previous as Record<string, unknown> | null | undefined;
  const previous = prevRaw && isFiniteNumber(prevRaw.gdp) && isFiniteNumber(prevRaw.living) && isFiniteNumber(prevRaw.stability)
    ? { gdp: prevRaw.gdp, living: prevRaw.living, stability: prevRaw.stability }
    : null;
  return {
    current: { gdp: current.gdp, living: current.living, stability: current.stability },
    previous,
    capacityGdp: isFiniteNumber(obj.capacityGdp) ? obj.capacityGdp : current.gdp
  };
}

function normalizeLogEntry(raw: unknown, index: number, state: GameState): LogEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const date = typeof obj.date === 'string' ? obj.date : `${state.year} Q${state.quarter}`;
  const text = typeof obj.text === 'string' ? obj.text : '';
  if (!text && !obj.title) return null;
  const yearMatch = /^(\d{4})/.exec(date);
  return {
    id: typeof obj.id === 'string' ? obj.id : `L-old-${index}`,
    turn: isFiniteNumber(obj.turn) ? obj.turn : state.turn,
    year: isFiniteNumber(obj.year) ? obj.year : (yearMatch ? Number(yearMatch[1]) : state.year),
    quarter: isFiniteNumber(obj.quarter) ? obj.quarter : 1,
    date,
    type: typeof obj.type === 'string' ? obj.type : '',
    category: (typeof obj.category === 'string' ? obj.category : (CATEGORY_BY_TYPE[typeof obj.type === 'string' ? obj.type : ''] ?? 'economy')) as LogCategory,
    title: typeof obj.title === 'string' ? obj.title : text.slice(0, 22),
    text,
    details: Array.isArray(obj.details) ? obj.details.filter((x): x is string => typeof x === 'string') : [],
    data: obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, number | string>) : undefined
  };
}

export function normalizeState(state: GameState, content: ContentRegistry): void {
  state.schemaVersion = 7;
  state.treasury = Math.max(-100, Number.isFinite(state.treasury) ? state.treasury : 0);
  state.debt = Math.max(0, Number.isFinite(state.debt) ? state.debt : 0);
  state.politicalCapital = clamp(state.politicalCapital, 0, 100);
  state.stability = clamp(state.stability, 0, 100);
  state.legitimacy = clamp(Number.isFinite(state.legitimacy) ? state.legitimacy : 50, 0, 100);
  state.education = clamp(state.education, 0, 100);
  state.admin = clamp(state.admin, 0, 100);
  state.infrastructure = clamp(Number.isFinite(state.infrastructure) ? state.infrastructure : 30, 0, 100);
  state.techPoints = clamp(state.techPoints || 0, 0, 99999);
  state.landAnnuity = Math.max(0, Number.isFinite(state.landAnnuity) ? state.landAnnuity : 0);
  state.agLand = clamp(Number.isFinite(state.agLand) ? state.agLand : 100, 60, 180);
  state.railLevel = clamp(Number.isFinite(state.railLevel) ? state.railLevel : 0, 0, 5);

  if (!Array.isArray(state.techs)) state.techs = [];
  state.techs = state.techs.filter((id) => Boolean(content.getTech(id)));
  if (!Array.isArray(state.modifiers)) state.modifiers = [];
  state.modifiers = state.modifiers.filter((m) => m && Array.isArray(m.modifiers));
  if (!Array.isArray(state.eventHistory)) state.eventHistory = [];
  state.eventHistory = state.eventHistory.slice(-6);
  if (!Array.isArray(state.logs)) state.logs = [];
  const seenIds = new Set<string>();
  state.logs = state.logs
    .map((raw, i) => normalizeLogEntry(raw, i, state))
    .filter((e): e is LogEntry => Boolean(e))
    .filter((e) => {
      if (seenIds.has(e.id)) return false;
      seenIds.add(e.id);
      return true;
    })
    .slice(0, MAX_LOGS);
  if (!Number.isFinite(state.logSeq) || state.logSeq < state.logs.length) state.logSeq = state.logs.length;
  if (!Array.isArray(state.history)) state.history = [];

  if (!state.policies) state.policies = {};
  for (const policy of content.policies) {
    if (!isFiniteNumber(state.policies[policy.key])) state.policies[policy.key] = policy.defaultValue;
    state.policies[policy.key] = clamp(state.policies[policy.key], policy.min, policy.max);
  }
  for (const key of Object.keys(state.policies)) {
    if (!content.policyMap[key]) delete state.policies[key];
  }
  if (!state.policyTargets || typeof state.policyTargets !== 'object') state.policyTargets = {};
  for (const policy of content.policies) {
    const target = state.policyTargets[policy.key];
    state.policyTargets[policy.key] = isFiniteNumber(target)
      ? clamp(target, policy.min, policy.max)
      : state.policies[policy.key];
  }
  for (const key of Object.keys(state.policyTargets)) {
    if (!content.policyMap[key]) delete state.policyTargets[key];
  }
  if (!state.policyPlans || typeof state.policyPlans !== 'object') state.policyPlans = {};
  for (const [key, raw] of Object.entries(state.policyPlans)) {
    const p = raw as unknown as Record<string, unknown> | null;
    const def = content.policyMap[key];
    const from = Number(p?.from);
    const to = Number(p?.to);
    const remaining = Number(p?.remaining);
    const valid = !!def && p && (p.phase === 'review' || p.phase === 'phasein')
      && Number.isFinite(from) && Number.isFinite(to) && Number.isFinite(remaining) && remaining > 0;
    if (!valid) {
      delete state.policyPlans[key];
      state.policyTargets[key] = state.policies[key];
      continue;
    }
    const plan = state.policyPlans[key];
    plan.key = key;
    plan.name = typeof plan.name === 'string' && plan.name ? plan.name : def.title;
    plan.from = clamp(from, def.min, def.max);
    plan.to = clamp(to, def.min, def.max);
    plan.remaining = Math.floor(remaining);
    plan.reviewTotal = Math.max(1, Math.floor(Number(plan.reviewTotal) || 1));
    plan.phaseTotal = Math.max(1, Math.floor(Number(plan.phaseTotal) || 1));
    plan.cost = Math.max(0, Number(plan.cost) || 0);
    plan.passChance = clamp(Number(plan.passChance) || 0.5, 0, 1);
    plan.submittedTurn = Number.isFinite(plan.submittedTurn) ? plan.submittedTurn : state.turn;
  }
  if (!state.policyLocks || typeof state.policyLocks !== 'object') state.policyLocks = {};
  for (const key of Object.keys(state.policyLocks)) {
    if (!content.policyMap[key]) delete state.policyLocks[key];
    else state.policyLocks[key] = Boolean(state.policyLocks[key]);
  }

  if (!state.laws) state.laws = {};
  for (const group of content.lawGroups) {
    if (!content.getLaw(group.id, state.laws[group.id])) {
      state.laws[group.id] = content.defaultLaws()[group.id];
    }
  }
  for (const key of ['lawCooldowns', 'relationCooldowns', 'toolCooldowns'] as const) {
    if (!state[key] || typeof state[key] !== 'object') state[key] = {};
    for (const [k, v] of Object.entries(state[key])) {
      const n = Number(v);
      if (!Number.isFinite(n) || n <= 0) delete state[key][k];
      else state[key][k] = Math.floor(n);
    }
  }
  if (!Array.isArray(state.toolHistory)) state.toolHistory = [];
  state.toolHistory = state.toolHistory.filter((r) => r && typeof r.toolId === 'string').slice(-200);

  if (!Array.isArray(state.reports)) state.reports = [];
  state.reports = state.reports.filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && r.metrics && Array.isArray(r.groups)).slice(-24);
  if (state.pendingReport && (typeof state.pendingReport !== 'object' || typeof (state.pendingReport as { id?: unknown }).id !== 'string')) {
    state.pendingReport = null;
  }
  if (state.reportBaseline && typeof state.reportBaseline !== 'object') state.reportBaseline = null;
  if (state.activePromise && (typeof state.activePromise !== 'object' || typeof (state.activePromise as { promiseId?: unknown }).promiseId !== 'string')) {
    state.activePromise = null;
  }
  if (!Array.isArray(state.promiseHistory)) state.promiseHistory = [];
  state.promiseHistory = state.promiseHistory.filter((p) => p && typeof p === 'object' && typeof p.promiseId === 'string').slice(0, 24);

  for (const groupDef of content.groups) {
    if (!state.groups) state.groups = {} as GameState['groups'];
    if (!state.groups[groupDef.id]) {
      state.groups[groupDef.id] = { ...groupDef.initial, realIncome: 0, baselineReal: 0 };
    }
  }
  Object.values(state.groups).forEach((g) => {
    g.approval = clamp(g.approval, 0, 100);
    g.radicalism = clamp(g.radicalism, 0, 100);
    g.organization = clamp(g.organization, 1, 100);
    if (!isFiniteNumber(g.pop)) g.pop = 0;
    if (!isFiniteNumber(g.wealth)) g.wealth = 1;
    if (!isFiniteNumber(g.realIncome)) g.realIncome = 0;
    if (!isFiniteNumber(g.baselineReal)) g.baselineReal = 0;
  });

  for (const sectorDef of content.sectors) {
    if (!state.sectors) state.sectors = {} as GameState['sectors'];
    if (!state.sectors[sectorDef.id]) {
      state.sectors[sectorDef.id] = { ...sectorDef.initial };
      continue;
    }
    const bucket = content.relationsBySector[sectorDef.id] ?? {};
    if (!bucket[state.sectors[sectorDef.id].relation]) {
      state.sectors[sectorDef.id].relation = sectorDef.initial.relation;
    }
  }

  if (state.pendingReform) {
    const p = state.pendingReform;
    const valid = p.kind === 'relation'
      ? Boolean(state.sectors[p.key] && content.getRelation(p.key, p.target))
      : Boolean(content.getLaw(p.key, p.target));
    if (!valid) state.pendingReform = null;
  }

  state.reference = normalizeReference(state.reference);
  if (state.ending === undefined) state.ending = null;
  if (state.currentEvent === undefined) state.currentEvent = null;
  if (state.lastEvent === undefined) state.lastEvent = null;
  if (state.gameOver === undefined) state.gameOver = false;
}