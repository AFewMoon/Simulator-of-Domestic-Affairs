import type { ContentRegistry } from '../content/schema';
import type { GameState, WorldSnapshot } from '../engine/types';
import type { SaveRepository } from '../persistence';
import type { ViewContext } from './context';
import { createInitialState, selectSnapshot } from '../engine';
import type { ModalState } from './modals/registry';

export interface UiState {
  tab: string;
  modal: ModalState | null;
  logFilter: string;
  toolTargets: Record<string, string>;
}

export interface AppState {
  state: GameState;
  snapshot: WorldSnapshot;
  ui: UiState;
}

export interface AppStore {
  get(): AppState;
  getContext(): ViewContext;
  subscribe(listener: (app: AppState) => void): () => void;
  setUi(patch: Partial<UiState>): void;
  /** 重算读模型、通知订阅者；persist=true 时写入存档。 */
  refresh(opts?: { persist?: boolean }): void;
  replaceState(next: GameState, opts?: { persist?: boolean }): void;
  /** 启动时旧档迁移/内容对齐产生的警告。 */
  readonly initialWarnings: string[];
}

export interface StoreOptions {
  content: ContentRegistry;
  repository: SaveRepository;
  initial?: GameState;
}

/**
 * 会话存储：
 * - 持久状态只在 GameState；读模型快照由 selectSnapshot 派生，不写入存档；
 * - 标签页与弹窗属于 ui 状态；
 * - 存档由明确的 refresh({ persist: true }) 或 replaceState 触发，不随每次视图渲染写入。
 */
export function createStore(options: StoreOptions): AppStore {
  const { content, repository } = options;
  let initialWarnings: string[] = [];
  let state: GameState;
  if (options.initial) {
    state = options.initial;
  } else {
    const loaded = repository.load();
    if (loaded) {
      state = loaded.state;
      initialWarnings = loaded.warnings;
    } else {
      state = createInitialState(content);
    }
  }
  let snapshot: WorldSnapshot = selectSnapshot(state, content);
  let ui: UiState = {
    tab: 'overview',
    modal: state.pendingReport && !state.gameOver ? { type: 'report' } : null,
    logFilter: 'all',
    toolTargets: { agitate: 'workers' }
  };
  const listeners = new Set<(app: AppState) => void>();
  const current = (): AppState => ({ state, snapshot, ui });
  const notify = (): void => { listeners.forEach((listener) => listener(current())); };

  return {
    get: current,
    getContext: () => ({ state, snapshot, content, ui: { logFilter: ui.logFilter, toolTargets: ui.toolTargets } }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setUi(patch) {
      ui = { ...ui, ...patch };
      notify();
    },
    refresh(opts = {}) {
      snapshot = selectSnapshot(state, content);
      if (opts.persist) repository.save(state);
      notify();
    },
    replaceState(next, opts = {}) {
      state = next;
      snapshot = selectSnapshot(state, content);
      if (opts.persist) repository.save(state);
      notify();
    },
    initialWarnings
  };
}