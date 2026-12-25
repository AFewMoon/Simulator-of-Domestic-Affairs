import type {
  ContentIssue,
  ContentPack,
  ContentRegistry,
  EndingContent,
  HelpContent,
  InitialConfig,
  LawDef,
  LawGroupDef,
  PolicyDef,
  PromiseDef,
  RelationDef,
  ToolDef
} from './schema';

export function buildContentRegistry(packs: ContentPack[]): ContentRegistry {
  const issues: ContentIssue[] = [];
  const groups: ContentPack['groups'] = [];
  const sectors: ContentPack['sectors'] = [];
  const relations: RelationDef[] = [];
  const lawGroups: LawGroupDef[] = [];
  const techBranches: ContentPack['techBranches'] = [];
  const techs: ContentPack['techs'] = [];
  const events: ContentPack['events'] = [];
  const tools: ToolDef[] = [];
  const policies: PolicyDef[] = [];
  const promises: PromiseDef[] = [];
  let initial: InitialConfig | null = null;
  let endings: EndingContent | null = null;
  let help: HelpContent | null = null;

  for (const pack of packs) {
    initial = initial ?? pack.initial;
    endings = endings ?? pack.endings;
    help = help ?? pack.help;
    groups.push(...pack.groups);
    sectors.push(...pack.sectors);
    relations.push(...pack.relations);
    lawGroups.push(...pack.lawGroups);
    techBranches.push(...pack.techBranches);
    techs.push(...pack.techs);
    events.push(...pack.events);
    tools.push(...(pack.tools ?? []));
    policies.push(...pack.policies);
    promises.push(...(pack.promises ?? []));
  }

  if (!initial || !endings || !help) {
    throw new Error('至少需要一个内容包提供 initial / endings / help');
  }

  const packRefs = packs.map((p) => ({ id: p.id, version: p.version }));
  const groupMap: ContentRegistry['groupMap'] = {};
  groups.forEach((g) => {
    if (groupMap[g.id]) issues.push({ level: 'error', message: `人群 ID 重复：${g.id}` });
    groupMap[g.id] = g;
  });

  const sectorMap: ContentRegistry['sectorMap'] = {};
  sectors.forEach((s) => {
    if (sectorMap[s.id]) issues.push({ level: 'error', message: `部门 ID 重复：${s.id}` });
    sectorMap[s.id] = s;
  });

  const relationsBySector: ContentRegistry['relationsBySector'] = {};
  sectors.forEach((s) => { relationsBySector[s.id] = {}; });
  relations.forEach((r) => {
    if (!relationsBySector[r.sector]) {
      relationsBySector[r.sector] = {};
      issues.push({ level: 'error', message: `生产关系「${r.id}」引用了未知部门：${r.sector}` });
    }
    const bucket = relationsBySector[r.sector];
    if (bucket[r.id]) issues.push({ level: 'error', message: `生产关系重复：${r.sector}/${r.id}` });
    bucket[r.id] = r;
  });
  // 部门内生产关系按 stage 升序稳定排序；未声明 stage 时沿用声明顺序。
  Object.keys(relationsBySector).forEach((sectorId) => {
    const bucket = relationsBySector[sectorId];
    const sorted = Object.values(bucket)
      .map((rel, index) => ({ rel, index, stage: rel.stage ?? index + 1 }))
      .sort((a, b) => a.stage - b.stage || a.index - b.index)
      .map((x) => x.rel);
    const rebuilt: Record<string, RelationDef> = {};
    sorted.forEach((rel) => { rebuilt[rel.id] = rel; });
    relationsBySector[sectorId] = rebuilt;
  });

  const lawGroupMap: ContentRegistry['lawGroupMap'] = {};
  const lawMap: ContentRegistry['lawMap'] = {};
  lawGroups.forEach((g) => {
    if (lawGroupMap[g.id]) issues.push({ level: 'error', message: `法律组重复：${g.id}` });
    lawGroupMap[g.id] = g;
    const options: Record<string, LawDef> = {};
    g.options.forEach((law) => {
      if (options[law.id]) issues.push({ level: 'error', message: `法律选项重复：${g.id}/${law.id}` });
      options[law.id] = law;
    });
    lawMap[g.id] = options;
  });

  const techMap: ContentRegistry['techMap'] = {};
  techs.forEach((t) => {
    if (techMap[t.id]) issues.push({ level: 'error', message: `科技 ID 重复：${t.id}` });
    techMap[t.id] = t;
  });

  const eventMap: ContentRegistry['eventMap'] = {};
  events.forEach((e) => {
    if (eventMap[e.id]) issues.push({ level: 'error', message: `事件 ID 重复：${e.id}` });
    eventMap[e.id] = e;
  });

  const toolMap: ContentRegistry['toolMap'] = {};
  tools.forEach((t) => {
    if (toolMap[t.id]) issues.push({ level: 'error', message: `政策工具 ID 重复：${t.id}` });
    toolMap[t.id] = t;
  });

  const policyMap: ContentRegistry['policyMap'] = {};
  policies.forEach((p) => {
    if (policyMap[p.key]) issues.push({ level: 'error', message: `政策键重复：${p.key}` });
    policyMap[p.key] = p;
  });

  const promiseMap: ContentRegistry['promiseMap'] = {};
  promises.forEach((p) => {
    if (promiseMap[p.id]) issues.push({ level: 'error', message: `施政承诺 ID 重复：${p.id}` });
    promiseMap[p.id] = p;
  });

  // 法律选项按 stage 升序稳定排序；未声明 stage 时沿用原顺序。
  lawGroups.forEach((group) => {
    group.options = group.options
      .map((law, index) => ({ law, index, stage: law.stage ?? index + 1 }))
      .sort((a, b) => a.stage - b.stage || a.index - b.index)
      .map((x) => x.law);
  });

  const lawCount = lawGroups.reduce((sum, g) => sum + g.options.length, 0);
  const registry: ContentRegistry = {
    packRefs,
    initial,
    groups,
    groupMap,
    sectors,
    sectorMap,
    relationsBySector,
    lawGroups,
    lawGroupMap,
    lawMap,
    techBranches,
    techs,
    techMap,
    events,
    eventMap,
    tools,
    toolMap,
    policies,
    policyMap,
    promises,
    promiseMap,
    endings,
    help,
    counts: {
      groups: groups.length,
      sectors: sectors.length,
      lawGroups: lawGroups.length,
      laws: lawCount,
      techBranches: techBranches.length,
      techs: techs.length,
      events: events.length,
      tools: tools.length,
      policies: policies.length,
      promises: promises.length
    },
    issues,
    getLaw(groupId, lawId) {
      return lawMap[groupId]?.[lawId];
    },
    getLawGroup(groupId) {
      return lawGroupMap[groupId];
    },
    getRelation(sectorId, relationId) {
      return relationsBySector[sectorId]?.[relationId];
    },
    getTech(techId) {
      return techMap[techId];
    },
    getEvent(eventId) {
      return eventMap[eventId];
    },
    getTool(toolId) {
      return toolMap[toolId];
    },
    getPolicy(key) {
      return policyMap[key];
    },
    getPromise(promiseId) {
      return promiseMap[promiseId];
    },
    defaultLaws() {
      const out: Record<string, string> = {};
      for (const g of lawGroups) out[g.id] = g.defaultOption;
      return out;
    },
    defaultPolicies() {
      const out: Record<string, number> = {};
      for (const p of policies) out[p.key] = p.defaultValue;
      return out;
    }
  };
  return registry;
}