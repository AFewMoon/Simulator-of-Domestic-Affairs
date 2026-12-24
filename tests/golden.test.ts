import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CASES, runInitial, runScenario } from './helpers/goldenScenarios';

const here = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(join(here, 'fixtures', 'golden-v5.json'), 'utf8')) as Record<string, unknown>;

interface Diff { path: string; expected: unknown; actual: unknown }

function compare(expected: unknown, actual: unknown, path: string, diffs: Diff[], toleranceScale = 1e-6): void {
  if (typeof expected === 'number' && typeof actual === 'number') {
    const tolerance = toleranceScale * Math.max(1, Math.abs(expected));
    if (Math.abs(expected - actual) > tolerance) diffs.push({ path, expected, actual });
    return;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) { diffs.push({ path, expected: `array(${expected.length})`, actual }); return; }
    if (expected.length !== actual.length) diffs.push({ path: `${path}.length`, expected: expected.length, actual: actual.length });
    const n = Math.min(expected.length, actual.length);
    for (let i = 0; i < n; i++) compare(expected[i], actual[i], `${path}[${i}]`, diffs, toleranceScale);
    return;
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') { diffs.push({ path, expected: 'object', actual }); return; }
    const exp = expected as Record<string, unknown>;
    const act = actual as Record<string, unknown>;
    for (const key of Object.keys(exp)) {
      if (!(key in act)) { diffs.push({ path: `${path}.${key}`, expected: exp[key], actual: '<missing>' }); continue; }
      compare(exp[key], act[key], `${path}.${key}`, diffs, toleranceScale);
    }
    return;
  }
  if (expected !== actual) diffs.push({ path, expected, actual });
}

function diffScenario(name: string, actual: Record<string, unknown>): Diff[] {
  const diffs: Diff[] = [];
  compare(golden[name], actual, name, diffs, name === 'initial' ? 1e-4 : 1e-6);
  return diffs;
}

test('initial state matches golden baseline', () => {
  const diffs = diffScenario('initial', runInitial());
  assert.equal(diffs.length, 0, diffs.slice(0, 8).map((d) => `${d.path}: expected ${JSON.stringify(d.expected)} actual ${JSON.stringify(d.actual)}`).join('\n'));
});

for (const name of ['noAction', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']) {
  test(`scenario ${name} matches golden baseline`, () => {
    const diffs = diffScenario(name, runScenario(CASES[name]));
    assert.equal(diffs.length, 0, diffs.slice(0, 8).map((d) => `${d.path}: expected ${JSON.stringify(d.expected)} actual ${JSON.stringify(d.actual)}`).join('\n'));
  });
}

const earlyCfg = { ...CASES.A, reforms: CASES.A.reforms!.slice(0, 10) };
for (const at of [12, 24, 40, 60, 76, 80, 160, 240]) {
  test(`scenario early${at} matches golden baseline`, () => {
    const diffs = diffScenario(`early${at}`, runScenario({ ...earlyCfg, settleAt: at }));
    assert.equal(diffs.length, 0, diffs.slice(0, 8).map((d) => `${d.path}: expected ${JSON.stringify(d.expected)} actual ${JSON.stringify(d.actual)}`).join('\n'));
  });
}