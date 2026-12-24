export const clamp = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));

export const fmt = (n: number, d = 1): string =>
  Number.isFinite(n)
    ? n.toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d })
    : '—';

/** 去掉无意义尾零，用于结构化效果描述（如 −15、+1.5、+0.5）。 */
export const fmtCompactNumber = (n: number): string => {
  if (!Number.isFinite(n)) return '—';
  return String(Number(n.toFixed(2)));
};

export const signedNumber = (n: number): string => `${n >= 0 ? '+' : '−'}${fmtCompactNumber(Math.abs(n))}`;