export type ModifierKey =
  | 'elections.popWeight'
  | 'elections.wealthWeight'
  | 'elections.orgWeight'
  | 'elections.groupMult'
  | 'elections.incomeTopTwoOnly'
  | 'elections.incomeTopTwoCap'
  | 'regime.legitimacyMult'
  | 'regime.reformCostMult'
  | 'regime.reformDurationMod'
  | 'regime.toolCostMult'
  | 'regime.stabilityBonus'
  | 'regime.repression'
  | 'regime.eliteVeto'
  | 'regime.consensus'
  | 'regime.coupRisk'
  | 'regime.eliteMajorityFloor'
  | 'labor.wageMod'
  | 'labor.orgGrowth'
  | 'labor.approvalPenalty'
  | 'labor.migrationBoost'
  | 'tax.groupMult'
  | 'tax.collectionMod'
  | 'tax.collectionMul'
  | 'tax.wealthTax'
  | 'tax.luxuryRate'
  | 'trade.exportBoost'
  | 'education.growthMult'
  | 'education.tpMult'
  | 'research.techGainA'
  | 'research.techGainI'
  | 'research.tpMult'
  | 'research.tpFlat'
  | 'admin.growth'
  | 'admin.costMult'
  | 'admin.stabilityBonus'
  | 'welfare.mult'
  | 'welfare.stabilityBonus'
  | 'expression.orgGrowthMod'
  | 'expression.radicalMod'
  | 'expression.stabilityBonus'
  | 'tech.effA'
  | 'tech.effI'
  | 'tech.maintA'
  | 'tech.maintI'
  | 'tech.tpRate'
  | 'tech.collection';

export interface ModifierKeyMeta {
  label: string;
  group?: boolean;
  sector?: boolean;
}

export const MODIFIER_KEYS: Record<ModifierKey, ModifierKeyMeta> = {
  'elections.popWeight': { label: '人口权重' },
  'elections.wealthWeight': { label: '财富权重' },
  'elections.orgWeight': { label: '组织权重' },
  'elections.groupMult': { label: '人群选举倍率', group: true },
  'elections.incomeTopTwoOnly': { label: '仅经济收入前二分配权重' },
  'elections.incomeTopTwoCap': { label: '非前二群体权力份额上限（%）' },
  'regime.legitimacyMult': { label: '合法性反馈倍率' },
  'regime.reformCostMult': { label: '改革成本倍率' },
  'regime.reformDurationMod': { label: '改革时长修正（季）' },
  'regime.toolCostMult': { label: '工具成本倍率' },
  'regime.stabilityBonus': { label: '政体稳定加成' },
  'regime.repression': { label: '压制能力' },
  'regime.eliteVeto': { label: '精英否决强度' },
  'regime.consensus': { label: '共识门槛' },
  'regime.coupRisk': { label: '政变风险' },
  'regime.eliteMajorityFloor': { label: '地主与资本家权力下限（%）' },
  'labor.wageMod': { label: '工资份额修正' },
  'labor.orgGrowth': { label: '组织成长修正' },
  'labor.approvalPenalty': { label: '劳动者支持惩罚' },
  'labor.migrationBoost': { label: '就业迁移促进' },
  'tax.groupMult': { label: '人群税负倍率', group: true },
  'tax.collectionMod': { label: '征收效率修正' },
  'tax.collectionMul': { label: '征收效率乘数' },
  'tax.wealthTax': { label: '财富存量税率' },
  'tax.luxuryRate': { label: '奢侈税税率' },
  'trade.exportBoost': { label: '出口需求加成' },
  'education.growthMult': { label: '教育成长倍率' },
  'education.tpMult': { label: '教育科技点倍率' },
  'research.techGainA': { label: '农业技术增长倍率' },
  'research.techGainI': { label: '工业技术增长倍率' },
  'research.tpMult': { label: '科技点倍率' },
  'research.tpFlat': { label: '科技点固定加成' },
  'admin.growth': { label: '行政成长倍率' },
  'admin.costMult': { label: '行政成本倍率' },
  'admin.stabilityBonus': { label: '稳定加成' },
  'welfare.mult': { label: '福利支出效果' },
  'welfare.stabilityBonus': { label: '稳定加成' },
  'expression.orgGrowthMod': { label: '组织成长修正' },
  'expression.radicalMod': { label: '激进度修正' },
  'expression.stabilityBonus': { label: '稳定加成' },
  'tech.effA': { label: '农业投入产出率' },
  'tech.effI': { label: '工业投入产出率' },
  'tech.maintA': { label: '农业维护削减' },
  'tech.maintI': { label: '工业维护削减' },
  'tech.tpRate': { label: '科技点/季' },
  'tech.collection': { label: '征收效率' }
};

export const isModifierKey = (key: string): key is ModifierKey => Object.prototype.hasOwnProperty.call(MODIFIER_KEYS, key);