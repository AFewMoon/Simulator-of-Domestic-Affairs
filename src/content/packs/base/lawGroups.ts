import type { LawGroupDef } from '../../schema';
import { POLITY } from './laws/suffrage';
import { LABOR } from './laws/labor';
import { TAX } from './laws/tax';
import { EDUCATION } from './laws/education';
import { RESEARCH } from './laws/research';
import { ADMIN } from './laws/admin';
import { WELFARE } from './laws/welfare';
import { EXPRESSION } from './laws/expression';

export const LAW_GROUPS: LawGroupDef[] = [
  POLITY, LABOR, TAX, EDUCATION, RESEARCH, ADMIN, WELFARE, EXPRESSION
];