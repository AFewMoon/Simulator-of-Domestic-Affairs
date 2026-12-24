import type { ContentRegistry } from '../content/schema';
import type { GameState, WorldSnapshot } from '../engine/types';

/** 视图与弹窗共享的只读上下文：状态 + 当前读模型 + 内容注册表 + 轻量界面状态。 */
export interface ViewContext {
  state: GameState;
  snapshot: WorldSnapshot;
  content: ContentRegistry;
  ui?: { logFilter?: string; toolTargets?: Record<string, string> };
}