import type { ContentRegistry } from '../content/schema';
import type { GameState } from '../engine/types';
import {
  SAVE_KEY_V3,
  SAVE_KEY_V4,
  SAVE_KEY_V5,
  SAVE_KEY_V7,
  SAVE_KEY_V6,
  buildEnvelope,
  createMemoryStorage,
  isLegacyV3Save,
  isLegacyV4Envelope,
  isLegacyV5Envelope,
  isLegacyV6Envelope,
  isSaveEnvelope,
  type StorageLike
} from './saveSchema';
import { migrateV3ToV6, migrateV4ToV6, migrateV5ToV6, migrateV6ToV7 } from './migrations';
import { reconcileState } from './reconcile';

export interface LoadResult {
  state: GameState;
  migratedFrom?: 'v3' | 'v4' | 'v5' | 'v6';
  warnings: string[];
}

export interface SaveRepository {
  load(): LoadResult | null;
  save(state: GameState): void;
  clear(): void;
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function contentRef(content: ContentRegistry): { id: string; version: string } {
  const first = content.packRefs[0];
  return first ? { id: first.id, version: first.version } : { id: 'unknown', version: '0.0.0' };
}

/**
 * 读档顺序：v7 信封 → v6 信封 → v5 → v4 → 旧版 v3 键，逐级迁移到 v7 并写回，不删除旧键。
 * 损坏或结构不合法的存档返回 null，由调用方新建局面。
 */
export function createSaveRepository(storage: StorageLike, content: ContentRegistry): SaveRepository {
  const writeV7 = (state: GameState): void => {
    storage.setItem(SAVE_KEY_V7, JSON.stringify(buildEnvelope(state, contentRef(content))));
  };

  return {
    load(): LoadResult | null {
      const v7 = parseJson(storage.getItem(SAVE_KEY_V7));
      if (isSaveEnvelope(v7)) {
        const state = JSON.parse(JSON.stringify(v7.state)) as GameState;
        const warnings = reconcileState(state, content);
        return { state, warnings };
      }

      const v6 = parseJson(storage.getItem(SAVE_KEY_V6));
      if (isLegacyV6Envelope(v6)) {
        const migrated = migrateV6ToV7(v6.state, content);
        const warnings = reconcileState(migrated, content);
        try { writeV7(migrated); } catch { /* 存储不可写时仍可继续使用内存中的迁移结果 */ }
        return { state: migrated, migratedFrom: 'v6', warnings };
      }

      const v5 = parseJson(storage.getItem(SAVE_KEY_V5));
      if (isLegacyV5Envelope(v5)) {
        const migrated = migrateV5ToV6(v5.state, content);
        const warnings = reconcileState(migrated, content);
        try { writeV7(migrated); } catch { /* 存储不可写时仍可继续使用内存中的迁移结果 */ }
        return { state: migrated, migratedFrom: 'v5', warnings };
      }

      const v4 = parseJson(storage.getItem(SAVE_KEY_V4));
      if (isLegacyV4Envelope(v4)) {
        const migrated = migrateV4ToV6(v4.state, content);
        const warnings = reconcileState(migrated, content);
        try { writeV7(migrated); } catch { /* 存储不可写时仍可继续使用内存中的迁移结果 */ }
        return { state: migrated, migratedFrom: 'v4', warnings };
      }

      const v3 = parseJson(storage.getItem(SAVE_KEY_V3));
      if (isLegacyV3Save(v3)) {
        const migrated = migrateV3ToV6(v3, content);
        const warnings = reconcileState(migrated, content);
        try { writeV7(migrated); } catch { /* 存储不可写时仍可继续使用内存中的迁移结果 */ }
        return { state: migrated, migratedFrom: 'v3', warnings };
      }
      return null;
    },
    save(state: GameState): void {
      writeV7(state);
    },
    clear(): void {
      storage.removeItem(SAVE_KEY_V7);
    }
  };
}

export function createBrowserStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* 隐私模式等场景下回退到内存 */ }
  return null;
}

export { createMemoryStorage, SAVE_KEY_V7, SAVE_KEY_V6, SAVE_KEY_V5, SAVE_KEY_V4, SAVE_KEY_V3, isSaveEnvelope, isLegacyV6Envelope, isLegacyV5Envelope, isLegacyV4Envelope, isLegacyV3Save } from './saveSchema';
export { migrateV3ToV5, migrateV4ToV5, migrateV5ToV6, migrateV6ToV7, migrateV3ToV6, migrateV4ToV6, migrateV3ToV4 } from './migrations';
export { reconcileState } from './reconcile';
export type { StorageLike } from './saveSchema';