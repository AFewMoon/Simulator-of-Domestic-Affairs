import type { ContentPack, ContentRegistry } from './schema';
import { buildContentRegistry } from './registry';
import { BASE_PACK } from './packs/base/index';

export const DEFAULT_PACKS: ContentPack[] = [BASE_PACK];

export const createBaseRegistry = (): ContentRegistry => buildContentRegistry(DEFAULT_PACKS);