import type { ViewContext } from '../context';
import { relationModal } from './relation';
import { lawModal } from './law';
import { helpModal } from './help';
import { settleModal } from './settle';
import { endingModal } from './ending';
import { explainModal } from './explain';
import { reportModal } from './report';
import { groupModal } from './group';

export type ModalState =
  | { type: 'relation'; sector: string }
  | { type: 'law'; groupId: string }
  | { type: 'help' }
  | { type: 'settle' }
  | { type: 'ending' }
  | { type: 'report'; reportId?: string }
  | { type: 'group'; groupId: string }
  | { type: 'explain'; key: string; back?: ModalState | null };

export interface ModalRender {
  html: string;
  cls: string;
}

export function renderModal(modal: ModalState | null, ctx: ViewContext): ModalRender | null {
  if (!modal) return null;
  switch (modal.type) {
    case 'relation':
      return { html: relationModal(ctx, modal.sector), cls: '' };
    case 'law':
      return { html: lawModal(ctx, modal.groupId), cls: 'modal-law' };
    case 'help':
      return { html: helpModal(ctx), cls: '' };
    case 'settle':
      return { html: settleModal(ctx), cls: '' };
    case 'ending':
      return { html: endingModal(ctx), cls: '' };
    case 'report':
      return { html: reportModal(ctx, modal.reportId), cls: 'modal-report' };
    case 'group':
      return { html: groupModal(ctx, modal.groupId), cls: 'modal-group' };
    case 'explain':
      return { html: explainModal(ctx, modal.key), cls: 'modal-explain' };
    default:
      return null;
  }
}