import type { GameState } from '../../engine/types';

export interface EraInfo {
  /** 0—4，每 20 年一个阶段（80 年共 5 段）。 */
  phase: number;
  label: string;
  palettes: {
    skyTop: string; skyBottom: string; hillFar: string; hillNear: string; water: string;
    sun: string; field: string; fieldDark: string; accent: string;
  };
  techs: number;
  rail: number;
  agLand: number;
  industryCapital: number;
  agRelation: string;
  indRelation: string;
  urbanShare: number;
}

const PHASES = [
  {
    label: '农耕王朝',
    skyTop: '#cfe0d6', skyBottom: '#f2eddc', hillFar: '#bfd3c5', hillNear: '#a4bea9',
    water: '#9dbfc4', sun: '#efd9a4', field: '#d8c38c', fieldDark: '#c5ae76', accent: '#b38a4a'
  },
  {
    label: '早期工业化',
    skyTop: '#d5ded6', skyBottom: '#f0e8d4', hillFar: '#b8cbbd', hillNear: '#9bb59f',
    water: '#93b4b6', sun: '#eccf95', field: '#d3bc83', fieldDark: '#bba46c', accent: '#9a6a45'
  },
  {
    label: '铁路与工厂',
    skyTop: '#c9d3cf', skyBottom: '#e9e2cf', hillFar: '#aabeb2', hillNear: '#8da691',
    water: '#86a8aa', sun: '#e3c587', field: '#c9b177', fieldDark: '#ad965f', accent: '#5d7f89'
  },
  {
    label: '电气与大众社会',
    skyTop: '#c6d4d4', skyBottom: '#e7e4d4', hillFar: '#a5bbb1', hillNear: '#88a38e',
    water: '#7d9fa4', sun: '#ddc283', field: '#c2aa70', fieldDark: '#a58f59', accent: '#5b6f8a'
  },
  {
    label: '现代转型',
    skyTop: '#c9d8dc', skyBottom: '#e8e8dc', hillFar: '#a3bbb2', hillNear: '#86a48f',
    water: '#789ba3', sun: '#d8bd7e', field: '#b9a66e', fieldDark: '#9d8955', accent: '#655f87'
  }
];

export function eraOf(state: GameState): EraInfo {
  const total = Math.max(1, state.maxTurns || 320);
  const fraction = Math.max(0, Math.min(0.999, state.turn / total));
  const phase = Math.min(4, Math.floor(fraction * 5));
  const palettes = PHASES[phase];
  const pop = Object.values(state.groups).reduce((s, g) => s + g.pop, 0) || 1;
  const urban = (state.groups.workers?.pop ?? 0) + (state.groups.pettyBourgeois?.pop ?? 0) + (state.groups.intellectuals?.pop ?? 0);
  return {
    phase,
    label: palettes.label,
    palettes,
    techs: state.techs?.length ?? 0,
    rail: state.railLevel ?? 0,
    agLand: state.agLand ?? 100,
    industryCapital: state.sectors.industry?.capital ?? 0,
    agRelation: state.sectors.agriculture?.relation ?? 'estate',
    indRelation: state.sectors.industry?.relation ?? 'workshop',
    urbanShare: urban / pop
  };
}