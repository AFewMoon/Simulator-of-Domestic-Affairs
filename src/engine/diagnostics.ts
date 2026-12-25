import type { ContentRegistry } from '../content/schema';
import type { DiagnosticItem, GameState, WorldSnapshot } from './types';
import { fmt } from '../shared/format';
import { lawReqMet, relationReqMet, techReqMet } from './rules/requirements';
import { getCoreSectorIds } from './sectorUtils';
import { getActiveRelation } from './systems/production';

export function diagnose(
  state: GameState,
  snapshot: WorldSnapshot,
  content: ContentRegistry
): DiagnosticItem[] {
  const m = snapshot.metrics;
  const e = snapshot.economy;
  const out: DiagnosticItem[] = [];
  const push = (sev: number, tone: DiagnosticItem['tone'], title: string, text: string, tab: string, tabLabel: string): void => {
    out.push({ severity: sev, tone, title, text, tab, tabLabel });
  };
  const { agId, indId } = getCoreSectorIds(content);
  const pairs: Array<[string, typeof m.fitA, typeof agId]> = [
    [content.sectorMap[agId]?.name ?? '农业', m.fitA, agId],
    [content.sectorMap[indId]?.name ?? '工业', m.fitI, indId]
  ];
  for (const [label, fit, sectorId] of pairs) {
    const r = getActiveRelation(state, sectorId, content);
    if (fit.pf > r.max) {
      push(88, 'bad', `${label}关系滞后`, `${label}生产力 ${fmt(fit.pf)} 已超过「${r.name}」上限 ${r.max}，旧制度正束缚协作与创新。`, 'production', '调整生产关系');
    } else if (fit.pf < r.min) {
      push(72, 'warn', `${label}关系超前`, `${label}生产力 ${fmt(fit.pf)} 未达「${r.name}」下限 ${r.min}，缺乏足够承载。`, 'production', '查看生产关系');
    }
    const adminReq = r.requirements?.admin ?? 0;
    const eduReq = r.requirements?.education ?? 0;
    if (!relationReqMet(state, r)) {
      push(70, 'warn', `「${r.name}」承载不足`, `「${r.name}」需行政 ${adminReq}、教育 ${eduReq}；当前 ${fmt(state.admin, 0)} / ${fmt(state.education, 0)}，缺口侵蚀适配度。`, 'finance', '补充教育与行政');
    }
  }
  if (m.foodAccess < 0.96) {
    push(m.foodAccess < 0.88 ? 96 : 80, m.foodAccess < 0.88 ? 'bad' : 'warn', '粮食供给偏紧', `粮食满足率 ${fmt(m.foodAccess * 100, 0)}%、库存 ${fmt(state.sectors[agId].stock)}，短缺会压低实际收入与稳定。`, 'production', '查看农业');
  }
  if (m.goodsAccess < 0.96) {
    push(m.goodsAccess < 0.88 ? 95 : 78, m.goodsAccess < 0.88 ? 'bad' : 'warn', '工业品供给偏紧', `工业品满足率 ${fmt(m.goodsAccess * 100, 0)}%、投资落地 ${fmt(e.investmentRealization * 100, 0)}%，短缺拖累消费与资本形成。`, 'production', '查看工业');
  }
  const popTotalDiag = Object.values(state.groups).reduce((a, x) => a + x.pop, 0) || 1;
  const laborKeys = ['farmLaborers', 'peasants', 'workers'];
  const popLW = laborKeys.reduce((s, k) => s + (state.groups[k]?.pop ?? 0), 0) / popTotalDiag * 100;
  const powerLW = laborKeys.reduce((s, k) => s + (m.powers[k] ?? 0), 0);
  const polityId = state.laws.polity;
  if ((polityId === 'monarchyAbs' || polityId === 'dictatorship') && popLW - powerLW > 25) {
    push(66, 'warn', '劳动者缺少政治代表', `雇农、自耕农与工人占总人口 ${fmt(popLW, 0)}%，仅掌 ${fmt(powerLW, 0)}% 政治权力，诉求缺少制度通道。`, 'politics', '查看政体与劳动法');
  }
  if (state.sectors[agId].relation === 'estate') {
    const laborerIncome = m.groups.farmLaborers?.real ?? 0;
    push(62, 'warn', '农业剩余高度集中', `地主租佃庄园下地主掌 ${fmt(m.powers.landlords, 0)}% 权力，雇农人均实际收入仅为其 ${fmt(laborerIncome / Math.max(m.groups.landlords.real, 0.01) * 100, 0)}%，地租集中抑制消费。`, 'production', '评估土地关系');
  }
  const restless = Object.keys(state.groups)
    .map((k) => ({ k, g: state.groups[k], p: m.powers[k] }))
    .filter((x) => x.g.approval < 36 || x.g.radicalism > 40)
    .sort((a, b) => b.g.radicalism - a.g.radicalism);
  if (restless.length) {
    const x = restless[0];
    const name = content.groupMap[x.k]?.name ?? x.k;
    push(x.g.radicalism > 55 ? 92 : 79, x.g.radicalism > 55 ? 'bad' : 'warn', `${name}不满累积`, `${name}支持 ${fmt(x.g.approval, 0)}、激进 ${fmt(x.g.radicalism, 0)}，占人口 ${fmt(x.g.pop)} 万、掌 ${fmt(x.p)}% 权力；诉求被排除会转为秩序压力。`, 'politics', '处理政治诉求');
  }
  const debtRatio = state.debt / Math.max(m.gdpNom || m.gdp, 1);
  if (debtRatio > 0.6) {
    push(debtRatio > 0.9 ? 95 : 84, debtRatio > 0.9 ? 'bad' : 'warn', '债务压力上升', `债务已达产值 ${fmt(debtRatio * 100, 0)}%，利息挤占可选预算支出并侵蚀稳定。`, 'finance', '调整预算');
  } else if (e.treasuryNet < 0 && state.treasury < 40) {
    push(70, 'warn', '财政余量不足', `本季净额 ${fmt(e.treasuryNet)}，国库 ${fmt(state.treasury)}；持续赤字将转入债务并抬高利息。`, 'finance', '调整预算');
  }
  if (state.education < 32 && (state.turn >= 8 || state.sectors[indId].relation !== 'workshop')) {
    push(56, 'warn', '人力资本薄弱', `教育 ${fmt(state.education)}，复杂协作与技术扩散受限，拖慢下一阶段生产力。`, 'finance', '增加教育支出');
  }
  if (state.politicalCapital < 12) {
    push(52, 'warn', '政治资本不足', `政治资本 ${fmt(state.politicalCapital, 0)}，低支持改革需更多资本，加权支持低于门槛时无法启动，强推会额外损耗稳定；每次尝试先扣全额政治资本，未通过不退并进入 2 季冷却。`, 'politics', '查看改革');
  }
  let unmetLaw: { name: string; requirements?: { admin?: number; education?: number } } | undefined;
  for (const group of content.lawGroups) {
    const law = content.getLaw(group.id, state.laws[group.id]);
    if (law && law.requirements && !lawReqMet(state, law)) { unmetLaw = law; break; }
  }
  if (unmetLaw) {
    const need: string[] = [];
    if (unmetLaw.requirements?.admin) need.push(`行政 ${unmetLaw.requirements.admin}（当前 ${fmt(state.admin, 0)}）`);
    if (unmetLaw.requirements?.education) need.push(`教育 ${unmetLaw.requirements.education}（当前 ${fmt(state.education, 0)}）`);
    push(74, 'warn', `「${unmetLaw.name}」承载不足`, `「${unmetLaw.name}」需要 ${need.join('、')}，能力不足会令执行打折并拖累稳定。`, 'politics', '查看法律与行政');
  }
  const taxCur = content.getLaw('tax', state.laws.tax);
  const taxReq = taxCur?.softRequirements?.admin;
  if (taxCur && taxReq && state.admin < taxReq) {
    push(68, 'warn', `「${taxCur.name}」征收能力不足`, `「${taxCur.name}」需行政 ${taxReq}（当前 ${fmt(state.admin, 0)}）；不足时征收效率按 82% 计算。`, 'finance', '提高行政或调整税制');
  }
  const affordable = content.techs.filter((t) => !(state.techs || []).includes(t.id) && techReqMet(state, t) && t.cost <= state.techPoints);
  if (affordable.length) {
    push(42, 'good', '科技点等待投入', `可用科技点 ${fmt(state.techPoints, 0)}，可研究「${affordable[0].name}」等 ${affordable.length} 项；技术提升生产力，也让旧关系更快滞后。`, 'tech', '打开科技树');
  }
  if (!out.length) {
    push(10, 'good', '结构基本协调', '生产关系仍能承载生产力，供给与财政无明显缺口；继续积累教育、资本并留意技术升级。', 'production', '继续观察');
  }
  return out.sort((a, b) => b.severity - a.severity).slice(0, 3);
}