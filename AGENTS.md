# AGENTS.md

本文件面向在此仓库中协作的 AI 代理与开发者。修改前先读本文件和 `游戏设计说明.md`；内容扩展前读 `docs/CONTENT_GUIDE.md`。如文档与 `src/` 实现不一致，以可运行代码为事实来源，并在改动时同步文档。

## 1. 仓库速览

- `src/`：TypeScript 多文件源码，依赖方向严格为 `shared → content → engine → persistence → app → main`（允许上层引用下层，禁止反向依赖）。
- `生产与秩序.html`：`npm run build` 生成的单文件运行产物（内联 CSS/JS/SVG），直接浏览器打开即可游玩，也是线上发布的对象。
- `assets/portraits/`：八张 Anima 原创人物立绘 WebP（640×853，源 PNG 留在 Anima 项目），构建前素材，不直接打进 HTML。
- `docs/CONTENT_GUIDE.md`：内容扩展指南（schema、DSL、新增法律/科技/事件/关系/工具/承诺/内容包）。
- `游戏设计说明.md`：机制、数值口径、法律/科技/工具/施政报告/身份演化表、结局条件与设计原则。
- `tests/`：v5 数值口径的 22 场景黄金基线（日志含 v6 文案）、内容校验、引擎机制、持久化测试。
- `scripts/`：build（esbuild 打包 + 内联模板）、test（递归运行 `tests/**/*.test.ts`）、validate-content。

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
4. **关键规模（base 包）**：**320 季（80 年）**任期、可随时结算、**24 个科技节点**（3 分支 × 8 层，总成本 3,120 点）、**7 类人群**（雇农/自耕农/地主/工人/小市民/知识分子/资本家，人口合计 6,480 万）、**8 组 35 项法律**（7 政体 + 4 税制 + 4 言论：禁止出版/出版审查/出版许可/出版与结社自由 + 4 劳动 + 4 教育 + 4 科研 + 4 行政 + 4 福利）、**8 条生产关系**（农业 4：庄园/小农/合作社/农产公司；工业 4：作坊/公司/合作社/国营）、**27 个条件事件**、**6 项财政政策**、**6 项政策工具**（奢侈税/鼓动群体/促进出口/鼓励工厂就业/开垦荒地/发展铁路）、**6 项施政承诺**、**8 张人物立绘**、5 类常规结局 + 2 类提前失败结局。修改数量时界面与测试已动态取注册表，仍需同步文档与测试预期。
5. **单文件运行产物**：所有图形使用内联 SVG，不引用外部字体或脚本；唯一例外是经平台托管的上传立绘（`<img src>` 于 `portraits.ts`，带内联 SVG 剪影兜底）。视觉配色沿用墨绿、米白、金棕（`src/app/styles/tokens.css`）。核心 SVG（场景横幅、生产关系插画、徽章）须随年代、技术、农地、铁路与生产关系演化。
6. **界面原则**：简单明了、少字多图。长公式、口径、表格与完整日志放进 `<details>` 或弹窗，不堆在首屏；所有可计算数值应提供可点击 `ⓘ` 解释入口；桌面与窄屏（1120px / 760px 断点）无横向溢出。施政报告待阅期间不可被关闭/遮罩/Esc 跳过，也不能推进下一季度。
7. **术语**：使用“知识分子”（内部键 `intellectuals`，旧档键 `professionals` 仅在迁移层出现）；“生产关系”“适配区间”“投入产出率”“农产公司”“政策工具”“施政报告”“施政承诺”“出版审查”等术语与设计文档一致。法律 `stage` 仅用于阶段展示与排序，不构成“先进/落后”评分或唯一最优路线。
8. **内容驱动**：法律、科技、事件、生产关系、人群、政策、工具、施政承诺、立绘由内容包声明，视图/弹窗遍历 `ContentRegistry`，不得重新硬编码数量或 ID 分支。国号、中央机构与部会名由 `engine/identity.ts` 的 `resolveIdentity()` 按状态推导，不落盘、不硬编码到视图。

## 4. 架构与代码地图

### shared（无业务依赖）

- `src/shared/types.ts`：`GroupId`、`SectorId`、`CommandResult` 等核心类型。
- `src/shared/dsl.ts`：`Modifier` / `Condition` / `Effect` 类型；`modifierKeys.ts` 修正键清单；`conditionPaths.ts`、`effectTargets.ts` 合法路径/目标；`icons.ts` 图标键；`format.ts` 数字格式化。

### content（只依赖 shared）

- `schema.ts`：`ContentPack` 与各实体 schema。`RelationDef` 使用 `requirements/owner/onEnter/orgGrowth/adminDrag/distribution`，可选 `duration`；`LawDef` 有 `stage`（正整数，组内唯一且升序展示）、`requirements`、`softRequirements`、`modifiers`；`PromiseDef` 描述施政承诺的指标/比较方式/目标/关联群体/奖励与惩罚；`TechDef` 有 `requires/onResearch/modifiers`；`ToolDef` 描述政策工具成本、持续/冷却、目标修饰与 effects；`EventChoiceDef` 可选 `effectText`。
- `packs/base/`：唯一内置包（版本 6.0.0）。`groups.ts`（7 群体）、`sectors.ts`、`relations.ts`（8 条）、`laws/`（8 组 35 项，均带 `stage`）、`events/`（27 个）、`techs.ts`（24 节点）、`tools.ts`（6 工具）、`policies.ts`（6 项）、`promises.ts`（6 施政承诺）、`portraits.ts`（8 张立绘 URL 表）、`endings.ts`、`help.ts`、`initial.ts`、`lawGroups.ts`、`prefs.ts`。
- `registry.ts`：`createBaseRegistry()`、`buildContentRegistry(packs)`、`validateRegistry()`、`DEFAULT_PACKS`；法律选项按 `stage` 升序（缺省按声明序 index+1）；`counts/defaultLaws/defaultPolicies`（含 `tools/promises` 计数）与 `promiseMap`。
- `validate.ts`：静态校验，返回中文错误列表。
- `format.ts`：`formatTechEffect(def, compact?)`、`describeEventChoice`。

### engine（纯逻辑，不依赖 DOM）

- `types.ts`：`GameState`（`schemaVersion: 6`）、`LogEntry` 结构化日志（`category/details/data`）、`toolHistory`、`policyLocks`、`lawCooldowns/relationCooldowns/toolCooldowns`、`agLand/railLevel`、`reports/pendingReport/reportBaseline/activePromise/promiseHistory`（报告与承诺）、`CommandResult` 失败码含 `pending_report`。
- `state.ts`：`createInitialState(content)`（含开局 `reportBaseline` 与动态国号开局日志）、`normalizeState(state, content)`（清洗报告/待阅/承诺字段，不对已有有限 `policies` 做 clamp）、`addLog(state, text, type, opts)`（含 `title/category/details/data` 与 `logSeq`）。
- `selectors.ts`：`selectSnapshot`、`currentMacro`、`recalculateSnapshot`、`settleSnapshot`。
- `rules/`：`conditions.ts`、`modifiers.ts`、`requirements.ts`、`effects.ts`。
- `systems/`：`production.ts`（生产力/适配度/投入产出率/维护/分配 `distributionFor`/`effectiveWageShare`）、`economy.ts`（`computeEconomy`、`makeMetrics`，含比例税/财产税/奢侈税/出口/国营上缴）、`politics.ts`（`supportFor`、`reformCost`、`reformDuration`、`toolCost`、政体与劳动法传导）、`tech.ts`、`events.ts`、`reforms.ts`（`startReform/completeReform`，完成后写冷却；年金按年额记录、按季付 1/4）、`tools.ts`（`canUseTool/useTool` 六项政策工具）、`ending.ts`、`report.ts`（`maybeGenerateReport` 每 16 季生成待阅报告与七群体感悟、`buildReportMetrics` 16 项指标、`recommendedPromises`、`commandChoosePromise` 承诺约定、`commandDismissReport` 阅毕并结算承诺奖惩）、`advance.ts`（`pendingReport` 推进门禁、身份变化日志、调用报告生成）、`commands.ts`（含 `commandSetPolicy` 区间与步长收敛、`commandSetPolicyLock` 防误触锁定、`commandUseTool`、`commandChoosePromise`、`commandDismissReport`）。
- `identity.ts`：`resolveIdentity(state, content)` 按年代/政体/生产关系/法律推导国号、中央机构与六部会名；`diffIdentity(before, after)` 输出变化明细（不落盘）。
- `explain.ts`：`explainMetric(key, state, snapshot, content)` 生成可点击数值解释（`kpi:/prod:/market:/fin:/tech:/policy:/tool:/group:/law:/relation:` 键族）。
- `diagnostics.ts`：`diagnose(state, snapshot, content)` 主要矛盾诊断。
- `index.ts`：引擎公共出口（含 report/identity API）。

### persistence（不依赖 app）

- `saveSchema.ts`：`SAVE_FORMAT='production-order-save'`、`SAVE_SCHEMA_VERSION=6`、`SAVE_KEY_V6='production-order-save-v6'`、`SAVE_KEY_V5/V4/V3`、`SaveEnvelope`、`LegacyV5Envelope`、`LegacyV4Envelope`、`StorageLike`、`createMemoryStorage`、`isSaveEnvelope`、`isLegacyV5Envelope`、`isLegacyV4Envelope`、`isLegacyV3Save`。
- `migrations.ts`：`migrateV5ToV6`、`migrateV4ToV6`、`migrateV3ToV6`（并保留 `migrateV3ToV5/migrateV4ToV5/migrateV3ToV4` 兼容别名）。v3/v4 先统一深拷贝并映射为 v5 口径：旧 5 群体→7 群体并重标 6,480 万人口/9,450 百万财富；`suffrage→polity`、`consumption→proportional`、`censorship→prohibit`；货币量纲 ×21、部门资本 ×2.4/库存 ×2；重设民生基准与 reference，再走 `migrateV5ToV6` 补齐报告/承诺字段（`reportBaseline` 可空，首份报告用 `history[0]` 保底）。
- `reconcile.ts`：`reconcileState(state, content)` 清理未知科技/法律/人群/部门/事件/改革/政策锁定/冷却/工具历史/修正与字段不完整的报告/未知承诺（报告上限 24），缺失默认回退并返回中文 warning。
- `index.ts`：`createSaveRepository(storage, content)` 返回 `{load,save,clear}`。load 顺序 v6 信封 → v5 信封迁移 → v4 信封迁移 → v3 迁移，迁移后写回 v6（保留旧键）；损坏返回 null。`createBrowserStorage()` 不可用时回退内存。

### app（展示与交互）

- `store.ts`：`createStore`，持有 `{state, snapshot, ui}`（`ui` 含 `logFilter/toolTargets`）；`refresh` 重算快照，`persist: true` 时写入存档；`replaceState` 重新开局；初始 ui.modal 在存在待阅报告时自动指向 `report`。
- `actions.ts`：统一委托 click/input/change/keydown/Escape/backdrop。`data-action` 含 next-turn/help/close-modal/settle/confirm-settle/research-tech/open-relation/open-law/choose-relation/choose-law/event-choice/restart/ending/export-log/export-json/explain/use-tool/toggle-policy-lock/filter-log/**open-group**/**open-report**/**choose-promise**/**dismiss-report**；`data-policy` 滑杆与 `data-policy-num` 数字输入实时更新 `#policy-value-*` 与 `#budget-preview`；`data-tool-target` 选择鼓动对象；`data-group`/`data-report` 指定打开对象。待阅报告的关闭按钮、遮罩与 Esc 被忽略，只能 `dismiss-report`；`next-turn` 在待阅时强制打开报告，推进成功按 gameOver→ending、pendingReport→report、currentEvent→overview 的顺序切换。
- `components/`：`shell.ts`（更新稳定节点、`emblemSVG(state)`、用 `resolveIdentity` 写 `#brand-subtitle` 与 `document.title`、待阅报告强制弹窗）、`kpi.ts`（六项 KPI 可点击解释）、`primitives.ts`（`explainBtn`、`logsHTML`、`logFilterHTML` 含 `report` 分类、`relationCard`、`marketHTML`、`powerHTML`）、`portrait.ts`（`portraitHTML` 立绘卡片，失败时切换 `.missing` 并显示内联 SVG 剪影 fallback）、`diagnostics.ts`、`event.ts`。
- `views/registry.ts` + 六视图：overview（施政记录条）/production（动态部会导语）/tech/finance/politics（身份卡、六部会、七群体卡与立绘入口）/history（历次施政报告档案）；财政含数字输入与锁定、工具卡；历史含 7 张走势图、报告档案与筛选/完整日志。
- `modals/registry.ts` + relation/law/help/settle/ending/explain/**report**/**group**；`ModalState` 为 `relation|law|help|settle|ending|explain|report|group`（`explain` 带 `key` 与可选 `back`；`report` 带可选 `reportId`；`group` 带 `groupId`）。`modals/report.ts` 展示 16 项指标变化、承诺与七群体感悟；`modals/group.ts` 展示大立绘、8 项统计、制度态度与近五份报告趋势；`modals/law.ts` 顶部渲染 `law-stages` 演进条与“第 N 阶”徽标。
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
8. 法律选项必须声明 `stage`（组内唯一正整数，按由落后到先进排列；`registry` 仍会对缺省项用 index+1 兜底，`validate` 会校验）；新增言论类法律须同时考虑 `prohibit/censorship/license/free` 的机制差异与 `expressionStage` 指标。新增施政承诺须在 `PromiseDef.metric` 中选用 `report.ts` 支持的指标，`reward/penalty` 数值写正数幅度，由验收逻辑按兑现/失信赋号。
9. 国号、中央机构、六部会名由 `engine/identity.ts` 纯函数推导；调整演化条件需同步 `tests/engine/mechanics.test.ts` 的身份演化用例，并保持各视图导语通过 `resolveIdentity` 取部会名而不硬编码。
10. 新增立绘：把 Anima 源 PNG 压成 640×853 WebP 放 `assets/portraits/<id>.webp`，用 `lark-cli drive +html-image-upload --file assets/portraits/<id>.webp` 取 `data.url` 填入 `portraits.ts`；不要改 `components/portrait.ts` 的 fallback 契约，不要把 Base64 或相对路径写入源码。

### 修改引擎/规则

- 先读 `src/shared/dsl.ts` 与 `src/engine/rules/*`；新增修正键/路径/效果目标要同时更新 `shared` 清单、规则执行与校验。
- `advanceQuarter` 内部已处理 reference、季度末 `metrics` 结算、结构化日志与冷却递减；不要在命令或 store 中额外调用 `recalculateSnapshot`（财政页与政策预览的即时试算除外）。
- `computeEconomy` 单位口径：实际 GDP 用于增长与民生评价；名义 GDP 用于财政预算、税基与债务占比；比例税提高征收效率；财产税按财富存量征税、进入 `taxRevenue/treasuryNet`，行政低时打折；奢侈税来自工具箱或税制；土地年金按年额记录、按季支付 1/4，退回庄园终止。
- 法律/生产关系改革：硬前置不满足、目标等于现行制度、冷却中或已有待决改革必须被 `startReform` 拒绝；法律 4 季、生产关系 3 季（内容可覆盖 `duration`）；完成后同组冷却 8 季 / 同部门生产关系冷却 16 季。
- 政策工具统一走 `canUseTool/useTool`：消耗政治资本（受政体倍率影响）与国库，写入临时修正、冷却、工具历史与日志；鼓动类工具必须指定有效人群。
- 财政滑杆与数字输入统一走 `commandSetPolicy`（min/max/step 收敛、锁定拒绝、NaN 拒绝）；锁定走 `commandSetPolicyLock`。
- 施政报告每 16 季（`state.turn % 16 === 0`，`dueTurn = turn + 16`）由 `maybeGenerateReport` 在季度结算后生成，写入 `state.reports`（上限 24）与 `pendingReport`；存在 `pendingReport` 时 `advanceQuarter` 返回 `pending_report`，只有 `commandDismissReport` 可清除待阅并同时验收 `activePromise`（兑现/失信只作用于政治资本、稳定与目标群体支持）。报告只读历史/基线，不参与经济数值结算；禁止让承诺奖惩直接改产出、税率或库存，否则破坏黄金基线。
- `identity.ts` 为纯状态推导（年代、政体、生产关系、法律），不写入 `GameState`；`advanceQuarter` 在身份变化时写 `国号与官制变更` 日志（category `politics`）。

### 修改界面/样式

- 新增 SVG 优先复用 `src/app/svg/` 与 CSS 变量；`shell.ts` 负责整体刷新，视图返回 HTML 字符串。叙事性图形用 `era.ts` 的阶段状态驱动，保持与年代/制度一致。
- 保留 `data-action`、`data-tab`、`data-law`、`data-sector`、`data-tech`、`data-policy`、`data-policy-num`、`data-policy-lock`、`data-tool`、`data-tool-target`、`data-explain`、`data-filter`、`data-group`、`data-report` 等委托入口以及 `#view`、`#nav`、`#kpis`、`#settle-btn`、`#next-turn`、`#brand-subtitle`、`#modal-backdrop`、`#modal`、`#budget-preview` 稳定节点，供 E2E 复用。
- 修改后检查 1410×758、492×702 与 375px 宽度无横向溢出，科技三列、7 群体网格、身份卡六部会、法律阶段演进条、工具箱、日志筛选、施政报告/群体档案/法律弹窗与环形图正常；待阅报告阶段隐藏关闭 × 且 next 按钮禁用。

### 存档与状态

- 当前状态 `schemaVersion: 6`，存档键 `production-order-save-v6`；不要随意改键名/版本号。v5/v4/v3 存档由迁移层自动升级到 v6，旧键保留。
- 给状态增加字段时：在 `createInitialState()` 初始化，在 `normalizeState()` 给旧档补默认值，在 `migrations.ts` 的 `migrateV5ToV6`（及 v4/v3 入口）补映射，在 `reconcileState()` 校验内容引用，并补持久化测试。
- 不把临时 UI 状态（弹窗是否打开、`details` 展开状态、日志筛选）写入核心状态；`ui.logFilter/toolTargets` 仅存在于 store。`pendingReport` 是核心状态（影响推进与存档），`ui.modal` 仅在初始化时响应它。

## 6. 验证清单

改完后至少运行 `npm run check`，并按涉及范围补充：

1. **自动测试**：`tests/golden.test.ts`（22 场景基线，`golden-v5.json` 数值口径 + v6 日志文本）、`tests/content/content.test.ts`（内容校验、扩展包、法律 stage/言论四档、施政承诺、report/group 弹窗渲染冒烟）、`tests/engine/mechanics.test.ts`（35 法律/分阶校验/24 科技/27 事件/工具/锁定/农产公司/解释器/结局、v6 报告门禁与承诺奖惩、身份演化）、`tests/persistence/persistence.test.ts`（v3/v4/v5→v6 迁移、v6 往返、损坏回退、reconcile 报告与承诺）。
2. **浏览器冒烟/E2E**：加载无控制台报错；六页切换；每页 SVG 非零尺寸；研究科技；打开法律弹窗查看阶段演进条并启动改革；生产关系弹窗（含农产公司）；财政数字输入与锁定实时预览；使用政策工具（含选择鼓动群体）；点击数值打开解释弹窗；处理事件；推进 16 季触发首份施政报告（16 指标、7 群体感悟、承诺选择、关闭强制与 next 禁用）；打开群体档案；在历史页回看报告档案与日志筛选 `report`；验证国号副标题动态更新；写入 v6 存档；提前结算→结局弹窗→关闭回看历史→重新开局；日志导出。
3. **响应式**：1410×758、492×702（及可用时的 375px）六个标签无横向溢出，法律/群体/施政报告弹窗内容与按钮在视口内。
4. **旧档迁移**：`tests/fixtures/v3-save.json` 经仓库加载后 `migratedFrom='v3'`、7 群体含 intellectuals、法律映射（polity/expression）与回合保留、补 v6 报告字段、可继续推进。
5. **清理**：临时脚本、截图、调试文件放 agent 工作区，不留在项目目录。

## 7. 交付

- 构建产物是根目录 `生产与秩序.html`（`npm run build` 输出，单文件自包含）。
- 如项目已有线上版本，发布时复用原应用而不是新建。发布前重读 `html` skill 的 `SKILL.md` 与 `scripts/shot.py` 说明，按其 `+deploy --app-id` / `+release-get` 流程执行。
- 交付说明只说清改了什么、验证了什么；不要在回复正文粘贴线上链接，使用 `present_files` 交付 `online_url`。
- 不要为了让页面“看起来更丰富”而堆砌装饰：新增 SVG 或动效必须服务于信息层级，且不得遮挡数据、按钮或弹窗。