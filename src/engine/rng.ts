/** 与旧版事件抽选完全一致的线性同余发生器。 */
export const nextSeed = (seed: number): number => (seed * 1664525 + 1013904223) >>> 0;

export const pickWithSeed = <T>(items: T[], seed: number): { item: T; seed: number } | null => {
  if (!items.length) return null;
  const next = nextSeed(seed);
  return { item: items[next % items.length], seed: next };
};

const fnv1a = (text: string): number => {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

/**
 * 改革表决掷值：由存档 seed、回合、改革类型/组/目标共同决定，落在 [0, 1)。
 * 不推进事件 seed；同存档、同回合、同目标重试得到同一结果，避免读档刷概率。
 */
export const reformRoll = (
  seed: number,
  turn: number,
  kind: 'law' | 'relation',
  key: string,
  target: string
): number => nextSeed(fnv1a(`${seed}|${turn}|${kind}|${key}|${target}`)) / 4294967296;

/** 政策调整审议判定掷值：同样只读存档 seed，不推进事件 seed。 */
export const policyRoll = (seed: number, turn: number, key: string, target: number): number =>
  nextSeed(fnv1a(`${seed}|${turn}|policy|${key}|${target.toFixed(4)}`)) / 4294967296;