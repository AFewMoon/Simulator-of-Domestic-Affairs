# 内容扩展指南

本项目的法律、科技、事件、生产关系、政策工具、人群与财政政策都由**内容包（ContentPack）**声明。内容包经注册表合并、通过校验后交给引擎与界面使用；新增或调整内容通常不需要修改 `src/engine` 或 `src/app`。

> 改内容前先读仓库根目录 `AGENTS.md` 与 `游戏设计说明.md`，并保持核心闭环：经济结果进入阶层与政治，政治结果回到税收、投资、创新或分配。

## 1. 分层与数据流

```text
src/content/packs/*  ──►  buildContentRegistry(packs)  ──►  validateRegistry()
                                 │
                                 ▼
                          ContentRegistry
                     ┌───────────┴────────────┐
                     ▼                        ▼
            src/engine（纯逻辑）        src/app（展示与交互）
            resolveRules / 系统 / explain   视图、弹窗、SVG 全部遍历注册表
                     │
                     ▼
                 GameState  ──►  src/persistence（v7 信封 + v6/v5/v4/v3 迁移 + reconcile）
```

- `src/shared/`：共享类型、`Modifier` / `Condition` / `Effect` DSL 类型、修正键、图标键、格式化。
- `src/content/schema.ts`：所有内容实体的 schema。
- `src/content/registry.ts`：合并内容包；`defaultLaws()` / `defaultPolicies()` 决定开局制度；`counts` 提供动态计数（含 `tools`）。
- `src/content/validate.ts`：引用完整性、修正键、条件/效果字段路径、态度值覆盖等静态校验。
- `src/content/format.ts`：科技效果与事件选项的展示文案生成（`describeEventChoice` 优先使用 `effectText`）。

## 2. 内容包结构

```ts
interface ContentPack {
  id: string;                  // 唯一包 ID，例如 'base'
  version: string;             // 语义化版本，写入存档信封 content.version
  requires?: string[];         // 依赖的其他包 ID
  initial: InitialConfig;      // 首局初始状态（人口基准、maxTurns 等）
  groups: GroupDef[];          // 人群（含 pop/wealth/consumption/initial）
  sectors: SectorDef[];        // 部门
  relations: RelationDef[];    // 生产关系
  lawGroups: LawGroupDef[];    // 法律组与选项
  techBranches: TechBranchDef[];
  techs: TechDef[];
  events: EventDef[];
  tools: ToolDef[];            // 政策工具箱
  policies: PolicyDef[];       // 财政政策（1 项税率 + 占总预算比例的预算项）
  promises?: PromiseDef[];     // 可选：每四年施政报告可选的施政承诺
  endings: EndingContent;      // 结局文案与标签
  help: HelpContent;           // 帮助弹窗
}
```

当前基础包位于 `src/content/packs/base/`，各数组在 `packs/base/index.ts` 中汇总，`DEFAULT_PACKS = [BASE_PACK]`。当前规模（2.7.0）：7 人群、2 部门、8 生产关系（部门内 `stage` 1—4）、9 组 40 法律（分阶，含五档选举制度）、3 分支 24 科技、27 事件、6 工具、10 政策（1 税率 + 9 预算占比）、6 施政承诺。人物立绘 URL 单独维护在 `src/content/packs/base/portraits.ts`（8 个角色 id），不属于 `ContentPack`，由 `src/app/components/portrait.ts` 读取。

## 3. 常见修改

### 新增/修改法律

在 `src/content/packs/base/laws/<group>.ts` 的某个 `LawGroupDef.options` 中增加 `LawDef`：

```ts
{
  id: 'constitutional',
  name: '君主立宪制',
  stage: 3,                                    // 组内分阶（正整数，唯一；按升序展示）
  desc: '一句话说明制度原则。',
  effect: '界面展示的机制效果摘要。',
  prefs: { farmLaborers: 22, peasants: 30, landlords: -10, workers: 58, pettyBourgeois: 50, intellectuals: 68, capitalists: 26 },
  requirements: { admin: 35, education: 42 }, // 可选：硬约束，不满足禁用
  softRequirements: { admin: 45 },            // 可选：软约束，仅提示；折损由条件修正表达
  duration: 4,                                // 缺省按法律 4 季
  modifiers: [
    { key: 'polity.legitimacyMult', op: 'mul', value: 1.15 },
    { key: 'elections.popWeight', op: 'set', value: 1 },
    { key: 'elections.wealthWeight', op: 'set', value: 0.45 }
  ]
}
```

- 所有在 `modifiers` 中使用的键必须在 `src/shared/modifierKeys.ts` 注册，并在 `src/engine/rules/modifiers.ts` 有解析口径；否则校验会报错。`elections.groupMult` 是 group 型修正键，必须带合法的 `group` 字段（缺 `group` 时校验报错），基础值由 `createBaseRules` 初始化为 1。
- 每个选项应声明 `stage`（组内唯一正整数），注册表按 `stage` 升序排序，法律弹窗顶部据此绘制阶段演进条并在选项上标注“第 N 阶”；缺省时回退为声明序 index+1，但校验会要求显式分阶。分阶仅表达制度谱系，不代表先进评分。
- 新增法律组时，组内每个选项都要为 `registry.groups` 中全部人群提供 `prefs`（当前为 7 类），并配置 `icon`（`src/shared/icons.ts` 的图标键）。
- 法律效果应写进 `resolveRules()` 能读取的 `Modifier`，而不是只在 `effect` 文案里声明。数值中性默认档可声明 `modifiers: []` 且 `prefs` 全 0，但 `desc/effect` 必须说明它沿用现状；`election` 的 `none` 是特例，v2.6 起用 `elections.incomeTopTwoOnly = 1` 与 `elections.incomeTopTwoCap = 5` 执行“经济收入前二分配权重、其余各自至多 5%”。`validateLaw` 要求 `modifiers` 为数组、允许空数组；不要为了满足非空校验向默认档塞无效修正。
- 新增法律组时把它加进 `src/content/packs/base/lawGroups.ts` 的 `LAW_GROUPS`；需要覆盖政体权重或重排法律组的组应放在 `POLITY` 之后。新增组不会升 `schemaVersion`，旧档通过 `normalizeState`（`content.defaultLaws()`）补默认、`reconcileState` 回退未知选项；请补对应持久化测试。
- 新增组后同步更新 `tests/content/content.test.ts` 与 `tests/engine/mechanics.test.ts` 的 `lawGroups`/`laws` 数量断言（当前 9 组 / 40 项），并为新组的核心机制写专项测试；`every law option changes rules or baseline observables` 会跳过默认档，其余每个选项都必须能在规则或基线可观测量上产生变化。
- 政体组的选项 ID 会进入政体画像（合法性与压制、改革成本/时长、工具成本倍率）；新增政体时同时检查 `src/engine/rules/modifiers.ts` 与 `src/engine/systems/politics.ts`。
- 选举组（`laws/election.ts`）是权重覆盖型法律组的范例：选项用 `elections.popWeight/wealthWeight/orgWeight`（`op: 'set'`）覆盖三项权重，用 `elections.groupMult`（`op: 'mul'`, `group: <GroupId>`）给特定人群乘选举倍率；默认 `none` 不覆盖权重、不加倍率，但声明 `elections.incomeTopTwoOnly`（启用开关）与 `elections.incomeTopTwoCap`（非前二各群体最终份额上限，基础内容为 5%）。无选举下 `computePowers` 先按常规 raw 归一，再按 `computeEconomy(...).incomes`（税前总收入）取前二，非前二取 `min(rawShare, cap)`，余额按前二 raw 比例分配；前二随农业生产关系与经济结构变化。权力份额公式会归一化，**不要加对所有人群同乘的全局参数**（如 turnout），它会在 `raw/Σraw` 中抵消。新增或调整这类选项后，用 `previewPowers(state, content, 'election', lawId)` 核对各人群 delta，并同步 `effect` 文案中的倍率/权重、`README.md`/`游戏设计说明.md` 的标定表与 `tests/engine/elections.test.ts` 的规则/预览断言。
- 言论组当前四档：`prohibit` 禁止出版（stage 1）、`censorship` 出版审查（stage 2）、`license` 出版许可（stage 3）、`free` 出版与结社自由（stage 4）。`prohibit` 仍是默认选项，旧 v3/v4 存档的 `expression='censorship'` 在迁移层落到 `prohibit`，不要改动这一历史映射。
- 法律选项的 `prefs` 会经当前权力结构加权得到支持率（权重基础来自政体/选举制度，并乘以现行农业与工业生产关系的 `power` 倍率；无选举时仅经济收入前二占主导、其余各自至多 5%）；加权支持低于 `REFORM_SUPPORT_FLOOR`（25%）的选项会被 `startReform` 以 `support_too_low` 拒绝，弹窗标「支持不足」并禁用。`polity` 政体组豁免门槛（可由强制力推动），但仍同样参与通过概率判定。达到门槛且资本足够后，每次尝试先扣全额政治资本，按 `reformPassChance(support) = clamp(support / 100, 10%, 90%)` 判定：确定性掷值 `reformRoll(state.seed, state.turn, kind, key, target)` 不小于概率时返回 `reform_rejected`，不退资本、不损耗稳定、该法律组/部门冷却 2 季。政体、选举制度与生产关系通过权力份额、精英否决影响支持率与通过概率，因此不需要为选项声明额外制度字段；新增高争议选项时可用 `supportFor` 检查其在极化政体/选举制度/生产关系组合下是否仍可启动、并估算通过概率。v2.3 引入通过概率机制、v2.4 调整生产关系权力倍率、v2.6 引入无选举收入前二规则、v2.7 重构预算/放慢科技/加入政策审议过渡与君主专制精英多数后，22 场景黄金基线均已重建，`goldenScenarios` 对 `reform_rejected` 在冷却后重试。

### 新增施政承诺

在 `src/content/packs/base/promises.ts` 的 `PROMISES` 中增加 `PromiseDef`：

```ts
{
  id: 'livingFirst', title: '民生优先',
  desc: '四年内让民生指数再提高 6 点。',
  metric: 'living', op: 'gteDelta', target: 6, groupId: 'farmLaborers',
  reward: { politicalCapital: 8, stability: 2, groupApproval: 3 },
  penalty: { politicalCapital: 4, stability: 1, groupApproval: 3 }
}
```

- `metric` 必须是 `ReportMetrics` 已支持的指标（living、industrialOutput、education、debtRatio、stability、expressionStage 等）；`op` 为 `gteDelta`（较上期提升至少 target）/`lteDelta`（恶化不超过 target）/`gteAbs`（期末绝对值不低于 target）。
- `groupId` 指向奖励/惩罚作用的群体；`reward`/`penalty` 写**正数幅度**，验收时按兑现/失信赋号。奖惩只允许作用于政治资本、稳定与目标群体支持，不要改产出或财政。
- 新增指标时同步 `src/engine/systems/report.ts` 的 `buildReportMetrics`、`evaluatePromise` 与 `src/engine/types.ts` 的 `ReportMetrics`，并确认报告弹窗能展示该指标。

### 新增科技

在 `src/content/packs/base/techs.ts` 增加 `TechDef`：

```ts
{
  id: 'seed', branch: 'ag', tier: 1, name: '良种选育', cost: 30,
  requires: [],
  desc: '一句话说明。',
  onResearch: [
    { kind: 'sectorTech', sector: 'agriculture', delta: 2 }
  ],
  modifiers: [
    { key: 'tech.effA', op: 'add', value: 0.04 }
  ]
}
```

- `requires` 是科技 ID 列表；前置未满足或科技点不足时按钮禁用、命令拒绝。
- 研究即时生效：`onResearch` 在 `researchTech` 中结算，`modifiers` 经 `resolveRules` 生效。当前 `onResearch` 类型含 `sectorTech`、`resource`、`group`、`agLand` 等。
- 科技效果展示由 `formatTechEffect()` 从 `onResearch` + `modifiers` 生成，顺序稳定；新增效果类型时同步更新该函数。

### 新增事件

在 `src/content/packs/base/events/` 下增加 `EventDef`：

```ts
{
  id: 'factory', title: '新厂动工', text: '事件描述。',
  condition: { all: [
    { path: 'turn', op: 'gte', value: 10 },
    { path: 'sectors.industry.relation', op: 'eq', value: 'workshop' }
  ]},
  choices: [
    { id: 'support', label: '给予地皮与减税', effects: [
      { kind: 'resource', target: 'treasury', delta: -8 },
      { kind: 'group', group: 'capitalists', field: 'approval', delta: 5 }
    ], effectText: '可选：界面专用完整文案' },
    { id: 'conditions', label: '附带用工与安全条件', effects: [ /* ... */ ] }
  ]
}
```

- 条件不得与现行制度冲突（例如股份公司生效后不再触发新厂选址；工厂法生效后不触发罢工；专利事件要求 5 项科技）。
- `effectText` 若提供，必须完整覆盖 `effects` 的全部直接后果；缺省时由 `describeEventChoice` 自动生成。
- 同一事件不会连续触发；条件字段与值域由 `validate.ts` 校验。

### 新增生产关系

在 `src/content/packs/base/relations.ts` 增加 `RelationDef`：

```ts
{
  id: 'agriCorp', sector: 'agriculture', stage: 3, name: '农产公司', owner: 'capitalists',
  desc: '资本租购连片土地，雇工经营。',
  ideal: 68, min: 42, max: 90,
  laborShare: 0.30, investment: 0.42, innovation: 1.45,
  distribution: { farmLaborers: 0.18, peasants: 0.06, capitalists: 0.40, state: 0.04, retained: 0.32 },
  requirements: { admin: 45, education: 35 },
  prefs: { farmLaborers: -10, peasants: -18, landlords: 6, workers: -4, pettyBourgeois: 2, intellectuals: 8, capitalists: 32 },
  power: { capitalists: 1.25 },
  orgGrowth: { farmLaborers: 0.5, capitalists: 0.5 },
  onEnter: [
    { kind: 'landSettlement', transferShare: 0.15, farmerShare: 0.25, annuityRate: 0.015, from: ['estate', 'smallholder', 'coop'] },
    { kind: 'popShift', from: 'peasants', to: 'farmLaborers', share: 0.16 }
  ]
}
```

- `stage` 为部门内唯一正整数（v2.7 起必填，校验会要求）：农业 `estate 1 / smallholder 2 / agriCorp 3 / coop 4`，工业 `workshop 1 / corporate 2 / coopInd 3 / stateInd 4`。注册表按部门内 stage 升序输出，生产关系弹窗显示“第 N 阶”，因此**农业合作社排在农产公司之后**（更成熟的合作形态）；新增/调整关系时同步 `stage`、弹窗阶数与测试断言，不要把顺序改回声明序。\n- `owner` 决定剩余归属；`distribution` 声明部门净收入在人群、国家与留存之间的分配（可被劳动法再划转）；`requirements` 是硬前置；`power` / `orgGrowth` / `adminDrag` 由引擎按数据驱动，不要恢复对关系 ID 的硬编码分支。
- **`power` 必须为非空声明（v2.4 起 8 条基础关系全部声明）**：表示该生产关系对上层建筑阶层力量的乘数，取值须为正数，可写多个人群（如租佃庄园 `{ landlords: 1.35, farmLaborers: 0.90 }`）；农业与工业关系倍率在 `computePowers` 中相乘后计入权力份额，未列人群按 1 计。无选举规则下生产关系还会通过收入分配改变经济收入前二（如小农制→自耕农/工人、农业合作社→自耕农/雇农、农业公司→资本家/工人、股份公司或工人合作社→地主/工人、国营工业→地主/自耕农），进而重排最终权力份额。君主专制（`monarchyAbs`）另有 `regime.eliteMajorityFloor = 50.1`：在全部常规分配之后，若地主与资本家合计低于 50.1% 则按原比例抬到 50.1%、其余五类按原比例压到 49.9%；因此该政体下任何选举制度的预览份额都必须满足地主+资本家 ≥ 50.1%，且界面显示 `effectiveRegimeLabel`（无选举「纯粹君主专制」/ 有选举「皇帝至上的二元制」）。不要写只作用于单个部门的无意义倍率；`power` 直接改变支持率、精英否决、通过概率与稳定，新增/修改后必须同步 `tests/engine/relationPower.test.ts`（非 `none` 选举下纯倍率传导 + 无选举下前二与 5% 封顶）、`tests/engine/elections.test.ts` 与 `游戏设计说明.md` 倍率表，并重建黄金基线。
- 界面不需要自定义关系代码：`relationPowerTagsHTML` 自动渲染倍率标签，`modals/relation.ts` 对每个非现行选项调用 `previewRelationPowers(state, content, sectorId, relationId)` 渲染七人群推演（纯函数、不改状态）；群体档案调用 `relationPowerFactor` 显示合计倍率。
- 涉及年金、资产折价、人口流动等产权转型时，用 `onEnter` 声明（`landSettlement`、`clearLandAnnuity`、`popShift`、`wealthLevy` 等）；新增 `duration` 可覆盖生产关系默认 3 季。
- 农业与工业关系视觉由 `src/app/svg/sectorArt.ts` 按关系 ID 呈现，新增关系时补充对应插画分支。

### 新增政策工具

在 `src/content/packs/base/tools.ts` 增加 `ToolDef`：

```ts
{
  id: 'exportPromo', name: '促进出口',
  desc: '开拓海外市场：出口需求 +80%，持续 6 季。',
  icon: 'chart', category: 'trade',
  costPolitical: 12, costTreasury: 6, duration: 6, cooldown: 6,
  onActivate: [],
  modifiers: [{ key: 'trade.exportBoost', op: 'add', value: 0.8 }]
}
```

- 工具统一经 `canUseTool/useTool` 校验与结算：可用政治资本、国库、要求（如 `requirements: { admin: 35 }`）、冷却、待决事件等。
- `targetKind: 'group'` 表示需要选择目标人群；`onActivate` 支持 `groupTarget`、`agLand`、`railLevel` 等效果；`modifiers` 在 `duration` 季内生效。
- 工具会写入 `toolHistory`、`toolCooldowns`、临时 `modifiers` 与结构化日志；新增工具背景若需解释文案，同步 `src/engine/explain.ts` 的 `tool:` 分支。

### 新增人群 / 部门 / 政策

- **人群**：`GroupDef` 包含 `id/name/short/role/color/pop/wealth/save/consumption/initial`。新增 ID 需同步 `src/shared/types.ts` 的 `GroupId`、`modifierKeys` 中按人群展开的修正键、每个法律选项的 `prefs`、每个关系的 `prefs/power/orgGrowth/distribution`、事件与工具目标；并确认界面（环形图、政治页 7 群体网格、财政页阶层表）能通过注册表动态渲染。人口基准为 6,480 万、财富 9,450 百万元，修改初始人口总和时需同步黄金基线。
- **部门**：`SectorDef` 目前引擎按 `role: 'agriculture' | 'industry'` 与 `SectorId` 处理经济，新增未建模部门属于引擎扩展，不只是内容改动。
- **政策（v2.7）**：`PolicyDef` 字段包括 `key/title/category/min/max/step/unit/defaultValue/help/linkage/reviewQuarters?/phaseQuarters?`。`category` 为 `tax`（只允许综合税率 `tax`，决定法定总预算）或 `budget`（占总预算比例的预算项）；`linkage` 显示在财政页说明该预算与哪些系统联动。九项预算项的默认值之和应 ≤ 100（当前 63），超出时 `commandSetPolicy` 拒绝（`budget_exceeded`）。新增/删除预算项须同步 `src/engine/systems/economy.ts` 的 `Spending` 与分配、`src/engine/systems/advance.ts` 的联动、`src/engine/systems/policies.ts` 的默认审议/过渡季数（缺省 2/3 季，实际按政体时长修正与变动比例增减）、`src/persistence/migrations.ts` 的旧档换算与 `tests/engine/budget.test.ts`。`commandSetPolicy` 不再即时改 `state.policies`：先扣政治资本并登记 `policyTargets`/`policyPlans`，经审议掷值 `policyRoll(seed, turn, key, target)`（通过概率 `clamp(0.25 + 行政÷250 + 合法性÷300 + 稳定÷600 − 0.35×变动比例, 10%, 90%)`）后进入线性过渡，`policies` 始终表示实际生效值。

### 更换/新增人物立绘

1. 用 Anima 项目（`C:\Users\afewm\Documents\Projects\Anima`，脚本 `batch_game_portraits.py`，ComfyUI 8188 端口）按 8 个角色 id（`farmLaborers/peasants/landlords/workers/pettyBourgeois/intellectuals/capitalists/narrator`）出 768×1024 PNG；
2. 压缩为 640×853 WebP（目标 ≤180 KB/张）放入 `assets/portraits/<id>.webp`；
3. 逐张执行 `lark-cli drive +html-image-upload --file assets/portraits/<id>.webp`，把返回的 `data.url` 填入 `src/content/packs/base/portraits.ts` 对应键；
4. `npm run build` 验证产物内引用了托管 URL；图片失败时 `components/portrait.ts` 自动回退到内联 SVG 剪影。

不要用 Base64 内嵌、不要在源码中写 `assets/portraits/...` 相对路径（发布到托管后无法解析）、不要用 `FileBatchUpload` 替代 `lark-cli drive`。

## 4. DSL：Modifier / Condition / Effect

- 类型定义：`src/shared/dsl.ts`。
- **Modifier**：`{ key, op: 'set' | 'add' | 'mul', value }`，由 `resolveRules()` 汇总各法律/科技/条件/工具修正；键清单在 `src/shared/modifierKeys.ts`，解析在 `src/engine/rules/modifiers.ts`。
- **Condition**：组合节点 `all` / `any` / `not`，叶子支持比较（`path`/`op`/`value`）、法律（`law`）等；路径清单在 `src/shared/conditionPaths.ts`，求值在 `src/engine/rules/conditions.ts`。
- **Effect**：按 `kind` 区分，例如 `{ kind: 'resource', target, delta }`、`{ kind: 'group', group, field, delta }`、`{ kind: 'groupTarget', field, delta }`、`{ kind: 'sectorTech', sector, delta }`、`{ kind: 'modifierAdd', modifier, duration, label }`、`{ kind: 'landSettlement', ... }`、`{ kind: 'popShift', ... }`；结算在 `src/engine/rules/effects.ts`。
- 新增字段路径/修正键/效果类型时，同时更新对应清单与执行逻辑；`npm run validate:content` 会扫描内容中的非法引用。

## 5. 新增内容包

1. 新建 `src/content/packs/<id>/index.ts`，导出 `const MY_PACK: ContentPack = { ... }`，`id` 全局唯一。
2. 在 `src/content/packs/index.ts` 中把新包加入 `DEFAULT_PACKS`（顺序即合并顺序；后加载包可覆盖同 ID 选项/科技/事件，但不可重复定义同组或同分支）。
3. 若新包依赖基础包，填写 `requires: ['base']`；校验器会检查依赖是否已加载、ID 是否冲突、跨引用是否完整。
4. 运行 `npm run validate:content` 与 `npm test`；补充对应内容测试（参考 `tests/content/content.test.ts` 的“扩展包”用例，新增工具也走 `tools` 数组）。
5. 存档信封记录 `content.id` 与 `content.version`；增删内容时 `reconcileState()` 会清理未知科技/法律/事件/工具/锁定/冷却引用并回退默认值，避免旧档崩溃。但删除已有效果的 ID 仍会改变旧档体验，发布前需在说明中提示。

## 6. 校验与测试

```bash
npm run validate:content   # 静态校验内容包
npm run typecheck          # TS 严格类型检查
npm test                   # 全部自动测试
npm run check              # 一键全流程并构建 生产与秩序.html
```

编写内容时建议补充三类测试：

- **内容计数与校验**（`tests/content/content.test.ts`）：选项数量、元数据、prefs 覆盖、计数（7/34/24/27/6/6）、反例报错、扩展包冒烟。
- **机制断言**（`tests/engine/mechanics.test.ts`）：法律效果链、科技前置与效果、事件选项、财政闭环、工具与锁定、农产公司、解释器、改革与结局。
- **数值基线**（`tests/golden.test.ts` + `tests/fixtures/golden-v5.json`，22 场景）：任何影响既有数值的内容改动都应先确认是否有意改变基线；若是有意改动，需要同步更新基线并在交付说明中写清。

界面不写死内容数量：科技页、政治页、法律弹窗、解释弹窗、环形图等均遍历注册表。新增内容后若发现界面仍显示旧数字，优先检查模板里是否残留硬编码。