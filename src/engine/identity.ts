import type { ContentRegistry } from '../content/schema';
import type { GameState } from './types';

export interface StateIdentity {
  phase: number;
  eraLabel: string;
  country: string;
  centralOrgan: string;
  ministries: {
    agriculture: string;
    industry: string;
    finance: string;
    education: string;
    labor: string;
    welfare: string;
  };
  changeSummary: string[];
}

const ERA_LABELS = ['农耕王朝', '早期工业化', '铁路与工厂', '电气与大众社会', '现代转型'];

interface IdentityTier {
  id: 'empire' | 'republic' | 'socialist';
  country: string;
  centralOrgan: string;
  ministries: StateIdentity['ministries'];
}

const TIERS: Record<IdentityTier['id'], IdentityTier> = {
  empire: {
    id: 'empire',
    country: '澜川帝国',
    centralOrgan: '帝国内阁',
    ministries: {
      agriculture: '农政厅',
      industry: '工务局',
      finance: '度支司',
      education: '学政司',
      labor: '劳工统制局',
      welfare: '济贫事务处'
    }
  },
  republic: {
    id: 'republic',
    country: '澜川共和国',
    centralOrgan: '共和国内阁',
    ministries: {
      agriculture: '农业部',
      industry: '工业部',
      finance: '财政部',
      education: '教育部',
      labor: '劳工局',
      welfare: '公共慈善厅'
    }
  },
  socialist: {
    id: 'socialist',
    country: '澜川社会主义共和国',
    centralOrgan: '人民委员会',
    ministries: {
      agriculture: '农业与土地部',
      industry: '工业与交通部',
      finance: '财政与计划署',
      education: '国民教育部',
      labor: '劳动与社会事务部',
      welfare: '社会保障部'
    }
  }
};

function eraPhase(state: GameState): number {
  const total = Math.max(1, state.maxTurns || 320);
  const fraction = Math.max(0, Math.min(0.999, state.turn / total));
  return Math.min(4, Math.floor(fraction * 5));
}

/** 政体三档：前三个政体为帝国，中间三个为共和国，委员会制为社会主义共和国。 */
function polityTier(polity: string): IdentityTier {
  switch (polity) {
    case 'presidential':
    case 'semiPresidential':
    case 'parliamentary':
      return TIERS.republic;
    case 'council':
      return TIERS.socialist;
    case 'dictatorship':
    case 'monarchyAbs':
    case 'constitutional':
    default:
      return TIERS.empire;
  }
}

export function resolveIdentity(state: GameState, _content?: ContentRegistry): StateIdentity {
  const phase = eraPhase(state);
  const eraLabel = ERA_LABELS[phase] ?? ERA_LABELS[0];
  const tier = polityTier(state.laws?.polity ?? 'monarchyAbs');
  const ministries = { ...tier.ministries };
  const changeSummary = [
    `国号：${tier.country}`,
    `中央机构：${tier.centralOrgan}`,
    `农业部会：${ministries.agriculture}`,
    `工业部会：${ministries.industry}`,
    `财政部会：${ministries.finance}`,
    `教育部会：${ministries.education}`,
    `劳工与福利：${ministries.labor} / ${ministries.welfare}`
  ];
  return {
    phase,
    eraLabel,
    country: tier.country,
    centralOrgan: tier.centralOrgan,
    ministries,
    changeSummary
  };
}

/** 比较两次身份解析，返回人类可读的变更清单（用于日志与界面提示）。 */
export function diffIdentity(before: StateIdentity, after: StateIdentity): string[] {
  const out: string[] = [];
  if (before.country !== after.country) out.push(`国号：${before.country} → ${after.country}`);
  if (before.centralOrgan !== after.centralOrgan) out.push(`中央机构：${before.centralOrgan} → ${after.centralOrgan}`);
  const labels: Array<[keyof StateIdentity['ministries'], string]> = [
    ['agriculture', '农业'], ['industry', '工业'], ['finance', '财政'],
    ['education', '教育'], ['labor', '劳工'], ['welfare', '福利']
  ];
  for (const [key, label] of labels) {
    if (before.ministries[key] !== after.ministries[key]) {
      out.push(`${label}部会：${before.ministries[key]} → ${after.ministries[key]}`);
    }
  }
  return out;
}