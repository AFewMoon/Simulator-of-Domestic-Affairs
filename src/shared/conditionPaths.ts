/** 条件路径白名单：只允许读取这些状态字段或派生指标。 */
const METRIC_FIELDS = [
  'gdp', 'gdpNom', 'gdpGrowth', 'living', 'pfAvg', 'pfa', 'pfi', 'gini', 'population',
  'foodAccess', 'goodsAccess', 'foodSupply', 'foodDemand', 'goodsSupply', 'goodsDemand',
  'stability', 'legitimacy', 'treasury', 'debt', 'exports'
];

const METRIC_PATTERN = new RegExp(`^metrics\\.(${METRIC_FIELDS.join('|')})$`);
const SIMPLE_PATHS = new Set([
  'turn', 'year', 'quarter', 'techCount', 'techs.length', 'treasury', 'debt', 'stability',
  'legitimacy', 'education', 'infrastructure', 'admin', 'politicalCapital', 'landAnnuity',
  'techPoints', 'agLand', 'railLevel'
]);

export const isStructuralConditionPath = (path: string): boolean => {
  if (SIMPLE_PATHS.has(path)) return true;
  if (path === 'techs.length') return true;
  if (METRIC_PATTERN.test(path)) return true;
  if (/^policies\.[A-Za-z0-9_]+$/.test(path)) return true;
  if (/^laws\.[A-Za-z0-9_]+$/.test(path)) return true;
  if (/^groups\.[A-Za-z0-9_]+\.(pop|wealth|approval|radicalism|organization|realIncome|baselineReal)$/.test(path)) return true;
  if (/^sectors\.[A-Za-z0-9_]+\.(relation|tech|capital|price|stock)$/.test(path)) return true;
  return false;
};

export const CONDITION_PATH_PATTERNS = [
  'turn / year / quarter / techCount / techs.length / agLand / railLevel',
  'policies.<policyKey>',
  'laws.<lawGroupId>',
  'groups.<groupId>.<pop|wealth|approval|radicalism|organization|realIncome|baselineReal>',
  'sectors.<sectorId>.<relation|tech|capital|price|stock>',
  `metrics.<${METRIC_FIELDS.join('|')}>`
];