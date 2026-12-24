import type { ViewContext } from '../context';
import { overviewView } from './overview';
import { productionView } from './production';
import { techView } from './tech';
import { financeView } from './finance';
import { politicsView } from './politics';
import { historyView } from './history';

export interface ViewDef {
  id: string;
  label: string;
  icon: string;
  order: number;
  render(ctx: ViewContext): string;
}

export const VIEWS: ViewDef[] = [
  { id: 'overview', label: '总览', icon: 'home', order: 1, render: overviewView },
  { id: 'production', label: '生产', icon: 'gear', order: 2, render: productionView },
  { id: 'tech', label: '科技', icon: 'flask', order: 3, render: techView },
  { id: 'finance', label: '财政', icon: 'coin', order: 4, render: financeView },
  { id: 'politics', label: '政治', icon: 'scales', order: 5, render: politicsView },
  { id: 'history', label: '历史', icon: 'chart', order: 6, render: historyView }
].sort((a, b) => a.order - b.order);

export function findView(id: string): ViewDef {
  return VIEWS.find((v) => v.id === id) ?? VIEWS[0];
}