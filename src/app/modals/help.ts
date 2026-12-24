import type { ViewContext } from '../context';
import { iconSVG } from '../svg/icons';
import { esc } from '../components/primitives';

export function helpModal(ctx: ViewContext): string {
  const { content } = ctx;
  const help = content.help;
  const replace = (line: string): string => line
    .replace(/\{lawGroups\}/g, String(content.counts.lawGroups))
    .replace(/\{sectors\}/g, String(content.counts.sectors))
    .replace(/\{techs\}/g, String(content.counts.techs))
    .replace(/\{tools\}/g, String(content.counts.tools));
  return `<div class="modal-head"><div><div class="title-row"><span class="title-ico">${iconSVG('book')}</span><h2>玩法与模拟法则</h2></div><p class="help-text">${esc(help.intro)}</p></div><button class="close" data-action="close-modal" aria-label="关闭">×</button></div>
    <div class="option-grid"><div class="option-card"><h3>${iconSVG('chart')}${esc(help.steps.title)}</h3>${help.steps.lines.map((line) => `<p>${esc(replace(line))}</p>`).join('')}</div>
    <div class="option-card"><h3>${iconSVG('scales')}${esc(help.rules.title)}</h3>${help.rules.lines.map((line) => `<p>${esc(replace(line))}</p>`).join('')}<div class="notice warn">${esc(help.warning)}</div></div></div>
    <details class="details-more"><summary>任期与结局</summary><div class="details-body">${esc(help.tenure)}</div></details>`;
}