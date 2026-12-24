import type { ToolDef } from '../../schema';

export const TOOLS: ToolDef[] = [
  {
    id: 'luxuryTax', name: '征收奢侈税', desc: '对奢侈品消费加征 3% 临时税，补充国库但压低奢侈消费与精英支持。',
    icon: 'coin', category: 'fiscal', costPolitical: 12, costTreasury: 2, duration: 4, cooldown: 4,
    onActivate: [], modifiers: [{ key: 'tax.luxuryRate', op: 'add', value: 0.03 }]
  },
  {
    id: 'agitate', name: '鼓动某个群体', desc: '动员指定群体：支持 +9、组织 +5、激进 −4，持续 4 季。',
    icon: 'speech', category: 'political', costPolitical: 10, costTreasury: 1, duration: 4, cooldown: 3,
    targetKind: 'group',
    onActivate: [
      { kind: 'groupTarget', field: 'approval', delta: 9 },
      { kind: 'groupTarget', field: 'organization', delta: 5 },
      { kind: 'groupTarget', field: 'radicalism', delta: -4 }
    ],
    modifiers: [{ key: 'regime.stabilityBonus', op: 'add', value: 0.5 }]
  },
  {
    id: 'exportPromo', name: '促进出口', desc: '开拓海外市场：出口需求 +80%，持续 6 季；国内供给会被分流。',
    icon: 'chart', category: 'trade', costPolitical: 12, costTreasury: 6, duration: 6, cooldown: 6,
    onActivate: [], modifiers: [{ key: 'trade.exportBoost', op: 'add', value: 0.8 }]
  },
  {
    id: 'factoryJobs', name: '鼓励工厂就业', desc: '职业介绍与迁移补贴：加速农业劳动力向工厂转移，持续 6 季。',
    icon: 'gear', category: 'labor', costPolitical: 10, costTreasury: 4, duration: 6, cooldown: 6,
    onActivate: [], modifiers: [{ key: 'labor.migrationBoost', op: 'add', value: 1.0 }]
  },
  {
    id: 'reclaim', name: '开垦荒地', desc: '兴修垦务：农地指数永久 +4，提升农业潜力与承载；边际递减，需行政 35。',
    icon: 'wheat', category: 'agriculture', costPolitical: 8, costTreasury: 10, duration: 2, cooldown: 8,
    requirements: { admin: 35 },
    onActivate: [{ kind: 'agLand', delta: 4 }], modifiers: []
  },
  {
    id: 'railway', name: '发展铁路', desc: '修筑干线铁路：铁路等级永久 +1（最高 5 级），提升基建、市场整合与出口；需行政 40。',
    icon: 'landmark', category: 'infrastructure', costPolitical: 16, costTreasury: 25, duration: 2, cooldown: 10,
    requirements: { admin: 40 },
    onActivate: [{ kind: 'railLevel', delta: 1 }],
    modifiers: []
  }
];