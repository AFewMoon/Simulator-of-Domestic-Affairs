import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseRegistry } from '../../src/content/index';
import { createInitialState, resolveRules, techPointGain } from '../../src/engine/index';
import { ALL_TECHS, runScenario } from '../helpers/goldenScenarios';

const TIER8_NAMES = ['绿色革命', '自动化与电子控制', '信息与计算科学'];

const LOW = { tax: 18, admin: 24, education: 0, research: 0, health: 2, welfare: 8, infrastructure: 8, agriInvestment: 4, industrialInvestment: 5, order: 2 };
const DEFAULT = { tax: 18, admin: 24, education: 8, research: 2, health: 2, welfare: 8, infrastructure: 8, agriInvestment: 4, industrialInvestment: 5, order: 2 };
const MID = { tax: 22, admin: 13, education: 18, research: 6, health: 2, welfare: 8, infrastructure: 8, agriInvestment: 3, industrialInvestment: 17, order: 1 };
const HIGH = { tax: 32, admin: 10, education: 30, research: 20, health: 2, welfare: 2, infrastructure: 3, agriInvestment: 2, industrialInvestment: 7, order: 2 };

function researchCount(policies: Record<string, number>): { count: number; log: string[] } {
  const result = runScenario({ policies, reforms: [], techs: ALL_TECHS, turns: 320 }) as { techs: string[]; log: string[] };
  return { count: result.techs.length, log: result.log };
}

test('v2.7 tech pacing: slower accumulation, mid-game spread and no early tier-8 nodes', () => {
  const content = createBaseRegistry();
  const state = createInitialState(content);
  const baseRules = resolveRules(state, content);
  const initialGain = techPointGain(state, baseRules);
  assert.ok(initialGain > 1.5 && initialGain < 2.4, `初始科技点产出 ${initialGain.toFixed(2)} 应落在 1.5—2.4`);

  const funded = createInitialState(content);
  Object.assign(funded.policies, { education: 30, research: 20 });
  funded.policyTargets = { ...funded.policies };
  const fundedGain = techPointGain(funded, resolveRules(funded, content));
  assert.ok(fundedGain > initialGain * 1.6, '高教育/科研预算应明显提高科技点产出');

  const low = researchCount(LOW);
  const def = researchCount(DEFAULT);
  const mid = researchCount(MID);
  const high = researchCount(HIGH);

  assert.ok(low.count >= 8 && low.count <= 12, `低投入 80 年应完成 8—12 项，实得 ${low.count}`);
  assert.ok(def.count >= 10 && def.count <= 14, `默认预算 80 年应完成 10—14 项，实得 ${def.count}`);
  assert.ok(mid.count >= 13 && mid.count <= 17, `常规发展 80 年应完成 13—17 项，实得 ${mid.count}`);
  assert.ok(high.count >= 16 && high.count <= 20, `极端偏重教育科研 80 年应完成 16—20 项，实得 ${high.count}`);
  assert.ok(high.count < 24, '任何单一路径都不应在 80 年内轻松点满科技树');
  assert.ok(mid.count >= def.count && def.count >= low.count, '教育/科研与工业投资提升应带来更多科技完成数');

  for (const run of [low, def, mid, high]) {
    const earlyTier8 = run.log.filter((line) => {
      const m = line.match(/^t(\d+) 科技《(.+)》$/);
      return !!m && Number(m[1]) < 200 && TIER8_NAMES.includes(m[2]);
    });
    assert.deepEqual(earlyTier8, [], '第 8 层科技不应在任期前半段（200 季前）出现');
  }
});