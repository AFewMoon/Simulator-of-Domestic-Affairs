import type { ContentRegistry } from '../../content/schema';
import type { ViewContext } from '../context';
import type { UiState, AppState } from '../store';
import { fmt } from '../../shared/format';
import { VIEWS, findView } from '../views/registry';
import { renderModal } from '../modals/registry';
import { kpiHTML } from './kpi';
import { emblemSVG } from '../svg/emblem';
import { iconSVG } from '../svg/icons';
import { eraOf } from '../svg/era';
import { resolveIdentity } from '../../engine/identity';

export function renderApp(app: AppState, content: ContentRegistry): void {
  if (typeof document === 'undefined') return;
  const { state, snapshot, ui } = app;
  const ctx: ViewContext = { state, snapshot, content, ui: { logFilter: ui.logFilter, toolTargets: ui.toolTargets } };
  const seal = document.getElementById('brand-seal');
  if (seal) seal.innerHTML = emblemSVG(state);
  const identity = resolveIdentity(state, content);
  const brandSub = document.getElementById('brand-subtitle');
  if (brandSub) brandSub.textContent = `${identity.country} · ${identity.centralOrgan} · ${identity.eraLabel}`;
  if (typeof document.title === 'string') document.title = `${identity.country} · 生产与秩序`;
  const dateMain = document.getElementById('date-main');
  if (dateMain) dateMain.textContent = `${state.year} 年 · 第 ${state.quarter} 季度`;
  const dateSub = document.getElementById('date-sub');
  if (dateSub) {
    dateSub.textContent = state.gameOver
      ? '本局已结束'
      : state.pendingReport
        ? `待阅 ${state.pendingReport.year} 年施政报告`
        : state.currentEvent
          ? '等待处理本季事件'
          : `${fmt(state.maxTurns / 4, 0)} 年任期 · 已过 ${state.turn} / ${state.maxTurns} 季 · ${eraOf(state).label}`;
  }
  const activeView = findView(ui.tab);
  const nav = document.getElementById('nav');
  if (nav) {
    nav.innerHTML = VIEWS.map((v) => `<button data-tab="${v.id}" class="${activeView.id === v.id ? 'active' : ''}">${iconSVG(v.icon)}<span>${v.label}</span></button>`).join('');
  }
  const turnNote = document.getElementById('turn-note');
  if (turnNote) {
    turnNote.textContent = state.gameOver
      ? '任期已结束'
      : state.pendingReport
        ? `待阅：${state.pendingReport.year} 年施政报告`
        : state.pendingReform
          ? `改革中：${state.pendingReform.name}`
          : '每季可调预算、用工具箱、研科技或推一项改革';
  }
  const next = document.getElementById('next-turn') as HTMLButtonElement | null;
  if (next) {
    const blockedByReport = !!state.pendingReport && !state.gameOver;
    next.disabled = !!state.currentEvent || blockedByReport;
    next.textContent = state.gameOver
      ? '查看任期结局'
      : blockedByReport
        ? '请先查阅施政报告'
        : state.currentEvent
          ? '请先处理事件'
          : '推进一季度 →';
    next.dataset.action = state.gameOver ? 'ending' : 'next-turn';
  }
  const settleBtn = document.getElementById('settle-btn');
  if (settleBtn) settleBtn.style.display = state.gameOver ? 'none' : 'inline-flex';
  const kpis = document.getElementById('kpis');
  if (kpis) kpis.innerHTML = kpiHTML(ctx);
  const view = document.getElementById('view');
  if (view) view.innerHTML = activeView.render(ctx);

  const backdrop = document.getElementById('modal-backdrop');
  const modal = document.getElementById('modal');
  if (backdrop && modal) {
    const forcedReport = state.pendingReport && !state.gameOver && (!ui.modal || (ui.modal.type !== 'report' && ui.modal.type !== 'explain'));
    const rendered = renderModal(forcedReport ? { type: 'report' } : ui.modal, ctx);
    if (!rendered) {
      backdrop.classList.remove('open');
    } else {
      modal.innerHTML = rendered.html;
      modal.className = 'modal' + (rendered.cls ? ' ' + rendered.cls : '');
      modal.scrollTop = 0;
      backdrop.classList.add('open');
    }
  }
}