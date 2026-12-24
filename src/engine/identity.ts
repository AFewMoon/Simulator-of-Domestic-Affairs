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

function eraPhase(state: GameState): number {
  const total = Math.max(1, state.maxTurns || 320);
  const fraction = Math.max(0, Math.min(0.999, state.turn / total));
  return Math.min(4, Math.floor(fraction * 5));
}

function countrySuffix(polity: string, phase: number): string {
  switch (polity) {
    case 'dictatorship': return phase <= 1 ? '军政国' : '执政国';
    case 'monarchyAbs': return '帝国';
    case 'constitutional': return '立宪王国';
    case 'presidential': return '共和国';
    case 'semiPresidential': return '合众国';
    case 'parliamentary': return '议会国';
    case 'council': return '委员会国';
    default: return '帝国';
  }
}

function centralOrgan(polity: string, phase: number): string {
  switch (polity) {
    case 'dictatorship': return phase <= 1 ? '军政府内务厅' : '执政院内务厅';
    case 'monarchyAbs': return phase <= 1 ? '内政署' : '国务厅';
    case 'constitutional': return '内阁政务厅';
    case 'presidential': return '总统府行政局';
    case 'semiPresidential': return '总统府总理府联署';
    case 'parliamentary': return '议会内阁秘书厅';
    case 'council': return '联邦委员会秘书厅';
    default: return '内政署';
  }
}

function lawStage(content: ContentRegistry, groupId: string, lawId: string): number {
  const group = content.getLawGroup(groupId);
  if (!group) return 1;
  const index = group.options.findIndex((o) => o.id === lawId);
  if (index < 0) return 1;
  return group.options[index].stage ?? index + 1;
}

export function resolveIdentity(state: GameState, content: ContentRegistry): StateIdentity {
  const phase = eraPhase(state);
  const eraLabel = ERA_LABELS[phase] ?? ERA_LABELS[0];
  const polity = state.laws?.polity ?? content.defaultLaws().polity ?? 'monarchyAbs';
  const prefix = phase <= 1 ? '澜川' : phase <= 3 ? '澜川工业' : '澜川现代';
  const country = `${prefix}${countrySuffix(polity, phase)}`;
  const organ = centralOrgan(polity, phase);

  const agRel = state.sectors?.agriculture?.relation ?? 'estate';
  const agMap: Record<string, [string, string]> = {
    estate: ['农业部', '现代农业与垦务部'],
    smallholder: ['农政厅', '现代农业与垦务部'],
    coop: ['合作社总署', '农业合作社总署'],
    agriCorp: ['农产公司监理署', '农产公司监理署']
  };
  const agNames = agMap[agRel] ?? agMap.estate;
  const agriculture = phase >= 3 ? agNames[1] : agNames[0];

  const rail = state.railLevel ?? 0;
  const industry = phase <= 0 ? '工务局' : phase >= 3 && rail >= 2 ? '工业与交通部' : '工业部';
  const finance = phase <= 0 ? '度支司' : phase >= 4 ? '财政与预算署' : '财政部';
  const education = phase <= 0 ? '学政司' : phase >= 4 ? '国民教育部' : '教育部';

  const laborStage = lawStage(content, 'labor', state.laws?.labor ?? content.defaultLaws().labor ?? 'tolerate');
  const labor = laborStage <= 1 ? '劳工统制局' : laborStage === 2 ? '劳工局' : laborStage === 3 ? '劳工与工会事务局' : '劳动与社会事务部';
  const welfareStage = lawStage(content, 'welfare', state.laws?.welfare ?? content.defaultLaws().welfare ?? 'parish');
  const welfare = welfareStage <= 1 ? '济贫事务处' : welfareStage === 2 ? '济贫与公共慈善厅' : welfareStage === 3 ? '社会保险局' : '社会保障部';

  const ministries = { agriculture, industry, finance, education, labor, welfare };
  const changeSummary = [
    `国号：${country}`,
    `中央机构：${organ}`,
    `农业部会：${agriculture}`,
    `工业部会：${industry}`,
    `财政部会：${finance}`,
    `教育部会：${education}`,
    `劳工与福利：${labor} / ${welfare}`
  ];
  return { phase, eraLabel, country, centralOrgan: organ, ministries, changeSummary };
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