import type { ContentRegistry } from '../content/schema';
import type { GameState, MacroPoint, MacroReference } from '../engine/types';
import { normalizeState } from '../engine/state';
import { selectSnapshot } from '../engine/selectors';

const MONEY_SCALE = 21;
const CAPITAL_SCALE = 2.4;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function cloneRecord(raw: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
}

function mapLaw(group: string, target: string): [string, string] {
  if (group === 'suffrage') {
    const map: Record<string, string> = {
      estate: 'monarchyAbs', census: 'constitutional', universal: 'parliamentary',
      monarchyAbs: 'monarchyAbs', constitutional: 'constitutional', parliamentary: 'parliamentary'
    };
    return ['polity', map[target] ?? 'monarchyAbs'];
  }
  if (group === 'tax' && target === 'consumption') return ['tax', 'proportional'];
  if (group === 'expression') {
    const map: Record<string, string> = {
      censorship: 'prohibit', licensed: 'license', permit: 'license', liberal: 'free', free: 'free', license: 'license', prohibit: 'prohibit'
    };
    return ['expression', map[target] ?? 'prohibit'];
  }
  return [group, target];
}

const OLD_KEYS = ['farmers', 'workers', 'owners', 'landlords', 'intellectuals'];

/** 将 v4 的 5 群体（人口 100 基准、旧财富存量）映射到 v5 的 7 群体（6480 万、9450 百万元财富）。 */
function mapGroupsV4ToV5(oldGroups: Record<string, any>): Record<string, any> {
  const num = (v: unknown, fallback = 0): number => (isFiniteNumber(v) ? v : fallback);
  const farmers = oldGroups.farmers ?? {};
  const workers = oldGroups.workers ?? {};
  const owners = oldGroups.owners ?? {};
  const landlords = oldGroups.landlords ?? {};
  const intellectuals = oldGroups.intellectuals ?? oldGroups.professionals ?? {};

  const oldPopTotal = num(farmers.pop) + num(workers.pop) + num(owners.pop) + num(landlords.pop) + num(intellectuals.pop);
  const targetPop = 6480;
  const capitalistPop = Math.min(30, targetPop * 0.01);
  const basePopBefore = Math.max(oldPopTotal, 0.001);
  const sixTarget = targetPop - capitalistPop;
  const popScale = sixTarget / basePopBefore;

  const oldWealthTotal = num(farmers.wealth) + num(workers.wealth) + num(owners.wealth) + num(landlords.wealth) + num(intellectuals.wealth);
  const wealthScale = 9450 / Math.max(oldWealthTotal, 0.001);
  const capWealth = 2600;
  const farmerWealth = Math.max(0, num(farmers.wealth) * wealthScale);
  const ownerWealth = Math.max(0, num(owners.wealth) * wealthScale);
  const wealthToSix = (w: number) => w * (9450 - capWealth) / Math.max(9450 - Math.min(capWealth, oldWealthTotal * wealthScale), 1);

  const baseReal = (v: any, factor = 1): number => Math.max(0.01, num(v, 1) * factor);
  const group = (src: any, pop: number, wealth: number, over: Partial<Record<string, any>> = {}) => ({
    ...src,
    pop,
    wealth: Math.max(1, wealth),
    approval: num(src.approval, 50),
    radicalism: num(src.radicalism, 10),
    organization: Math.max(1, num(src.organization, 20)),
    realIncome: num(src.realIncome, 1),
    baselineReal: num(src.baselineReal, 1),
    ...over
  });

  return {
    farmLaborers: group(farmers, num(farmers.pop) * 0.60 * popScale, wealthToSix(farmerWealth * 0.20), {
      approval: num(farmers.approval, 50) - 4, radicalism: num(farmers.radicalism, 12) + 4,
      organization: Math.max(1, num(farmers.organization, 15) * 0.8),
      baselineReal: baseReal(farmers.baselineReal, 0.85)
    }),
    peasants: group(farmers, num(farmers.pop) * 0.40 * popScale, wealthToSix(farmerWealth * 0.80), {
      approval: num(farmers.approval, 50) + 2, radicalism: Math.max(0, num(farmers.radicalism, 12) - 2),
      organization: Math.max(1, num(farmers.organization, 15) * 1.1),
      baselineReal: baseReal(farmers.baselineReal, 1)
    }),
    landlords: group(landlords, num(landlords.pop) * popScale, wealthToSix(num(landlords.wealth) * wealthScale)),
    workers: group(workers, num(workers.pop) * popScale, wealthToSix(num(workers.wealth) * wealthScale)),
    pettyBourgeois: group(owners, num(owners.pop) * popScale, wealthToSix(ownerWealth * 0.70), {
      approval: num(owners.approval, 50), radicalism: num(owners.radicalism, 8),
      organization: Math.max(1, num(owners.organization, 25))
    }),
    intellectuals: group(intellectuals, num(intellectuals.pop) * popScale, wealthToSix(num(intellectuals.wealth) * wealthScale)),
    capitalists: group(owners, capitalistPop, capWealth, {
      approval: Math.max(num(owners.approval, 58), 60), radicalism: 5,
      organization: Math.max(30, num(owners.organization, 35)),
      baselineReal: baseReal(owners.baselineReal, 1.35)
    })
  };
}

function isOldGroupShape(groups: unknown): groups is Record<string, any> {
  if (!groups || typeof groups !== 'object') return false;
  const g = groups as Record<string, unknown>;
  return OLD_KEYS.some((k) => k in g) && !('farmLaborers' in g);
}

function scaleReference(raw: unknown): MacroReference | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, any>;
  const cur = obj.current;
  if (!cur || !isFiniteNumber(cur.gdp)) return null;
  const scalePoint = (p: any): MacroPoint => ({
    gdp: p.gdp * MONEY_SCALE,
    living: isFiniteNumber(p.living) ? p.living : 100,
    stability: isFiniteNumber(p.stability) ? p.stability : 60
  });
  return {
    current: scalePoint(cur),
    previous: obj.previous ? scalePoint(obj.previous) : null,
    capacityGdp: isFiniteNumber(obj.capacityGdp) ? obj.capacityGdp * MONEY_SCALE : cur.gdp * MONEY_SCALE
  };
}

/** 把 v3/v4 旧状态统一升级为 v5 结构（7 群体、6480 万基准、新法律、新字段、经济量纲缩放）。 */
function upgradeLegacyState(raw: Record<string, unknown>, content: ContentRegistry): GameState {
  const legacy = cloneRecord(raw);
  delete legacy.version;
  delete legacy.tab;
  delete legacy.metrics;

  // 1) 群体映射
  if (isOldGroupShape(legacy.groups)) {
    legacy.groups = mapGroupsV4ToV5(legacy.groups as Record<string, any>);
  } else {
    const groups = (legacy.groups && typeof legacy.groups === 'object') ? legacy.groups as Record<string, any> : {};
    if (groups.professionals && !groups.intellectuals) {
      groups.intellectuals = groups.professionals;
      delete groups.professionals;
    }
    legacy.groups = groups;
  }

  // 2) 法律映射：suffrage -> polity；间接消费税 -> 比例税；出版审查 -> 禁止出版
  const oldLaws = (legacy.laws && typeof legacy.laws === 'object') ? legacy.laws as Record<string, string> : {};
  const newLaws: Record<string, string> = {};
  for (const [group, target] of Object.entries(oldLaws)) {
    const [g, t] = mapLaw(group, String(target));
    newLaws[g] = t;
  }
  legacy.laws = newLaws;

  // 3) 待决改革映射
  const pr = legacy.pendingReform as Record<string, any> | null | undefined;
  if (pr && typeof pr === 'object') {
    if (pr.kind === 'law') {
      const [g, t] = mapLaw(String(pr.key), String(pr.target));
      pr.key = g;
      pr.target = t;
      const lawDef = content.getLaw(g, t);
      if (lawDef) pr.name = lawDef.name;
      else pr.invalid = true;
    }
  }
  if (pr?.invalid) delete legacy.pendingReform;

  // 4) 经济量纲缩放（货币总量 ×21，部门资本 ×2.4）
  legacy.treasury = (isFiniteNumber(legacy.treasury) ? legacy.treasury : 0) * MONEY_SCALE;
  legacy.debt = (isFiniteNumber(legacy.debt) ? legacy.debt : 0) * MONEY_SCALE;
  legacy.landAnnuity = (isFiniteNumber(legacy.landAnnuity) ? legacy.landAnnuity : 0) * MONEY_SCALE;
  if (legacy.sectors && typeof legacy.sectors === 'object') {
    for (const sector of Object.values(legacy.sectors as Record<string, any>)) {
      if (!sector || typeof sector !== 'object') continue;
      sector.capital = Math.max(1, (isFiniteNumber(sector.capital) ? sector.capital : 40) * CAPITAL_SCALE);
      sector.stock = Math.max(0, (isFiniteNumber(sector.stock) ? sector.stock : 12) * 2);
      if (!isFiniteNumber(sector.price)) sector.price = sector === (legacy.sectors as any).industry ? 1.2 : 1;
    }
  }
  if (Array.isArray(legacy.history)) {
    for (const h of legacy.history as Array<Record<string, any>>) {
      if (!h || typeof h !== 'object') continue;
      if (isFiniteNumber(h.gdp)) h.gdp *= MONEY_SCALE;
      if (isFiniteNumber(h.debt)) h.debt *= MONEY_SCALE;
    }
  }

  // 5) reference：优先缩放旧 reference；否则由旧 metrics 推导
  if (legacy.reference) {
    legacy.reference = scaleReference(legacy.reference);
  } else if (raw.metrics && typeof raw.metrics === 'object') {
    const m = raw.metrics as Record<string, any>;
    if (isFiniteNumber(m.gdp)) {
      const gdp = m.gdp * MONEY_SCALE;
      legacy.reference = {
        current: { gdp, living: isFiniteNumber(m.living) ? m.living : 100, stability: isFiniteNumber(m.stability) ? m.stability : 62 },
        previous: null,
        capacityGdp: gdp
      };
    }
  }

  // 6) v5 新字段默认值（随后升级到 v6）
  legacy.schemaVersion = 5;
  legacy.agLand = isFiniteNumber(legacy.agLand) ? legacy.agLand : 100;
  legacy.railLevel = isFiniteNumber(legacy.railLevel) ? legacy.railLevel : 0;
  legacy.policyLocks = legacy.policyLocks && typeof legacy.policyLocks === 'object' ? legacy.policyLocks : {};
  legacy.lawCooldowns = {};
  legacy.relationCooldowns = {};
  legacy.toolCooldowns = {};
  legacy.toolHistory = [];
  legacy.modifiers = Array.isArray(legacy.modifiers) ? legacy.modifiers : [];
  legacy.lastEvent = legacy.lastEvent ?? null;
  legacy.currentEvent = legacy.currentEvent ?? null;
  legacy.ending = legacy.ending ?? null;
  legacy.pendingReform = legacy.pendingReform ?? null;
  const legacyLogs = Array.isArray(legacy.logs) ? legacy.logs : [];
  legacy.logs = legacyLogs;
  legacy.logSeq = legacyLogs.length;

  const migratedV5 = legacy as unknown as GameState;
  // 先保留旧 policies 供 v6→v7 换算，再由迁移函数统一 normalizeState。
  const finalState = migrateV5ToV6(legacy, content);

  // 7) 以新经济口径重设民生基准，保证迁移后 living=100，并更新 reference 与历史末点。
  try {
    const snap = selectSnapshot(finalState, content);
    for (const k of Object.keys(finalState.groups)) {
      finalState.groups[k].realIncome = snap.economy.realIncome[k] ?? 0;
      finalState.groups[k].baselineReal = Math.max(snap.economy.realIncome[k] ?? 0.01, 0.01);
    }
    const cur: MacroPoint = { gdp: snap.metrics.gdp, living: snap.metrics.living, stability: finalState.stability };
    finalState.reference = { current: cur, previous: null, capacityGdp: snap.metrics.gdp };
    if (!finalState.history.length || finalState.history[finalState.history.length - 1].turn !== finalState.turn) {
      finalState.history.push({
        turn: finalState.turn, year: finalState.year, quarter: finalState.quarter, gdp: snap.metrics.gdp, living: snap.metrics.living,
        stability: finalState.stability, pf: snap.metrics.pfAvg, techPoints: finalState.techPoints, debt: finalState.debt,
        population: snap.metrics.population, exports: snap.metrics.exports
      });
    }
  } catch { /* 数据不完整时保留 normalizeState 的结果 */ }
  return finalState;
}

/** v6 旧的 GDP 比例政策 → v7“税率决定总预算、支出项按占比”口径。 */
function convertPoliciesToV7(legacy: Record<string, any>, content: ContentRegistry): void {
  const old = legacy.policies && typeof legacy.policies === 'object' ? legacy.policies as Record<string, unknown> : {};
  const num = (v: unknown, fallback: number): number => (isFiniteNumber(v) ? v : fallback);
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
  const tax = clamp(num(old.tax, 18), 5, 45);
  // 旧口径按“占 GDP”支出；新总预算约为税率 + 国营上缴（约 5% GDP）。
  // 旧固定行政支出 5% GDP 拆入行政、科研、卫生与公共秩序四项新预算。
  const denom = Math.max(tax + 5, 5);
  const pctOfBudget = (v: number): number => Math.max(0, v) / denom * 100;
  const pub = Math.max(0, num(old.publicInvestment, 1.5));
  const agRatio = clamp(num(old.investmentAg, 45), 0, 100) / 100;
  const policies: Record<string, number> = {
    tax,
    admin: pctOfBudget(3.6),
    education: pctOfBudget(Math.max(0, num(old.education, 2))),
    research: pctOfBudget(0.6),
    health: pctOfBudget(0.5),
    welfare: pctOfBudget(Math.max(0, num(old.welfare, 1.5))),
    infrastructure: pctOfBudget(Math.max(0, num(old.infrastructure, 1.5))),
    agriInvestment: pctOfBudget(pub * agRatio),
    industrialInvestment: pctOfBudget(pub * (1 - agRatio)),
    order: pctOfBudget(0.3)
  };
  // 换算后可能超过 100%，等比压缩并尊重各内容项上下限。
  for (let pass = 0; pass < 3; pass++) {
    let total = 0;
    for (const def of content.policies) {
      if (def.key === 'tax') continue;
      const safe = clamp(Number(policies[def.key] ?? def.defaultValue) || 0, def.min, def.max);
      policies[def.key] = safe;
      total += safe;
    }
    if (total <= 100 + 1e-6) break;
    const scale = 100 / total;
    for (const def of content.policies) {
      if (def.key === 'tax') continue;
      policies[def.key] = Math.max(0, (policies[def.key] ?? 0) * scale);
    }
  }
  for (const def of content.policies) {
    const value = clamp(Number(policies[def.key] ?? def.defaultValue) || 0, def.min, def.max);
    policies[def.key] = Number(value.toFixed(4));
  }
  legacy.policies = policies;
  legacy.policyTargets = { ...policies };
  legacy.policyPlans = {};
}

/** v6 → v7：保留 v6 内容，把旧预算比例换算为总预算占比并加入目标/方案字段。 */
export function migrateV6ToV7(rawV6State: Record<string, unknown>, content: ContentRegistry): GameState {
  const legacy = cloneRecord(rawV6State);
  legacy.schemaVersion = 7;
  convertPoliciesToV7(legacy, content);
  if (!Array.isArray(legacy.reports)) legacy.reports = [];
  if (!('pendingReport' in legacy)) legacy.pendingReport = null;
  if (!('reportBaseline' in legacy)) legacy.reportBaseline = null;
  if (!('activePromise' in legacy)) legacy.activePromise = null;
  if (!Array.isArray(legacy.promiseHistory)) legacy.promiseHistory = [];
  const state = legacy as unknown as GameState;
  normalizeState(state, content);
  return state;
}

/** v5 → v6/v7：先补报告/承诺字段，再按 v6→v7 迁移预算政策。 */
export function migrateV5ToV6(rawV5State: Record<string, unknown>, content: ContentRegistry): GameState {
  const legacy = cloneRecord(rawV5State);
  legacy.schemaVersion = 6;
  if (!Array.isArray(legacy.reports)) legacy.reports = [];
  if (!('pendingReport' in legacy)) legacy.pendingReport = null;
  if (!('reportBaseline' in legacy)) legacy.reportBaseline = null;
  if (!('activePromise' in legacy)) legacy.activePromise = null;
  if (!Array.isArray(legacy.promiseHistory)) legacy.promiseHistory = [];
  return migrateV6ToV7(legacy, content);
}

export function migrateV4ToV5(rawV4State: Record<string, unknown>, content: ContentRegistry): GameState {
  return upgradeLegacyState(rawV4State, content);
}

export function migrateV3ToV5(rawV3: Record<string, unknown>, content: ContentRegistry): GameState {
  return upgradeLegacyState(rawV3, content);
}

export const migrateV4ToV6 = migrateV4ToV5;
export const migrateV3ToV6 = migrateV3ToV5;

/** 兼容旧导出名。 */
export const migrateV3ToV4 = migrateV3ToV5;