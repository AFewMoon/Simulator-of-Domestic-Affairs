import type { ViewContext } from '../context';
import { fmt } from '../../shared/format';
import { techPointGain } from '../../engine/systems/tech';
import { iconSVG } from '../svg/icons';
import { explainBtn, trend } from './primitives';

export function kpiHTML(ctx: ViewContext): string {
  const { state, snapshot } = ctx;
  const m = snapshot.metrics;
  const tpGain = techPointGain(state, snapshot.rules);
  const kpis: Array<[string, string, string, string, string, string, string]> = [
    ['生产总值', fmt(m.gdp), trend(m.gdpGrowth, '%'), `${fmt(m.population, 0)} 万人 · 人均 ${fmt(m.gdp * 100 / Math.max(m.population, 1), 0)} 元`, m.gdpGrowth < -1.5 ? 'warn' : '', 'coin', 'kpi:gdp'],
    ['民生指数', fmt(m.living), trend(m.livingDelta), '开局=100 · 加权实际收入', m.living < 90 ? 'danger' : '', 'heart', 'kpi:living'],
    ['国库', fmt(m.treasury), `<span class="muted">债务 ${fmt(state.debt)}</span>`, '支出随产值变化', state.debt / Math.max(m.gdpNom || m.gdp, 1) > 0.6 ? 'danger' : '', 'landmark', 'kpi:treasury'],
    ['全国稳定', fmt(state.stability, 0), trend(m.stabilityDelta || 0), '支持 · 激进 · 短缺 · 财政', state.stability < 30 ? 'danger' : state.stability < 50 ? 'warn' : '', 'shield', 'kpi:stability'],
    ['政治资本', fmt(state.politicalCapital, 0), `<span class="muted">合法性 ${fmt(state.legitimacy, 0)}</span>`, '改革与政策工具箱消耗', state.politicalCapital < 15 ? 'warn' : '', 'scales', 'kpi:politicalCapital'],
    ['科技点', fmt(state.techPoints, 0), `<span class="muted">每季 +${fmt(tpGain, 1)}</span>`, '教育 · 知识分子 · 科研制度', '', 'flask', 'kpi:techPoints']
  ];
  return kpis.map((k) => `<div class="kpi ${k[4]}"><div class="kpi-label"><span class="kpi-title">${iconSVG(k[5])}${k[0]}</span><span>${k[2]}</span></div><div class="kpi-value"><button type="button" class="kpi-click" data-action="explain" data-explain="${k[6]}" title="点击查看计算逻辑">${k[1]}</button>${explainBtn(k[6])}</div><div class="kpi-foot">${k[3]}</div></div>`).join('');
}