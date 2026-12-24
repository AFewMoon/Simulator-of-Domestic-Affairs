/** 与旧版事件抽选完全一致的线性同余发生器。 */
export const nextSeed = (seed: number): number => (seed * 1664525 + 1013904223) >>> 0;

export const pickWithSeed = <T>(items: T[], seed: number): { item: T; seed: number } | null => {
  if (!items.length) return null;
  const next = nextSeed(seed);
  return { item: items[next % items.length], seed: next };
};