import type { InitialConfig } from '../../schema';

/** v5 基准：1850 年，人口 6,480 万（万人），货币单位百万元，人均元/年。 */
export const INITIAL: InitialConfig = {
  turn: 0,
  maxTurns: 320,
  year: 1850,
  quarter: 1,
  seed: 20261224,
  treasury: 180,
  debt: 0,
  politicalCapital: 45,
  stability: 62,
  legitimacy: 58,
  education: 28,
  infrastructure: 30,
  admin: 38,
  landAnnuity: 0,
  techPoints: 16,
  agLand: 100,
  railLevel: 0
};