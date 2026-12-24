import type { ContentPack } from '../../schema';
import { INITIAL } from './initial';
import { GROUPS } from './groups';
import { SECTORS } from './sectors';
import { RELATIONS } from './relations';
import { LAW_GROUPS } from './lawGroups';
import { TECH_BRANCHES, TECHS } from './techs';
import { EVENTS } from './events/index';
import { POLICIES } from './policies';
import { PROMISES } from './promises';
import { TOOLS } from './tools';
import { ENDINGS } from './endings';
import { HELP } from './help';

export const BASE_PACK: ContentPack = {
  id: 'base',
  version: '6.1.0',
  initial: INITIAL,
  groups: GROUPS,
  sectors: SECTORS,
  relations: RELATIONS,
  lawGroups: LAW_GROUPS,
  techBranches: TECH_BRANCHES,
  techs: TECHS,
  events: EVENTS,
  tools: TOOLS,
  policies: POLICIES,
  promises: PROMISES,
  endings: ENDINGS,
  help: HELP
};