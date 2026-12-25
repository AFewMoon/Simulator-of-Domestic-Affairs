import type { GroupId, SectorId } from '../shared/types';
import type { IconName } from '../shared/icons';
import type { Condition, Effect, Modifier } from '../shared/dsl';

export type IconRef = IconName;

export interface Requirements {
  admin?: number;
  education?: number;
}

export interface GroupConsumption {
  food: number;
  goods: number;
  luxury: number;
  savings: number;
}

export interface GroupDef {
  id: GroupId;
  name: string;
  short: string;
  color: string;
  /** 人口单位：万人。 */
  pop: number;
  /** 财富总量，单位：百万元。 */
  wealth: number;
  save: number;
  role: string;
  consumption: GroupConsumption;
  initial: {
    pop: number;
    wealth: number;
    approval: number;
    radicalism: number;
    organization: number;
  };
}

export type SectorRole = 'agriculture' | 'industry';

export interface SectorDef {
  id: SectorId;
  name: string;
  short: string;
  role: SectorRole;
  art: 'farm' | 'factory';
  icon: IconRef;
  priceLabel: string;
  initial: {
    relation: string;
    tech: number;
    capital: number;
    price: number;
    stock: number;
  };
}

export interface RelationDef {
  id: string;
  sector: SectorId;
  name: string;
  desc: string;
  /** 部门内演进程次（1 起步，越大越社会化/复杂），按升序展示与排序。 */
  stage?: number;
  ideal: number;
  min: number;
  max: number;
  laborShare: number;
  investment: number;
  innovation: number;
  owner: 'state' | GroupId;
  /** 扣除维护后的部门净收入分配份额；键为人群 ID、state 或 retained，总和为 1。 */
  distribution: Record<string, number>;
  /** 改革持续时间（季），缺省 3。 */
  duration?: number;
  requirements?: Requirements;
  prefs: Record<GroupId, number>;
  power?: Record<GroupId, number>;
  orgGrowth?: Partial<Record<GroupId, number>>;
  adminDrag?: number;
  onEnter?: Effect[];
}

export interface LawDef {
  id: string;
  name: string;
  desc: string;
  effect: string;
  /** 组内演进阶段（1 起步，越大越现代/复杂）；缺省按 options 顺序。 */
  stage?: number;
  prefs: Record<GroupId, number>;
  duration?: number;
  requirements?: Requirements;
  softRequirements?: Requirements;
  modifiers: Modifier[];
}

export type PromiseMetric = 'living' | 'industrialOutput' | 'education' | 'debtRatio' | 'stability' | 'expressionStage';

export interface PromiseDef {
  id: string;
  title: string;
  desc: string;
  metric: PromiseMetric;
  op: 'gteDelta' | 'lteDelta' | 'gteAbs';
  target: number;
  groupId?: GroupId;
  reward: { politicalCapital?: number; stability?: number; groupApproval?: number };
  penalty: { politicalCapital?: number; stability?: number; groupApproval?: number };
}

export interface LawGroupDef {
  id: string;
  name: string;
  desc: string;
  icon: IconRef;
  defaultOption: string;
  options: LawDef[];
}

export interface TechBranchDef {
  id: string;
  name: string;
  short: string;
  desc: string;
  icon: IconRef;
  color: string;
  accent: string;
}

export interface TechDef {
  id: string;
  branch: string;
  tier: number;
  name: string;
  cost: number;
  requires: string[];
  desc: string;
  onResearch: Effect[];
  modifiers: Modifier[];
}

export interface EventChoiceDef {
  id: string;
  label: string;
  effectText?: string;
  effects: Effect[];
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  condition: Condition;
  choices: EventChoiceDef[];
}

export type ToolCategory = 'fiscal' | 'political' | 'trade' | 'labor' | 'agriculture' | 'infrastructure';

export interface ToolDef {
  id: string;
  name: string;
  desc: string;
  icon: IconRef;
  category: ToolCategory;
  /** 政治资本成本（受政体工具成本倍率影响）。 */
  costPolitical: number;
  /** 一次性财政成本（百万元）。 */
  costTreasury: number;
  requirements?: Requirements;
  duration: number;
  cooldown: number;
  targetKind?: 'group';
  onActivate: Effect[];
  modifiers: Modifier[];
}

export interface PolicyDef {
  key: string;
  title: string;
  /** tax 为税率；budget 为占总预算的比例。 */
  category?: 'tax' | 'budget';
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
  help: string;
  /** 调整提交后走程序的季数（默认 2）。 */
  reviewQuarters?: number;
  /** 通过后从原值平滑过渡到目标值的基础季数（默认 3）。 */
  phaseQuarters?: number;
  /** 与其他系统的联动说明。 */
  linkage?: string;
}

export type EndingKey =
  | 'cooperative'
  | 'growthDivergence'
  | 'gradualReform'
  | 'unfinishedTakeoff'
  | 'stagnation'
  | 'orderCrisis'
  | 'fiscalCollapse';

export interface EndingText {
  title: string;
  text: string;
}

export interface EndingContent {
  labels: { full: string; early: string; forced: string };
  endings: Record<EndingKey, EndingText>;
  earlySuffix: string;
}

export interface HelpSection {
  title: string;
  lines: string[];
}

export interface HelpContent {
  intro: string;
  steps: HelpSection;
  rules: HelpSection;
  warning: string;
  tenure: string;
}

export interface InitialConfig {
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
}

export interface ContentPack {
  id: string;
  version: string;
  requires?: string[];
  initial: InitialConfig;
  groups: GroupDef[];
  sectors: SectorDef[];
  relations: RelationDef[];
  lawGroups: LawGroupDef[];
  techBranches: TechBranchDef[];
  techs: TechDef[];
  events: EventDef[];
  tools: ToolDef[];
  policies: PolicyDef[];
  promises?: PromiseDef[];
  endings: EndingContent;
  help: HelpContent;
}

export interface ContentIssue {
  level: 'error' | 'warning';
  message: string;
}

export interface ContentRegistry {
  packRefs: Array<{ id: string; version: string }>;
  initial: InitialConfig;
  groups: GroupDef[];
  groupMap: Record<GroupId, GroupDef>;
  sectors: SectorDef[];
  sectorMap: Record<SectorId, SectorDef>;
  relationsBySector: Record<SectorId, Record<string, RelationDef>>;
  lawGroups: LawGroupDef[];
  lawGroupMap: Record<string, LawGroupDef>;
  lawMap: Record<string, Record<string, LawDef>>;
  techBranches: TechBranchDef[];
  techs: TechDef[];
  techMap: Record<string, TechDef>;
  events: EventDef[];
  eventMap: Record<string, EventDef>;
  tools: ToolDef[];
  toolMap: Record<string, ToolDef>;
  policies: PolicyDef[];
  policyMap: Record<string, PolicyDef>;
  promises: PromiseDef[];
  promiseMap: Record<string, PromiseDef>;
  endings: EndingContent;
  help: HelpContent;
  counts: {
    groups: number;
    sectors: number;
    lawGroups: number;
    laws: number;
    techBranches: number;
    techs: number;
    events: number;
    tools: number;
    policies: number;
    promises: number;
  };
  issues: ContentIssue[];
  getLaw(groupId: string, lawId: string): LawDef | undefined;
  getLawGroup(groupId: string): LawGroupDef | undefined;
  getRelation(sectorId: string, relationId: string): RelationDef | undefined;
  getTech(techId: string): TechDef | undefined;
  getEvent(eventId: string): EventDef | undefined;
  getTool(toolId: string): ToolDef | undefined;
  getPolicy(key: string): PolicyDef | undefined;
  getPromise(promiseId: string): PromiseDef | undefined;
  defaultLaws(): Record<string, string>;
  defaultPolicies(): Record<string, number>;
}