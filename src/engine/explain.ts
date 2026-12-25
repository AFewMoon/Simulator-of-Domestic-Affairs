import type { ContentRegistry } from '../content/schema';
import type { GameState, WorldSnapshot } from './types';
import { fmt } from '../shared/format';
import { getCoreSectorIds } from './sectorUtils';
import {
  distributionFor, getActiveRelation, productiveForce, relationFit, sectorLaborPool
} from './systems/production';
import { computePowers, REFORM_PASS_CHANCE_MAX, REFORM_PASS_CHANCE_MIN, REFORM_SUPPORT_FLOOR, reformCost, reformDuration, reformPassChance, reformSupportFloor, relationPowerFactor, supportFor, toolCost } from './systems/politics';
import { techPointGain } from './systems/tech';
import { taxContributions } from './systems/economy';
import { policyKind } from './systems/policies';
import { describeEffects } from '../shared/effectTargets';
import { namingFromRegistry } from '../content/format';

export interface ExplanationTerm {
  label: string;
  value: string;
  note?: string;
}

export interface Explanation {
  key: string;
  title: string;
  value: string;
  unit: string;
  formula: string;
  summary: string;
  terms: ExplanationTerm[];
  notes: string[];
}

const P = (n: number, d = 1): string => fmt(n, d);
const pct = (n: number, d = 1): string => `${fmt(n * 100, d)}%`;

function make(
  key: string, title: string, value: string, unit: string, formula: string,
  summary: string, terms: ExplanationTerm[] = [], notes: string[] = []
): Explanation {
  return { key, title, value, unit, formula, summary, terms, notes };
}

function groupExplain(key: string, state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): Explanation | null {
  const parts = key.split(':');
  if (parts[0] !== 'group' || parts.length < 3) return null;
  const [, id, metric] = parts;
  const def = content.groupMap[id];
  const g = state.groups[id];
  const gm = snapshot.metrics.groups[id];
  const e = snapshot.economy;
  const rules = snapshot.rules;
  const powers = snapshot.metrics.powers;
  if (!def || !g || !gm) return null;
  const name = def.name;
  switch (metric) {
    case 'income':
      return make(key, `${name} · 税前总收入`, P(gm.income), '百万元',
        '农业净收入分配 + 工业净收入分配 + 知识/商业服务收入 + 福利转移 + 土地年金',
        `${name}的税前收入由生产关系分配表决定，再计入服务收入与普惠福利转移。`,
        [
          { label: '农业分配份额', value: pct(agricultureShare(id, state, content, rules)) },
          { label: '工业分配份额', value: pct(industryShare(id, state, content, rules)) },
          { label: '服务与福利', value: P(serviceIncome(id, e) + e.spending.welfare * g.pop / Math.max(snapshot.metrics.population, 1)) },
          { label: '土地年金收入', value: P(id === 'landlords' ? e.landAnnuityPaid : 0) },
          { label: '合计', value: P(gm.income) }
        ],
        ['分配表由内容包的生产关系定义；劳动法会在劳动者与资本/地主/国家间重新划转。']);
    case 'tax':
      return make(key, `${name} · 税额`, P(gm.tax), '百万元',
        '所得税 = 税前收入 × 综合税率 × 人群税负倍率 × 征收效率；另计财产税与奢侈税',
        `综合税率 ${state.policies.tax}%，${name}税负倍率 ×${P(rules.tax.groupMult[id] ?? 1, 2)}。`,
        [
          { label: '所得税', value: P(e.taxPaid[id] ?? 0), note: `税率 ${state.policies.tax}% × 倍率 ${P(rules.tax.groupMult[id] ?? 1, 2)} × 征收率 ${P(collectionRate(state, snapshot), 2)}` },
          { label: '财产与遗产税', value: P(e.wealthTaxPaid[id] ?? 0), note: `财富 ${P(g.wealth)} × 年率 ${pct(rules.tax.wealthTax)} ÷ 4 × 征收率` },
          { label: '奢侈税', value: P(e.luxuryTaxPaid[id] ?? 0), note: `奢侈消费倾向 ${pct(def.consumption.luxury)} × 税率 ${pct(rules.tax.luxuryRate)}` },
          { label: '合计', value: P(gm.tax) }
        ]);
    case 'real':
      return make(key, `${name} · 人均实际收入`, P(gm.real, 2), '元/年',
        '（税后可支配收入 × 100 ÷ 人口）÷ 物价指数 ×（0.65 + 0.35 × 供给获得率）',
        `${name}人均税后名义收入 ${P(gm.nominal, 2)} 元/年，按物价指数与供给满足率折算为实际收入。`,
        [
          { label: '税前收入', value: P(gm.income), note: '百万元' },
          { label: '税额', value: P(gm.tax), note: '百万元' },
          { label: '税后可支配', value: P(e.disposable[id] ?? 0), note: '百万元' },
          { label: '人口', value: P(g.pop, 0), note: '万人（×100 换算为元/人）' },
          { label: '物价指数', value: P(e.cpi, 2), note: '粮价 52% + 工业品价格 33% + 15% 服务' },
          { label: '供给获得率', value: pct(Math.min(e.foodAccess, e.goodsAccess)), note: '取粮食满足率与工业品满足率的较小值' }
        ]);
    case 'index':
      return make(key, `${name} · 民生指数（个体）`, P(gm.index, 1), '开局=100',
        '100 + 55 × 自然对数（取 人均实际收入 ÷ 开局实际收入 与 0.2 的较大值）',
        `以开局 ${P(g.baselineReal, 2)} 元/年为基准，当前 ${P(gm.real, 2)} 元/年；与总体民生指数同一对数尺度。`,
        [
          { label: '当前实际收入', value: P(gm.real, 2) },
          { label: '开局基准', value: P(g.baselineReal, 2) },
          { label: '指数', value: P(gm.index, 1) }
        ]);
    case 'approval':
      return make(key, `${name} · 支持率`, P(g.approval, 0), '0—100',
        '向目标值缓慢收敛：50 + 收入增长 + 生活水平 + 制度态度 + 代表权 − 税负 − 短缺 − 失业 ± 政体/压制',
        '支持率由经济利益、制度态度、政治代表权与供给状况共同决定。',
        [
          { label: '当前支持率', value: P(g.approval, 0) },
          { label: '政治权力份额', value: `${P(powers[id] ?? 0)}%`, note: `人口占比 ${P(g.pop / Math.max(snapshot.metrics.population, 1) * 100)}%` },
          { label: '实际收入指数', value: P(gm.index, 1) },
          { label: '失业率', value: pct(gm.unemployment), note: '失业会显著压低支持' },
          { label: '群体税负倍率', value: `×${P(rules.tax.groupMult[id] ?? 1, 2)}` }
        ],
        [`每季按 16% 的调整速度向目标支持率收敛；低支持会推高激进度并降低稳定。`]);
    case 'radicalism':
      return make(key, `${name} · 激进度`, P(g.radicalism, 0), '0—100',
        '向目标收敛：取 50 与支持率之差的较大值（下限 0）× 1.7 + 负向制度态度 + 失业 + 粮食短缺 − 福利缓冲 + 言论/压制修正',
        '激进情绪随不满、失业、短缺与压体积聚。',
        [
          { label: '当前激进度', value: P(g.radicalism, 0) },
          { label: '支持率', value: P(g.approval, 0) },
          { label: '失业率', value: pct(gm.unemployment) },
          { label: '言论修正', value: P(rules.expression.radicalMod, 2), note: '禁止出版 +0.10，自由 −0.10' },
          { label: '压制修正', value: P(rules.regime.repression, 2), note: '高压会短期稳定但积压不满' }
        ]);
    case 'organization':
      return make(key, `${name} · 组织度`, P(g.organization, 0), '1—100',
        '每季 += 0.015 + 言论组织修正 + 劳动法组织修正 + 生产关系组织成长 + 教育（知识分子）− 压制',
        '组织度决定该群体把诉求转化为集体行动的能力，也参与政治权力计算。',
        [
          { label: '当前组织度', value: P(g.organization, 0) },
          { label: '言论制度修正', value: P(rules.expression.orgGrowthMod, 2), note: '禁止出版 −0.30' },
          { label: '劳动制度修正', value: P(rules.labor.orgGrowth, 2) },
          { label: '压制修正', value: P(-rules.regime.repression * 0.025, 3) }
        ]);
    case 'power': {
      const groupMult = rules.elections.groupMult?.[id] ?? 1;
      const electionName = content.getLaw('election', state.laws.election)?.name ?? '无选举（世袭任命）';
      const totalWealth = Object.values(state.groups).reduce((a, x) => a + Math.max(x.wealth, 0), 0) || 1;
      const wealthShare = Math.max(g.wealth, 0) / totalWealth * 100;
      const factor = relationPowerFactor(state, content, id);
      const powerInfo = computePowers(state, content, rules, undefined, e.incomes, taxContributions(e));
      const groupCount = Object.keys(state.groups).length;
      const rankedIds = Object.keys(state.groups).sort((a, b) => {
        const diff = (powerInfo.incomes[b] ?? 0) - (powerInfo.incomes[a] ?? 0);
        return Math.abs(diff) > 1e-12 ? diff : Object.keys(state.groups).indexOf(a) - Object.keys(state.groups).indexOf(b);
      });
      const incomeRank = rankedIds.indexOf(id) + 1;
      const topTwoNames = powerInfo.topTwo.map((k) => content.groupMap[k]?.name ?? k).join('、');
      const cap = rules.elections.incomeTopTwoCap;
      const isTopTwo = powerInfo.topTwo.includes(id);
      const monarchyRule = powerInfo.monarchyTaxRule;
      const taxRankIndex = powerInfo.taxRank.indexOf(id) + 1;
      const taxRuleNote = monarchyRule
        ? `君主专制下政治权力按各群体实际税收贡献（所得税、财产与遗产税、奢侈税）分配；与档内最高占比相差不超过 1 个百分点的群体按「地主 > 资本家 > 小市民 > 自耕农 > 其他群体」优先排序，地主与资本家合计不低于三分之二（66.7%）。现行选举制度只决定「纯粹君主专制 / 皇帝至上的二元制」形态标签，不改变权力份额。`
        : '';
      const ruleNote = powerInfo.incomeTopTwoRule
        ? `无选举时权重只在经济收入贡献前二（${topTwoNames}）中分配：前二按原始权重比例分享剩余份额，非前二群体各自最终份额至多 ${P(cap, 0)}%。`
        : '';
      const formula = monarchyRule
        ? '税收贡献占比（所得税 + 财产与遗产税 + 奢侈税）为基础；与档内最高占比相差不超过 1 个百分点时按地主 > 资本家 > 小市民 > 自耕农优先配置档内份额；地主与资本家合计低于三分之二（66.7%）时按原比例放大至 66.7%，其余群体按原比例压缩到 33.3%'
        : powerInfo.incomeTopTwoRule
          ? `（人口 × 人口权重 + 财富份额 × 60 × 财富权重 + 组织度 × 0.35 × 组织权重）× 人群选举倍率 × 生产关系权力倍率；无选举时仅经济收入贡献前二分配权重，其余群体各自份额 ≤${P(cap, 0)}%`
          : '（人口 × 人口权重 + 财富份额 × 60 × 财富权重 + 组织度 × 0.35 × 组织权重）× 人群选举倍率 × 生产关系权力倍率';
      const summary = monarchyRule
        ? `君主专制下${name}的政治权力由实际税收贡献决定：当前税收贡献占比 ${P(powerInfo.taxShares[id] ?? 0)}%，排名第 ${taxRankIndex} / ${groupCount}；与档内最高占比相差不超过 1 个百分点的群体按地主 > 资本家 > 小市民 > 自耕农优先排列，地主与资本家合计保持三分之二（66.7%）以上。生产关系与税收政策会改变各群体纳税贡献，进而影响权力份额、改革支持率与稳定。`
        : `权力份额由政体内置权重、现行选举制度与现行农业/工业生产关系共同决定；生产关系的上层建筑倍率放大或压缩该群体政治分量，进而影响改革支持率、精英否决、通过概率与稳定。${ruleNote}`;
      const terms: ExplanationTerm[] = monarchyRule
        ? [
            { label: '税收贡献', value: `${P(powerInfo.taxContributions[id] ?? 0)} 百万元`, note: '所得税 + 财产与遗产税 + 奢侈税' },
            { label: '税收贡献占比', value: `${P(powerInfo.taxShares[id] ?? 0)}%`, note: `税收贡献排名第 ${taxRankIndex} / ${groupCount}` },
            { label: '近似档优先规则', value: '相差 ≤1 个百分点', note: '与档内最高税收占比相差不超过 1 个百分点时，按地主 > 资本家 > 小市民 > 自耕农优先配置档内份额；其他群体按注册表顺序' },
            { label: '精英多数下限', value: '≥ 66.7%（三分之二）', note: '地主与资本家合计不足下限时按原比例放大，其余五类按原比例压缩' },
            { label: '君主专制分配规则', value: '按税收贡献分配', note: `现行选举制度「${electionName}」只影响「纯粹君主专制 / 皇帝至上的二元制」形态标签，不改变权力份额` },
            { label: '当前权力份额', value: `${P(powers[id] ?? 0)}%` }
          ]
        : [
            { label: '人口', value: P(g.pop, 0), note: `权重 ${P(rules.elections.popWeight, 2)}` },
            { label: '财富份额', value: `${P(wealthShare)}%`, note: `财富权重 ${P(rules.elections.wealthWeight, 2)}` },
            { label: '组织度', value: P(g.organization, 0), note: `权重 ${P(rules.elections.orgWeight, 2)}` },
            { label: '人群选举倍率', value: `×${P(groupMult, 2)}`, note: `根据「${electionName}」的选民基础` },
            { label: '农业关系倍率', value: `×${P(factor.agriculture.multiplier, 2)}`, note: `当前农业关系：${factor.agriculture.relationName}` },
            { label: '工业关系倍率', value: `×${P(factor.industry.multiplier, 2)}`, note: `当前工业关系：${factor.industry.relationName}` },
            { label: '合计生产关系倍率', value: `×${P(factor.total, 2)}`, note: '农业关系倍率 × 工业关系倍率，直接乘入政治权力原始权重' },
            { label: '经济收入贡献', value: `${P(powerInfo.incomeShares[id] ?? 0)}%`, note: `税前总收入 ${P(powerInfo.incomes[id] ?? 0)} 百万元 · 排名第 ${incomeRank} / ${rankedIds.length}` },
            ...(powerInfo.incomeTopTwoRule ? [{
              label: '无选举分配规则',
              value: isTopTwo ? '经济收入前二' : `份额上限 ${P(cap, 0)}%`,
              note: isTopTwo
                ? `当前前二：${topTwoNames}；前二按各自原始权重比例分享剩余份额`
                : `当前前二：${topTwoNames}；非前二群体各自最终份额至多 ${P(cap, 0)}%（原始份额低于上限则保留）`
            }] : []),
            { label: '当前权力份额', value: `${P(powers[id] ?? 0)}%` }
          ];
      return make(key, `${name} · 政治权力`, `${P(powers[id] ?? 0)}%`, '份额',
        formula,
        summary,
        terms,
        monarchyRule
          ? [`当前政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}；选举制度：${electionName}；${taxRuleNote}`]
          : [`当前政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}；选举制度：${electionName}；生产关系倍率直接进入上层建筑：地主租佃庄园放大地主、工人合作社放大工人，并经由权力份额影响改革支持与通过概率。`, ...(ruleNote ? [ruleNote] : [])]);
    }
    case 'wealth':
      return make(key, `${name} · 财富存量`, P(g.wealth), '百万元',
        '上季财富 + 可支配收入 × 储蓄率 − 所得税 × 3.5% − 财产税',
        '财富存量随储蓄积累，财产税直接压缩存量并进入国库。',
        [
          { label: '上季财富', value: P(Math.max(1, g.wealth - (e.disposable[id] ?? 0) * def.save + (e.taxPaid[id] ?? 0) * 0.035 + (e.wealthTaxPaid[id] ?? 0))) },
          { label: '储蓄流入', value: P(Math.max(0, e.disposable[id] ?? 0) * def.save), note: `储蓄率 ${pct(def.save)}` },
          { label: '财产税扣减', value: P(e.wealthTaxPaid[id] ?? 0) },
          { label: '当前财富', value: P(g.wealth) }
        ]);
    case 'unemployment':
      return make(key, `${name} · 失业率`, pct(gm.unemployment), '%',
        '按部门岗位承载与实际劳动人口的差额估算；农业为隐性过剩劳动，工业为岗位缺口',
        `当前岗位承载与${name}劳动供给共同决定失业/隐性失业水平。`,
        [
          { label: '农业承载', value: P(e.caps[getCoreSectorIds(content).agId] ?? 0, 0), note: '万人' },
          { label: '工业承载', value: P(e.caps[getCoreSectorIds(content).indId] ?? 0, 0), note: '万人' },
          { label: '知识服务岗位', value: P(e.caps.intellectuals ?? 0, 0), note: '万人' },
          { label: '当前失业/隐性失业', value: pct(gm.unemployment) }
        ]);
    case 'pop':
      return make(key, `${name} · 人口`, P(g.pop, 0), '万人',
        '上季人口 ×（1 + 自然增长率 × 群体生育率）+ 净迁移',
        '人口随自然增长与城乡/产业迁移变化；迁移过程总人口守恒。',
        [
          { label: '当前人口', value: P(g.pop, 0), note: '万人' },
          { label: '占全国比例', value: pct(g.pop / Math.max(snapshot.metrics.population, 1) * 100) },
          { label: '生育率系数', value: P(fertilityOf(id), 2) }
        ]);
    default:
      return null;
  }
}

function fertilityOf(id: string): number {
  const map: Record<string, number> = { farmLaborers: 1.35, peasants: 1.25, landlords: 0.85, workers: 0.9, pettyBourgeois: 0.85, intellectuals: 0.7, capitalists: 0.7 };
  return map[id] ?? 1;
}

function collectionRate(_state: GameState, snapshot: WorldSnapshot): number {
  return snapshot.economy.collection;
}

function agricultureShare(id: string, state: GameState, content: ContentRegistry, rules: WorldSnapshot['rules']): number {
  const { agId } = getCoreSectorIds(content);
  return distributionFor(getActiveRelation(state, agId, content), agId, content, rules)[id] ?? 0;
}
function industryShare(id: string, state: GameState, content: ContentRegistry, rules: WorldSnapshot['rules']): number {
  const { indId } = getCoreSectorIds(content);
  return distributionFor(getActiveRelation(state, indId, content), indId, content, rules)[id] ?? 0;
}
function serviceIncome(id: string, e: WorldSnapshot['economy']): number {
  if (id === 'intellectuals') return e.serviceKnowledge;
  if (id === 'pettyBourgeois') return e.servicePetty;
  return 0;
}

function reformExplain(key: string, state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): Explanation | null {
  const parts = key.split(':');
  if ((parts[0] !== 'law' && parts[0] !== 'relation') || parts.length < 4 || parts[2] !== 'support') return null;
  const kind = parts[0];
  const groupOrSector = parts[1];
  const target = parts[3];
  const def = kind === 'law' ? content.getLaw(groupOrSector, target) : content.getRelation(groupOrSector, target);
  if (!def) return null;
  const rules = snapshot.rules;
  const powerInfo = computePowers(state, content, rules, undefined, snapshot.economy.incomes, taxContributions(snapshot.economy));
  const powers = powerInfo.shares;
  const support = supportFor(state, kind, groupOrSector, target, content, rules);
  const chance = reformPassChance(support);
  const cost = reformCost(support, rules);
  const baseDuration = kind === 'relation' ? 3 : ((def as any).duration ?? 4);
  const duration = reformDuration(baseDuration, rules);
  const floor = reformSupportFloor(kind, groupOrSector);
  const polityName = content.getLaw('polity', state.laws.polity)?.name ?? '—';
  const electionName = content.getLaw('election', state.laws.election)?.name ?? '无选举（世袭任命）';
  const { agId, indId } = getCoreSectorIds(content);
  const agRelationName = getActiveRelation(state, agId, content).name;
  const indRelationName = getActiveRelation(state, indId, content).name;
  const floorNote = floor > 0
    ? (support >= floor ? `已达到 ${floor}% 门槛，可以启动` : `低于 ${floor}% 门槛，无法启动`)
    : '政体变更可由强制力推动，不设支持门槛';
  const terms: ExplanationTerm[] = Object.keys(state.groups).map((k) => ({
    label: `${content.groupMap[k]?.name ?? k}（权力 ${P(powers[k] ?? 0)}%）`,
    value: `${(def.prefs[k] ?? 0) >= 0 ? '+' : ''}${P((powers[k] ?? 0) / 100 * (def.prefs[k] ?? 0))}`,
    note: `态度 ${(def.prefs[k] ?? 0) >= 0 ? '+' : ''}${def.prefs[k] ?? 0}`
  }));
  const topTwoNames = powerInfo.topTwo.map((k) => content.groupMap[k]?.name ?? k).join('、');
  const monarchyRule = powerInfo.monarchyTaxRule;
  const noElectionNote = monarchyRule
    ? '当前为君主专制：权力按税收贡献占比分配，近似档按地主 > 资本家 > 小市民 > 自耕农优先，地主与资本家合计至少三分之二（66.7%）；'
    : powerInfo.incomeTopTwoRule
      ? `当前为无选举：权重只在经济收入贡献前二（${topTwoNames}）中分配，非前二群体各自最终份额至多 ${P(rules.elections.incomeTopTwoCap, 0)}%；`
      : '以权重覆盖与人群选举倍率重排七类人群权力份额；';
  const formula = monarchyRule
    ? `50 + Σ（群体权力份额 × 对制度的态度）− 精英否决惩罚；群体权力份额 = 按税收贡献占比分配，税收占比接近（相差不超过 1 个百分点）时按地主 > 资本家 > 小市民 > 自耕农优先，地主与资本家合计不低于三分之二（66.7%）；成本 =（12 + 取 55 与支持率之差的较大值（下限 0）× 0.65）× 政体倍率 × 共识系数；通过概率 = 将支持率限制在 10%—90%，先扣全额政治资本再掷值判定`
    : powerInfo.incomeTopTwoRule
      ? `50 + Σ（群体权力份额 × 对制度的态度）− 精英否决惩罚；群体权力份额 = 人口/财富/组织 × 人群选举倍率 × 生产关系权力倍率（无选举时仅经济收入贡献前二分配权重，其余各自份额≤${P(rules.elections.incomeTopTwoCap, 0)}%）；成本 =（12 + 取 55 与支持率之差的较大值（下限 0）× 0.65）× 政体倍率 × 共识系数；通过概率 = 将支持率限制在 10%—90%，先扣全额政治资本再掷值判定`
      : '50 + Σ（群体权力份额 × 对制度的态度）− 精英否决惩罚；群体权力份额 = 人口/财富/组织 × 人群选举倍率 × 生产关系权力倍率；成本 =（12 + 取 55 与支持率之差的较大值（下限 0）× 0.65）× 政体倍率 × 共识系数；通过概率 = 将支持率限制在 10%—90%，先扣全额政治资本再掷值判定';
  const monarchySummary = monarchyRule
    ? '当前君主专制按税收贡献分配权力，近似档满足地主 > 资本家 > 小市民 > 自耕农优先序，地主与资本家合计至少三分之二（66.7%）；五档选举制度只决定政体形态标签，不改变权力份额。'
    : '';
  return make(key, `${def.name} · 改革支持与成本`, `${P(support, 0)}%`, '支持率',
    formula,
    `当前政体「${polityName}」、选举制度「${electionName}」与现行生产关系（农业「${agRelationName}」、工业「${indRelationName}」）共同决定七类人群的权力份额与精英否决强度，从而影响支持率、通过概率与所需成本；加权支持低于 ${REFORM_SUPPORT_FLOOR}% 的改革无法启动（政体变更除外）。${monarchySummary || (powerInfo.incomeTopTwoRule ? `无选举下经济收入前二（${topTwoNames}）占主导权重，非前二各自份额至多 ${P(rules.elections.incomeTopTwoCap, 0)}%。` : '')}本次需要 ${cost} 政治资本、${duration} 季完成；按当前支持率，通过概率约 ${Math.round(chance * 100)}%，未通过仍消耗全额政治资本并进入 2 季冷却。`,
    [
      ...terms,
      { label: '精英否决惩罚', value: `−${P(50 + terms.reduce((s, t) => s + Number(t.value), 0) - support, 1)}`, note: `精英否决强度 ${P(rules.regime.eliteVeto, 2)}（当前政体：${polityName}）` },
      { label: '当前政体', value: polityName, note: `设定基础权重与精英否决；成本倍率 ×${P(rules.regime.reformCostMult, 2)}，时长修正 ${rules.regime.reformDurationMod >= 0 ? '+' : ''}${rules.regime.reformDurationMod} 季，共识门槛 ${P(rules.regime.consensus, 2)}` },
      { label: '当前选举制度', value: electionName, note: `${noElectionNote}当前生效权重：人口 ${P(rules.elections.popWeight, 2)} / 财富 ${P(rules.elections.wealthWeight, 2)} / 组织 ${P(rules.elections.orgWeight, 2)}` },
      ...(monarchyRule ? [{ label: '君主专制分配规则', value: '按税收贡献与近似档优先序', note: '地主 + 资本家 ≥ 66.7%（三分之二）；五档选举只决定纯粹君主专制 / 皇帝至上的二元制形态标签' }] : []),
      { label: '现行生产关系', value: `农业「${agRelationName}」 / 工业「${indRelationName}」`, note: monarchyRule ? '通过改变收入分配与税收贡献影响各阶层的税收占比，再进入君主专制权力分配' : '通过上层建筑倍率直接乘入各阶层权力份额，影响加权支持、精英否决与通过概率' },
      { label: '最低支持门槛', value: floor > 0 ? `${floor}%` : '不设门槛', note: floorNote },
      { label: '通过概率', value: `${Math.round(chance * 100)}%`, note: `= 加权支持率（下限 ${Math.round(REFORM_PASS_CHANCE_MIN * 100)}%、上限 ${Math.round(REFORM_PASS_CHANCE_MAX * 100)}%）；每次尝试先扣全额政治资本，再用确定性掷值判定，同存档同回合重试结果一致` },
      { label: '失败代价', value: `${cost} 政治资本 + 2 季冷却`, note: '政治资本不退；不损耗稳定、不进入待决改革；该法律组/部门冷却 2 季后可重新尝试' },
      { label: '改革成本', value: `${cost} 政治资本`, note: `成本倍率 ×${P(rules.regime.reformCostMult, 2)}，共识门槛 ${P(rules.regime.consensus, 2)}` },
      { label: '改革时长', value: `${duration} 季`, note: `基础 ${baseDuration} 季 + 政体修正 ${rules.regime.reformDurationMod} 季` }
    ],
    [
      `同一改革会因当前政体、选举制度与现行生产关系决定的权力份额、精英否决不同而得到不同的加权支持与通过概率；低于 ${REFORM_SUPPORT_FLOOR}% 门槛时无法启动（政体变更除外）。`,
      ...(monarchyRule ? ['君主专制下五档选举统一按税收贡献分配权力，选举制度只改变「纯粹君主专制 / 皇帝至上的二元制」形态标签。'] : []),
      '每次尝试先扣全额政治资本：通过后进入推行，支持率低于 45% 会额外损耗稳定；未通过不退资本并进入 2 季冷却，但稳定不受损。',
      '改革完成后：法律组冷却 8 季，生产关系冷却 16 季。'
    ]
  );
}

function toolExplain(key: string, state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): Explanation | null {
  const parts = key.split(':');
  if (parts[0] !== 'tool' || !parts[1]) return null;
  const tool = content.getTool(parts[1]);
  if (!tool) return null;
  const rules = snapshot.rules;
  const cost = toolCost(tool.costPolitical, rules);
  const remaining = state.toolCooldowns[tool.id] ?? 0;
  const naming = namingFromRegistry(content);
  const effectsText = describeEffects([...(tool.onActivate ?? []), ...tool.modifiers.map((m) => ({ kind: 'modifierAdd' as const, modifier: m, duration: tool.duration, label: tool.name }))], naming);
  return make(key, `${tool.name} · 成本与效果`, `${cost} 政治资本 + ${P(tool.costTreasury)} 百万元`, '单次',
    '政治资本成本 = 基础成本 × 政体工具成本倍率；另付一次性国库支出',
    tool.desc,
    [
      { label: '基础政治资本', value: P(tool.costPolitical, 0) },
      { label: '政体工具倍率', value: `×${P(rules.regime.toolCostMult, 2)}`, note: `当前政体：${content.getLaw('polity', state.laws.polity)?.name ?? '—'}` },
      { label: '实际政治资本', value: P(cost, 0) },
      { label: '一次性国库支出', value: P(tool.costTreasury) },
      { label: '持续时间 / 冷却', value: `${tool.duration} 季 / ${tool.cooldown} 季`, note: remaining > 0 ? `冷却剩余 ${remaining} 季` : '当前可用' },
      ...(tool.requirements?.admin || tool.requirements?.education ? [{ label: '承载要求', value: `行政 ${tool.requirements.admin ?? 0} / 教育 ${tool.requirements.education ?? 0}` }] : []),
      { label: '效果', value: effectsText || '—' }
    ],
    ['工具可通过“政策工具箱”在任意非事件回合启用；事件待决时不可用。']
  );
}

export function explainMetric(key: string, state: GameState, snapshot: WorldSnapshot, content: ContentRegistry): Explanation {
  const { metrics: m, economy: e, rules } = snapshot;
  const { agId, indId } = getCoreSectorIds(content);
  const ag = state.sectors[agId];
  const ind = state.sectors[indId];
  const agRel = getActiveRelation(state, agId, content);
  const indRel = getActiveRelation(state, indId, content);

  const group = groupExplain(key, state, snapshot, content);
  if (group) return group;
  const reform = reformExplain(key, state, snapshot, content);
  if (reform) return reform;
  const tool = toolExplain(key, state, snapshot, content);
  if (tool) return tool;

  switch (key) {
    // KPI
    case 'kpi:gdp':
      return make(key, '实际生产总值', P(m.gdp), '百万元', '农业产出 + 工业产出 + 服务产出', '以基期价格计的实际总产出；增长来自要素、技术与制度适配。', [
        { label: '农业产出', value: P(e.agOutput) },
        { label: '工业产出', value: P(e.indOutput) },
        { label: '服务产出', value: P(e.serviceOutput) },
        { label: '合计', value: P(m.gdp) }
      ], [`生产总值同比 ${P(m.gdpGrowth, 2)}%；人均 ${P(m.gdp * 100 / Math.max(m.population, 1), 1)} 元/年。`]);
    case 'kpi:living':
      return make(key, '民生指数', P(m.living, 1), '开局=100', 'Σ[人口占比 ×（100 + 55 × 自然对数（实际收入 ÷ 开局实际收入））]', '按人口加权的对数实际收入指数，已扣除物价与供给短缺影响；收入翻倍约 +38 点。', [
        ...Object.keys(state.groups).map((k) => ({ label: `${content.groupMap[k]?.name ?? k}（${P(state.groups[k].pop, 0)} 万）`, value: P(m.groups[k]?.index ?? 0, 1), note: `实际 ${P(m.groups[k]?.real ?? 0, 1)} 元/年` })),
      ], [`供给获得率取粮 ${pct(e.foodAccess)} 与工业品 ${pct(e.goodsAccess)} 的较小值；物价指数 ${P(e.cpi, 2)}。`]);
    case 'kpi:treasury':
      return make(key, '国库', P(m.treasury), '百万元', '上季国库 + 税收与国营上缴 − 财政支出；不足自动转债务，盈余超 180 优先偿债', '国库余额来自季度财政净额。', [
        { label: '税收与国营上缴', value: P(e.taxRevenue + e.stateProfit) },
        { label: '财政支出', value: P(e.expenses) },
        { label: '本季净额', value: P(e.treasuryNet) },
        { label: '债务余额', value: P(state.debt), note: `占名义生产总值 ${P(state.debt / Math.max(m.gdpNom, 1) * 100)}%；超过 250% 触发财政崩溃提前终止` }
      ], ['国库不足时自动转为债务；债务超过名义生产总值 250% 触发财政崩溃提前终止。']);
    case 'kpi:stability':
      return make(key, '全国稳定', P(m.stability, 0), '0—100', '向目标收敛：47 + 权力加权支持 ×0.35 − 权力加权激进 ×0.25 − 大众激进 ×0.36 − 短缺 − 财政压力 − 结构失配 − 政变风险 − 行政薄弱缺口 + 福利/行政/言论/政体/压制加成', '稳定是支持、激进、供给、财政与制度承载的合成结果。', [
        { label: '当前稳定', value: P(m.stability, 0), note: `环比 ${m.stabilityDelta >= 0 ? '+' : ''}${P(m.stabilityDelta, 1)}` },
        { label: '政体稳定加成', value: P(rules.regime.stabilityBonus, 1) },
        { label: '压制稳定加成', value: P(rules.regime.repression * 3.5, 1) },
        { label: '福利/行政/言论加成', value: P(rules.welfare.stabilityBonus + rules.admin.stabilityBonus + rules.expression.stabilityBonus, 1) },
        { label: '合法性', value: P(state.legitimacy, 1), note: '合法性 =（权力加权支持×0.65 + 稳定×0.35）× 政体合法性倍率' }
      ], ['稳定 ≤ 12 触发秩序危机提前终止；行政低于 30 时按缺口扣减稳定目标（每点 0.22）；每季以 18% 速度向目标值调整。']);
    case 'kpi:politicalCapital':
      return make(key, '政治资本', P(state.politicalCapital, 0), '0—100', '每季 += 1.4 + 行政 ÷ 50 + 合法性 ÷ 80；改革与政策工具消耗资本', '政治资本是推动改革与启用工具箱的通用资源。', [
        { label: '当前政治资本', value: P(state.politicalCapital, 0) },
        { label: '每季增量', value: P(1.4 + state.admin / 50 + state.legitimacy / 80, 2) },
        { label: '合法性', value: P(state.legitimacy, 1) },
        { label: '行政', value: P(state.admin, 1), note: `行政每季趋向目标 ${P(8 + (12 + state.education * 0.6 + (state.policies.education ?? 0) * 1) * Math.min(1, e.adminFundingPct / 3.5) + e.adminFundingPct, 1)}` }
      ]);
    case 'kpi:techPoints':
      const gain = techPointGain(state, rules);
      const eduPart = (state.education / 70 + (state.policies.education ?? 0) * 0.034) * rules.education.tpMult;
      const intelPart = 0.77 * Math.sqrt((state.groups.intellectuals?.pop ?? 0) / 200);
      const researchPart = (state.policies.research ?? 0) * 0.10;
      return make(key, '科技点', P(state.techPoints, 0), '点', '每季 =（0.34 +（教育 ÷ 70 + 教育占比 × 0.034）× 教育倍率 + 0.77 × √（知识分子 ÷ 200）+ 科研占比 × 0.10 + 科技加成 × 0.17）× 科研倍率 + 科研固定加成', '科技产出随教育、科研预算和知识分子增长而边际递减；2.7 起整体放慢，高阶层科技成本更高。', [
        { label: '教育贡献', value: P(eduPart, 2), note: `教育 ${P(state.education, 1)}，教育占总预算 ${P(state.policies.education ?? 0, 1)}%` },
        { label: '知识分子贡献', value: P(intelPart, 2), note: `知识分子 ${P(state.groups.intellectuals?.pop ?? 0, 0)} 万，按平方根递减` },
        { label: '科研预算贡献', value: P(researchPart, 2), note: `科研占总预算 ${P(state.policies.research ?? 0, 1)}%` },
        { label: '基础与科技加成', value: P(0.34 + rules.tech.tpRate * 0.17, 2), note: `科技点修正 +${P(rules.tech.tpRate, 2)}` },
        { label: '科研制度倍率', value: `×${P(rules.research.tpMult, 2)}` },
        { label: '每季合计', value: P(gain, 2) }
      ]);
    // 生产
    case 'prod:agPotential':
      return make(key, '农业潜在产出', P(e.agPotential), '百万吨/百万单位', '1380 ×（0.72 + 农技÷60）×（资本÷120）^0.30 ×（有效劳动÷3300）^0.55 ×（农地指数÷100）^0.20 × 基建系数 × 适配度 ×（1 + 投入产出率）', '农业潜在产出由技术、资本、劳动、农地、基建与生产关系适配度共同决定。', [
        { label: '农业技术', value: P(ag.tech, 1), note: '技术因子 (0.72 + 农技/60)' },
        { label: '农业资本', value: P(ag.capital, 1) },
        { label: '有效劳动', value: P(e.laborA, 0), note: `劳动池 ${P(sectorLaborPool(state, agId, content), 0)} 万，岗位承载 ${P(e.caps[agId] ?? 0, 0)} 万` },
        { label: '农地指数', value: P(state.agLand, 1) },
        { label: '基建系数', value: P(0.75 + (state.infrastructure + state.railLevel * 5) / 120, 2), note: `基建 ${P(state.infrastructure, 1)} + 铁路 ${state.railLevel} 级×5` },
        { label: '适配度', value: pct(e.fitA.value), note: `${agRel.name}，生产力 ${P(e.fitA.pf, 1)}，最适 ${agRel.ideal}` },
        { label: '投入产出率加成', value: pct(rules.tech.effA) }
      ]);
    case 'prod:indPotential':
      return make(key, '工业潜在产出', P(e.indPotential), '百万吨/百万单位', '560 ×（0.72 + 工技÷60）×（资本÷80）^0.36 ×（有效劳动÷820）^0.52 ×（1 + 铁路×2.5%）× 基建系数 × 适配度 ×（1 + 投入产出率）', '工业潜在产出受技术、资本、劳动、铁路物流、基建与生产关系适配度影响。', [
        { label: '工业技术', value: P(ind.tech, 1) },
        { label: '工业资本', value: P(ind.capital, 1) },
        { label: '有效劳动', value: P(e.laborI, 0), note: `工人 ${P(state.groups.workers?.pop ?? 0, 0)} 万，岗位承载 ${P(e.caps[indId] ?? 0, 0)} 万` },
        { label: '铁路等级', value: `${state.railLevel} / 5` },
        { label: '基建系数', value: P(0.75 + (state.infrastructure + state.railLevel * 5) / 120, 2) },
        { label: '适配度', value: pct(e.fitI.value), note: `${indRel.name}，生产力 ${P(e.fitI.pf, 1)}，最适 ${indRel.ideal}` },
        { label: '投入产出率加成', value: pct(rules.tech.effI) }
      ]);
    case 'prod:agOutput':
      return make(key, '农业实际产出', P(e.agOutput), '百万吨/百万单位', '需求 + 库存缺口决定开工率，最低开工率为潜在产出的 35%', '农业产出随粮食需求、库存与开工率调整。', [
        { label: '潜在产出', value: P(e.agPotential) },
        { label: '粮食需求', value: P(e.foodDemand), note: `人口 ${P(m.population, 0)} 万 × 0.20 × 收入改善系数` },
        { label: '库存', value: P(ag.stock), note: `目标库存 ${e.stockTarget}` },
        { label: '产能利用率', value: pct(e.agUtil) },
        { label: '实际产出', value: P(e.agOutput) }
      ]);
    case 'prod:indOutput':
      return make(key, '工业实际产出', P(e.indOutput), '百万吨/百万单位', '需求 + 库存缺口决定开工率，最低开工率为潜在产出的 35%', '工业产出随家庭消费、维护、投资、出口与库存变化调整。', [
        { label: '潜在产出', value: P(e.indPotential) },
        { label: '总需求', value: P(e.goodsDemand), note: `家庭 ${P(e.householdGoods)} + 维护 ${P(e.maintenanceGoods)} + 投资 ${P(e.investmentGoods)} + 出口 ${P(e.exports)}` },
        { label: '库存', value: P(ind.stock) },
        { label: '产能利用率', value: pct(e.indUtil) },
        { label: '实际产出', value: P(e.indOutput) }
      ]);
    case 'prod:service':
      return make(key, '服务产出', P(e.serviceOutput), '百万元', '260 ×（0.70 + 教育÷120）×（知识劳动÷200）^0.55 ×（0.85 + 行政÷190）× 铁路修正', '知识服务由教育、知识分子与行政能力创造，按 56%/44% 分配给知识分子与小市民。', [
        { label: '教育', value: P(state.education, 1) },
        { label: '知识劳动', value: P(e.laborP, 0), note: `岗位承载 ${P(e.caps.intellectuals ?? 0, 0)} 万` },
        { label: '行政', value: P(state.admin, 1) },
        { label: '知识分子服务收入', value: P(e.serviceKnowledge) },
        { label: '小市民服务收入', value: P(e.servicePetty) }
      ]);
    case 'prod:laborA':
      return make(key, '农业有效劳动', P(e.laborA, 0), '万人', '取较小值（雇农 + 自耕农 × 75%，农业岗位承载）', '农业有效劳动受农村人口与岗位承载约束，剩余劳动表现为隐性失业。', [
        { label: '雇农', value: P(state.groups.farmLaborers?.pop ?? 0, 0) },
        { label: '自耕农（75% 折算）', value: P((state.groups.peasants?.pop ?? 0) * 0.75, 0) },
        { label: '农业岗位承载', value: P(e.caps[agId] ?? 0, 0), note: `3300 ×（农地/100）^0.35 ×（资本/120）^0.28 ×（农技/18）^0.04` },
        { label: '有效劳动', value: P(e.laborA, 0) }
      ]);
    case 'prod:laborI':
      return make(key, '工业有效劳动', P(e.laborI, 0), '万人', '取较小值（工人人口，工业岗位承载）', '工业就业由工厂资本、技术与铁路承载能力决定。', [
        { label: '工人人口', value: P(state.groups.workers?.pop ?? 0, 0) },
        { label: '工业岗位承载', value: P(e.caps[indId] ?? 0, 0), note: '880 ×（资本/80）^0.32 ×（工技/16）^0.04 ×（1 + 铁路×2.5%）' },
        { label: '有效劳动', value: P(e.laborI, 0) },
        { label: '工业失业率', value: pct(e.unemployment.workers ?? 0) }
      ]);
    case 'prod:pfA':
    case 'prod:pfI': {
      const isAg = key === 'prod:pfA';
      const sid = isAg ? agId : indId;
      const pf = productiveForce(state, sid, content);
      return make(key, isAg ? '农业生产力' : '工业生产力', P(pf), '点', `${isAg ? '农技 ×55% + 资本密集度 ×20%' : '工技 ×50% + 资本密集度 ×25%'} + 教育 ×15% +（基建 + 铁路×4）×10%`, '生产力衡量技术与要素密集度，决定当前生产关系是适配、超前还是滞后。', [
        { label: '技术', value: P(state.sectors[sid].tech, 1), note: isAg ? '×55%' : '×50%' },
        { label: '资本密集度', value: P(Math.min(100, Math.max(0, state.sectors[sid].capital / Math.max(sectorLaborPool(state, sid, content), 1) * (isAg ? 80 : 55))), 1), note: isAg ? '×20%' : '×25%' },
        { label: '教育', value: P(state.education, 1), note: '×15%' },
        { label: '基建（含铁路）', value: P(Math.min(100, state.infrastructure + state.railLevel * 4), 1), note: '×10%' },
        { label: '当前生产力', value: P(pf, 1), note: `适配区间 ${(isAg ? agRel : indRel).min}—${(isAg ? agRel : indRel).max}，最适 ${(isAg ? agRel : indRel).ideal}` }
      ]);
    }
    case 'prod:fitA':
    case 'prod:fitI': {
      const isAg = key === 'prod:fitA';
      const sid = isAg ? agId : indId;
      const fit = isAg ? e.fitA : e.fitI;
      const rel = isAg ? agRel : indRel;
      return make(key, isAg ? '农业关系适配度' : '工业关系适配度', pct(fit.value), '%', '1 − |生产力 − 最适点| × 0.15% − 超出区间惩罚 − 行政/教育承载缺口惩罚', '当前生产力与承载条件共同决定适配度，直接乘在潜在产出与创新上。', [
        { label: '当前生产力', value: P(fit.pf, 1) },
        { label: '最适点 / 区间', value: `${rel.ideal} / ${rel.min}—${rel.max}`, note: rel.name },
        { label: '技术', value: P(state.sectors[sid].tech, 1) },
        { label: '资本', value: P(state.sectors[sid].capital, 1) },
        { label: '行政 / 教育要求', value: `行政 ${rel.requirements?.admin ?? 0}（当前 ${P(state.admin, 0)}）/ 教育 ${rel.requirements?.education ?? 0}（当前 ${P(state.education, 0)}）` },
        { label: '适配度', value: pct(fit.value), note: fit.label }
      ]);
    }
    case 'prod:agRel':
    case 'prod:indRel': {
      const isAg = key === 'prod:agRel';
      const sid = isAg ? agId : indId;
      const rel = isAg ? agRel : indRel;
      const dist = distributionFor(rel, sid, content, rules);
      return make(key, isAg ? '农业净收入分配' : '工业净收入分配', rel.name, '生产关系', '扣除维护成本后的净收入按生产关系分配表分配；劳动法再在劳动者与资本/地主/国家间划转', rel.desc, [
        ...Object.entries(dist).map(([k, v]) => ({
          label: k === 'state' ? '国家（国库）' : k === 'retained' ? '留存再投资' : (content.groupMap[k]?.name ?? k),
          value: pct(v)
        })),
        { label: '维护成本', value: P(isAg ? (e.agRevenue - e.netRevenueA + 0.0) : (e.indRevenue - e.netRevenueI) + 0.0, 1), note: '资本 × 10% × 工业品价格 ×（1 − 技术维护削减）' },
        { label: '私人投资', value: P(isAg ? e.privateA : e.privateI), note: '留存份额 × 生产关系投资倾向 × 2，受工业品供给实现率约束' }
      ], [`产权归属：${rel.owner === 'state' ? '公共财政' : (content.groupMap[rel.owner]?.name ?? rel.owner)}；创新系数 ×${rel.innovation}。`]);
    }
    case 'prod:agriLand':
      return make(key, '农地指数', P(state.agLand, 1), '基准=100', '初始 100；开垦荒地、水利与绿色革命提升，上限 180', '农地指数提高农业岗位承载（^0.35）与土地产出潜力（^0.20），新增耕地边际递减。', [
        { label: '当前农地指数', value: P(state.agLand, 1) },
        { label: '农业岗位承载', value: P(e.caps[agId] ?? 0, 0), note: '3300 ×（农地指数÷100）^0.35' },
        { label: '农业潜在产出', value: P(e.agPotential), note: '含（农地指数÷100）^0.20' }
      ]);
    case 'prod:railLevel':
      return make(key, '铁路等级', `${state.railLevel} / 5`, '级', '初始 0；每次“发展铁路”工具 +1 级，最高 5 级', '铁路提升基建、工业承载、市场整合（出口）与服务产出。', [
        { label: '铁路等级', value: `${state.railLevel} / 5` },
        { label: '等效基建加成', value: `+${state.railLevel * 5}`, note: '与基础设施合并进入基建系数' },
        { label: '工业承载加成', value: `+${P(state.railLevel * 2.5, 1)}%` },
        { label: '出口需求加成', value: `+${P(state.railLevel * 3, 1)}%` }
      ]);
    // 市场
    case 'market:food':
      return make(key, '粮食市场', `满足率 ${pct(e.foodAccess)}`, '', '需求 = 人口 × 0.20 ×（0.75 + 0.25 × 民生/100）；满足率 =（产出 + 库存）÷ 需求', '粮食需求随人口与生活水平上升；短缺会压低实际收入与稳定。', [
        { label: '人口', value: P(m.population, 0), note: '万人' },
        { label: '民生水平', value: P(m.living, 1), note: '改善系数 0.75 + 0.25 × 民生/100' },
        { label: '粮食需求', value: P(e.foodDemand) },
        { label: '实际产出', value: P(e.agOutput) },
        { label: '库存', value: P(ag.stock), note: `目标库存 ${e.stockTarget}` },
        { label: '粮价', value: P(ag.price, 2), note: '向 1 +（目标库存 − 库存）×1.2% + 0.22 ×（1 − 利用率）缓慢调整' }
      ]);
    case 'market:goods':
      return make(key, '工业品市场', `满足率 ${pct(e.goodsAccess)}`, '', '总需求 = 家庭消费 + 维护 + 投资 + 出口；满足率 =（产出 + 库存）÷ 需求', '工业品需求来自家庭消费、设备维护、投资与出口；短缺让投资打折落地。', [
        { label: '家庭消费', value: P(e.householdGoods), note: 'Σ 税后可支配收入 × 消费倾向 ÷ 工业品价格' },
        { label: '维护需求', value: P(e.maintenanceGoods) },
        { label: '投资需求', value: P(e.investmentGoods), note: '（私人投资 + 农业/工业投资 + 基建×55%）÷ 工业品价格' },
        { label: '出口需求', value: P(e.exports), note: '工业潜在产出 × 4.5% ×（1 + 出口加成）×（1 + 铁路×3%）' },
        { label: '总需求', value: P(e.goodsDemand) },
        { label: '实际产出', value: P(e.indOutput) },
        { label: '工业品价格', value: P(ind.price, 2) },
        { label: '投资落地率', value: pct(e.investmentRealization) }
      ]);
    case 'market:cpi':
      return make(key, '消费价格指数', P(e.cpi, 2), '基期=1', '0.52 × 粮价 + 0.33 × 工业品价格 + 0.15 × 服务价格（固定为 1）', '物价指数用于把名义人均收入折算为实际收入。', [
        { label: '粮价', value: P(ag.price, 2), note: '×52%' },
        { label: '工业品价格', value: P(ind.price, 2), note: '×33%' },
        { label: '服务价格', value: '1.00', note: '×15%' },
        { label: '物价指数', value: P(e.cpi, 2) }
      ]);
    // 财政
    case 'fin:taxRevenue':
      return make(key, '税收收入', P(e.taxRevenue), '百万元', 'Σ（所得税 + 财产与遗产税 + 奢侈税）', '税制、税率、人群税负倍率、行政征收能力与财产/奢侈税共同决定税收。', [
        { label: '综合税率', value: `${state.policies.tax}%`, note: content.getLaw('tax', state.laws.tax)?.name ?? '—' },
        { label: '征收效率', value: P(collectionRate(state, snapshot), 2), note: '将（0.70 + 行政÷220 + 行政拨款占比×0.025 + 税制/科技修正）限制在 0.45—1.25 倍，再乘征收乘数' },
        { label: '所得税', value: P(Object.values(e.taxPaid).reduce((a, b) => a + b, 0)) },
        { label: '财产与遗产税', value: P(e.wealthTaxRevenue), note: `年率 ${pct(rules.tax.wealthTax)}，按季预缴 1/4` },
        { label: '奢侈税', value: P(e.luxuryTaxRevenue), note: `税率 ${pct(rules.tax.luxuryRate)}，仅对奢侈品消费部分` },
        { label: '合计', value: P(e.taxRevenue) }
      ]);
    case 'fin:stateProfit':
      return make(key, '国营剩余上缴', P(e.stateProfit), '百万元', '农业净收入 × 国家分配份额 + 工业净收入 × 国家分配份额', '只有在国营或合作社等生产关系下，国家作为所有者获得剩余并进入国库。', [
        { label: '农业净收入 × 国家份额', value: P(e.netRevenueA * (e.distributionA.state ?? 0)), note: `${agRel.name}：${pct(e.distributionA.state ?? 0)}` },
        { label: '工业净收入 × 国家份额', value: P(e.netRevenueI * (e.distributionI.state ?? 0)), note: `${indRel.name}：${pct(e.distributionI.state ?? 0)}` },
        { label: '合计', value: P(e.stateProfit) }
      ]);
    case 'fin:expenses':
      return make(key, '财政支出', P(e.expenses), '百万元', '法定债务付息 + 各预算项支出；总预算 = 名义生产总值 × 税率 + 国营上缴，各项占总预算比例之和不足 100% 时留存国库', '总预算先付息，再按九类支出占总预算比例分配；各项占比合计超过 100% 时按比例压缩。', [
        { label: '法定总预算', value: P(e.totalBudget), note: `名义生产总值 × ${state.policies.tax}% + 国营上缴 ${P(e.stateProfit)}` },
        { label: '债务利息', value: P(e.spending.interest), note: '法定优先项：债务 × 1.5%/季' },
        { label: '行政与治理', value: P(e.spending.admin), note: `占总预算 ${state.policies.admin}%` },
        { label: '教育', value: P(e.spending.education), note: `占总预算 ${state.policies.education}%` },
        { label: '科研', value: P(e.spending.research), note: `占总预算 ${state.policies.research}%` },
        { label: '公共卫生', value: P(e.spending.health), note: `占总预算 ${state.policies.health}%` },
        { label: '社会福利', value: P(e.spending.welfare), note: `占总预算 ${state.policies.welfare}%` },
        { label: '基础设施', value: P(e.spending.infrastructure), note: `占总预算 ${state.policies.infrastructure}%` },
        { label: '农业投资', value: P(e.spending.agriInvestment), note: `占总预算 ${state.policies.agriInvestment}%` },
        { label: '工业投资', value: P(e.spending.industrialInvestment), note: `占总预算 ${state.policies.industrialInvestment}%` },
        { label: '公共秩序', value: P(e.spending.order), note: `占总预算 ${state.policies.order}%` },
        { label: '预算结余', value: P(e.unallocatedBudget), note: '未分配预算留存国库' },
        { label: '合计支出', value: P(e.expenses) }
      ]);
    case 'fin:treasuryNet':
      return make(key, '财政净额', P(e.treasuryNet), '百万元', '税收收入 + 国营上缴 − 财政支出', '正数增加国库；负数先耗尽国库再自动转为债务。', [
        { label: '税收收入', value: P(e.taxRevenue) },
        { label: '国营上缴', value: P(e.stateProfit) },
        { label: '财政支出', value: P(e.expenses) },
        { label: '财政净额', value: P(e.treasuryNet), note: `占名义生产总值 ${P(e.treasuryNet / Math.max(e.gdpNom, 1) * 100, 2)}%` }
      ]);
    case 'fin:debt':
      return make(key, '债务', P(state.debt), '百万元', '财政赤字自动转债务；国库超过 180 时以超额 25% 优先偿债；利息 = 债务 × 1.5%/季', '债务存量随赤字累积，超过名义生产总值 60% 开始拖累稳定，超过 250% 触发财政崩溃。', [
        { label: '债务余额', value: P(state.debt) },
        { label: '名义生产总值', value: P(e.gdpNom), note: `债务率 ${P(state.debt / Math.max(e.gdpNom, 1) * 100)}%` },
        { label: '季度利息', value: P(e.spending.interest) },
        { label: '本季净额', value: P(e.treasuryNet), note: state.treasury > 180 ? '国库超 180，优先偿债' : '暂不偿债' }
      ]);
    case 'fin:collection':
      return make(key, '税收征收效率', P(collectionRate(state, snapshot), 2), '倍率', '将（0.70 + 行政 ÷ 220 + 行政资金占名义生产总值 × 0.025 + 税制/科技修正）限制在 0.45—1.25 倍，再乘税制征收乘数', '征收效率直接乘在所得税与财产税上；行政能力、行政预算资金与制度决定漏损。', [
        { label: '基础征收率', value: '0.70' },
        { label: '行政加成', value: P(state.admin / 220, 3), note: `行政 ${P(state.admin, 1)}` },
        { label: '行政资金加成', value: P(e.adminFundingPct * 0.025, 3), note: `有效行政资金占名义生产总值 ${P(e.adminFundingPct, 2)}%` },
        { label: '税制修正', value: P(rules.tax.collectionMod, 3), note: content.getLaw('tax', state.laws.tax)?.name ?? '—' },
        { label: '科技征收修正', value: P(rules.tech.collection, 3) },
        { label: '最终效率', value: P(collectionRate(state, snapshot), 2) }
      ]);
    // 科技
    case 'tech:effA':
    case 'tech:effI': {
      const isAg = key === 'tech:effA';
      return make(key, isAg ? '农业投入产出率' : '工业投入产出率', `+${P((isAg ? rules.tech.effA : rules.tech.effI) * 100, 1)}%`, '', 'Σ 已研究科技与制度的对应修正（上限 75%）', '投入产出率直接乘在潜在产出上；同时降低维护需求。', [
        { label: '当前加成', value: pct(isAg ? rules.tech.effA : rules.tech.effI) },
        { label: '维护需求削减', value: pct(isAg ? rules.tech.maintA : rules.tech.maintI), note: '降低资本 × 10% × 工业品价格的维护成本' },
        { label: '科技点/季额外加成', value: P(rules.tech.tpRate, 2) }
      ]);
    }
    default:
      break;
  }

  // 政策滑杆与工具/改革通用解释
  if (key.startsWith('policy:')) {
    const policyKey = key.slice('policy:'.length);
    const def = content.getPolicy(policyKey);
    if (def) {
      const val = state.policies[policyKey] ?? def.defaultValue;
      const eMap: Record<string, ExplanationTerm[]> = {
        tax: [
          { label: '所得税税率', value: `${val}%`, note: '按人群倍率与征收效率乘算；同时决定总预算规模' },
          { label: '法定总预算', value: P(e.totalBudget), note: '名义生产总值 × 税率 + 国营上缴' },
          { label: '预计税收', value: P(e.taxRevenue), note: `当前征收效率 ${P(collectionRate(state, snapshot), 2)}` }
        ],
        admin: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.admin)} 百万元` },
          { label: '有效行政资金', value: `占名义生产总值 ${P(e.adminFundingPct, 2)}%`, note: `行政成本倍率 ×${P(rules.admin.costMult, 2)}` },
          { label: '联动', value: '征收效率、行政目标与稳定' }
        ],
        education: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.education)} 百万元` },
          { label: '联动', value: '教育存量增长、知识分子培养、科技点与行政目标', note: `教育制度倍率 ×${P(rules.education.growthMult, 2)}` },
          { label: '当前教育', value: P(state.education, 1) }
        ],
        research: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.research)} 百万元` },
          { label: '联动', value: '科技点每 1% 约 +0.10 基础点；提高农业与工业技术扩散', note: `科研制度倍率 ×${P(rules.research.tpMult, 2)}` }
        ],
        health: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.health)} 百万元` },
          { label: '联动', value: '提高健康质量、生活水平、支持率与稳定；超过 3% 预算后人口边际增长不再增加，更多转为生活与稳定收益' }
        ],
        welfare: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.welfare)} 百万元` },
          { label: '按人口转移', value: '每群体获得 福利支出 × 人口 ÷ 总人口' },
          { label: '稳定/支持效果', value: `福利制度倍率 ×${P(rules.welfare.mult, 2)}` }
        ],
        infrastructure: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.infrastructure)} 百万元` },
          { label: '联动', value: '提高基础设施存量与投资品需求，改善市场整合', note: `当前基建 ${P(state.infrastructure, 1)}，含铁路等效 +${state.railLevel * 5}` }
        ],
        agriInvestment: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.agriInvestment)} 百万元` },
          { label: '农业公共资本', value: P(e.publicA), note: '经投资落地率 × 农业资本转化率形成资本' },
          { label: '联动', value: '粮食供给、农业岗位承载与农地维护' }
        ],
        industrialInvestment: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.industrialInvestment)} 百万元` },
          { label: '工业公共资本', value: P(e.publicI), note: '经投资落地率 × 工业资本转化率形成资本' },
          { label: '联动', value: '工业产出、就业吸纳、出口供给' }
        ],
        order: [
          { label: '预算占比', value: `${val}%`, note: `支出 ${P(e.spending.order)} 百万元` },
          { label: '联动', value: '压低激进主义并提高稳定；占比超过 6% 后损伤支持率与合法性' }
        ]
      };
      return make(key, `政策 · ${def.title}`, `${val}${def.unit}`, `范围 ${def.min}—${def.max}${def.unit}`,
        policyKind(def) === 'tax' ? '税率决定法定总预算规模，实际征收受税制与效率影响。' : `占总预算 ${val}%，${def.help}`,
        `${def.linkage ?? def.help}。提交调整立即扣政治资本并立即生效；可锁定防误触。`, eMap[policyKey] ?? []);
    }
  }

  return make(key, key, '—', '', '实时由引擎状态与规则合成计算', '该数值来自内容包与当前状态，可在对应页面查看拆解。', []);
}