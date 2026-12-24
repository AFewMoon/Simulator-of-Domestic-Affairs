import type { ViewContext } from '../context';
import { describeEventChoice } from '../../content/format';
import { badge, esc } from './primitives';

export function eventHTML(ctx: ViewContext): string {
  const { state, content } = ctx;
  const ev = state.currentEvent ? content.getEvent(state.currentEvent) : undefined;
  if (!ev) return '';
  return `<div class="card event-card"><div class="card-head"><div><h3>${esc(ev.title)}</h3><p class="help-text">${esc(ev.text)}</p></div>${badge('需作出选择', 'warn')}</div><div class="event-choices">${ev.choices.map((c, i) => `<button class="btn" data-action="event-choice" data-index="${i}"><span class="choice-title">${esc(c.label)}</span><span class="choice-effect">${esc(describeEventChoice(c, content))}</span></button>`).join('')}</div></div>`;
}