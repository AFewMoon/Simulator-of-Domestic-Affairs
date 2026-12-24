import type { ContentRegistry } from '../content/schema';
import type { SectorRole, SectorDef } from '../content/schema';

export function getSectorByRole(content: ContentRegistry, role: SectorRole): SectorDef {
  const sector = content.sectors.find((s) => s.role === role);
  if (!sector) throw new Error(`内容注册表缺少部门角色：${role}`);
  return sector;
}

export function getCoreSectorIds(content: ContentRegistry): { agId: string; indId: string } {
  return {
    agId: getSectorByRole(content, 'agriculture').id,
    indId: getSectorByRole(content, 'industry').id
  };
}