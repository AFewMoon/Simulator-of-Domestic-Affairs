import type { ContentRegistry } from '../../content/schema';
import type { EndingKey } from '../../content/schema';
import type { GameState } from '../types';
import { clamp, fmt } from '../../shared/format';
import { addLog } from '../state';
import { selectSnapshot } from '../selectors';

export function finishGame(state: GameState, content: ContentRegistry, forcedKey?: EndingKey): void {
  const snap = selectSnapshot(state, content);
  const m = snap.metrics;
  state.gameOver = true;
  state.currentEvent = null;
  state.pendingReform = null;
  const pf = m.pfAvg;
  const living = m.living;
  const stab = state.stability;
  const gini = m.gini;
  const gdp0 = Math.max(state.history[0]?.gdp || m.gdp, 1);
  const totalGrowth = (m.gdp / gdp0 - 1) * 100;
  const years = Math.max(0.25, state.turn / 4);
  const annualGrowth = (Math.pow(Math.max(m.gdp, 1) / gdp0, 1 / years) - 1) * 100;
  const kind: 'full' | 'early' | 'forced' = forcedKey ? 'forced' : (state.turn < state.maxTurns ? 'early' : 'full');
  const endedEarly = kind !== 'full';

  let key: EndingKey;
  if (forcedKey) {
    key = forcedKey;
  } else if (years >= 24 && annualGrowth >= 1.8 && living >= 150 && stab >= 60 && gini <= 0.38 && pf >= 70) {
    key = 'cooperative';
  } else if (annualGrowth >= 1.5 && living >= 125 && stab >= 50 && (gini > 0.34 || living < 150 || pf < 70)) {
    key = 'growthDivergence';
  } else if (stab >= 58 && living >= 112) {
    key = 'gradualReform';
  } else if (annualGrowth >= 0.9 || pf >= 58) {
    key = 'unfinishedTakeoff';
  } else {
    key = 'stagnation';
  }
  const def = content.endings.endings[key];
  let text = def.text;
  if (kind === 'early') {
    text += ` ${content.endings.earlySuffix.replace('{years}', fmt(years, 1))}`;
  }
  const rawScore =
    pf * 0.30 + clamp(living, 0, 220) * 0.25 + stab * 0.25 + clamp(annualGrowth, 0, 8) * 2.5 +
    (100 - clamp(state.debt / Math.max(m.gdpNom || m.gdp, 1) * 50, 0, 100)) * 0.10;
  const tenureFactor = 0.78 + 0.22 * Math.min(1, years / 80);
  const score = Math.round(clamp(rawScore * tenureFactor, 0, 160));
  state.ending = {
    key,
    title: def.title,
    text,
    score,
    growth: totalGrowth,
    totalGrowth,
    annualGrowth,
    years,
    endedEarly,
    kind,
    gini
  };
  addLog(
    state,
    `${content.endings.labels[kind]}：${def.title}。年均实际增长 ${fmt(annualGrowth, 2)}%，综合评价 ${score}。`,
    'important',
    {
      title: `结局 · ${def.title}`,
      category: 'milestone',
      details: [
        `施政 ${fmt(years, 1)} 年（${state.turn}/${state.maxTurns} 季），年均实际增长 ${fmt(annualGrowth, 2)}%，累计增长 ${fmt(totalGrowth, 1)}%`,
        `平均生产力 ${fmt(pf)}，民生指数 ${fmt(living)}，稳定 ${fmt(stab, 0)}，基尼 ${fmt(gini, 2)}`,
        `债务/名义 GDP ${fmt(state.debt / Math.max(m.gdpNom || m.gdp, 1) * 100, 0)}%；科技 ${state.techs.length}/${content.techs.length}；铁路 ${state.railLevel}/5`,
        `终局生产关系：农业 ${content.getRelation('agriculture', state.sectors.agriculture.relation)?.name ?? '—'}，工业 ${content.getRelation('industry', state.sectors.industry.relation)?.name ?? '—'}`
      ]
    }
  );
}