import type { GroupId, SectorId } from './types';
import type { ModifierKey } from './modifierKeys';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { path: string; op: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in'; value: unknown };

export type ModifierOp = 'add' | 'mul' | 'set' | 'min' | 'max';

export interface Modifier {
  key: ModifierKey;
  op?: ModifierOp;
  value: number;
  group?: GroupId;
  sector?: SectorId;
  when?: Condition;
}

export type ResourceTarget =
  | 'treasury'
  | 'stability'
  | 'politicalCapital'
  | 'education'
  | 'admin'
  | 'techPoints';

export type GroupField = 'approval' | 'radicalism' | 'organization';

export type Effect =
  | { kind: 'resource'; target: ResourceTarget; delta: number }
  | { kind: 'group'; group: GroupId; field: GroupField; delta: number }
  | { kind: 'groupTarget'; field: GroupField; delta: number }
  | { kind: 'sectorTech'; sector: SectorId; delta: number }
  | { kind: 'stock'; sector: SectorId; delta: number }
  | { kind: 'price'; sector: SectorId; multiplier: number }
  | { kind: 'modifierAdd'; modifier: Modifier; duration?: number; label?: string }
  | { kind: 'wealthLevy'; group: GroupId; share: number; from?: string[] }
  | { kind: 'landSettlement'; transferShare: number; farmerShare: number; annuityRate: number; from?: string[] }
  | { kind: 'clearLandAnnuity'; fromNot?: string[] }
  | { kind: 'agLand'; delta: number }
  | { kind: 'railLevel'; delta: number }
  | { kind: 'popShift'; from: GroupId; to: GroupId; share: number };