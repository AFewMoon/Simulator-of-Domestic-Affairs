import type { ContentRegistry } from '../content/schema';
import type { GameState } from '../engine/types';
import { normalizeState } from '../engine/state';

/**
 * 内容增删后的状态对齐：
 * - 缺失/失效的法律、关系、科技、事件引用会被清理，并返回可读的警告；
 * - 未知人群/部门/工具/政策引用从状态中移除，避免核心循环读到无定义实体；
 * - 数值缺省与边界由 normalizeState 统一补齐。
 */
export function reconcileState(state: GameState, content: ContentRegistry): string[] {
  const warnings: string[] = [];
  if (state.schemaVersion !== 7) state.schemaVersion = 7;

  if (!Array.isArray(state.techs)) state.techs = [];
  const keptTechs = state.techs.filter((id) => Boolean(content.getTech(id)));
  if (keptTechs.length !== state.techs.length) {
    const removed = state.techs.filter((id) => !content.getTech(id));
    warnings.push(`已忽略当前内容中不存在的科技：${removed.join('、')}`);
  }
  state.techs = keptTechs;

  if (!state.laws || typeof state.laws !== 'object') state.laws = {};
  for (const group of content.lawGroups) {
    if (!content.getLaw(group.id, state.laws[group.id])) {
      if (state.laws[group.id] !== undefined) {
        warnings.push(`法律组「${group.name}」的原选项已不存在，已回退为默认项。`);
      }
      state.laws[group.id] = group.defaultOption;
    }
  }
  for (const key of Object.keys(state.laws)) {
    if (!content.getLawGroup(key)) {
      delete state.laws[key];
      warnings.push(`已移除未知法律组：${key}`);
    }
  }

  if (state.groups && typeof state.groups === 'object') {
    for (const key of Object.keys(state.groups)) {
      if (!content.groupMap[key]) {
        delete (state.groups as unknown as Record<string, unknown>)[key];
        warnings.push(`已移除未知人群：${key}`);
      }
    }
  }
  if (state.sectors && typeof state.sectors === 'object') {
    for (const key of Object.keys(state.sectors)) {
      if (!content.sectorMap[key]) {
        delete (state.sectors as unknown as Record<string, unknown>)[key];
        warnings.push(`已移除未知部门：${key}`);
      }
    }
    for (const sector of content.sectors) {
      const current = state.sectors[sector.id];
      if (!current) continue;
      const bucket = content.relationsBySector[sector.id] ?? {};
      if (!bucket[current.relation]) {
        warnings.push(`部门「${sector.name}」的原生产关系已不存在，已回退为默认关系。`);
        current.relation = sector.initial.relation;
      }
    }
  }

  if (Array.isArray(state.eventHistory)) {
    const filtered = state.eventHistory.filter((id) => Boolean(content.getEvent(id)));
    if (filtered.length !== state.eventHistory.length) {
      warnings.push('事件历史中引用了已不存在的事件，已忽略。');
    }
    state.eventHistory = filtered;
  } else {
    state.eventHistory = [];
  }
  if (state.currentEvent && !content.getEvent(state.currentEvent)) {
    warnings.push('当前待决事件已不存在，已跳过。');
    state.currentEvent = null;
  }
  if (state.lastEvent && !content.getEvent(state.lastEvent)) state.lastEvent = null;

  if (state.pendingReform) {
    const p = state.pendingReform;
    const valid = p.kind === 'relation'
      ? Boolean(state.sectors?.[p.key] && content.getRelation(p.key, p.target))
      : Boolean(content.getLaw(p.key, p.target));
    if (!valid) {
      warnings.push('未完成的改革引用了已不存在的内容，已取消。');
      state.pendingReform = null;
    }
  }

  if (state.policyLocks && typeof state.policyLocks === 'object') {
    for (const key of Object.keys(state.policyLocks)) {
      if (!content.getPolicy(key)) delete state.policyLocks[key];
    }
  } else {
    state.policyLocks = {};
  }
  if (state.lawCooldowns && typeof state.lawCooldowns === 'object') {
    for (const key of Object.keys(state.lawCooldowns)) {
      if (!content.getLawGroup(key)) delete state.lawCooldowns[key];
    }
  }
  if (state.relationCooldowns && typeof state.relationCooldowns === 'object') {
    for (const key of Object.keys(state.relationCooldowns)) {
      if (!state.sectors?.[key]) delete state.relationCooldowns[key];
    }
  }
  if (state.toolCooldowns && typeof state.toolCooldowns === 'object') {
    for (const key of Object.keys(state.toolCooldowns)) {
      if (!content.getTool(key)) delete state.toolCooldowns[key];
    }
  }
  if (Array.isArray(state.toolHistory)) {
    state.toolHistory = state.toolHistory.filter((r) => r && content.getTool(r.toolId));
  } else {
    state.toolHistory = [];
  }
  if (Array.isArray(state.modifiers)) {
    state.modifiers = state.modifiers.filter((m) => m && Array.isArray(m.modifiers) && (!m.toolId || content.getTool(m.toolId)));
  }

  // v6：报告、承诺与待阅报告对齐。
  if (!Array.isArray(state.reports)) state.reports = [];
  const validReports = state.reports.filter((r) => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.metrics || !Array.isArray(r.groups)) return false;
    return r.groups.every((g) => g && content.groupMap[g.groupId]);
  });
  if (validReports.length !== state.reports.length) warnings.push('已清理字段不完整或引用未知群体的施政报告。');
  state.reports = validReports.slice(-24);
  for (const r of state.reports) {
    if (r.nextPromiseIds !== undefined) {
      r.nextPromiseIds = Array.isArray(r.nextPromiseIds)
        ? r.nextPromiseIds.filter((id) => typeof id === 'string' && Boolean(content.getPromise(id)))
        : [];
    }
    if (r.chosenPromiseId !== undefined && !content.getPromise(r.chosenPromiseId)) delete r.chosenPromiseId;
  }
  if (state.pendingReport) {
    const match = state.reports.find((r) => r.id === state.pendingReport?.id);
    if (!match) {
      warnings.push('待阅施政报告已不存在，已关闭。');
      state.pendingReport = null;
    } else {
      state.pendingReport = match;
    }
  }
  if (state.activePromise && !content.getPromise(state.activePromise.promiseId)) {
    warnings.push('当前施政承诺引用了不存在的内容，已取消。');
    state.activePromise = null;
  }
  if (Array.isArray(state.promiseHistory)) {
    state.promiseHistory = state.promiseHistory.filter((p) => p && typeof p.promiseId === 'string').slice(0, 24);
  } else {
    state.promiseHistory = [];
  }
  if (state.reportBaseline && typeof state.reportBaseline !== 'object') state.reportBaseline = null;

  normalizeState(state, content);
  return warnings;
}