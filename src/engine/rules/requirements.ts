import type { ContentRegistry, Requirements } from '../../content/schema';
import type { GameState } from '../types';

export interface RequirementCheck {
  met: boolean;
  missing: { admin?: number; education?: number };
}

export function checkRequirements(state: GameState, requirements?: Requirements): RequirementCheck {
  const missing: RequirementCheck['missing'] = {};
  if (requirements?.admin && state.admin < requirements.admin) missing.admin = requirements.admin;
  if (requirements?.education && state.education < requirements.education) missing.education = requirements.education;
  return { met: !missing.admin && !missing.education, missing };
}

export const lawReqMet = (state: GameState, law: { requirements?: Requirements }): boolean =>
  checkRequirements(state, law.requirements).met;

export const relationReqMet = (state: GameState, relation: { requirements?: Requirements }): boolean =>
  checkRequirements(state, relation.requirements).met;

export function techReqMet(state: GameState, tech: { requires?: string[] }): boolean {
  return (tech.requires ?? []).every((id) => (state.techs ?? []).includes(id));
}