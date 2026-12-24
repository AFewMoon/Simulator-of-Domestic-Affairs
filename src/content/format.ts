import type { ContentRegistry, EventChoiceDef, TechDef } from './schema';
import type { EffectNaming } from '../shared/effectTargets';
import { describeEffects } from '../shared/effectTargets';

export function namingFromRegistry(registry: ContentRegistry): EffectNaming {
  return {
    groupName: (id) => registry.groupMap[id]?.name ?? id,
    sectorName: (id) => registry.sectorMap[id]?.name ?? id,
    sectorPriceLabel: (id) => registry.sectorMap[id]?.priceLabel ?? `${registry.sectorMap[id]?.name ?? id}价格`
  };
}

export const describeEventChoice = (choice: EventChoiceDef, registry: ContentRegistry): string =>
  choice.effectText ?? describeEffects(choice.effects, namingFromRegistry(registry));

/** 从科技的结构化研究与持续修正生成卡片/日志文案；顺序与原版 techEffectText 一致。 */
export function formatTechEffect(def: TechDef, compact = false): string {
  const parts: string[] = [];
  const sectorLabel = (sector: string, short: string, long: string): string =>
    sector === 'agriculture' ? (compact ? short : long) : sector === 'industry' ? (compact ? '工技' : '工业技术') : `${sector}技术`;

  let techA = 0;
  let techI = 0;
  for (const e of def.onResearch) {
    if (e.kind !== 'sectorTech') continue;
    if (e.sector === 'agriculture') techA += e.delta;
    else if (e.sector === 'industry') techI += e.delta;
  }
  if (techA) parts.push(`${sectorLabel('agriculture', '农技', '农业技术')} +${techA}`);
  if (techI) parts.push(`${sectorLabel('industry', '工技', '工业技术')} +${techI}`);

  const mod = (key: string): number => def.modifiers
    .filter((m) => m.key === key)
    .reduce((sum, m) => sum + m.value, 0);
  const effA = mod('tech.effA');
  const effI = mod('tech.effI');
  const maintA = mod('tech.maintA');
  const maintI = mod('tech.maintI');
  const tpRate = mod('tech.tpRate');
  const collection = mod('tech.collection');
  if (effA) parts.push(`${compact ? '农业产出率' : '农业投入产出率'} +${Math.round(effA * 100)}%`);
  if (effI) parts.push(`${compact ? '工业产出率' : '工业投入产出率'} +${Math.round(effI * 100)}%`);
  if (maintA) parts.push(`${compact ? '农维护' : '农业维护需求'} −${Math.round(maintA * 100)}%`);
  if (maintI) parts.push(`${compact ? '工维护' : '工业维护需求'} −${Math.round(maintI * 100)}%`);

  const resource = (target: string): number => def.onResearch
    .filter((e) => e.kind === 'resource' && e.target === target)
    .reduce((sum, e) => sum + (e.kind === 'resource' ? e.delta : 0), 0);
  const edu = resource('education');
  const admin = resource('admin');
  if (edu) parts.push(`教育 +${edu}`);
  if (admin) parts.push(`行政 +${admin}`);
  if (collection) parts.push(`${compact ? '征收' : '征收效率'} +${Math.round(collection * 100)}%`);
  if (tpRate) parts.push(compact ? `科技点 +${tpRate}/季` : `科技点/季 +${tpRate}`);

  const intelApproval = def.onResearch
    .filter((e) => e.kind === 'group' && e.group === 'intellectuals' && e.field === 'approval')
    .reduce((sum, e) => sum + (e.kind === 'group' ? e.delta : 0), 0);
  if (intelApproval) parts.push(`${compact ? '知识分子' : '知识分子支持'} +${intelApproval}`);

  // 未来内容包可能附加的其他资源/人群效果，置于末尾，保证旧有顺序不变。
  const coveredResources = new Set(['education', 'admin']);
  for (const e of def.onResearch) {
    if (e.kind === 'resource' && !coveredResources.has(e.target)) {
      parts.push(`${e.target} +${e.delta}`);
    } else if (e.kind === 'group' && !(e.group === 'intellectuals' && e.field === 'approval')) {
      parts.push(`${e.group}.${e.field} +${e.delta}`);
    }
  }
  return parts.join('、');
}