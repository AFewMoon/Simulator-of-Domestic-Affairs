# AGENTS.md

本文件面向在此仓库中协作的 AI 代理与开发者。修改前先读本文件和 `游戏设计说明.md`；内容扩展前读 `docs/CONTENT_GUIDE.md`。如文档与 `src/` 实现不一致，以可运行代码为事实来源，并在改动时同步文档。

## 1. 仓库速览

- `src/`：TypeScript 多文件源码，依赖方向严格为 `shared → content → engine → persistence → app → main`（允许上层引用下层，禁止反向依赖）。
- `生产与秩序.html`：`npm run build` 生成的单文件运行产物（内联 CSS/JS/SVG），直接浏览器打开即可游玩，也是线上发布的对象。
- `assets/portraits/`：八张 Anima 原创人物立绘 WebP（640×853，源 PNG 留在 Anima 项目），构建前素材，不直接打进 HTML。
- `docs/CONTENT_GUIDE.md`：内容扩展指南（schema、DSL、新增法律/科技/事件/关系/工具/承诺/内容包）。
- `游戏设计说明.md`：机制、数值口径、法律/科技/工具/施政报告/三档国号官制表、结局条件与设计原则。
- `tests/`：v2.7 数值口径的 22 场景黄金基线（日志含 v7 格式/v2.3 文案）、内容校验、引擎机制、数值平衡（`balance.test.ts`）、生产关系权力倍率（`relationPower.test.ts`）、选举制度（`elections.test.ts`）、预算联动（`budget.test.ts`）、科技节奏（`techPacing.test.ts`）、持久化测试（共 78 项）。有效 fixture 仅 `tests/fixtures/golden-v5.json`（`golden.test.ts` 使用）与 `tests/fixtures/v3-save.json`（旧档迁移测试使用）；旧 `golden-v4.json` 已清理，不要恢复引用。
- `scripts/`：build（esbuild 打包 + 内联模板）、test（递归运行 `tests/**/*.test.ts`）、validate-content。
- Git：仓库已初始化 `main` 分支，`.gitignore` 排除 `node_modules/`、`dist/`、`.cache/`、`coverage/`、`*.log`、`*.tsbuildinfo` 与系统文件；每个可验证检查点提交一次，临时脚本/截图不入库。当前无 remote。

运行方式：浏览器直接打开 `生产与秩序.html`。不要引入前端框架、打包器以外的运行时依赖、外部字体、CDN 资源，除非用户明确要求改变交付形态。人物立绘是唯一允许的远程图片：只通过 `portraits.ts` 中的托管 URL 以 `<img src>` 引用，离线/失败时回退到组件内联 SVG 剪影；禁止 Base64 内嵌或把本地相对路径写进发布产物。

## 2. 命令

```bash
npm install                 # 首次安装开发依赖（typescript/esbuild/tsx/@types/node）
npm run typecheck           # tsc --noEmit，tsconfig 包含 tests
npm run validate:content    # 校验基础内容包：ID、引用、修正键、路径、prefs
npm test                    # node scripts/test.mjs，运行 tests/**/*.test.ts
npm run build               # validate:content + 构建根目录 生产与秩序.html
npm run check               # typecheck + validate:content + test + build（提交前必须全绿）
```

单测：`.\node_modules\.bin\tsx --test tests/engine/mechanics.test.ts`（Windows PowerShell）。

## 3. 不可违背的设计约束

1. **核心母题**：生产力决定生产关系，生产关系对生产力具有反作用。不要加入固定“先进/落后”制度评分或唯一最优路线。
2. **闭环原则**：经济结果必须进入阶层收入、财富、组织度、支持率与激进度；政治结果必须回到税收、投资、创新、分配或稳定。新增系统不能成为脱离闭环的独立小游戏。
3. **机制稳定**：只做界面、文案、视觉或架构改动时，不得改变既有数值逻辑；黄金基线 `tests/golden.test.ts` 必须保持通过。新增玩法/改数值需明确说明并同步基线 `tests/fixtures/golden-v5.json`。
4. **关键规模（base 包）**：**320 季（80 年）**任期、可随时结算、**24 个科技节点**（3 分支 × 8 层，总成本 3,120 点）、**7 类人群**（雇农/自耕农/地主/工人/小市民/知识分子/资本家，人口合计 6,480 万）、**9 组 40 项法律**（7 政体 + 5 选举：无选举/地产选举制/资产选举制/普选制/民主集中制 + 4 税制 + 4 言论：禁止出版/出版审查/出版许可/出版与结社自由 + 4 劳动 + 4 教育 + 4 科研 + 4 行政 + 4 福利）、**8 条生产关系**（农业按 `stage` 1—4：庄园/小农/农产公司/合作社；工业 1—4：作坊/公司/合作社/国营）、**27 个条件事件**、**10 项财政政策**（1 项综合税率 + 9 项占总预算比例：行政/教育/科研/卫生/福利/基建/农业投资/工业投资/公共秩序，默认合计 63%）、**6 项政策工具**（奢侈税/鼓动群体/促进出口/鼓励工厂就业/开垦荒地/发展铁路）、**6 项施政承诺**、**8 张人物立绘**、5 类常规结局 + 2 类提前失败结局。修改数量时界面与测试已动态取注册表，仍需同步文档与测试预期。
5. **单文件运行产物**：所有图形使用内联 SVG，不引用外部字体或脚本；唯一例外是经平台托管的上传立绘（`<img src>` 于 `portraits.ts`，带内联 SVG 剪影兜底）。视觉配色沿用墨绿、米白、金棕（`src/app/styles/tokens.css`）。核心 SVG（场景横幅、生产关系插画、徽章）须随年代、技术、农地、铁路与生产关系演化。
6. **界面原则**：简单明了、少字多图。长公式、口径、表格与完整日志放进 `<details>` 或弹窗，不堆在首屏；所有可计算数值应提供可点击 `ⓘ` 解释入口；桌面与窄屏（1120px / 760px 断点）无横向溢出。施政报告待阅期间不可被关闭/遮罩/Esc 跳过，也不能推进下一季度。
7. **术语**：使用“知识分子”（内部键 `intellectuals`，旧档键 `professionals` 仅在迁移层出现）；“生产关系”“适配区间”“投入产出率”“农产公司”“政策工具”“施政报告”“施政承诺”“出版审查”“选举制度”“人群选举倍率”“权力份额推演”等术语与设计文档一致。法律 `stage` 仅用于阶段展示与排序，不构成“先进/落后”评分或唯一最优路线。
8. **无选举分配规则与君主专制精英多数**：默认档“无选举（世袭任命）”使用 `elections.incomeTopTwoOnly = 1`、`elections.incomeTopTwoCap = 5`。先按常规公式（人口/财富/组织权重 × 人群选举倍率 × 生产关系倍率）算出 raw 并归一份额；同时以 `computeEconomy(...).incomes`（税前总收入）排序取经济收入贡献前二，非前二群体各自最终份额取 `min(rawShare, 5%)`，剩余份额按前二 raw 比例分配。初始前二为地主与资本家（份额约 52.1% / 23.7%，其余各群体至多 5%，知识分子原始 4.2% 保留）；前二随农业/工业生产关系与经济结构变化（如小农制→自耕农/工人，农业合作社→自耕农/雇农，农业公司→资本家/工人，国营工业→地主/自耕农）。其他四档选举仍通过 `elections.popWeight/wealthWeight/orgWeight` 与 `elections.groupMult` 影响份额；禁止加入对所有人同乘、会在份额归一化中抵消的“全局 turnout”式参数。**君主专制（`monarchyAbs`）** 另设 `regime.eliteMajorityFloor = 50.1`：在全部常规分配之后，若地主+资本家合计低于 50.1%，按原比例放大到 50.1%、其余五类按原比例压到 49.9%（五档选举在君主专制下地主+资本家均为 50.1%，无选举原本为 75.8%）；非君主专制不触发。`effectiveRegimeLabel(state)` 输出实际形态：君主专制+无选举=「纯粹君主专制」，君主专制+其他选举=「皇帝至上的二元制」，用于政治页与法律/关系弹窗。
9. **内容驱动**：法律、科技、事件、生产关系、人群、政策、工具、施政承诺、立绘由内容包声明，视图/弹窗遍历 `ContentRegistry`，不得重新硬编码数量或 ID 分支。国号、中央机构与部会名由 `engine/identity.ts` 的 `resolveIdentity()` 按现行政体三档（帝国/共和国/社会主义共和国）固定输出，不落盘、不随年代或生产关系变化、不硬编码到视图。

## 4. 架构与代码地图

### shared（无业务依赖）

- `src/shared/types.ts`：`GroupId`、`SectorId`、`CommandResult` 等核心类型。
- `src/shared/dsl.ts`：`Modifier` / `Condition` / `Effect` 类型；`modifierKeys.ts` 修正键清单；`conditionPaths.ts`、`effectTargets.ts` 合法路径/目标；`icons.ts` 图标键；`format.ts` 数字格式化。

### content（只依赖 shared）

- `schema.ts`：`ContentPack` 与各实体 schema。`RelationDef` 有 `stage`（部门内唯一正整数，按升序输出）、`requirements/owner/onEnter/orgGrowth/adminDrag/distribution`、`power`，可选 `duration`；`LawDef` 有 `stage`（正整数，组内唯一且升序展示）、`requirements`、`softRequirements`、`modifiers`（数值中性默认档可为 `[]`）；`PolicyDef` 有 `key/title/category`（`tax` 仅综合税率，其余 `budget` 为占总预算比例）、`min/max/step/unit/defaultValue/help/linkage`、可选 `reviewQuarters/phaseQuarters`；`PromiseDef` 描述施政承诺的指标/比较方式/目标/关联群体/奖励与惩罚；`TechDef` 有 `requires/onResearch/modifiers`；`ToolDef` 描述政策工具成本、持续/冷却、目标修饰与 effects；`EventChoiceDef` 可选 `effectText`。
- `packs/base/`：唯一内置包（版本 2.7.0）。`groups.ts`（7 群体）、`sectors.ts`、`relations.ts`（8 条，带 `stage`：农业 estate1/smallholder2/agriCorp3/coop4，工业 workshop1/corporate2/coopInd3/stateInd4；农业合作社参数 `ideal76/min56/max96/laborShare0.80/investment0.24/innovation1.55/requirements{admin52,education44}`，农产公司保留 `investment0.42/innovation1.45/stage3`）、`laws/`（9 组 40 项，均带 `stage`；`suffrage.ts` 为政体，`election.ts` 为五档选举制度）、`events/`（27 个）、`techs.ts`（24 节点）、`tools.ts`（6 工具）、`policies.ts`（10 项：tax 18 + 9 项预算占比，默认合计 63）、`promises.ts`（6 施政承诺）、`portraits.ts`（8 张立绘 URL 表）、`endings.ts`、`help.ts`、`initial.ts`、`lawGroups.ts`、`prefs.ts`。
- `lawGroups.ts` 顺序约定：`POLITY` 之后紧接 `ELECTION`，保证选举法的 `set` 权重覆盖政体默认权重；`none` 的 `prefs` 全 0，但通过 `elections.incomeTopTwoOnly = 1`、`elections.incomeTopTwoCap = 5` 启用无选举经济收入前二分配与 5% 上限。
- `registry.ts`：`createBaseRegistry()`、`buildContentRegistry(packs)`、`validateRegistry()`、`DEFAULT_PACKS`；法律选项按 `stage` 升序（缺省按声明序 index+1）；`counts/defaultLaws/defaultPolicies`（含 `tools/promises` 计数）与 `promiseMap`。
- `validate.ts`：静态校验，返回中文错误列表；`validateLaw` 要求 `modifiers` 为数组，但允许数值中性默认档为空数组（不要再强制“至少一条修正”）。
- `format.ts`：`formatTechEffect(def, compact?)`、`describeEventChoice`。

### engine（纯逻辑，不依赖 DOM）

- `types.ts`：`GameState`（`schemaVersion: 7`）、`LogEntry` 结构化日志（`category/details/data`）、`toolHistory`、`policyLocks`、`policyTargets`（政策目标值）、`policyPlans`（在途审议/过渡方案：`from/to/phase/remaining/phaseTotal/passChance/cost` 等）、`lawCooldowns/relationCooldowns/toolCooldowns`、`agLand/railLevel`、`reports/pendingReport/reportBaseline/activePromise/promiseHistory`（报告与承诺）、`CommandResult` 失败码含 `pending_report`、`pending_policy`、`same_as_target`、`budget_exceeded`。
- `state.ts`：`createInitialState(content)`（含开局 `reportBaseline`、`policyTargets=defaultPolicies()`、`policyPlans={}` 与开场国号日志）、`normalizeState(state, content)`（设 `schemaVersion=7`，清洗报告/待阅/承诺字段、补齐目标、清理未知方案并把非法方案的目标回退为现行值，不对已有有限 `policies` 做 clamp）、`addLog(state, text, type, opts)`（含 `title/category/details/data` 与 `logSeq`）。
- `selectors.ts`：`selectSnapshot`、`currentMacro`、`recalculateSnapshot`、`settleSnapshot`。
- `rules/`：`conditions.ts`、`modifiers.ts`（`createBaseRules` 初始化 `elections.groupMult` 各人群为 1；`applyModifier` 对 `elections.groupMult` 按 `group` 施加 `applyOp`；`resolveRules(state, content, options)` 支持 `options.overrideLaw = {groupId, lawId}` 做不改状态的预览）、`requirements.ts`、`effects.ts`。
- `systems/`：`production.ts`（生产力/适配度/投入产出率/维护/分配 `distributionFor`/`effectiveWageShare`）、`economy.ts`（`computeEconomy(state, content, rules, capacityGdp?, relationOverride?)`、`makeMetrics(..., powers)`、`weightedGini`；v2.7 预算：`totalBudget = 名义 GDP × tax% + stateProfit`，先付法定利息 `debt×0.015`，剩余按九类有效占比分配，占比合计 >100% 等比压缩、未分配余额 `unallocatedBudget` 留国库；`publicA=spending.agriInvestment`、`publicI=spending.industrialInvestment`，行政不再是固定 GDP×5% 而按预算项并除以 `rules.admin.costMult` 得有效拨款占比 `adminFundingPct`；征收效率 `clamp(0.70 + admin/220 + adminFundingPct×0.025 + rules.tax.collectionMod + rules.tech.collection, 0.45, 1.25)×collectionMul`；`EconomyDetail` 新增 `totalBudget/unallocatedBudget/adminFundingPct/stateProfit/collection`，`Spending` 为行政/教育/科研/卫生/福利/基建/农业投资/工业投资/公共秩序九类+利息；含比例税/财产税/奢侈税/出口/国营上缴，并向 `politics.ts` 提供税前总收入 `incomes`）、`politics.ts`（`computePowers(state, content, rules, relationOverride?, incomesOverride?)`：先按投入口径算 raw，生产关系倍率为现行农业关系 `power` × 工业关系 `power`，可传可选 `RelationPowerOverride` 覆盖某部门当前关系；返回 `PowerResult`（`raw/shares/total/incomes/incomeShares/topTwo/incomeTopTwoRule`）；无选举规则启用时非前二各自取 `min(rawShare, incomeTopTwoCap)`、余额按前二 raw 比例分配；**最后**若 `regime.eliteMajorityFloor > 0`（仅 `monarchyAbs` 设 50.1）且地主+资本家合计低于下限，则按原比例放大到 50.1%、其余五类按原比例压到 49.9%；`effectiveRegimeLabel(state)` 返回「纯粹君主专制」/「皇帝至上的二元制」/空串；`relationPowerDetail`/`relationPowerFactor` 返回农业/工业/合计倍率明细；`previewPowers(state, content, groupId, lawId)` 返回改法前后 `{before, after}` 两套份额且不改 state；`previewRelationPowers(state, content, sectorId, relationId)` 返回生产关系替换前后七群体份额且不改 state；`supportFor`、`reformCost`、`reformDuration`、`toolCost`、政体与劳动法传导、`REFORM_SUPPORT_FLOOR = 25` 与 `reformSupportFloor(kind,key)`（`law`+`polity` 返回 0，其余返回 25）、`REFORM_PASS_CHANCE_MIN/MAX = 0.1/0.9` 与 `reformPassChance(support) = clamp(support / 100, 10%, 90%)`）、`systems/policies.ts`（新建：`policyKind`、`policyChangeCost = max(1, round((2 + 9×ratio) × regime.reformCostMult))`、`policyPassChance = clamp(0.25 + admin/250 + legitimacy/300 + stability/600 − 0.35×ratio, 0.1, 0.9)`、`policyReviewQuarters = clamp(round((def.reviewQuarters ?? 2) + regime.reformDurationMod), 1, 4)`、`policyPhaseQuarters = clamp(round((def.phaseQuarters ?? 3) + 4×ratio), 2, 6)`、`budgetTargetSum`、`processPolicyPlans`（审议失败日志「政策调整未通过」、通过「政策审议通过」、过渡完成「政策生效」；`policies` 表示实际生效值））、`rng.ts`（`nextSeed`、`pickWithSeed` 与确定性 `reformRoll(seed, turn, kind, key, target)`、`policyRoll(seed, turn, key, target)`，FNV-1a + `nextSeed` 归一化到 `[0,1)`，均不推进事件 seed）、`tech.ts`（v2.7 放慢：`techPointGain` 以 `0.34 + (education/70 + eduShare×0.034)×rules.education.tpMult + 0.77×sqrt(intellectuals/200) + researchShare×0.10 + rules.tech.tpRate×0.17` 为骨架，`max(0.2, raw×research.tpMult + research.tpFlat)`；13 个全程场景研究完成科技 13—16 个）、`events.ts`、`reforms.ts`（`startReform`：校验/门槛/资本 → 扣全额政治资本 → 掷值，失败 `reform_rejected` 不退资本、不损耗稳定、写 2 季冷却与日志；成功写 `pendingReform`、低支持稳定损耗与日志；`completeReform` 完成后写冷却；年金按年额记录、按季付 1/4）、`tools.ts`（`canUseTool/useTool` 六项政策工具）、`ending.ts`、`report.ts`（`maybeGenerateReport` 每 16 季生成待阅报告与七群体感悟、`buildReportMetrics` 16 项指标、`recommendedPromises`、`commandChoosePromise` 承诺约定、`commandDismissReport` 阅毕并结算承诺奖惩）、`advance.ts`（`pendingReport` 推进门禁、身份变化日志、调用 `processPolicyPlans`（在 `completeReform` 后、`settleSnapshot` 前，下一季经济演算读过渡后的有效值）、调用报告生成；部门自然技术增长改按教育占比/科研占比：农业 `0.015 + eduShare×0.0010 + researchShare×0.0020 + education×0.0006 + max(0, 适配度−0.78)×0.05`，工业 `0.019 + eduShare×0.0012 + researchShare×0.0025 + education×0.0006 + max(0, 适配度−0.78)×0.055`；行政目标 `8 + (12 + education×0.6 + eduShare)×min(1, adminFundingPct/3.5) + adminFundingPct`；教育增长 `clamp(((eduShare×0.25−1.2)×0.07 + (intelPop/200)×0.035)×rules.education.growthMult − education×0.0008, −0.25, 0.45)`；基建 `infraShare×0.011 + (agriShare+industrialShare)×0.0014 + rail×0.004 − infrastructure×0.0015`；`welfareLevel = welfareShare×0.22`；卫生影响自然增长/支持/稳定；公共秩序压低激进与提高稳定，但占比 >6% 后反扣支持；小市民迁移门槛 infra≥6；法律态度权重只统计 `Object.values(def.prefs).some(v => v !== 0)` 的“有倾向法律组”，均分 `0.36 / activeLawDefs.length`，`prefs` 全 0 的选举/框架法治组不稀释旧权重）、`commands.ts`（`commandSetPolicy`：区间/步长收敛、锁定或已有在途方案拒绝、目标等于现行值 `same_as_target`、九项预算目标合计 >100 拒绝 `budget_exceeded`、先扣政治资本并写 `policyTargets[key]` 与 review 阶段 `policyPlans[key]`，**不即时改 `state.policies`**；`commandSetPolicyLock` 防误触锁定、`commandUseTool`、`commandChoosePromise`、`commandDismissReport`）。
- `identity.ts`：`resolveIdentity(state, _content?)` 只按现行 `polity` 归入帝国档 / 共和国档 / 社会主义共和国档，输出固定的国号、中央机构与六部会名（`_content` 仅兼容旧调用保留）；`diffIdentity(before, after)` 输出跨档变化明细（不落盘）。
- `explain.ts`：`explainMetric(key, state, snapshot, content)` 生成可点击数值解释（`kpi:/prod:/market:/fin:/tech:/policy:/tool:/group:/law:/relation:` 键族）；`group:<id>:power` 列出经济收入贡献（税前总收入与排名）、农业关系倍率、工业关系倍率、合计生产关系倍率、无选举分配规则（前二/份额上限）及其对改革支持/通过概率的传导；改革支持度解释列出当前政体、当前选举制度、现行农业/工业生产关系、生效权重、精英否决、最低支持门槛、通过概率、失败代价与成本/时长。
- `diagnostics.ts`：`diagnose(state, snapshot, content)` 主要矛盾诊断。
- `index.ts`：引擎公共出口（含 report/identity API）。

### persistence（不依赖 app）

- `saveSchema.ts`：`SAVE_FORMAT='production-order-save'`、`SAVE_SCHEMA_VERSION=7`、`SAVE_KEY_V7='production-order-save-v7'`、`SAVE_KEY_V6/V5/V4/V3`、`SaveEnvelope`、`LegacyV6Envelope`、`LegacyV5Envelope`、`LegacyV4Envelope`、`StorageLike`、`createMemoryStorage`、`isSaveEnvelope`、`isLegacyV6Envelope`、`isLegacyV5Envelope`、`isLegacyV4Envelope`、`isLegacyV3Save`。
- `migrations.ts`：`migrateV6ToV7`、`migrateV5ToV7`/`migrateV4ToV7`/`migrateV3ToV7`（旧 `migrateV5ToV6`/`migrateV4ToV6`/`migrateV3ToV6` 与 `migrateV3ToV5/migrateV4ToV5/migrateV3ToV4` 兼容别名保留并最终返回 v7）。`convertPoliciesToV7`：`denom = max(tax+5, 5)`，旧 GDP 比例 `/denom×100` 换成总预算占比；`publicInvestment` 按旧 `investmentAg` 比例拆入 `agriInvestment`/`industrialInvestment`；旧固定行政 5% GDP 拆为 admin 3.6、research 0.6、health 0.5、order 0.3；超过 100% 等比压缩并尊重 `min/max`；写 `policyTargets={...policies}`、`policyPlans={}`。v3/v4 先统一深拷贝并映射为 v5 口径：旧 5 群体→7 群体并重标 6,480 万人口/9,450 百万财富；`suffrage→polity`、`consumption→proportional`、`censorship→prohibit`；货币量纲 ×21、部门资本 ×2.4/库存 ×2；重设民生基准与 reference，再走 `migrateV5ToV6`（补齐报告/承诺）与 `migrateV6ToV7`（`reportBaseline` 可空，首份报告用 `history[0]` 保底；`upgradeLegacyState` 不提前 `normalizeState` 以免删旧政策键）。
- `reconcile.ts`：`reconcileState(state, content)` 清理未知科技/法律/人群/部门/事件/改革/政策锁定/冷却/工具历史/修正与字段不完整的报告/未知承诺/未知 `policyPlans`（报告上限 24；清理方案时把对应目标回退为现行值并 warning），缺失默认回退并返回中文 warning。
- `index.ts`：`createSaveRepository(storage, content)` 返回 `{load,save,clear}`。load 顺序 v7 信封 → v6 信封迁移 → v5 信封迁移 → v4 信封迁移 → v3 迁移，迁移后写回 v7（保留旧键）；`migratedFrom` 可取 `'v6'/'v5'/'v4'/'v3'`；损坏返回 null。`createBrowserStorage()` 不可用时回退内存。

### app（展示与交互）

- `store.ts`：`createStore`，持有 `{state, snapshot, ui}`（`ui` 含 `logFilter/toolTargets`）；`refresh` 重算快照，`persist: true` 时写入存档；`replaceState` 重新开局；初始 ui.modal 在存在待阅报告时自动指向 `report`。
- `actions.ts`：统一委托 click/input/change/keydown/Escape/backdrop。`data-action` 含 next-turn/help/close-modal/settle/confirm-settle/research-tech/open-relation/open-law/choose-relation/choose-law/event-choice/restart/ending/export-log/export-json/explain/use-tool/toggle-policy-lock/**submit-policy**/filter-log/**open-group**/**open-report**/**choose-promise**/**dismiss-report**；`data-policy` 滑杆与 `data-policy-num` 数字输入只更新草稿与 `#policy-value-*` / `#budget-preview`（`collectEnabledDrafts` + `refreshBudgetPreview`），点 `data-action="submit-policy"` 才调用 `commandSetPolicy`；锁定或方案在途时滑杆/数字/提交禁用；失败码 `pending_policy/same_as_target/budget_exceeded` 有中文 toast；`data-tool-target` 选择鼓动对象；`data-group`/`data-report` 指定打开对象。待阅报告的关闭按钮、遮罩与 Esc 被忽略，只能 `dismiss-report`；`next-turn` 在待阅时强制打开报告，推进成功按 gameOver→ending、pendingReport→report、currentEvent→overview 的顺序切换。
- `components/`：`shell.ts`（更新稳定节点、`emblemSVG(state)`、用 `resolveIdentity` 写 `#brand-subtitle` 与 `document.title`、待阅报告强制弹窗）、`kpi.ts`（六项 KPI 可点击解释）、`primitives.ts`（`explainBtn`、`logsHTML`、`logFilterHTML` 含 `report` 分类、`relationCard`（含上层建筑倍率标签）、`relationPowerTagsHTML`、`powerPreviewHTML`、`marketHTML`、`powerHTML`）、`portrait.ts`（`portraitHTML` 立绘卡片，失败时切换 `.missing` 并显示内联 SVG 剪影 fallback）、`diagnostics.ts`、`event.ts`。
- `views/registry.ts` + 六视图：overview（施政记录条）/production（动态部会导语）/tech/finance/politics（身份卡、六部会、七群体卡与立绘入口）/history（历次施政报告档案）；财政页（`views/finance.ts`）含 10 项政策（tax + 9 budget）当前值/目标值、数字输入与锁定、草稿预算试算、提交审议、在途方案进度（审议中/过渡生效中、已付政治资本、剩余季度、进度条）、工具卡；政治页显示 `effectiveRegimeLabel`（纯粹君主专制/皇帝至上的二元制）与精英多数说明；历史含 7 张走势图、报告档案与筛选/完整日志。
- `modals/registry.ts` + relation/law/help/settle/ending/explain/**report**/**group**；`ModalState` 为 `relation|law|help|settle|ending|explain|report|group`（`explain` 带 `key` 与可选 `back`；`report` 带可选 `reportId`；`group` 带 `groupId`）。`modals/report.ts` 展示 16 项指标变化、承诺与七群体感悟；`modals/group.ts` 展示大立绘、8 项统计、政治权力的生产关系合计倍率（明细在 `title`）与四档态度、近五份报告趋势；`modals/law.ts` 顶部渲染 `law-stages` 演进条与“第 N 阶”徽标，并常驻显示当前政体与实际形态（`effectiveRegimeLabel` 非空时显示「纯粹君主专制」/「皇帝至上的二元制」）、当前选举制度与现行农业/工业关系；加权支持低于门槛的非现行选项显示「支持不足」徽标、红字提示并禁用（政体组豁免）；对 `election` 组在非现行选项卡内调用 `previewPowers` 并经共享 `powerPreviewHTML` 渲染七人群“现行 → 推行后”份额条（`.power-preview*`），并展示主要受益前二与合计 100%。`modals/relation.ts` 同样显示 `支持不足` 门槛状态、政体实际形态标签与“第 N 阶”徽标、顶部说明当前农业/工业关系对权力份额与精英否决的塑造；每个选项经 `relationPowerTagsHTML` 显示上层建筑倍率标签，非现行选项调用 `previewRelationPowers` 与 `powerPreviewHTML` 渲染七人群推演（4 选项、1 现行 → 3 份预览、21 行）。`views/politics.ts` 导语与“改革支持率如何计算”及 `help.ts` 同步现行生产关系说明。
- `svg/`：`era.ts`（`eraOf(state)` 五阶段）、`heroScene.ts`、`sectorArt.ts`、`emblem.ts`、`icons.ts`、`charts.ts`、`medal.ts`；`styles/`：tokens/base/components/views/responsive 五份 CSS，由 `scripts/build.mjs` 内联进模板 `src/index.html`。
- `src/main.ts`：`bootstrap()` 装配注册表、浏览器存储仓库、store，订阅 `renderApp`，绑定交互，首渲染并落盘；若读档已结束则打开结局弹窗。

## 5. 修改指南

### 新增/调整内容

优先只改 `src/content/packs/base/`，遵循 `docs/CONTENT_GUIDE.md`：

1. 声明数据（法律选项/科技/事件/关系/工具/政策），确保 `modifiers`、`condition`、`effects` 使用已注册键与路径，`prefs` 覆盖全部 7 类人群。
2. 不要把效果只写进 `effect` 文案；必须落入 `Modifier` / `onResearch` / `onEnter` / `effects` 并由引擎消费。
3. 事件选项若提供 `effectText`，必须与 `effects` 的直接后果一致。
4. 条件不得与现行制度冲突（股份公司生效后不触发新厂选址事件；工厂法生效后不触发罢工事件；专利事件要求 5 项科技），同一事件不会连续触发。
5. 运行 `npm run validate:content` 与相关测试；视图/弹窗已动态遍历注册表，无需改数量文案。
6. 新增数值/政策后同步 `src/engine/explain.ts` 的键族与说明，并在对应视图加 `explainBtn`。
7. `reconcileState` 已处理未知/缺失内容回退；若新增状态字段，需同步 `createInitialState`、`normalizeState` 与迁移/对齐逻辑。
8. 法律选项必须声明 `stage`（组内唯一正整数，按由落后到先进排列；`registry` 仍会对缺省项用 index+1 兜底，`validate` 会校验）；**生产关系也必须声明 `stage`**（部门内唯一正整数；当前农业 estate1/smallholder2/agriCorp3/coop4，工业 workshop1/corporate2/coopInd3/stateInd4；农业合作社必须排在农产公司之后，弹窗显示“第 N 阶”）。新增言论类法律须同时考虑 `prohibit/censorship/license/free` 的机制差异与 `expressionStage` 指标。新增施政承诺须在 `PromiseDef.metric` 中选用 `report.ts` 支持的指标，`reward/penalty` 数值写正数幅度，由验收逻辑按兑现/失信赋号。
8.1 **新增法律组/框架型法律**：默认档原则上复用现状或数值中性（`modifiers: []` + `prefs` 全 0）；`election` 的 `none` 是特例，通过 `elections.incomeTopTwoOnly/incomeTopTwoCap` 执行经济收入前二与 5% 上限。若该组 `prefs` 全 0，确认 `advance.ts` 的 `activeLawDefs` 过滤仍然生效。涉及权力权重的组放在 `POLITY` 之后；若新增选举类参数，只能加在权重、人群倍率或“无选举”前二规则上，并先跑 `previewPowers` 与黄金基线。新增法律组要同步更新 `tests/content/content.test.ts`、`tests/engine/mechanics.test.ts` 的组数/选项数断言（当前 9 组 / 40 项），并补该组的专项机制测试。
8.2 **新增法律组后的旧档兼容**：无需升 `schemaVersion`（当前为 7）；确认 `normalizeState` 用 `content.defaultLaws()` 补缺键、`reconcileState` 能把未知选项回退为默认并 warning，并补持久化测试。
9. 国号、中央机构、六部会名由 `engine/identity.ts` 纯函数按现行政体三档固定输出；调整档位映射需同步 `tests/engine/mechanics.test.ts` 的三档身份用例与设计说明对应表，并保持各视图导语通过 `resolveIdentity` 取部会名而不硬编码。
10. 新增立绘：把 Anima 源 PNG 压成 640×853 WebP 放 `assets/portraits/<id>.webp`，用 `lark-cli drive +html-image-upload --file assets/portraits/<id>.webp` 取 `data.url` 填入 `portraits.ts`；不要改 `components/portrait.ts` 的 fallback 契约，不要把 Base64 或相对路径写入源码。

### 修改引擎/规则

- 先读 `src/shared/dsl.ts` 与 `src/engine/rules/*`；新增修正键/路径/效果目标要同时更新 `shared` 清单、规则执行与校验。
- `advanceQuarter` 内部已处理 reference、季度末 `metrics` 结算、结构化日志与冷却递减；不要在命令或 store 中额外调用 `recalculateSnapshot`（财政页与政策预览的即时试算除外）。
- `computeEconomy` 单位口径：实际 GDP 用于增长与民生评价；名义 GDP 用于财政预算、税基与债务占比；比例税提高征收效率；财产税按财富存量征税、进入 `taxRevenue/treasuryNet`，行政低时打折；奢侈税来自工具箱或税制；土地年金按年额记录、按季支付 1/4，退回庄园终止。
- 法律/生产关系改革：硬前置不满足、目标等于现行制度、冷却中或已有待决改革必须被 `startReform` 拒绝；**加权支持低于 `reformSupportFloor(kind,key)`（默认 25%，仅 `law`+`polity` 豁免为 0）时必须返回 `support_too_low`**（在承载检查之后、扣资本之前），不扣政治资本、不改稳定、不写 `pendingReform`。通过门槛且资本足够后，先扣全额政治资本，再按 `reformPassChance(support) = clamp(support / 100, 10%, 90%)` 与 `reformRoll(state.seed, state.turn, kind, key, target)` 判定：**掷值 ≥ 概率时返回 `reform_rejected`**，不退还资本、不损耗稳定、不写 `pendingReform`，该法律组/生产部门 `lawCooldowns`/`relationCooldowns` 设为 2 并写「改革未获通过」日志（`polity` 组同样参与概率判定）；掷值 < 概率才写 `pendingReform` 并结算低支持稳定损耗。`reformRoll` 不推进 `state.seed`，同存档/回合/目标结果一致，不得改成推进事件 seed 或引入新状态字段。法律 4 季、生产关系 3 季（内容可覆盖 `duration`）；完成后同组冷却 8 季 / 同部门生产关系冷却 16 季。支持率门槛与通过概率只作用于准入与启动判定，禁止改动 `supportFor/reformCost/reformDuration` 公式；政体/选举制度/现行生产关系通过权力份额与精英否决影响支持率与通过概率。失败分支已在 `actions.ts` 以 `persist: true` 刷新，避免已扣资本/冷却/日志丢失。
- 政策工具统一走 `canUseTool/useTool`：消耗政治资本（受政体倍率影响）与国库，写入临时修正、冷却、工具历史与日志；鼓动类工具必须指定有效人群。
- 政策调整统一走 `commandSetPolicy`（min/max/step 收敛、锁定/在途方案拒绝、NaN 拒绝、同目标 `same_as_target`、九项预算目标合计 >100 拒绝 `budget_exceeded`）：**先扣政治资本并登记 `policyTargets`/`policyPlans`（review 阶段），不即时改 `state.policies`**；`processPolicyPlans` 在季度末推进——审议 `policyReviewQuarters` 季后用确定性 `policyRoll` 判定（失败：日志「政策调整未通过」、回退目标、不退资本、本季起可重提；通过：进入 `phasein` 阶段，`policyPhaseQuarters` 季内现行值线性过渡到目标，完成写「政策生效」）。锁定走 `commandSetPolicyLock`。改动审议/过渡/预算公式会改变 22 场景基线，必须重跑 `budget.test.ts`、`golden.test.ts` 并按有意变更重建基线。新增/调整预算项要同步 `economy.ts` 的 `Spending` 分配、`advance.ts` 联动、`policies.ts` 默认季数、迁移换算与 `budget.test.ts`。
- 施政报告每 16 季（`state.turn % 16 === 0`，`dueTurn = turn + 16`）由 `maybeGenerateReport` 在季度结算后生成，写入 `state.reports`（上限 24）与 `pendingReport`；存在 `pendingReport` 时 `advanceQuarter` 返回 `pending_report`，只有 `commandDismissReport` 可清除待阅并同时验收 `activePromise`（兑现/失信只作用于政治资本、稳定与目标群体支持）。报告只读历史/基线，不参与经济数值结算；禁止让承诺奖惩直接改产出、税率或库存，否则破坏黄金基线。
- `identity.ts` 为纯状态推导（只按现行 `polity` 三档），不写入 `GameState`；`advanceQuarter` 仅在跨越政体档位时写 `国号与官制变更` 日志（category `politics`），同档政体变动（如君主专制 → 君主立宪）不写。
- 权力/选举/生产关系规则：`computePowers` 先按三类权重算 raw，再乘 `groupMult × 生产关系 power 倍率`（现行农业关系 `power` × 工业关系 `power`，未列人群按 1 计），归一到 100%；若启用无选举规则（`incomeTopTwoOnly > 0`），按 `computeEconomy(...).incomes` 税前总收入排序取前二，非前二各自取 `min(rawShare, incomeTopTwoCap)`，余额按前二 raw 比例分配；**最后**应用 `regime.eliteMajorityFloor`（仅 `monarchyAbs` 为 50.1）：地主+资本家合计低于下限时按原比例放大到 50.1%，其余五类按原比例压到 49.9%，因此君主专制下五档选举预览中地主+资本家均为 50.1%。`effectiveRegimeLabel(state)` 按「君主专制+无选举=纯粹君主专制 / 君主专制+有选举=皇帝至上的二元制」输出，供政治页与法律/关系弹窗展示。8 条基础生产关系必须全部声明非空、正数的 `power`，不要硬编码关系 ID，也不要为某个关系单独改公式。只影响份额的预览必须走纯函数 `previewPowers`（改选举法）或 `previewRelationPowers`（改生产关系），均基于 `resolveRules` / 关系覆盖参数与覆盖后的收入，不写 `GameState`。任何对全体人群同乘的标量都会在 `raw / Σraw` 中约掉，不要加进公式或 `modifierKeys`。生产关系 `power` 直接进入 `supportFor`、精英否决、通过概率与稳定，改数值会改变 22 场景黄金基线：必须跑 `relationPower.test.ts`、`elections.test.ts`（无选举下前二随经济结构变化；非 `none` 选举按权重/人群倍率重排份额）、`golden.test.ts` 并在确认有意后重建基线。`elections` 与 `economy` 已解除循环依赖：`weightedGini` 归 `economy.ts`，`computePowers` 可接收外部 `incomes`，`makeMetrics` 必填 `powers`。

### 修改界面/样式

- 新增 SVG 优先复用 `src/app/svg/` 与 CSS 变量；`shell.ts` 负责整体刷新，视图返回 HTML 字符串。叙事性图形用 `era.ts` 的阶段状态驱动，保持与年代/制度一致。
- 保留 `data-action`、`data-tab`、`data-law`、`data-sector`、`data-tech`、`data-policy`、`data-policy-num`、`data-policy-lock`、`data-action="submit-policy"`、`data-tool`、`data-tool-target`、`data-explain`、`data-filter`、`data-group`、`data-report` 等委托入口以及 `#view`、`#nav`、`#kpis`、`#settle-btn`、`#next-turn`、`#brand-subtitle`、`#modal-backdrop`、`#modal`、`#budget-preview` 稳定节点，供 E2E 复用。
- 修改后检查 1410×758、492×702（Windows 下 `shot.py` 会把 375 请求钳到约 492，汇报以实测为准）无横向溢出，科技三列、7 群体网格、身份卡六部会、法律阶段演进条、选举法 5 选项 × 4 份 7 人群权力推演（`.power-preview-row` 共 28 行、非选举法律弹窗无推演块）、生产关系弹窗倍率标签与 4 选项 × 3 份 7 人群推演（`.power-preview-row` 共 21 行）、关系卡标签、群体档案合计倍率、工具箱、日志筛选、施政报告/群体档案/法律弹窗与环形图正常；待阅报告阶段隐藏关闭 × 且 next 按钮禁用。

### 存档与状态

- 当前状态 `schemaVersion: 7`，存档键 `production-order-save-v7`；不要随意改键名/版本号。v6/v5/v4/v3 存档由迁移层自动升级到 v7，旧键保留。`policies` 始终是实际生效值，`policyTargets` 是目标值，`policyPlans` 是在途审议/过渡方案（`phase: 'review'|'phasein'`）。
- 给状态增加字段时：在 `createInitialState()` 初始化，在 `normalizeState()` 给旧档补默认值，在 `migrations.ts` 的 `migrateV6ToV7`（及 v5/v4/v3 入口）补映射，在 `reconcileState()` 校验内容引用，并补持久化测试。
- 不把临时 UI 状态（弹窗是否打开、`details` 展开状态、日志筛选）写入核心状态；`ui.logFilter/toolTargets` 仅存在于 store。`pendingReport` 是核心状态（影响推进与存档），`ui.modal` 仅在初始化时响应它。

## 6. 验证清单

改完后至少运行 `npm run check`，并按涉及范围补充：

1. **自动测试**：`tests/golden.test.ts`（22 场景基线，`golden-v5.json` 数值口径 + v7 日志文本；v2.3 起按改革通过概率重建、v2.4 按生产关系权力倍率重建、v2.5 按数值平衡重建、v2.6 按无选举经济收入前二规则重建、v2.7 按预算/科技/政策审议/精英多数新口径整体重建：13 全程场景 1 协同 A、7 增长与分化 B/C/D/E/F/G/I、3 渐进 noAction/H/J、2 财政崩溃 K 年 29 / L 年 38.25，early12 未完成，其余 early 增长与分化）、`tests/content/content.test.ts`（内容校验、扩展包、法律 stage/言论四档、生产关系 stage、施政承诺、report/group 弹窗、选举法/生产关系弹窗权力推演与通过概率/失败代价提示、关系卡标签与解释器冒烟、v2.7 财政页 10 项预算占比/草稿/提交/审议中状态与“纯粹君主专制/皇帝至上的二元制”标签）、`tests/engine/mechanics.test.ts`（40 法律/分阶校验/24 科技/27 事件/工具/锁定/农产公司/解释器/结局、报告门禁与承诺奖惩、三档固定身份、25% 支持率门槛与政体组豁免、通过概率/确定性掷值/失败扣款与 2 季冷却、政策审议失败回退与过渡生效）、`tests/engine/balance.test.ts`（政治资本恢复区间、对数民生初值与初始财政净额（占名义 GDP 2%—4.5%）、五类常规结局可达与全程增长上限）、`tests/engine/budget.test.ts`（新建：税率定总预算、九类预算联动、公共秩序 >6% 反扣支持、福利、征收效率与行政拨款占比）、`tests/engine/techPacing.test.ts`（新建：初始科技点产出区间、高预算产出增幅、低/默认/中/高四条 320 季路径完成 8—12/10—14/13—17/16—20 项、单一路径不能点满、200 季前不出现第 8 层科技）、`tests/engine/relationPower.test.ts`（8 条关系 power 声明与数值、农业合作社 stage 4 晚于农产公司 stage 3 及参数、非无选举下 computePowers 份额变化、无选举下前二与 5% 封顶随农业生产关系切换、农业×工业倍率叠乘、previewRelationPowers 纯函数与实装一致、生产关系→支持率/通过概率/精英否决传导、君主专制×五档选举地主+资本家≥50.1% 与二元制标签、非君主专制不触发下限）、`tests/engine/elections.test.ts`（五档选举、无选举经济收入前二与 5% 封顶、默认前二与政体权重、非 none 绝对排序与预览/实装一致、无选举预览、加权支持与解释器、跨门槛、承载门槛）、`tests/persistence/persistence.test.ts`（v6→v7 政策预算换算、v3/v4/v5→v7 迁移、v7 往返、缺 `election` 旧 v6 补 `none`、未知选举法 reconcile、政策方案存读续跑、损坏回退、reconcile 报告与承诺）。
2. **浏览器冒烟/E2E**：加载无控制台报错；六页切换；每页 SVG 非零尺寸；研究科技；打开法律弹窗查看阶段演进条、通过概率、失败代价提示并启动改革（含构造一次必败尝试验证 toast/扣资本/「冷却中」/日志/存档持久化与 2 季后恢复）；核对政治页初始显示“纯粹君主专制”，切到地产选举制后显示“皇帝至上的二元制”，选举弹窗每个选项推演地主+资本家合计 50.1%；打开选举制度弹窗核对 5 张卡、4 份推演、28 行、无选举规则与预览前后变化（现行无选举 52.1/23.7/5.0/5.0/5.0/4.2/5.0 → 地产自耕农/雇农受益等）与弹窗纵向滚动无横向溢出；打开生产关系弹窗核对 4 张卡、3 份推演、21 行、农业顺序为庄园第 1 阶→小农第 2 阶→农产公司第 3 阶→农业合作社第 4 阶、倍率标签（如“地主 ×1.35”“小市民 ×1.1”）与主要受益，确认总览/生产页关系卡有当前倍率标签；打开群体档案核对“生产关系倍率 ×合计”；打开地主/工人权力 `ⓘ` 核对当前选举、人群选举倍率、农业/工业/合计生产关系倍率、经济收入贡献排名与无选举分配规则；打开改革支持度 `ⓘ` 核对“现行生产关系”与无选举前二说明；财政页 10 项政策（tax + 9 项预算占比）草稿滑杆/数字输入与锁定试算预算预览，点“提交调整”验证先扣政治资本、显示“审议中”且控件禁用、到期后通过并进入“过渡生效中”线性生效或失败回退且不退资本、日志/存档可续跑；使用政策工具（含选择鼓动群体）；处理事件；推进 16 季触发首份施政报告（16 指标、7 群体感悟、承诺选择、关闭强制与 next 禁用）；在历史页回看报告档案与日志筛选 `report`；验证三档国号副标题与政治页身份卡（初始“澜川帝国 · 帝国内阁”及对应六部会；政体切到总统制/委员会制后跨档切换并写日志，君主专制→君主立宪不切换）；写入 v7 存档；旧 v6 存档读入后迁移到 v7 并继续推进；提前结算→结局弹窗→关闭回看历史→重新开局；日志导出。
3. **响应式**：1410×758、492×702（Windows 实测宽随窗口/钳制变化，按 `shot.py` 输出记录）六个标签无横向溢出，法律（尤其选举弹窗）/群体/施政报告弹窗内容与按钮在视口内且仅纵向滚动。
4. **旧档迁移**：`tests/fixtures/v3-save.json` 经仓库加载后 `migratedFrom='v3'`、7 群体含 intellectuals、法律映射（polity/expression）与回合保留、补 v7 报告/政策目标/方案字段、可继续推进。该 fixture 与 `golden-v5.json` 为当前有效资料，清理前先确认引用关系，不要误删。
5. **清理**：临时脚本、截图、调试文件放 agent 工作区，不留在项目目录；清理废弃文件前先全仓库检索引用，再确认 `git status` 只包含预期变更。

## 7. 交付

- 构建产物是根目录 `生产与秩序.html`（`npm run build` 输出，单文件自包含）。
- 如项目已有线上版本，发布时复用原应用而不是新建。发布前重读 `html` skill 的 `SKILL.md` 与 `scripts/shot.py` 说明，按其 `+deploy --app-id` / `+release-get` 流程执行。
- 交付说明只说清改了什么、验证了什么；不要在回复正文粘贴线上链接，使用 `present_files` 交付 `online_url`。
- 不要为了让页面“看起来更丰富”而堆砌装饰：新增 SVG 或动效必须服务于信息层级，且不得遮挡数据、按钮或弹窗。

## 8. 经验教训与操作纪律

以下条目是跨版本迭代踩坑后形成的长期规则；接口与修改步骤见第 4、5 节，验证项见第 6 节，避免在别处重复展开。

- **先基线、后改数值**：新增法律组、参数或修正前先确认 22 场景黄金基线是否应保持不变；普通法律组默认档应完全中性（`modifiers: []`、`prefs` 全 0，`validateLaw` 允许空数组），不要为通过校验给默认档塞无效修正。v2.6 的 `election/none` 是有意的非中性规则（经济收入前二 + 其余至多 5%），v2.7 的预算/科技/政策审议/君主专制下限同样是有意的口径变更；改动任何权重、税率、预算占比、生产关系的 `power`/参数/`stage`、科技点公式或政策审议规则，都必须整体重建 `golden-v5.json` 并说明原因。
- **长期标定必须看分布**：线性民生指数会在 80 年膨胀到四位数，现为按人口加权的对数实际收入 `100 + 55 × ln(实际收入 / 开局实际收入)`（开局 100），结局综合评分民生项上限 220；增长 runaway 的根源是资本形成与开工率，最终季度资本形成系数为农业 0.007 / 工业 0.009、需求开工率下限为潜在产出 35%。v2.7 起行政不再是固定 GDP 的 5%，而是占法定总预算比例的预算项（默认 24%），总预算 = 名义 GDP × 综合税率 + 国营上缴，先付息再按九类有效占比分配，默认九项合计 63%，初始季度财政净额约 +52.1（名义 GDP 的 2.34%）；政治资本每季恢复 `1.4 + 行政÷50 + 合法性÷80` 不变；科技点公式与部门自然技术增长放慢后，13 个全程场景研究完成科技 13—16 个。v2.7 口径下 13 个全程场景：1 个协同现代化（A，年均约 2.0%，民生约 173）、7 个增长与分化（B/C/D/E/F/G/I，年均 1.59%—1.74%）、3 个渐进改良（noAction 1.03%/民生 112.5、H 1.23%、J 1.28%）、2 个财政崩溃（K 第 29 年、L 第 38.25 年）；8 个早期场景中 early12 未完成，其余增长与分化。`balance.test.ts` 另以 200 季 noAction 触达“未完成的腾飞”、高税零支出触达“停滞的任期”。任何全局标定都要先用 22 场景探针看中位数、极值与提前失败年份，再锁定 `balance.test.ts`、重建黄金基线、更新设计说明 3.7 与版本记录。**预算必须用法定总预算口径**：不要改回“总预算 = 实际税收 + 国营上缴”的固定点迭代——那会让高占比预算永不赤字、财政崩溃结局不可达；实际征收低于法定预算时产生赤字→债务→财政危机。
- **态度权重防稀释**：`advanceQuarter` 计算法律态度支持时只纳入至少一个人群 `prefs` 非零的法律组并均分 0.36；新增 `prefs` 全 0 的框架型法律组不得分走旧组的权重，改动此逻辑必须重跑黄金基线。
- **政策审议与过渡（v2.7）**：`commandSetPolicy` 先扣政治资本、写目标与 `policyPlans`（review），**不直接改 `policies`**；`processPolicyPlans` 在季度末（`completeReform` 之后、`settleSnapshot` 之前）先审议再线性过渡。`policyRoll(seed, turn, key, target)` 与 `reformRoll` 一样只读 `state.seed`、不推进它，不得改成消耗事件 seed；失败不退资本、不写 `policies`、目标回退、本季起可重提；通过后 `phaseQuarters` 季过渡写入的是“有效值”，测试与基线统一以 `advanceQuarter` 推进后的 `policies` 为准。`budgetTargetSum` 只统计 `category === 'budget'` 的九项，税率不占 100% 额度。不要为让预览“即时生效”在 `actions.ts` 里改 `state.policies`。\n- **改革概率与失败路径**：支持率门槛为 `REFORM_SUPPORT_FLOOR = 25`（`law`+`polity` 豁免为 0），低于门槛返回 `support_too_low`、不扣资本；通过概率为 `clamp(support / 100, 10%, 90%)`。`reformRoll(seed, turn, kind, key, target)`（FNV-1a + `nextSeed`）只读 `state.seed`、不推进它，不要改成消耗事件 seed 或引入新 RNG 字段。每次尝试先扣全额政治资本，`reform_rejected` 不退资本、不损耗稳定、不写 `pendingReform`，该法律组/生产部门冷却 2 季并写日志；`actions.ts` 的 `choose-law`/`choose-relation` 失败分支须 `store.refresh({ persist: true })`。`goldenScenarios.ts` 对 `reform_rejected` 在冷却后重试同一步；单测/内容测试用 `tests/helpers/reformAttempt.ts` 的 `startReformWithRoll(..., 'pass'|'fail')` 控制掷值并在调用后恢复 seed，不依赖初始 seed 碰巧通过，也不在生产代码留测试后门。
- **归一化份额没有全局公因子**：`computePowers` 以 `raw / Σraw` 归一，对所有人群同乘的 `turnout` 式参数必然约掉，已删除；选举效果只能通过覆盖三项权重与 `elections.groupMult` 表达，新增参数须用 `previewPowers` 实测份额变化。`previewPowers` 只读 `resolveRules(..., {overrideLaw})`，`previewRelationPowers` 只读 `resolveRules` + 关系覆盖参数与经济收入，均不得写 `GameState`；`law.ts` 只在 `groupId === 'election'` 且非现行卡渲染权力推演，`modals/relation.ts` 仅对非现行关系调用并复用共享 `powerPreviewHTML`。
- **无选举只在前二群体中分配权重**：`elections.incomeTopTwoOnly = 1` 与 `elections.incomeTopTwoCap = 5` 仅随 `election/none` 启用。`computePowers` 用 `computeEconomy(...).incomes` 的税前总收入排序取前二（初始为地主/资本家，收入占比约 28.0%/15.4%，最终份额约 52.1%/23.7%），非前二各自取 `min(rawShare, 5%)`（原始低于 5% 的保留，如知识分子约 4.2%），余额由前二按 raw 比例分配；为此 `weightedGini` 在 `economy.ts`，`computeEconomy` 支持关系覆盖，`makeMetrics` 接收 `powers`。生产关系会改变前二：小农制→自耕农/工人，农业合作社→自耕农/雇农，农业公司→资本家/工人，股份公司或工人合作社→地主/工人，国营工业→地主/自耕农。`computePowers`、快照与改革支持率必须保持同一参考 GDP 口径，避免界面与引擎支持率分叉。v2.6 后测试不再用“相对无选举的增量前二”，改为验证非 `none` 绝对份额排序、预览/实装一致与 `none` 前二/5% 封顶；文案随规则同步，不宣称旧增量口径。**君主专制下限**：`monarchyAbs` 只有它把 `regime.eliteMajorityFloor` 设为 50.1，且必须在无选举前二/5% 封顶之后最后执行；地主+资本家合计低于 50.1% 时按二者原份额比例放大到 50.1%、其余五类按原比例压到 49.9%。测试必须覆盖君主专制×五档选举合计 50.1%、非君主专制（如君主立宪/总统制）不触发（如普选制地主+资本家 3.5%）、`effectiveRegimeLabel` 两个标签及空串。
- **生产关系倍率既改权力也改既有口径**：8 条关系必须声明非空正数 `power`（不得硬编码关系 ID），农业与工业倍率相乘进入 `computePowers`：租佃庄园地主 ×1.35/雇农 ×0.90、小农制自耕农 ×1.20、农业合作社自耕农 ×1.15/雇农 ×1.10、农产公司与股份公司资本家 ×1.25、手工业作坊小市民 ×1.10、工人合作社工人 ×1.35/资本家 ×0.85、国营工业工人 ×1.20/知识分子 ×1.10/资本家 ×0.80。此前曾出现 3 条关系缺 `power`、合作社反而压低自耕农（×0.9）的问题；初始生产关系（租佃庄园 + 手工业作坊）会改变所有场景的权力份额、稳定、改革路径与日志，属有意数值变更。手工业作坊草案 ×1.20 曾倒置资产选举制下旧增量排序，最终校准为 ×1.10；v2.6 虽然改用绝对份额口径，倍率继续保留。以后调整任何 `power` 都要重跑 `relationPower.test.ts`、`elections.test.ts` 与黄金基线，并同步设计说明倍率表。
- **固定三档国号与官制**：`identity.ts` 用 `polityTier` 表驱动，只按现行 `polity` 归入帝国档（独裁专制/君主专制/君主立宪制）、共和国档（总统制/半总统制/议会制）、社会主义共和国档（委员会制），输出澜川帝国·帝国内阁、澜川共和国·共和国内阁、澜川社会主义共和国·人民委员会及各自六部会固定名称。年代只留作 `eraLabel/phase` 时代徽标；同档政体变更（如君主专制→君主立宪）不得写“国号与官制变更”，只有跨档才写日志；身份不落盘，旧存档历史报告保留已存储名称，不回溯改写。
- **发布版本号与存档兼容标识解耦**：应用与内容包版本当前为 `2.7.0`（重排映射：`v5.x→v1.x`、`v6.0.0–v6.6.0→v2.0.0–v2.6.0`、`v2.7.0` 为本次预算/科技/政策/精英多数版本），但 `schemaVersion` 为 7、存档键为 `production-order-save-v7`；旧键 `production-order-save-v6/v5/v4/v3`、迁移标识、`SAVE_KEY_V6/V5/V4/V3`、`tests/fixtures/golden-v5.json` 文件名与 `v3-save.json` 都是兼容/测试标识，不得改名。版本重排只改 `package.json`、`package-lock.json`、`BASE_PACK.version`、文档与展示用版本名，并保持构建产物兼容。
- **动态法律组兼容旧档**：新增法律组不必升 `schemaVersion`（当前 7），靠 `normalizeState` 用 `content.defaultLaws()` 补默认、`reconcileState` 对未知选项回退并 warning；持久化测试仍覆盖“旧 v6 无 election”“未知选举法”和历史 v3/v4/v5 迁移。新增内容组/状态字段时按第 5 节迁移与对齐流程补齐测试。
- **仓库卫生与有效 fixture**：`.gitignore` 排除 `node_modules/`、`dist/`、`.cache/`、`coverage/`、`*.log`、`*.tsbuildinfo` 与系统文件；不要删除 `node_modules/` 依赖或根目录构建产物 `生产与秩序.html`。工作区（`agent_mode/.../agents/<id>/`）存放数值探针、浏览器脚本、截图与 JSON 报告，不入库；清理前先检索引用并确认 `git status`。当前 `tests/fixtures/` 仅保留有效的 `golden-v5.json` 与 `v3-save.json`，未引用的 `golden-v4.json` 已删除，不要恢复旧引用。
- **界面与验证纪律**：用 `shot.py` 检查 1410×758 与窄屏下六页 `scrollWidth <= clientWidth`；Windows 下移动视口会被钳到约 492px，汇报写实测视口，不声称已验证 375px。财政页要核对 10 项政策控件、草稿只改预览不改政策值、提交后显示“审议中”与禁用、过渡条线性推进、失败回退且不退资本；政治页初始“纯粹君主专制”、切换选举后“皇帝至上的二元制”。选举弹窗（5 卡 4 份推演共 28 行）与生产关系弹窗（4 卡 3 份推演共 21 行）依赖弹窗纵向滚动且无横向溢出，非选举法律弹窗不得出现推演块；待阅报告期间关闭按钮与 Esc/遮罩无效且不能推进。每次修改后至少跑 `npm run check`，再按第 6 节补交互冒烟。
- **发布与立绘约定**：发布前重读 `html` skill 与 `scripts/shot.py`，复用已有应用 `app_17mkq63f491`；`lark-cli` 先 `Set-Location` 到产物目录且不加 `2>&1`，以 JSON `ok` 与 `+release-get` 的 `finished` 为准，不访问线上链接复查；交付正文不贴线上链接，使用 `present_files` 交付 `online_url`。立绘流程沿用 Anima 输出目录 → PowerShell 复制到 `assets/portraits/` → 640×853 WebP 压缩 → `lark-cli drive +html-image-upload` → `portraits.ts` 登记 URL，保留内联 SVG 剪影 fallback，禁止 Base64 或相对路径进入发布产物。