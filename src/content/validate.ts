import type { ContentIssue, ContentRegistry, LawDef, RelationDef } from './schema';
import type { Modifier } from '../shared/dsl';
import type { SectorId } from '../shared/types';
import type { Condition, Effect } from '../shared/dsl';
import { MODIFIER_KEYS, isModifierKey } from '../shared/modifierKeys';
import { isStructuralConditionPath } from '../shared/conditionPaths';
import { isIconName } from '../shared/icons';
import { describeEffects } from '../shared/effectTargets';
import { namingFromRegistry } from './format';

interface ValidationContext {
  registry: ContentRegistry;
  errors: ContentIssue[];
}

const err = (ctx: ValidationContext, message: string): void => {
  ctx.errors.push({ level: 'error', message });
};

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function validateCondition(condition: Condition, ctx: ValidationContext, where: string): void {
  if (!condition || typeof condition !== 'object') {
    err(ctx, `${where}：条件必须为对象`);
    return;
  }
  if ('all' in condition) {
    if (!Array.isArray(condition.all)) return err(ctx, `${where}：all 必须为数组`);
    condition.all.forEach((c, i) => validateCondition(c, ctx, `${where}.all[${i}]`));
    return;
  }
  if ('any' in condition) {
    if (!Array.isArray(condition.any)) return err(ctx, `${where}：any 必须为数组`);
    condition.any.forEach((c, i) => validateCondition(c, ctx, `${where}.any[${i}]`));
    return;
  }
  if ('not' in condition) {
    validateCondition(condition.not, ctx, `${where}.not`);
    return;
  }
  const path = condition.path;
  if (typeof path !== 'string' || !isStructuralConditionPath(path)) {
    err(ctx, `${where}：条件路径不在白名单：${String(path)}`);
    return;
  }
  if (!['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in'].includes(condition.op)) {
    err(ctx, `${where}：未知条件操作符 ${String(condition.op)}`);
  }
  const parts = path.split('.');
  if (parts[0] === 'policies' && !ctx.registry.policyMap[parts[1]]) err(ctx, `${where}：未知政策 ${parts[1]}`);
  if (parts[0] === 'laws' && !ctx.registry.lawGroupMap[parts[1]]) err(ctx, `${where}：未知法律组 ${parts[1]}`);
  if (parts[0] === 'groups' && !ctx.registry.groupMap[parts[1]]) err(ctx, `${where}：未知人群 ${parts[1]}`);
  if (parts[0] === 'sectors' && !ctx.registry.sectorMap[parts[1]]) err(ctx, `${where}：未知部门 ${parts[1]}`);
}

function validateModifier(modifier: Modifier, ctx: ValidationContext, where: string): void {
  if (!modifier || typeof modifier !== 'object' || !isModifierKey(modifier.key)) {
    err(ctx, `${where}：未知修正键 ${String((modifier as { key?: unknown })?.key)}`);
    return;
  }
  const meta = MODIFIER_KEYS[modifier.key as keyof typeof MODIFIER_KEYS];
  if (!isFiniteNumber(modifier.value)) err(ctx, `${where}：修正值必须为有限数字`);
  if (modifier.op && !['add', 'mul', 'set', 'min', 'max'].includes(modifier.op)) {
    err(ctx, `${where}：未知聚合操作 ${modifier.op}`);
  }
  if (meta.group && !modifier.group) err(ctx, `${where}：${modifier.key} 需要指定 group`);
  if (!meta.group && modifier.group) err(ctx, `${where}：${modifier.key} 不接受 group 参数`);
  if (meta.sector && !modifier.sector) err(ctx, `${where}：${modifier.key} 需要指定 sector`);
  if (!meta.sector && modifier.sector) err(ctx, `${where}：${modifier.key} 不接受 sector 参数`);
  if (modifier.group && !ctx.registry.groupMap[modifier.group]) err(ctx, `${where}：未知人群 ${modifier.group}`);
  if (modifier.sector && !ctx.registry.sectorMap[modifier.sector]) err(ctx, `${where}：未知部门 ${modifier.sector}`);
  if (modifier.when) validateCondition(modifier.when, ctx, `${where}.when`);
}

function validateEffect(effect: Effect, ctx: ValidationContext, where: string, currentSector?: SectorId): void {
  if (!effect || typeof effect !== 'object') {
    err(ctx, `${where}：效果必须为对象`);
    return;
  }
  switch (effect.kind) {
    case 'resource': {
      const allowed = ['treasury', 'stability', 'politicalCapital', 'education', 'admin', 'techPoints'];
      if (!allowed.includes(effect.target)) err(ctx, `${where}：未知资源目标 ${String(effect.target)}`);
      if (!isFiniteNumber(effect.delta)) err(ctx, `${where}：delta 必须为数字`);
      break;
    }
    case 'group':
      if (!ctx.registry.groupMap[effect.group]) err(ctx, `${where}：未知人群 ${effect.group}`);
      if (!['approval', 'radicalism', 'organization'].includes(effect.field)) err(ctx, `${where}：未知人群字段 ${String(effect.field)}`);
      if (!isFiniteNumber(effect.delta)) err(ctx, `${where}：delta 必须为数字`);
      break;
    case 'groupTarget':
      if (!['approval', 'radicalism', 'organization'].includes(effect.field)) err(ctx, `${where}：未知人群字段 ${String(effect.field)}`);
      if (!isFiniteNumber(effect.delta)) err(ctx, `${where}：delta 必须为数字`);
      break;
    case 'sectorTech':
    case 'stock':
      if (!ctx.registry.sectorMap[effect.sector]) err(ctx, `${where}：未知部门 ${effect.sector}`);
      if (!isFiniteNumber(effect.delta)) err(ctx, `${where}：delta 必须为数字`);
      break;
    case 'price':
      if (!ctx.registry.sectorMap[effect.sector]) err(ctx, `${where}：未知部门 ${effect.sector}`);
      if (!isFiniteNumber(effect.multiplier) || effect.multiplier <= 0) err(ctx, `${where}：multiplier 必须为正数`);
      break;
    case 'modifierAdd':
      validateModifier(effect.modifier, ctx, `${where}.modifier`);
      if (effect.duration !== undefined && (!isFiniteNumber(effect.duration) || effect.duration <= 0)) {
        err(ctx, `${where}：duration 必须为正数`);
      }
      break;
    case 'wealthLevy':
      if (!ctx.registry.groupMap[effect.group]) err(ctx, `${where}：未知人群 ${effect.group}`);
      if (!isFiniteNumber(effect.share) || effect.share < 0 || effect.share > 1) err(ctx, `${where}：share 应在 0—1 之间`);
      break;
    case 'landSettlement':
      for (const key of ['transferShare', 'farmerShare', 'annuityRate'] as const) {
        if (!isFiniteNumber(effect[key])) err(ctx, `${where}：${key} 必须为数字`);
      }
      break;
    case 'clearLandAnnuity':
      break;
    case 'agLand':
    case 'railLevel':
      if (!isFiniteNumber(effect.delta)) err(ctx, `${where}：delta 必须为数字`);
      break;
    case 'popShift':
      if (!ctx.registry.groupMap[effect.from]) err(ctx, `${where}：未知人群 ${effect.from}`);
      if (!ctx.registry.groupMap[effect.to]) err(ctx, `${where}：未知人群 ${effect.to}`);
      if (!isFiniteNumber(effect.share) || effect.share < 0 || effect.share > 1) err(ctx, `${where}：share 应在 0—1 之间`);
      break;
    default:
      err(ctx, `${where}：未知效果类型 ${String((effect as { kind?: unknown }).kind)}`);
      return;
  }
  if ('from' in effect && Array.isArray(effect.from) && currentSector) {
    const sectorRelations = ctx.registry.relationsBySector[currentSector] ?? {};
    effect.from.forEach((id) => {
      if (!sectorRelations[id]) err(ctx, `${where}：from 引用了不存在的生产关系 ${currentSector}/${id}`);
    });
  }
}

function validatePrefs(prefs: Record<string, number>, ctx: ValidationContext, where: string): void {
  if (!prefs || typeof prefs !== 'object') return err(ctx, `${where}：缺少 prefs`);
  for (const g of ctx.registry.groups) {
    if (!isFiniteNumber(prefs[g.id])) err(ctx, `${where}：缺少人群「${g.name}」(${g.id}) 的态度值`);
  }
  for (const key of Object.keys(prefs)) {
    if (!ctx.registry.groupMap[key]) err(ctx, `${where}：prefs 含有未知人群 ${key}`);
  }
}

function validateLaw(law: LawDef, ctx: ValidationContext, where: string): void {
  if (!law.id || !law.name) err(ctx, `${where}：缺少 id/name`);
  if (!law.desc || !law.effect) err(ctx, `${where}：缺少 desc/effect`);
  if (law.stage !== undefined && (!isFiniteNumber(law.stage) || !Number.isInteger(law.stage) || law.stage < 1)) {
    err(ctx, `${where}：stage 必须为正整数`);
  }
  validatePrefs(law.prefs, ctx, where);
  if (law.duration !== undefined && (!isFiniteNumber(law.duration) || law.duration <= 0)) err(ctx, `${where}：duration 必须为正数`);
  for (const reqKey of ['admin', 'education'] as const) {
    for (const req of [law.requirements, law.softRequirements]) {
      if (req && req[reqKey] !== undefined && (!isFiniteNumber(req[reqKey]) || (req[reqKey] as number) < 0)) {
        err(ctx, `${where}：${reqKey} 要求必须为非负数字`);
      }
    }
  }
  if (!Array.isArray(law.modifiers)) err(ctx, `${where}：modifiers 必须为数组（数值中性档可为空）`);
  (law.modifiers ?? []).forEach((m, i) => validateModifier(m, ctx, `${where}.modifiers[${i}]`));
}

function validateRelation(rel: RelationDef, ctx: ValidationContext, where: string): void {
  if (rel.stage !== undefined && (!isFiniteNumber(rel.stage) || !Number.isInteger(rel.stage) || rel.stage < 1)) {
    err(ctx, `${where}：stage 必须为正整数`);
  }
  if (!ctx.registry.sectorMap[rel.sector]) err(ctx, `${where}：未知部门 ${rel.sector}`);
  if (rel.owner !== 'state' && !ctx.registry.groupMap[rel.owner]) err(ctx, `${where}：未知剩余归属 ${rel.owner}`);
  validatePrefs(rel.prefs, ctx, where);
  for (const [key, value] of Object.entries(rel.power ?? {})) {
    if (!ctx.registry.groupMap[key]) err(ctx, `${where}：power 含有未知人群 ${key}`);
    if (!isFiniteNumber(value) || value <= 0) err(ctx, `${where}：power 倍率必须为正数`);
  }
  for (const key of Object.keys(rel.orgGrowth ?? {})) {
    if (!ctx.registry.groupMap[key]) err(ctx, `${where}：orgGrowth 含有未知人群 ${key}`);
  }
  for (const key of ['ideal', 'min', 'max', 'laborShare', 'investment', 'innovation'] as const) {
    if (!isFiniteNumber(rel[key])) err(ctx, `${where}：${key} 必须为数字`);
  }
  if (rel.min > rel.ideal || rel.ideal > rel.max) err(ctx, `${where}：应满足 min ≤ ideal ≤ max`);
  if (!rel.distribution || typeof rel.distribution !== 'object') {
    err(ctx, `${where}：缺少 distribution 分配表`);
  } else {
    let total = 0;
    for (const [key, value] of Object.entries(rel.distribution)) {
      if (key !== 'state' && key !== 'retained' && !ctx.registry.groupMap[key]) err(ctx, `${where}：distribution 含未知去向 ${key}`);
      if (!isFiniteNumber(value) || value < 0) err(ctx, `${where}：distribution.${key} 必须为非负数字`);
      total += isFiniteNumber(value) ? value : 0;
    }
    if (Math.abs(total - 1) > 0.001) err(ctx, `${where}：distribution 份额之和应为 1（当前 ${total.toFixed(3)}）`);
  }
  (rel.onEnter ?? []).forEach((e, i) => validateEffect(e, ctx, `${where}.onEnter[${i}]`, rel.sector));
}

export function validateRegistry(registry: ContentRegistry): ContentIssue[] {
  const issues: ContentIssue[] = [...registry.issues];
  const ctx: ValidationContext = { registry, errors: issues };

  if (!registry.counts.groups) err(ctx, '内容包没有定义人群');
  if (!registry.counts.sectors) err(ctx, '内容包没有定义部门');
  if (!registry.counts.lawGroups) err(ctx, '内容包没有定义法律组');
  if (!registry.counts.techBranches) err(ctx, '内容包没有定义科技分支');
  if (!registry.counts.events) err(ctx, '内容包没有定义事件');
  if (!registry.counts.policies) err(ctx, '内容包没有定义预算政策');

  for (const g of registry.groups) {
    if (!g.id || !g.name) err(ctx, `人群缺少 id/name：${g.id}`);
    if (!isFiniteNumber(g.save) || g.save < 0) err(ctx, `人群 ${g.id}：save 必须为非负数`);
    for (const k of ['pop', 'wealth', 'approval', 'radicalism', 'organization'] as const) {
      if (!isFiniteNumber(g.initial?.[k])) err(ctx, `人群 ${g.id}：initial.${k} 必须为数字`);
    }
    if (!g.role) err(ctx, `人群 ${g.id}：缺少 role`);
    if (!g.consumption) {
      err(ctx, `人群 ${g.id}：缺少 consumption`);
    } else {
      const cs = ['food', 'goods', 'luxury', 'savings'] as const;
      for (const k of cs) if (!isFiniteNumber(g.consumption[k]) || g.consumption[k] < 0) err(ctx, `人群 ${g.id}：consumption.${k} 必须为非负数字`);
      const sum = cs.reduce((acc, k) => acc + (isFiniteNumber(g.consumption[k]) ? g.consumption[k] : 0), 0);
      if (Math.abs(sum - 1) > 0.001) err(ctx, `人群 ${g.id}：消费储蓄倾向之和应为 1（当前 ${sum.toFixed(2)}）`);
    }
  }

  for (const s of registry.sectors) {
    if (!isIconName(s.icon)) err(ctx, `部门 ${s.id}：未知图标 ${String(s.icon)}`);
    if (s.role !== 'agriculture' && s.role !== 'industry') err(ctx, `部门 ${s.id}：role 必须为 agriculture 或 industry`);
    if (!registry.getRelation(s.id, s.initial.relation)) err(ctx, `部门 ${s.id}：初始生产关系 ${s.initial.relation} 不存在`);
    const list = registry.relationsBySector[s.id] ?? {};
    if (!Object.keys(list).length) err(ctx, `部门 ${s.id}：至少需要一个生产关系选项`);
  }

  registry.sectors.forEach((sector) => {
    const relations = registry.relationsBySector[sector.id] ?? {};
    Object.values(relations).forEach((rel) => validateRelation(rel, ctx, `生产关系 ${sector.id}/${rel.id}`));
    const stages = Object.values(relations).map((rel) => rel.stage ?? 0).filter((s) => s > 0);
    if (new Set(stages).size !== stages.length) err(ctx, `部门 ${sector.id}：生产关系 stage 不可重复`);
  });

  for (const group of registry.lawGroups) {
    if (!isIconName(group.icon)) err(ctx, `法律组 ${group.id}：未知图标 ${String(group.icon)}`);
    if (!group.options?.length) err(ctx, `法律组 ${group.id}：至少需要一个选项`);
    if (!group.options.some((o) => o.id === group.defaultOption)) err(ctx, `法律组 ${group.id}：defaultOption ${group.defaultOption} 不存在`);
    const stages = group.options.map((o) => o.stage ?? 0).filter((s) => s > 0);
    if (new Set(stages).size !== stages.length) err(ctx, `法律组 ${group.id}：stage 不可重复`);
    group.options.forEach((law) => validateLaw(law, ctx, `法律 ${group.id}/${law.id}`));
  }

  for (const p of registry.promises ?? []) {
    const where = `施政承诺 ${p.id}`;
    if (!p.title || !p.desc) err(ctx, `${where}：缺少 title/desc`);
    if (!['living', 'industrialOutput', 'education', 'debtRatio', 'stability', 'expressionStage'].includes(p.metric)) {
      err(ctx, `${where}：未知指标 ${String(p.metric)}`);
    }
    if (!['gteDelta', 'lteDelta', 'gteAbs'].includes(p.op)) err(ctx, `${where}：未知比较操作 ${String(p.op)}`);
    if (!isFiniteNumber(p.target)) err(ctx, `${where}：target 必须为数字`);
    if (p.groupId && !ctx.registry.groupMap[p.groupId]) err(ctx, `${where}：未知人群 ${p.groupId}`);
    for (const [key, box] of [['reward', p.reward], ['penalty', p.penalty]] as const) {
      if (!box || typeof box !== 'object') { err(ctx, `${where}：缺少 ${key}`); continue; }
      for (const k of ['politicalCapital', 'stability', 'groupApproval'] as const) {
        if (box[k] !== undefined && !isFiniteNumber(box[k])) err(ctx, `${where}.${key}.${k} 必须为数字`);
      }
    }
  }

  const branchIds = new Set(registry.techBranches.map((b) => b.id));
  registry.techBranches.forEach((b) => {
    if (!isIconName(b.icon)) err(ctx, `科技分支 ${b.id}：未知图标 ${String(b.icon)}`);
    if (!b.name || !b.desc) err(ctx, `科技分支 ${b.id}：缺少 name/desc`);
    if (!b.color) err(ctx, `科技分支 ${b.id}：缺少主题色`);
  });
  const techGraph = new Map<string, string[]>();
  registry.techs.forEach((t) => {
    const where = `科技 ${t.id}`;
    if (!branchIds.has(t.branch)) err(ctx, `${where}：未知分支 ${t.branch}`);
    if (!isFiniteNumber(t.cost) || t.cost <= 0) err(ctx, `${where}：cost 必须为正数`);
    if (!isFiniteNumber(t.tier) || t.tier <= 0) err(ctx, `${where}：tier 必须为正数`);
    (t.requires ?? []).forEach((r) => {
      if (!registry.techMap[r]) err(ctx, `${where}：前置科技 ${r} 不存在`);
      if (r === t.id) err(ctx, `${where}：不能依赖自身`);
    });
    techGraph.set(t.id, t.requires ?? []);
    (t.onResearch ?? []).forEach((e, i) => validateEffect(e, ctx, `${where}.onResearch[${i}]`));
    (t.modifiers ?? []).forEach((m, i) => validateModifier(m, ctx, `${where}.modifiers[${i}]`));
  });
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) { err(ctx, `科技依赖存在环：${id}`); return; }
    visiting.add(id);
    (techGraph.get(id) ?? []).forEach((dep) => { if (techGraph.has(dep)) visit(dep); });
    visiting.delete(id);
    visited.add(id);
  };
  techGraph.forEach((_, id) => visit(id));

  registry.events.forEach((ev) => {
    const where = `事件 ${ev.id}`;
    if (!ev.title || !ev.text) err(ctx, `${where}：缺少 title/text`);
    validateCondition(ev.condition, ctx, where);
    if (!ev.choices?.length) err(ctx, `${where}：至少需要一个选项`);
    const choiceIds = new Set<string>();
    ev.choices.forEach((choice, i) => {
      const cw = `${where}.choices[${i}]`;
      if (!choice.id || !choice.label) err(ctx, `${cw}：缺少 id/label`);
      if (choiceIds.has(choice.id)) err(ctx, `${cw}：选项 ID 重复 ${choice.id}`);
      choiceIds.add(choice.id);
      if (!choice.effects?.length) err(ctx, `${cw}：至少需要一个效果`);
      choice.effects.forEach((e, j) => validateEffect(e, ctx, `${cw}.effects[${j}]`));
      try {
        describeEffects(choice.effects ?? [], namingFromRegistry(registry));
      } catch (e) {
        err(ctx, `${cw}：效果无法生成文案（${String(e)}）`);
      }
    });
  });

  registry.tools.forEach((tool) => {
    const where = `政策工具 ${tool.id}`;
    if (!tool.name || !tool.desc) err(ctx, `${where}：缺少 name/desc`);
    if (!isIconName(tool.icon)) err(ctx, `${where}：未知图标 ${String(tool.icon)}`);
    if (!isFiniteNumber(tool.costPolitical) || tool.costPolitical < 0) err(ctx, `${where}：costPolitical 必须为非负数字`);
    if (!isFiniteNumber(tool.costTreasury) || tool.costTreasury < 0) err(ctx, `${where}：costTreasury 必须为非负数字`);
    if (!isFiniteNumber(tool.duration) || tool.duration <= 0) err(ctx, `${where}：duration 必须为正数`);
    if (!isFiniteNumber(tool.cooldown) || tool.cooldown < 0) err(ctx, `${where}：cooldown 必须为非负数字`);
    if (!Array.isArray(tool.modifiers)) err(ctx, `${where}：modifiers 必须为数组`);
    (tool.modifiers ?? []).forEach((m, i) => validateModifier(m, ctx, `${where}.modifiers[${i}]`));
    (tool.onActivate ?? []).forEach((e, i) => validateEffect(e, ctx, `${where}.onActivate[${i}]`));
  });

  registry.policies.forEach((p) => {
    const where = `政策 ${p.key}`;
    if (!p.key || !p.title) err(ctx, `${where}：缺少 key/title`);
    if (!isFiniteNumber(p.min) || !isFiniteNumber(p.max) || p.min >= p.max) err(ctx, `${where}：min/max 范围无效`);
    if (!isFiniteNumber(p.step) || p.step <= 0) err(ctx, `${where}：step 必须为正数`);
    if (!isFiniteNumber(p.defaultValue) || p.defaultValue < p.min || p.defaultValue > p.max) err(ctx, `${where}：defaultValue 超出范围`);
  });

  for (const lawGroup of registry.lawGroups) {
    const cur = registry.initial ? undefined : undefined;
    void cur;
  }
  for (const p of registry.policies) {
    if (!isFiniteNumber(registry.initial[`${p.key}` as keyof typeof registry.initial] as number)) {
      // 初始资源字段不覆盖政策；默认值来自 policy.defaultValue，这里只做存在性提示。
    }
  }

  const endingKeys = ['cooperative', 'growthDivergence', 'gradualReform', 'unfinishedTakeoff', 'stagnation', 'orderCrisis', 'fiscalCollapse'] as const;
  for (const key of endingKeys) {
    const e = registry.endings.endings[key];
    if (!e?.title || !e?.text) err(ctx, `结局 ${key}：缺少 title/text`);
  }
  if (!registry.endings.labels.full || !registry.endings.labels.early || !registry.endings.labels.forced) {
    err(ctx, '结局标签缺少 full/early/forced');
  }
  if (!registry.help.steps?.lines?.length || !registry.help.rules?.lines?.length) err(ctx, '帮助内容不完整');

  return issues;
}

export function assertValidContent(registry: ContentRegistry): void {
  const issues = validateRegistry(registry);
  const errors = issues.filter((i) => i.level === 'error');
  if (errors.length) {
    throw new Error(`内容校验失败（${errors.length} 项）：\n` + errors.map((e) => `- ${e.message}`).join('\n'));
  }
}