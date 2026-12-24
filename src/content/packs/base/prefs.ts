import type { GroupId } from '../../../shared/types';

/** 七类人群的态度/分配简写：雇农、自耕农、地主、工人、小市民、知识分子、资本家。 */
export const P = (
  farmLaborers: number,
  peasants: number,
  landlords: number,
  workers: number,
  pettyBourgeois: number,
  intellectuals: number,
  capitalists: number
): Record<GroupId, number> => ({
  farmLaborers, peasants, landlords, workers, pettyBourgeois, intellectuals, capitalists
});