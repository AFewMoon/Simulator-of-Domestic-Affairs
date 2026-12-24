import type { SectorDef } from '../../schema';

export const SECTORS: SectorDef[] = [
  {
    id: 'agriculture', name: '农业', short: '农', role: 'agriculture', art: 'farm', icon: 'wheat', priceLabel: '粮价',
    initial: { relation: 'estate', tech: 18, capital: 120, price: 1, stock: 20 }
  },
  {
    id: 'industry', name: '工业', short: '工', role: 'industry', art: 'factory', icon: 'gear', priceLabel: '工业品价格',
    initial: { relation: 'workshop', tech: 16, capital: 80, price: 1.2, stock: 12 }
  }
];