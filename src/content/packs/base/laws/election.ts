import type { GroupId } from '../../../../shared/types';
import type { LawGroupDef, LawDef } from '../../../schema';
import type { Modifier } from '../../../../shared/dsl';
import { P } from '../prefs';

const weights = (pop: number, wealth: number, org: number): Modifier[] => [
  { key: 'elections.popWeight', op: 'set', value: pop },
  { key: 'elections.wealthWeight', op: 'set', value: wealth },
  { key: 'elections.orgWeight', op: 'set', value: org }
];

const groupMult = (mult: Partial<Record<GroupId, number>>): Modifier[] =>
  (Object.entries(mult) as Array<[GroupId, number]>).map(([group, value]) => ({
    key: 'elections.groupMult', op: 'mul', value, group
  }));

const law = (
  id: string, name: string, stage: number, desc: string, effect: string,
  prefs: LawDef['prefs'], modifiers: Modifier[], extra: Partial<LawDef> = {}
): LawDef => ({ id, name, stage, desc, effect, prefs, modifiers, ...extra });

export const ELECTION: LawGroupDef = {
  id: 'election',
  name: '选举制度',
  desc: '谁有资格进入代表与决策结构：以地产、资产、人口或组织分配政治权力，直接改变七类人群的权力份额与改革支持。',
  icon: 'ballot',
  defaultOption: 'none',
  options: [
    law('none', '无选举（世袭任命）', 1,
      '不设选举，政治权力沿用当前政体内置的人口、财富与组织权重，但只在经济收入贡献前二的人群中分配；其余群体各自权力份额至多 5%，由既有秩序中的实力集团掌握话语权。',
      '经济收入前二分配权重 · 其余群体各自份额≤5% · 不设选举 · 默认制度',
      P(0, 0, 0, 0, 0, 0, 0),
      [
        { key: 'elections.incomeTopTwoOnly', op: 'set', value: 1 },
        { key: 'elections.incomeTopTwoCap', op: 'set', value: 5 }
      ]),
    law('landed', '地产选举制', 2,
      '以田产多寡分配选举权：占有大片土地者拥有多数票权，自耕农凭小块田产获得次级代表名额，无地雇农与城市工人被排除。',
      '地主选举倍率 ×4.5、自耕农 ×1.35 · 权重偏财富 ×1.3 · 土地所有者与自耕农占优、雇农与工人被压低',
      P(-20, 16, 30, -18, -5, -12, -4),
      [
        ...weights(0.15, 1.3, 0.4),
        ...groupMult({ landlords: 4.5, peasants: 1.35, farmLaborers: 0.5, workers: 0.55, pettyBourgeois: 0.7, intellectuals: 0.7, capitalists: 0.75 })
      ],
      { requirements: { admin: 26 } }),
    law('wealth', '资产选举制', 3,
      '以资产与纳税额分配选举权：资本所有者与殷实商户拥有主要票权，小市民次之，无资产劳动者被排除在选举之外。',
      '资本家选举倍率 ×4.5、小市民 ×1.8 · 权重偏财富 ×1.5 · 资产所有者与小市民占优、无资产劳动者被压低',
      P(-22, -8, -4, -16, 16, 4, 30),
      [
        ...weights(0.2, 1.5, 0.45),
        ...groupMult({ capitalists: 4.5, pettyBourgeois: 1.8, intellectuals: 1.1, landlords: 0.65, peasants: 0.8, workers: 0.55, farmLaborers: 0.5 })
      ],
      { requirements: { admin: 32, education: 24 } }),
    law('universal', '普选制', 4,
      '成年公民不论田产与资产，一人一票选举代表；人口众多的雇农、自耕农与工人群体获得更大话语权，地主与资本家份额下降。',
      '人口权重 1.0 · 财富权重 0.08、组织权重 0.25 · 雇农、自耕农与工人获益',
      P(26, 20, -28, 24, 8, 12, -32),
      weights(1.0, 0.08, 0.25),
      { requirements: { admin: 36, education: 35 } }),
    law('democraticCentralism', '民主集中制', 5,
      '由组织推荐与层级协商产生代表，集体决策、下级服从上级；组织度较高的工人与雇农在代表结构中权重最高。',
      '工人选举倍率 ×2.6、雇农 ×1.45 · 权重偏组织 ×1.6 · 组织化劳动者占优、资本家被压低',
      P(30, 4, -36, 32, -8, -4, -40),
      [
        ...weights(0.55, 0.06, 1.6),
        ...groupMult({ workers: 2.6, farmLaborers: 1.45, peasants: 1.0, pettyBourgeois: 0.85, intellectuals: 0.95, landlords: 0.55, capitalists: 0.5 })
      ],
      { requirements: { admin: 42, education: 38 } })
  ]
};