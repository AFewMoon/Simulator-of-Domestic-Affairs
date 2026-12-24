import type { ViewContext } from '../context';
import { explainMetric } from '../../engine/explain';
import { esc, badge } from '../components/primitives';

export function explainModal(ctx: ViewContext, key: string): string {
  const { state, snapshot, content } = ctx;
  const ex = explainMetric(key, state, snapshot, content);
  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico">i</span><h2>${esc(ex.title)} · 计算逻辑</h2></div><p class="help-text">${esc(ex.summary)}</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>
    <div class="explain-hero"><div><span class="tiny muted">当前值</span><strong>${esc(ex.value)}</strong>${ex.unit ? `<span class="small muted">${esc(ex.unit)}</span>` : ''}</div><div class="explain-formula"><span class="tiny muted">公式 / 口径</span><p>${esc(ex.formula)}</p></div></div>
    ${ex.terms.length ? `<div class="card card-flat explain-terms"><div class="card-head"><h3>计算拆解</h3>${badge(`${ex.terms.length} 项`, 'neutral')}</div><table class="explain-table"><tbody>${ex.terms.map((t) => `<tr><td><strong>${esc(t.label)}</strong>${t.note ? `<div class="tiny muted">${esc(t.note)}</div>` : ''}</td><td class="num">${esc(t.value)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${ex.notes.length ? `<div class="notice">${ex.notes.map((n) => esc(n)).join('<br>')}</div>` : ''}
    <div class="tiny muted">口径：实际 GDP 与民生以基期价格计；名义 GDP 用于财政、税基与债务占比；人口单位为万人，货币单位为百万元，人均收入为元/年。</div>`;
}