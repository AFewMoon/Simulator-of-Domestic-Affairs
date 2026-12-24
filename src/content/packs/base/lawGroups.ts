import type { LawGroupDef } from '../../schema';
import { POLITY } from './laws/suffrage';
import { ELECTION } from './laws/election';
import { LABOR } from './laws/labor';
import { TAX } from './laws/tax';
import { EDUCATION } from './laws/education';
import { RESEARCH } from './laws/research';
import { ADMIN } from './laws/admin';
import { WELFARE } from './laws/welfare';
import { EXPRESSION } from './laws/expression';

export const LAW_GROUPS: LawGroupDef[] = [
  // ELECTION 必须在 POLITY 之后：选举法的权重修正要覆盖政体的默认权重；无选举按经济收入前二分配权重。
  POLITY, ELECTION, LABOR, TAX, EDUCATION, RESEARCH, ADMIN, WELFARE, EXPRESSION
];