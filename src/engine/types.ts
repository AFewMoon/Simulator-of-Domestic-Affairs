import type { EndingKey, ContentIssue } from '../content/schema';
import type { Modifier } from '../shared/dsl';
import type { GroupId, SectorId } from '../shared/types';

export interface GroupState {
  pop: number;
  wealth: number;
  approval: number;
  radicalism: number;
  organization: number;
  realIncome: number;
  baselineReal: number;
}

export interface SectorState {
  relation: string;
  tech: number;
  capital: number;
  price: number;
  stock: number;
}

export interface PolicyState {
  [key: string]: number;
}

export interface PolicyPlan {
  key: string;
  name: string;
  from: number;
  to: number;
  phase: 'review' | 'phasein';
  /** 当前阶段剩余季数；审议阶段降到 0 时判定，过渡阶段逐季推进。 */
  remaining: number;
  reviewTotal: number;
  phaseTotal: number;
  cost: number;
  passChance: number;
  submittedTurn: number;
}

export interface PendingReform {
  kind: 'law' | 'relation';
  key: string;
  target: string;
  support: number;
  cost: number;
  name: string;
  remaining: number;
  duration: number;
}

export interface ActiveModifier {
  id: string;
  label: string;
  modifiers: Modifier[];
  /** 到期回合（不含）；为空表示长期有效。 */
  expiresTurn?: number;
  source?: 'tool' | 'event' | 'law' | 'tech';
  toolId?: string;
  targetGroup?: string;
}

export interface ToolUseRecord {
  toolId: string;
  name: string;
  turn: number;
  year: number;
  quarter: number;
  targetGroup?: string;
}

export interface MacroPoint {
  gdp: number;
  living: number;
  stability: number;
}

export interface MacroReference {
  current: MacroPoint;
  previous: MacroPoint | null;
  capacityGdp: number;
}

export interface EndingState {
  key: EndingKey;
  title: string;
  text: string;
  score: number;
  growth: number;
  totalGrowth: number;
  annualGrowth: number;
  years: number;
  endedEarly: boolean;
  kind: 'full' | 'early' | 'forced';
  gini: number;
}

export type LogCategory = 'economy' | 'fiscal' | 'politics' | 'society' | 'reform' | 'tech' | 'event' | 'tool' | 'milestone' | 'crisis' | 'report';

export interface LogEntry {
  id: string;
  turn: number;
  year: number;
  quarter: number;
  date: string;
  type: string;
  category: LogCategory;
  title: string;
  text: string;
  details: string[];
  data?: Record<string, number | string>;
}

export interface HistoryPoint {
  turn: number;
  year: number;
  quarter: number;
  gdp: number;
  living: number;
  stability: number;
  pf: number;
  techPoints: number;
  debt: number;
  population?: number;
  exports?: number;
}

export interface ReportMetrics {
  gdp: number;
  gdpPerCapita: number;
  population: number;
  living: number;
  stability: number;
  treasury: number;
  debtRatio: number;
  gini: number;
  exports: number;
  education: number;
  admin: number;
  techPoints: number;
  techs: number;
  pfAvg: number;
  industrialOutput: number;
  urbanization: number;
  expressionStage: number;
}

export type GroupMood = '满意' | '安稳' | '观望' | '不满' | '愤怒';

export interface GroupReport {
  groupId: GroupId;
  name: string;
  popShare: number;
  power: number;
  approval: number;
  approvalDelta: number;
  radicalism: number;
  radicalismDelta: number;
  realIncome: number;
  incomeDeltaPct: number;
  organization: number;
  mood: GroupMood;
  sentiment: string;
  expectation: string;
}

export interface PromiseOutcome {
  promiseId: string;
  title: string;
  fulfilled: boolean;
  summary: string;
  rewardText: string;
  appliedTurn: number;
}

export interface StateReport {
  id: string;
  year: number;
  turn: number;
  periodLabel: string;
  country: string;
  centralOrgan: string;
  metrics: ReportMetrics;
  prevMetrics: ReportMetrics;
  groups: GroupReport[];
  highlights: string[];
  promiseOutcome?: PromiseOutcome;
  createdAtTurn: number;
}

export interface PolicyPromise {
  promiseId: string;
  title: string;
  desc: string;
  chosenTurn: number;
  chosenYear: number;
  dueTurn: number;
  dueYear: number;
  baseline: ReportMetrics;
}

export interface GameState {
  schemaVersion: 7;
  turn: number;
  maxTurns: number;
  year: number;
  quarter: number;
  seed: number;
  treasury: number;
  debt: number;
  politicalCapital: number;
  stability: number;
  legitimacy: number;
  education: number;
  infrastructure: number;
  admin: number;
  landAnnuity: number;
  techPoints: number;
  agLand: number;
  railLevel: number;
  techs: string[];
  eventHistory: string[];
  currentEvent: string | null;
  lastEvent: string | null;
  pendingReform: PendingReform | null;
  gameOver: boolean;
  ending: EndingState | null;
  policies: Record<string, number>;
  /** 玩家已提交的目标值；无待决时等于现行有效值。 */
  policyTargets: Record<string, number>;
  /** 每项政策各自的审议/过渡方案。 */
  policyPlans: Record<string, PolicyPlan>;
  policyLocks: Record<string, boolean>;
  laws: Record<string, string>;
  lawCooldowns: Record<string, number>;
  relationCooldowns: Record<string, number>;
  toolCooldowns: Record<string, number>;
  toolHistory: ToolUseRecord[];
  groups: Record<GroupId, GroupState>;
  sectors: Record<SectorId, SectorState>;
  modifiers: ActiveModifier[];
  reference: MacroReference | null;
  logs: LogEntry[];
  logSeq: number;
  history: HistoryPoint[];
  reports: StateReport[];
  pendingReport: StateReport | null;
  reportBaseline: ReportMetrics | null;
  activePromise: PolicyPromise | null;
  promiseHistory: PromiseOutcome[];
}

export interface RuleSnapshot {
  elections: {
    popWeight: number;
    wealthWeight: number;
    orgWeight: number;
    /** 按人群的选举权重倍率，体现地产、资产、组织等不同选民基础；基础 1。 */
    groupMult: Record<string, number>;
    /** 仅按经济收入贡献前二分配权重（1 启用 / 0 关闭）。 */
    incomeTopTwoOnly: number;
    /** 非经济收入前二群体的最终权力份额上限（%）。 */
    incomeTopTwoCap: number;
  };
  regime: {
    legitimacyMult: number;
    reformCostMult: number;
    reformDurationMod: number;
    toolCostMult: number;
    stabilityBonus: number;
    repression: number;
    eliteVeto: number;
    consensus: number;
    coupRisk: number;
    /** 地主与资本家合计权力份额下限（%）；0 表示不设保障。 */
    eliteMajorityFloor: number;
  };
  labor: {
    wageMod: number;
    orgGrowth: number;
    approvalPenalty: number;
    migrationBoost: number;
  };
  tax: {
    groupMult: Record<string, number>;
    collectionMod: number;
    collectionMul: number;
    wealthTax: number;
    luxuryRate: number;
  };
  trade: {
    exportBoost: number;
  };
  education: {
    growthMult: number;
    tpMult: number;
  };
  research: {
    techGainA: number;
    techGainI: number;
    tpMult: number;
    tpFlat: number;
  };
  admin: {
    growth: number;
    costMult: number;
    stabilityBonus: number;
  };
  welfare: {
    mult: number;
    stabilityBonus: number;
  };
  expression: {
    orgGrowthMod: number;
    radicalMod: number;
    stabilityBonus: number;
  };
  tech: {
    effA: number;
    effI: number;
    maintA: number;
    maintI: number;
    tpRate: number;
    collection: number;
  };
}

export interface RelationFit {
  value: number;
  pf: number;
  label: string;
  tone: 'good' | 'warn' | 'bad';
}

export interface Capacities {
  [key: string]: number;
}

export interface Spending {
  admin: number;
  education: number;
  research: number;
  health: number;
  welfare: number;
  infrastructure: number;
  agriInvestment: number;
  industrialInvestment: number;
  order: number;
  interest: number;
}

export interface EconomyDetail {
  agOutput: number;
  indOutput: number;
  agRevenue: number;
  indRevenue: number;
  gdp: number;
  gdpNom: number;
  wageA: number;
  wageI: number;
  profitA: number;
  profitI: number;
  privateA: number;
  privateI: number;
  publicA: number;
  publicI: number;
  totalBudget: number;
  unallocatedBudget: number;
  adminFundingPct: number;
  stateProfit: number;
  netRevenueA: number;
  netRevenueI: number;
  distributionA: Record<string, number>;
  distributionI: Record<string, number>;
  incomes: Record<string, number>;
  taxPaid: Record<string, number>;
  wealthTaxPaid: Record<string, number>;
  wealthTaxRevenue: number;
  luxuryTaxPaid: Record<string, number>;
  luxuryTaxRevenue: number;
  taxRevenue: number;
  disposable: Record<string, number>;
  perCap: Record<string, number>;
  spending: Spending;
  expenses: number;
  collection: number;
  treasuryNet: number;
  foodDemand: number;
  goodsDemand: number;
  householdGoods: number;
  maintenanceGoods: number;
  investmentGoods: number;
  exports: number;
  livingEst: number;
  serviceOutput: number;
  serviceKnowledge: number;
  servicePetty: number;
  agPotential: number;
  indPotential: number;
  agUtil: number;
  indUtil: number;
  fitA: RelationFit;
  fitI: RelationFit;
  laborA: number;
  laborI: number;
  laborP: number;
  caps: Capacities;
  realIncome: Record<string, number>;
  foodAccess: number;
  goodsAccess: number;
  investmentRealization: number;
  living: number;
  cpi: number;
  unemployment: Record<string, number>;
  gini: number;
  pfa: number;
  pfi: number;
  stockTarget: number;
  landAnnuityPaid: number;
}

export interface GroupMetric {
  real: number;
  index: number;
  nominal: number;
  tax: number;
  income: number;
  unemployment: number;
}

export interface MetricsSnapshot {
  gdp: number;
  gdpNom: number;
  gdpGrowth: number;
  population: number;
  exports: number;
  living: number;
  livingDelta: number;
  stability: number;
  stabilityDelta: number;
  legitimacy: number;
  treasury: number;
  debt: number;
  foodAccess: number;
  goodsAccess: number;
  foodSupply: number;
  foodDemand: number;
  goodsSupply: number;
  goodsDemand: number;
  pfa: number;
  pfi: number;
  pfAvg: number;
  fitA: RelationFit;
  fitI: RelationFit;
  gini: number;
  powers: Record<string, number>;
  groups: Record<string, GroupMetric>;
  economy: EconomyDetail;
}

export interface WorldSnapshot {
  rules: RuleSnapshot;
  economy: EconomyDetail;
  metrics: MetricsSnapshot;
}

export interface DiagnosticItem {
  severity: number;
  tone: 'good' | 'warn' | 'bad';
  title: string;
  text: string;
  tab: string;
  tabLabel: string;
}

export type CommandFailReason =
  | 'game_over'
  | 'pending_event'
  | 'pending_report'
  | 'pending_reform'
  | 'pending_policy'
  | 'same_as_target'
  | 'budget_exceeded'
  | 'not_found'
  | 'same_as_current'
  | 'requirement_unmet'
  | 'support_too_low'
  | 'reform_rejected'
  | 'insufficient_capital'
  | 'insufficient_tech_points'
  | 'insufficient_treasury'
  | 'prerequisite_unmet'
  | 'already_researched'
  | 'invalid_choice'
  | 'invalid_target'
  | 'policy_locked'
  | 'cooldown'
  | 'tool_unavailable';

export interface CommandResult {
  ok: boolean;
  reason?: CommandFailReason;
  notifications?: string[];
}

export interface ContentError extends Error {
  issues?: ContentIssue[];
}