import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { esc } from '../components/primitives';

export function settleModal(ctx: ViewContext): string {
  const { state, snapshot } = ctx;
  const years = state.turn / 4;
  const m = snapshot.metrics;
  const p = state.pendingReform;
  return `<div class="modal-head"><div><h2>提前结算任期？</h2><p class="help-text">确认后立即按当前成绩评定结局。</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div><div class="ending-metrics settle-metrics"><div><span>已施政</span><strong>${fmt(years, 1)} 年</strong></div><div><span>生产总值</span><strong>${fmt(m.gdp)}</strong></div><div><span>民生指数</span><strong>${fmt(m.living)}</strong></div><div><span>全国稳定</span><strong>${fmt(state.stability, 0)}</strong></div></div><div class="notice warn">当前第 ${fmt(years, 1)} 年（共 ${fmt(state.maxTurns / 4, 0)} 年，已过 ${state.turn} / ${state.maxTurns} 季）。${p ? `「${esc(p.name)}」尚未完成，不计入成果。` : ''}提前结算按年均增长、民生、稳定、分配、生产力与债务评价，评分按已施政年限折算；不足 24 年无法获得“协同现代化”。</div><div style="display:flex;gap:9px;justify-content:flex-end"><button class="btn" data-action="close-modal">继续施政</button><button class="btn btn-dark" data-action="confirm-settle">确认结算</button></div>`;
}