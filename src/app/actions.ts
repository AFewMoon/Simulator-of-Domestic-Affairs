import type { ContentRegistry } from '../content/schema';
import type { AppStore } from './store';
import type { ModalState } from './modals/registry';
import type { CommandFailReason } from '../engine/types';
import {
  commandAdvanceTurn,
  commandChoosePromise,
  commandDismissReport,
  commandResearchTech,
  commandResolveEvent,
  commandSetPolicy,
  commandSetPolicyLock,
  commandSettle,
  commandStartReform,
  commandUseTool,
  computeEconomy,
  createInitialState,
  currentMacro,
  resolveRules,
  policyChangeCost,
  policyPassChance,
  policyKind,
  policyPhaseQuarters,
  policyReviewQuarters
} from '../engine';
import { fmt } from '../shared/format';
import { budgetPreviewHTML, esc } from './components/primitives';

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function toast(text: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function failText(reason?: CommandFailReason): string {
  switch (reason) {
    case 'game_over': return '任期已结束';
    case 'pending_event': return '请先处理本季事件';
    case 'pending_report': return '请先查阅本季施政报告';
    case 'pending_reform': return '已有改革正在推行';
    case 'pending_policy': return '该政策已有待决调整，请等待审议或过渡完成';
    case 'same_as_target': return '目标值与当前目标相同';
    case 'budget_exceeded': return '预算占比合计超过 100%';
    case 'policy_locked': return '该政策已锁定，请先解锁';
    case 'not_found': return '未找到对应内容';
    case 'same_as_current': return '已是现行制度';
    case 'requirement_unmet': return '承载条件不足';
    case 'support_too_low': return '支持率低于门槛，无法启动改革';
    case 'reform_rejected': return '改革未获通过：政治资本已消耗，需等待 2 季冷却后重试';
    case 'insufficient_capital': return '政治资本不足';
    case 'insufficient_tech_points': return '科技点不足';
    case 'insufficient_treasury': return '国库不足';
    case 'prerequisite_unmet': return '前置科技未满足';
    case 'already_researched': return '已完成研究';
    case 'invalid_choice': return '无效选择';
    case 'invalid_target': return '请选择有效目标群体';
    case 'cooldown': return '仍在冷却中';
    case 'tool_unavailable': return '当前不可用（可能已达上限）';
    default: return '操作未完成';
  }
}

function download(filename: string, content: string, type: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportLog(store: AppStore): void {
  const { state, snapshot } = store.get();
  const e = state.ending;
  const endingText = e
    ? `${e.title}（第 ${fmt(e.years || 0, 1)} 年，年均增长 ${fmt(e.annualGrowth || 0, 2)}%，综合 ${e.score}）`
    : '任期进行中';
  const lines = [
    '《生产与秩序》施政日志',
    `结局：${endingText}`,
    `人口 ${fmt(snapshot.metrics.population, 0)} 万 · 民生 ${fmt(snapshot.metrics.living)} · 稳定 ${fmt(state.stability, 0)} · 债务 ${fmt(state.debt)}`,
    '时间,生产总值,人口,民生,稳定,平均生产力,科技点,债务,出口',
    ...state.history.map((h) => `${h.year} Q${h.quarter},${fmt(h.gdp)},${fmt(h.population ?? 0, 0)},${fmt(h.living)},${fmt(h.stability)},${fmt(h.pf)},${fmt(h.techPoints || 0, 0)},${fmt(h.debt)},${fmt(h.exports ?? 0)}`),
    '',
    '详细日志',
    ...state.logs.slice().reverse().flatMap((l) => {
      const head = `[${l.date}] (${l.category}) ${l.title}：${l.text}`;
      return l.details?.length ? [head, ...l.details.map((d) => `  - ${d}`)] : [head];
    })
  ];
  download('生产与秩序-施政日志.txt', lines.join('\n'), 'text/plain;charset=utf-8');
  toast('施政日志已导出');
}

function exportJson(store: AppStore): void {
  const { state, snapshot } = store.get();
  const payload = {
    exportedAt: new Date().toISOString(),
    schemaVersion: state.schemaVersion,
    summary: {
      year: state.year, quarter: state.quarter, turn: state.turn, maxTurns: state.maxTurns,
      metrics: snapshot.metrics, policies: state.policies, policyLocks: state.policyLocks,
      laws: state.laws, techs: state.techs, groups: state.groups, sectors: state.sectors,
      cooldowns: { law: state.lawCooldowns, relation: state.relationCooldowns, tool: state.toolCooldowns },
      reports: state.reports, activePromise: state.activePromise, promiseHistory: state.promiseHistory
    },
    logs: state.logs,
    history: state.history
  };
  download('生产与秩序-调试数据.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast('调试 JSON 已导出');
}

export function bindActions(store: AppStore, content: ContentRegistry): () => void {
  const openModal = (modal: ModalState): void => { store.setUi({ modal }); };
  const closeModal = (): void => {
    const { state, ui } = store.get();
    const current = ui.modal;
    if (current?.type === 'explain' && current.back) {
      store.setUi({ modal: current.back });
    } else if (current?.type === 'report' && state.pendingReport && (current.reportId === undefined || current.reportId === state.pendingReport.id)) {
      /* 待阅施政报告必须通过“阅毕”按钮关闭，避免误触跳过 */
    } else {
      store.setUi({ modal: null });
    }
  };

  const refreshBudgetPreview = (overrides: Record<string, number> = {}): void => {
    const preview = document.getElementById('budget-preview');
    if (!preview) return;
    const { state } = store.get();
    try {
      const rules = resolveRules(state, content);
      const previewState = { ...state, policies: { ...state.policies, ...overrides } };
      const e = computeEconomy(previewState, content, rules, currentMacro(state, content).gdp);
      preview.innerHTML = budgetPreviewHTML(e);
    } catch {
      /* 输入过程可能短暂为空，保留下一次刷新 */
    }
  };

  const collectEnabledDrafts = (): Record<string, number> => {
    const out: Record<string, number> = {};
    document.querySelectorAll<HTMLInputElement>('input[type="range"][data-policy]').forEach((el) => {
      if (el.disabled) return;
      const def = content.getPolicy(el.dataset.policy || '');
      const raw = Number(el.value);
      if (!def || !Number.isFinite(raw)) return;
      const clamped = Math.max(def.min, Math.min(def.max, raw));
      out[def.key] = Number((def.min + Math.round((clamped - def.min) / def.step) * def.step).toFixed(4));
    });
    return out;
  };

  const onClick = (ev: Event): void => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const tabBtn = target.closest('[data-tab]') as HTMLElement | null;
    if (tabBtn) {
      store.setUi({ tab: tabBtn.dataset.tab || 'overview', modal: null });
      return;
    }
    const btn = target.closest('[data-action]') as HTMLElement | null;
    if (!btn) return;
    const action = btn.dataset.action;
    const { state, ui } = store.get();

    if (action === 'explain') {
      const key = btn.dataset.explain || '';
      if (!key) return;
      const currentModal = ui.modal;
      const back = currentModal?.type === 'explain' ? (currentModal.back ?? null) : currentModal;
      openModal({ type: 'explain', key, back });
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'next-turn') {
      if (state.pendingReport && !state.gameOver) {
        openModal({ type: 'report' });
        toast('请先查阅本期施政报告');
        return;
      }
      const res = commandAdvanceTurn(state, content);
      if (!res.ok) { toast(failText(res.reason)); return; }
      if (state.currentEvent) store.setUi({ tab: 'overview' });
      store.refresh({ persist: true });
      if (state.gameOver) {
        openModal({ type: 'ending' });
        toast('任期已结束');
      } else if (state.pendingReport) {
        openModal({ type: 'report' });
        toast('四年施政报告已发布');
      } else if (state.currentEvent) {
        toast('出现新的施政事件');
      }
    } else if (action === 'dismiss-report') {
      const pending = state.pendingReport;
      const res = commandDismissReport(state);
      if (!res.ok) { toast(failText(res.reason)); return; }
      store.setUi({ modal: null });
      store.refresh({ persist: true });
      if (pending && state.currentEvent) toast('施政报告已归档；本季事件仍待处理');
    } else if (action === 'choose-promise') {
      const promiseId = btn.dataset.promise || '';
      const def = content.getPromise(promiseId);
      const res = commandChoosePromise(state, promiseId, content);
      if (res.ok) {
        store.refresh({ persist: true });
        toast(`已许下承诺：${def?.title ?? promiseId}`);
      } else {
        toast(failText(res.reason));
        store.refresh();
      }
    } else if (action === 'open-report') {
      const reportId = btn.dataset.report || undefined;
      openModal({ type: 'report', reportId });
    } else if (action === 'open-group') {
      const groupId = btn.dataset.group || '';
      if (groupId) openModal({ type: 'group', groupId });
    } else if (action === 'help') {
      openModal({ type: 'help' });
    } else if (action === 'settle') {
      if (!state.gameOver) openModal({ type: 'settle' });
    } else if (action === 'confirm-settle') {
      const res = commandSettle(state, content);
      if (!res.ok) { toast(failText(res.reason)); return; }
      store.setUi({ modal: { type: 'ending' } });
      store.refresh({ persist: true });
    } else if (action === 'research-tech') {
      const techId = btn.dataset.tech || '';
      const def = content.getTech(techId);
      const res = commandResearchTech(state, techId, content);
      if (res.ok) {
        store.refresh({ persist: true });
        if (def) toast(`已完成研究：${def.name}`);
      } else {
        toast(failText(res.reason));
      }
    } else if (action === 'open-relation') {
      const sector = btn.dataset.sector || '';
      if (sector) openModal({ type: 'relation', sector });
    } else if (action === 'open-law') {
      const groupId = btn.dataset.law || '';
      if (groupId) openModal({ type: 'law', groupId });
    } else if (action === 'choose-relation') {
      const sector = btn.dataset.sector || '';
      const relation = btn.dataset.relation || '';
      const res = commandStartReform(state, 'relation', sector, relation, content);
      if (res.ok) {
        store.setUi({ modal: null });
        store.refresh({ persist: true });
        toast('生产关系改革已进入推行阶段');
      } else {
        toast(failText(res.reason));
        store.refresh({ persist: res.reason === 'reform_rejected' });
      }
    } else if (action === 'choose-law') {
      const groupId = btn.dataset.law || '';
      const targetId = btn.dataset.target || '';
      const res = commandStartReform(state, 'law', groupId, targetId, content);
      if (res.ok) {
        store.setUi({ modal: null });
        store.refresh({ persist: true });
        toast('法律改革已进入推行阶段');
      } else {
        toast(failText(res.reason));
        store.refresh({ persist: res.reason === 'reform_rejected' });
      }
    } else if (action === 'event-choice') {
      const index = Number(btn.dataset.index);
      const res = commandResolveEvent(state, index, content);
      if (res.ok) {
        store.refresh({ persist: true });
        toast('决策已纳入模拟');
      } else {
        toast(failText(res.reason));
      }
    } else if (action === 'use-tool') {
      const toolId = btn.dataset.tool || '';
      const tool = content.getTool(toolId);
      const targetGroup = tool?.targetKind === 'group' ? (ui.toolTargets?.[toolId] || 'workers') : undefined;
      const res = commandUseTool(state, toolId, targetGroup, content);
      if (res.ok) {
        store.refresh({ persist: true });
        toast(`已启用政策工具：${tool?.name ?? toolId}`);
      } else {
        toast(failText(res.reason));
        store.refresh();
      }
    } else if (action === 'submit-policy') {
      const key = btn.dataset.policy || '';
      const range = document.querySelector(`input[type="range"][data-policy="${key}"]`) as HTMLInputElement | null;
      const num = document.querySelector(`input[data-policy-num="${key}"]`) as HTMLInputElement | null;
      const raw = range?.value ?? num?.value ?? '';
      const res = commandSetPolicy(state, key, Number(raw), content);
      if (res.ok) {
        store.refresh({ persist: true });
        toast(res.notifications?.[0] ?? '政策调整已提交审议');
      } else {
        toast(failText(res.reason));
        store.refresh();
      }
    } else if (action === 'toggle-policy-lock') {
      const key = btn.dataset.policy || '';
      const locked = !state.policyLocks?.[key];
      const res = commandSetPolicyLock(state, key, locked, content);
      if (res.ok) {
        store.refresh({ persist: true });
        const def = content.getPolicy(key);
        toast(`${def?.title ?? key}${locked ? '已锁定，防误触生效' : '已解锁'}`);
      } else {
        toast(failText(res.reason));
      }
    } else if (action === 'filter-log') {
      store.setUi({ logFilter: btn.dataset.filter || 'all' });
    } else if (action === 'restart') {
      if (confirm('确定放弃当前任期并重新开局？')) {
        store.setUi({ tab: 'overview', modal: null, logFilter: 'all' });
        store.replaceState(createInitialState(content), { persist: true });
      }
    } else if (action === 'ending') {
      openModal({ type: 'ending' });
    } else if (action === 'export-log') {
      exportLog(store);
    } else if (action === 'export-json') {
      exportJson(store);
    }
  };

  const updatePolicyDraft = (key: string, raw: string): void => {
    const { state } = store.get();
    const def = content.getPolicy(key);
    if (!def) return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(def.min, Math.min(def.max, n));
    const value = Number((def.min + Math.round((clamped - def.min) / def.step) * def.step).toFixed(4));
    const range = document.querySelector(`input[type="range"][data-policy="${key}"]`) as HTMLInputElement | null;
    const num = document.querySelector(`input[data-policy-num="${key}"]`) as HTMLInputElement | null;
    if (range) range.value = String(value);
    if (num && document.activeElement !== num) num.value = String(value);
    const current = state.policies[key] ?? def.defaultValue;
    const target = state.policyTargets?.[key] ?? current;
    const rules = resolveRules(state, content);
    const drafts = collectEnabledDrafts();
    let budgetSum = 0;
    for (const p of content.policies) {
      if (policyKind(p) !== 'budget') continue;
      const el = document.querySelector(`input[type="range"][data-policy="${p.key}"]`) as HTMLInputElement | null;
      budgetSum += el ? Number(el.value) : (state.policyTargets?.[p.key] ?? state.policies[p.key] ?? p.defaultValue);
    }
    const overBudget = policyKind(def) === 'budget' && budgetSum > 100 + 1e-6;
    const changed = Math.abs(value - target) > 1e-9;
    const cost = policyChangeCost(def, target, value, rules);
    const chance = policyPassChance(state, def, target, value);
    const review = policyReviewQuarters(def, rules);
    const phase = policyPhaseQuarters(def, target, value);
    const hint = document.getElementById(`policy-hint-${key}`);
    if (hint) {
      hint.textContent = overBudget
        ? `预算占比合计 ${fmt(budgetSum, 1)}%，超过 100%，请先下调其他支出项。`
        : !changed
          ? `现行 ${fmt(current, 1)}${def.unit}，目标 ${fmt(target, 1)}${def.unit}；拖动后提交。`
          : `草稿：${fmt(target, 1)}${def.unit} → ${fmt(value, 1)}${def.unit}；预计扣政治资本 ${cost}，通过率 ${Math.round(chance * 100)}%，审议 ${review} 季${chance > 0 ? `，通过后过渡 ${phase} 季` : ''}。提交前不生效。`;
    }
    const submit = document.querySelector(`button[data-action="submit-policy"][data-policy="${key}"]`) as HTMLButtonElement | null;
    if (submit) submit.disabled = !changed || overBudget || !!state.policyLocks?.[key] || !!state.policyPlans?.[key];
    refreshBudgetPreview(drafts);
    const note = document.getElementById('budget-draft-note');
    if (note) note.textContent = `预算预览为拟定草稿试算：预算占比合计 ${fmt(budgetSum, 1)}%${overBudget ? '（超额，无法提交）' : ''}；未提交前不改变引擎数值。`;
  };

  const onInput = (ev: Event): void => {
    const target = ev.target as HTMLInputElement | null;
    if (!target) return;
    if (target.dataset?.policy) {
      updatePolicyDraft(target.dataset.policy, target.value);
      return;
    }
    if (target.dataset?.policyNum) {
      if (target.value === '' || target.value === '-') return;
      updatePolicyDraft(target.dataset.policyNum, target.value);
      return;
    }
    if (target.dataset?.toolTarget) {
      const id = target.dataset.toolTarget;
      const { ui } = store.get();
      store.setUi({ toolTargets: { ...ui.toolTargets, [id]: target.value } });
    }
  };

  const onChange = (ev: Event): void => {
    const target = ev.target as HTMLInputElement | null;
    if (!target) return;
    if (target.dataset?.policy) {
      updatePolicyDraft(target.dataset.policy, target.value);
    } else if (target.dataset?.policyNum) {
      if (target.value !== '' && target.value !== '-') updatePolicyDraft(target.dataset.policyNum, target.value);
    } else if (target.dataset?.toolTarget) {
      const id = target.dataset.toolTarget;
      const { ui } = store.get();
      store.setUi({ toolTargets: { ...ui.toolTargets, [id]: target.value } });
    }
  };

  const onKeydown = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') closeModal();
  };

  const onBackdropClick = (ev: Event): void => {
    if ((ev.target as HTMLElement | null)?.id === 'modal-backdrop') closeModal();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKeydown);
    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', onBackdropClick);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('input', onInput);
      document.removeEventListener('change', onChange);
      document.removeEventListener('keydown', onKeydown);
      if (backdrop) backdrop.removeEventListener('click', onBackdropClick);
    };
  }
  return () => {};
}