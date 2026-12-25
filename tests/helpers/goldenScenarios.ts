import { createBaseRegistry } from '../../src/content/index';
import type { ContentRegistry } from '../../src/content/schema';
import type { GameState, WorldSnapshot } from '../../src/engine/types';
import {
  advanceQuarter,
  commandDismissReport,
  commandResearchTech,
  commandResolveEvent,
  commandStartReform,
  createInitialState,
  finishGame,
  selectSnapshot,
  techReqMet
} from '../../src/engine/index';

export const registry: ContentRegistry = createBaseRegistry();

export interface ReformStep { turn: number; kind: 'law' | 'relation'; key: string; target: string }
export interface ScenarioConfig {
  policies?: Record<string, number>;
  reforms?: ReformStep[];
  techs?: string[];
  noTech?: boolean;
  turns?: number;
  eventChoice?: number;
  settleAt?: number;
}

/** 24 个科技节点，按“层级升序 + 分支交错”排列，确保前置先可研究。 */
export const ALL_TECHS = [
  'seed', 'standard', 'publicEdu', 'fertilizer', 'steam', 'adminSci', 'lab',
  'mechanization', 'chem', 'academy', 'extension', 'electric', 'irrigation',
  'assemblyLine', 'publicHealth', 'agronomy', 'grid', 'massMedia', 'coldChain',
  'heavyChem', 'managementSci', 'greenRev', 'automation', 'infoRev'
];
export const IND_TECHS = ALL_TECHS;
export const AG_TECHS = ALL_TECHS;
export const KNOW_TECHS = ALL_TECHS;

/** 把旧的“占 GDP”配置折算为新的“占总预算”配置，便于场景对照；新键场景原样使用。 */
export function normalizeScenarioPolicies(input: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...input };
  const tax = out.tax ?? 18;
  if ('publicInvestment' in out || 'investmentAg' in out) {
    // 旧口径按“占 GDP”；新总预算约为税率 + 国营上缴（约 5% GDP）。
    // 旧固定行政支出 5% GDP 拆入行政、科研、卫生与公共秩序四项新预算。
    const denom = Math.max(tax + 5, 5);
    const pct = (v: number): number => Math.max(0, v) / denom * 100;
    const pub = Math.max(0, out.publicInvestment ?? 0);
    const ag = Math.max(0, Math.min(100, out.investmentAg ?? 45)) / 100;
    out.admin = out.admin ?? pct(3.6);
    out.education = pct(out.education ?? 2);
    out.welfare = pct(out.welfare ?? 1.5);
    out.infrastructure = pct(out.infrastructure ?? 1.5);
    out.agriInvestment = pct(pub * ag);
    out.industrialInvestment = pct(pub * (1 - ag));
    out.research = out.research ?? pct(0.6);
    out.health = out.health ?? pct(0.5);
    out.order = out.order ?? pct(0.3);
    delete out.publicInvestment;
    delete out.investmentAg;
    let sum = Object.entries(out).reduce((a, [k, v]) => a + (k === 'tax' ? 0 : Math.max(0, v)), 0);
    if (sum > 100) {
      const scale = 100 / sum;
      for (const k of Object.keys(out)) if (k !== 'tax') out[k] *= scale;
    }
  }
  return out;
}

export const CASES: Record<string, ScenarioConfig> = {
  noAction: { policies: {}, reforms: [], techs: [], turns: 320 },
  A: {
    // 高投资协同路径：农业小额公共投资、工业高投入、教育/福利并重（新预算占比口径）。
    policies: { tax: 22, admin: 13.333, education: 18.519, research: 2.222, health: 1.852, welfare: 9.259, infrastructure: 11.111, agriInvestment: 3.519, industrialInvestment: 19.648, order: 1.111 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'relation', key: 'agriculture', target: 'smallholder' },
      { turn: 17, kind: 'law', key: 'labor', target: 'tolerate' }, { turn: 21, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 26, kind: 'law', key: 'tax', target: 'income' }, { turn: 31, kind: 'law', key: 'welfare', target: 'poor' },
      { turn: 36, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 48, kind: 'law', key: 'expression', target: 'license' },
      { turn: 56, kind: 'relation', key: 'industry', target: 'coopInd' }, { turn: 64, kind: 'law', key: 'labor', target: 'factory' },
      { turn: 120, kind: 'law', key: 'tax', target: 'property' }, { turn: 150, kind: 'relation', key: 'agriculture', target: 'coop' },
      { turn: 190, kind: 'law', key: 'polity', target: 'parliamentary' }, { turn: 240, kind: 'law', key: 'education', target: 'compulsory' }
    ],
    techs: ALL_TECHS
  },
  B: {
    policies: { tax: 21, education: 7, welfare: 1.5, infrastructure: 2.5, publicInvestment: 2.5, investmentAg: 40 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'law', key: 'research', target: 'openScience' },
      { turn: 16, kind: 'relation', key: 'agriculture', target: 'smallholder' }, { turn: 20, kind: 'law', key: 'labor', target: 'tolerate' },
      { turn: 24, kind: 'law', key: 'admin', target: 'exam' }, { turn: 28, kind: 'law', key: 'tax', target: 'income' },
      { turn: 32, kind: 'law', key: 'welfare', target: 'poor' }, { turn: 36, kind: 'law', key: 'polity', target: 'constitutional' },
      { turn: 44, kind: 'law', key: 'education', target: 'compulsory' }, { turn: 50, kind: 'relation', key: 'industry', target: 'coopInd' },
      { turn: 58, kind: 'law', key: 'admin', target: 'civil' }, { turn: 64, kind: 'law', key: 'welfare', target: 'social' },
      { turn: 100, kind: 'law', key: 'tax', target: 'proportional' }, { turn: 130, kind: 'law', key: 'polity', target: 'semiPresidential' },
      { turn: 170, kind: 'law', key: 'expression', target: 'license' }, { turn: 220, kind: 'law', key: 'welfare', target: 'universal' }
    ],
    techs: ALL_TECHS
  },
  C: {
    policies: { tax: 28, education: 4, welfare: 1.5, infrastructure: 4, publicInvestment: 5, investmentAg: 32 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 8, kind: 'law', key: 'education', target: 'public' }, { turn: 12, kind: 'law', key: 'research', target: 'patent' },
      { turn: 16, kind: 'law', key: 'labor', target: 'factory' }, { turn: 21, kind: 'relation', key: 'agriculture', target: 'smallholder' },
      { turn: 26, kind: 'law', key: 'tax', target: 'income' }, { turn: 31, kind: 'law', key: 'welfare', target: 'poor' },
      { turn: 36, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 44, kind: 'law', key: 'expression', target: 'license' },
      { turn: 60, kind: 'relation', key: 'industry', target: 'stateInd' }, { turn: 64, kind: 'law', key: 'admin', target: 'civil' },
      { turn: 68, kind: 'law', key: 'research', target: 'academy' }, { turn: 72, kind: 'law', key: 'welfare', target: 'social' },
      { turn: 110, kind: 'law', key: 'tax', target: 'proportional' }, { turn: 150, kind: 'law', key: 'polity', target: 'presidential' },
      { turn: 190, kind: 'law', key: 'labor', target: 'bargaining' }, { turn: 240, kind: 'law', key: 'polity', target: 'parliamentary' }
    ],
    techs: IND_TECHS
  },
  D: {
    policies: { tax: 26, education: 6, welfare: 4, infrastructure: 3, publicInvestment: 3, investmentAg: 36 },
    reforms: [
      { turn: 0, kind: 'law', key: 'education', target: 'public' }, { turn: 4, kind: 'law', key: 'research', target: 'patent' },
      { turn: 8, kind: 'law', key: 'labor', target: 'tolerate' }, { turn: 12, kind: 'relation', key: 'agriculture', target: 'smallholder' },
      { turn: 16, kind: 'law', key: 'welfare', target: 'poor' }, { turn: 20, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 24, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 29, kind: 'law', key: 'tax', target: 'income' },
      { turn: 34, kind: 'law', key: 'expression', target: 'license' }, { turn: 40, kind: 'relation', key: 'industry', target: 'coopInd' },
      { turn: 48, kind: 'relation', key: 'agriculture', target: 'coop' }, { turn: 56, kind: 'law', key: 'labor', target: 'bargaining' },
      { turn: 62, kind: 'law', key: 'welfare', target: 'social' }, { turn: 68, kind: 'law', key: 'education', target: 'compulsory' },
      { turn: 74, kind: 'law', key: 'admin', target: 'civil' }, { turn: 120, kind: 'law', key: 'polity', target: 'parliamentary' },
      { turn: 160, kind: 'law', key: 'polity', target: 'council' }, { turn: 210, kind: 'law', key: 'tax', target: 'property' },
      { turn: 250, kind: 'law', key: 'expression', target: 'free' }
    ],
    techs: ALL_TECHS
  },
  E: {
    policies: { tax: 34, education: 6, welfare: 9, infrastructure: 4, publicInvestment: 2, investmentAg: 38 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'tax', target: 'income' }, { turn: 12, kind: 'law', key: 'welfare', target: 'poor' },
      { turn: 16, kind: 'law', key: 'admin', target: 'exam' }, { turn: 20, kind: 'law', key: 'labor', target: 'tolerate' },
      { turn: 24, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 28, kind: 'law', key: 'welfare', target: 'social' },
      { turn: 32, kind: 'relation', key: 'agriculture', target: 'smallholder' }, { turn: 36, kind: 'law', key: 'tax', target: 'property' },
      { turn: 40, kind: 'law', key: 'research', target: 'patent' }, { turn: 46, kind: 'law', key: 'welfare', target: 'universal' },
      { turn: 52, kind: 'law', key: 'education', target: 'compulsory' }, { turn: 100, kind: 'law', key: 'polity', target: 'parliamentary' },
      { turn: 140, kind: 'relation', key: 'industry', target: 'coopInd' }, { turn: 190, kind: 'law', key: 'expression', target: 'free' }
    ],
    techs: ALL_TECHS
  },
  F: { policies: { tax: 22, education: 4, welfare: 4, infrastructure: 3, publicInvestment: 3, investmentAg: 38 }, reforms: [], techs: ALL_TECHS },
  G: {
    policies: { tax: 22, education: 4, welfare: 2, infrastructure: 3, publicInvestment: 2.5, investmentAg: 45 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'relation', key: 'agriculture', target: 'smallholder' }, { turn: 14, kind: 'law', key: 'labor', target: 'tolerate' },
      { turn: 20, kind: 'law', key: 'research', target: 'patent' }, { turn: 26, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 32, kind: 'law', key: 'tax', target: 'income' }, { turn: 38, kind: 'law', key: 'welfare', target: 'poor' },
      { turn: 44, kind: 'relation', key: 'agriculture', target: 'agriCorp' }, { turn: 110, kind: 'relation', key: 'agriculture', target: 'coop' }
    ],
    techs: AG_TECHS
  },
  H: {
    policies: { tax: 22, education: 4, welfare: 2, infrastructure: 3, publicInvestment: 2.5, investmentAg: 25 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'law', key: 'labor', target: 'tolerate' },
      { turn: 18, kind: 'law', key: 'admin', target: 'exam' }, { turn: 24, kind: 'relation', key: 'agriculture', target: 'smallholder' },
      { turn: 30, kind: 'law', key: 'tax', target: 'income' }, { turn: 36, kind: 'law', key: 'welfare', target: 'poor' },
      { turn: 42, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 100, kind: 'law', key: 'polity', target: 'dictatorship' }
    ],
    techs: IND_TECHS
  },
  I: {
    policies: { tax: 22, education: 6, welfare: 2, infrastructure: 3, publicInvestment: 2.5, investmentAg: 35 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 16, kind: 'relation', key: 'agriculture', target: 'smallholder' }, { turn: 20, kind: 'law', key: 'labor', target: 'tolerate' },
      { turn: 26, kind: 'law', key: 'research', target: 'academy' }, { turn: 32, kind: 'law', key: 'tax', target: 'income' },
      { turn: 38, kind: 'law', key: 'welfare', target: 'poor' }, { turn: 44, kind: 'law', key: 'polity', target: 'presidential' }
    ],
    techs: KNOW_TECHS
  },
  J: { policies: { tax: 18, education: 2, welfare: 1, infrastructure: 1, publicInvestment: 1, investmentAg: 50 }, reforms: [], techs: KNOW_TECHS },
  K: {
    policies: { tax: 45, admin: 0, education: 18, research: 5, health: 3, welfare: 10, infrastructure: 14, agriInvestment: 5, industrialInvestment: 9, order: 3 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 16, kind: 'law', key: 'polity', target: 'constitutional' }, { turn: 20, kind: 'law', key: 'tax', target: 'proportional' },
      { turn: 24, kind: 'law', key: 'education', target: 'compulsory' }, { turn: 30, kind: 'law', key: 'research', target: 'academy' },
      { turn: 36, kind: 'law', key: 'admin', target: 'civil' }, { turn: 42, kind: 'law', key: 'labor', target: 'factory' }
    ],
    techs: IND_TECHS
  },
  L: {
    policies: { tax: 38, admin: 1, education: 11, research: 4, health: 3, welfare: 11, infrastructure: 20, agriInvestment: 7, industrialInvestment: 17, order: 3 },
    reforms: [
      { turn: 0, kind: 'relation', key: 'industry', target: 'corporate' }, { turn: 4, kind: 'law', key: 'education', target: 'public' },
      { turn: 8, kind: 'law', key: 'research', target: 'patent' }, { turn: 12, kind: 'law', key: 'admin', target: 'exam' },
      { turn: 18, kind: 'law', key: 'welfare', target: 'poor' }, { turn: 24, kind: 'law', key: 'tax', target: 'proportional' },
      { turn: 30, kind: 'law', key: 'labor', target: 'factory' }, { turn: 38, kind: 'law', key: 'admin', target: 'local' },
      { turn: 46, kind: 'law', key: 'polity', target: 'council' }
    ],
    techs: IND_TECHS
  }
};

export function snapshotForGolden(state: GameState, snapshot: WorldSnapshot, extra: { log?: string[] } = {}): Record<string, unknown> {
  const m = snapshot.metrics;
  const e = m.economy;
  const groupIndex: Record<string, number> = {};
  Object.keys(m.groups).forEach((k) => { groupIndex[k] = m.groups[k].index; });
  return Object.assign({
    turn: state.turn, year: state.year, quarter: state.quarter, gameOver: state.gameOver,
    treasury: state.treasury, debt: state.debt, politicalCapital: state.politicalCapital,
    stability: state.stability, legitimacy: state.legitimacy, education: state.education,
    infrastructure: state.infrastructure, admin: state.admin, landAnnuity: state.landAnnuity,
    agLand: state.agLand, railLevel: state.railLevel,
    techPoints: state.techPoints, techs: state.techs, laws: state.laws,
    lawCooldowns: state.lawCooldowns, relationCooldowns: state.relationCooldowns, toolCooldowns: state.toolCooldowns,
    sectors: state.sectors, eventHistory: state.eventHistory, lastEvent: state.lastEvent || null,
    metrics: {
      gdp: m.gdp, gdpNom: m.gdpNom, gdpGrowth: m.gdpGrowth, population: m.population, exports: m.exports,
      living: m.living, foodAccess: m.foodAccess, goodsAccess: m.goodsAccess, pfAvg: m.pfAvg,
      pfa: m.pfa, pfi: m.pfi, gini: m.gini, powers: m.powers, groupIndex,
      unemployment: e.unemployment, taxRevenue: e.taxRevenue, wealthTaxRevenue: e.wealthTaxRevenue,
      luxuryTaxRevenue: e.luxuryTaxRevenue, stateProfit: e.stateProfit,
      expenses: e.expenses, treasuryNet: e.treasuryNet, cpi: e.cpi, livingEst: e.livingEst
    },
    groups: state.groups,
    ending: state.ending ? {
      title: state.ending.title, score: state.ending.score, kind: state.ending.kind, years: state.ending.years,
      annualGrowth: state.ending.annualGrowth, totalGrowth: state.ending.totalGrowth, gini: state.ending.gini
    } : null,
    historyLen: state.history.length,
    logHead: state.logs.slice(0, 3).map((l) => `${l.title}: ${l.text}`)
  }, extra);
}

export function runScenario(cfg: ScenarioConfig): Record<string, unknown> {
  const state = createInitialState(registry);
  const normalizedPolicies = normalizeScenarioPolicies(cfg.policies || {});
  Object.assign(state.policies, normalizedPolicies);
  state.policyTargets = { ...state.policies };
  const log: string[] = [];
  const techOrder = cfg.techs || [];
  function pickTech(): void {
    if (cfg.noTech) return;
    for (const id of techOrder) {
      if (state.techs.includes(id)) continue;
      const def = registry.getTech(id);
      if (!def) continue;
      if (techReqMet(state, def) && state.techPoints >= def.cost) {
        commandResearchTech(state, id, registry);
        log.push(`t${state.turn} 科技《${def.name}》`);
        break;
      }
    }
  }
  const maxTurns = cfg.turns || 320;
  const reforms = [...(cfg.reforms || [])].sort((a, b) => a.turn - b.turn);
  let reformIndex = 0;
  let waitingRetry = false;
  for (let i = 0; i < maxTurns; i++) {
    if (state.currentEvent) commandResolveEvent(state, cfg.eventChoice ?? 0, registry);
    if (state.pendingReport) commandDismissReport(state);
    if (state.gameOver) break;
    pickTech();
    while (reformIndex < reforms.length && state.turn >= reforms[reformIndex].turn && !state.pendingReform) {
      const r = reforms[reformIndex];
      const def = r.kind === 'relation' ? registry.getRelation(r.key, r.target) : registry.getLaw(r.key, r.target);
      const nameR = def?.name ?? r.target;
      const cooldown = r.kind === 'relation'
        ? (state.relationCooldowns[r.key] ?? 0)
        : (state.lawCooldowns[r.key] ?? 0);
      if (waitingRetry) {
        // 上一次尝试被表决否决：等 2 季冷却归零后重试同一步。
        if (cooldown > 0) break;
        waitingRetry = false;
      } else if (cooldown > 0) {
        // 与旧行为一致：完成后冷却导致的排期冲突记为 no 并前进。
        log.push(`${state.turn} no ${nameR}`);
        reformIndex++;
        continue;
      }
      const res = commandStartReform(state, r.kind, r.key, r.target, registry);
      const pendingAfter = state.pendingReform as { name?: string } | null;
      if (res.ok && pendingAfter && pendingAfter.name === nameR) {
        log.push(`${state.turn} ok ${nameR}`);
        reformIndex++;
      } else if (res.reason === 'reform_rejected') {
        log.push(`${state.turn} rejected ${nameR}`);
        waitingRetry = true;
        break;
      } else {
        log.push(`${state.turn} no ${nameR}`);
        reformIndex++;
      }
    }
    advanceQuarter(state, registry);
    if (cfg.settleAt && state.turn >= cfg.settleAt && !state.gameOver) { finishGame(state, registry); break; }
  }
  if (!state.gameOver) finishGame(state, registry);
  const snap = selectSnapshot(state, registry);
  return snapshotForGolden(state, snap, { log });
}

export function runInitial(): Record<string, unknown> {
  const state = createInitialState(registry);
  return snapshotForGolden(state, selectSnapshot(state, registry));
}