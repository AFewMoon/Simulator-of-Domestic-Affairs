import type { ViewContext } from '../context';
import { diagnose } from '../../engine/diagnostics';
import { iconSVG } from '../svg/icons';
import { esc } from './primitives';

export function diagnosisHTML(ctx: ViewContext): string {
  const items = diagnose(ctx.state, ctx.snapshot, ctx.content);
  return `<div class="card card-flat"><div class="card-head"><div class="title-row"><span class="title-ico">${iconSVG('shield')}</span><h3>当前主要矛盾</h3></div></div><div class="diag-grid">${items.map((d) => `<div class="diag-item ${d.tone}"><div class="diag-tag">${d.tone === 'bad' ? '需要优先处理' : d.tone === 'warn' ? '值得关注' : '结构观察'}</div><strong>${esc(d.title)}</strong><p>${esc(d.text)}</p><button class="btn btn-small" data-tab="${d.tab}">${esc(d.tabLabel)} →</button></div>`).join('')}</div></div>`;
}