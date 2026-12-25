import type { GameState } from '../engine/types';

export const SAVE_FORMAT = 'production-order-save' as const;
export const SAVE_SCHEMA_VERSION = 7 as const;
export const SAVE_KEY_V7 = 'production-order-save-v7';
export const SAVE_KEY_V6 = 'production-order-save-v6';
export const SAVE_KEY_V5 = 'production-order-save-v5';
export const SAVE_KEY_V4 = 'production-order-save-v4';
export const SAVE_KEY_V3 = 'production-order-save-v3';

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  savedAt: string;
  content: { id: string; version: string };
  state: GameState;
}

export interface LegacyV6Envelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: 6;
  savedAt?: string;
  content?: { id: string; version: string };
  state: Record<string, unknown>;
}

export interface LegacyV5Envelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: 5;
  savedAt?: string;
  content?: { id: string; version: string };
  state: Record<string, unknown>;
}

export interface LegacyV4Envelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: 4;
  savedAt?: string;
  content?: { id: string; version: string };
  state: Record<string, unknown>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => { store.set(key, value); },
    removeItem: (key) => { store.delete(key); }
  };
}

export function buildEnvelope(state: GameState, contentRef: { id: string; version: string }, savedAt = new Date()): SaveEnvelope {
  return {
    format: SAVE_FORMAT,
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: savedAt.toISOString(),
    content: contentRef,
    state
  };
}

export function isSaveEnvelope(raw: unknown): raw is SaveEnvelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === SAVE_FORMAT && obj.schemaVersion === SAVE_SCHEMA_VERSION && Boolean(obj.state) && typeof obj.state === 'object' && (obj.state as Record<string, unknown>).schemaVersion === SAVE_SCHEMA_VERSION;
}

/** v6 存档信封：结构同 v7，但 schemaVersion 为 6，仍使用旧的 GDP 比例政策口径。 */
export function isLegacyV6Envelope(raw: unknown): raw is LegacyV6Envelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === SAVE_FORMAT && obj.schemaVersion === 6 && Boolean(obj.state) && typeof obj.state === 'object';
}

/** v5 存档信封：结构同 v6，但 schemaVersion 为 5。 */
export function isLegacyV5Envelope(raw: unknown): raw is LegacyV5Envelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === SAVE_FORMAT && obj.schemaVersion === 5 && Boolean(obj.state) && typeof obj.state === 'object';
}

/** v4 存档信封：结构同 v6，但 schemaVersion 为 4。 */
export function isLegacyV4Envelope(raw: unknown): raw is LegacyV4Envelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return obj.format === SAVE_FORMAT && obj.schemaVersion === 4 && Boolean(obj.state) && typeof obj.state === 'object';
}

/** 判断旧版 v3 存档：旧版以 `version: 3` 标识，并带有内联 metrics。 */
export function isLegacyV3Save(raw: unknown): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 3) return false;
  return Boolean(obj.metrics) && Array.isArray(obj.techs);
}