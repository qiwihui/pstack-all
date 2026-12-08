# pstack-all

[![npm version](https://img.shields.io/npm/v/pstack-all)](https://www.npmjs.com/package/pstack-all)

[English](./README.md) | 简体中文

[`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) 的独立同步镜像，面向 **Cursor**、**Claude Code**、**Google Antigravity**、**Codex**、**GitHub Copilot**、**CodeBuddy** 与通用 **`~/.agents/skills/`** 运行端提供多端插件分发、`SessionStart` 自动路由 Hook 及零依赖安装器。

本仓库仅原样同步上游 `pstack/`（60 个 skill、2 个 agent），通过外部适配器按需生成各端产物。

## 目录结构

- [`pstack/`](./pstack/) — 从 `cursor/plugins/pstack` 原样同步的上游内容（Cursor 原生格式）。
- [`adapters/`](./adapters/) — 各运行端适配文档（`antigravity.md`、`codebuddy.md`、`codex.md`、`copilot.md`、`skills.md`），将 Cursor 的工具、子代理、模型、规则与路径映射到对应平台。
- [`hooks/`](./hooks/) — 跨端 `SessionStart` 自动路由 Hook，多数运行端共用的 POSIX `awk` 模型表校验脚本，以及 CodeBuddy 专用的 Node Hook。
- [`lib/`](./lib/) 与 [`bin/pstack-all.mjs`](./bin/pstack-all.mjs) — 共享多端生成引擎与零依赖 CLI 安装器。
- [`harness/pstack/`](./harness/pstack/) — 自动生成的 6 套运行端目录（`claude-code`、`antigravity`、`codex`、`copilot`、`codebuddy`、`skills`）。
- [`scripts/sync-pstack.mjs`](./scripts/sync-pstack.mjs) — 通过 `sparse-checkout` 从 `cursor/plugins` 单独拉取 `pstack/`，更新 [`.pstack-upstream.json`](./.pstack-upstream.json) 与 [`package.json`](./package.json) 版本号，并重新生成各端目录。
- [`scripts/generate-pstack-harness-trees.mjs`](./scripts/generate-pstack-harness-trees.mjs) — 校验适配器覆盖率与相对链接，生成全部 6 套插件树（支持 `--check` 用于 CI 校验）。
- [`scripts/check-docs.mjs`](./scripts/check-docs.mjs) — 校验文档相对链接、marketplace 清单、版本号一致性及下方中文 Skills 速查表。

## 安装方式

### 统一安装 CLI（`pstack-all`）

通过 [npm 上的 `pstack-all`](https://www.npmjs.com/package/pstack-all) 直接安装（需 Node >= 20，零依赖）：

```bash
npx pstack-all            # 交互式选择已安装的运行端（TTY）
npx pstack-all --list     # 列出支持端与 PATH 检测状态
npx pstack-all --yes      # 自动安装到当前检测到的全部运行端 CLI
```

也可全局安装（`npm install -g pstack-all` 后运行 `pstack-all`），或在本地克隆仓库中运行 `node bin/pstack-all.mjs`。

常用参数：

| 参数 | 作用 |
| --- | --- |
| `--only <ids>` | 指定要安装的运行端（`agy,claude,codex,copilot,codebuddy,skills`） |
| `--workspace <dir>` | 安装到工作区目录 `<dir>/.agents/plugins`（`agy`）或 `<dir>/.agents/skills`（`skills`） |
| `--symlink` | 对 `agy` 使用软链接而非复制 |
| `--cli` / `--copy` | 对 Antigravity 强制使用 `agy plugin install` 或直接文件复制 |
| `--dry-run` | 仅打印执行计划，不写入文件或运行外部命令 |

> 说明：`--yes` 默认不会自动勾选 `skills`（`~/.agents/skills/`），避免 Codex 同时加载插件版与共享目录版导致技能重复。

### 分平台安装

#### Antigravity

- **规避 4 倍计费陷阱**：Antigravity 会按 4 倍标准配额计费插件 `agents/` 目录下的自定义 Agent（见 [antigravity-cli#1890](https://github.com/google-antigravity/antigravity-cli/issues/1890)）。因此 [`harness/pstack/antigravity/`](./harness/pstack/antigravity/) 移除了顶层 `agents/` 目录，将 agent 提示词放到 `references/agents/`，并在适配器中路由到内置 `self` 与 `research`。
- **自动路由与模型表校验**：根目录 [`hooks.json`](./harness/pstack/antigravity/hooks.json) 在 `SessionStart` 阶段自动注入 `poteto-mode` 路由指令，并读取校验 `~/.gemini/config/pstack-models.md`（向下兼容 `~/.gemini/config/rules/pstack-models.md`）中的 `inherit` / `pro` / `flash` / `flash_lite` 配置。

```bash
# 通过统一安装器（PATH 有 agy 时调用 agy plugin install，否则直接复制到 ~/.gemini/config/plugins/pstack）
npx pstack-all --only agy --yes

# 或直接使用 agy CLI 安装
agy plugin install ./harness/pstack/antigravity

# 或使用独立安装脚本
./scripts/install-antigravity.sh
./scripts/install-antigravity.sh --workspace /path/to/your/repo
```

#### Claude Code

```bash
/plugin marketplace add qiwihui/pstack-all
/plugin install pstack@pstack-all
```

#### Codex

```bash
codex plugin marketplace add qiwihui/pstack-all
codex plugin add pstack@pstack-all
```

使用 [`.agents/plugins/marketplace.json`](./.agents/plugins/marketplace.json) 与 [`harness/pstack/codex/`](./harness/pstack/codex/)。会话中通过 `$pstack:<name>` 或 `/skills` 调用技能。

#### GitHub Copilot（CLI 与 App）

```bash
copilot plugin marketplace add qiwihui/pstack-all
copilot plugin install pstack@pstack-all
```

使用 [`.github/plugin/marketplace.json`](./.github/plugin/marketplace.json) 与 [`harness/pstack/copilot/`](./harness/pstack/copilot/)。通过 `skill` 工具按裸名加载，或在 CLI 输入 `/pstack:<name>`。

#### CodeBuddy

先添加本仓库为市场，再安装插件。

在 CodeBuddy IDE 中打开插件管理器，点「添加插件来源」，填 `qiwihui/pstack-all`，然后安装 `pstack`。重启 IDE 或执行 `/reload-plugins` 使其加载。

使用独立 CLI：

```bash
/plugin marketplace add qiwihui/pstack-all
/plugin install pstack@pstack-all
```

IDE 内置的 CLI 没有 `marketplace add`，所以在 IDE 里走插件管理器。`--plugin-dir` 属于开发路径，指向一个克隆目录：

```bash
codebuddy --plugin-dir .
```

用 npm 安装或只想暂存时，先运行安装器。它会写出一个含 `plugins/pstack` 与 `.codebuddy-plugin/marketplace.json` 的 marketplace 目录：

```bash
node bin/pstack-all.mjs --only codebuddy --yes
codebuddy --plugin-dir "<stage dir>/codebuddy"
```

`--plugin-dir` 会把插件装进 `~/.codebuddy/plugins/cache`，后续会话仍然有效。

要让团队自动获得该市场，可写进 `.codebuddy/settings.json`：

```json
{
  "extraKnownMarketplaces": {
    "pstack-all": { "source": { "source": "github", "repo": "qiwihui/pstack-all" } }
  }
}
```

使用 [`.codebuddy-plugin/marketplace.json`](./.codebuddy-plugin/marketplace.json) 与 [`harness/pstack/codebuddy/`](./harness/pstack/codebuddy/)。IDE 的斜杠菜单按裸名列出这些 skill，直接用 `/poteto-mode`。独立 CLI 按插件命名空间注册，需要写 `/pstack:poteto-mode`。产物包含 `agents/`，可委派给 `pstack:poteto-agent` 与 `pstack:comment-sicko`。各角色模型选择保存在 `~/.codebuddy/pstack-models.md` 或 `<project>/.codebuddy/pstack-models.md`，由随包提供的 `SessionStart` Hook 自动注入。

#### 通用 `~/.agents/skills/`（Gemini CLI、DeepSeek Harness、Prime Agent、skills-only Codex）

```bash
npx pstack-all --only skills --yes
```

将全部 skill 软链接到 `~/.agents/skills/`（加 `--workspace` 则链接到工作区 `.agents/skills/`）。该模式无自动 `SessionStart` hook，请直接指名使用 `poteto-mode`，或在 `AGENTS.md` / `GEMINI.md` 中添加常驻指引。

#### Cursor

直接使用 [`pstack/`](./pstack/) 目录，或通过 [`.cursor-plugin/marketplace.json`](./.cursor-plugin/marketplace.json) 添加 `qiwihui/pstack-all` 为插件市场。

## SessionStart Hook 与关闭方式

支持插件 Hook 的运行端（`claude-code`、`antigravity`、`codex`、`copilot`、`codebuddy`）均打包了 `SessionStart` Hook，用于自动注入 `poteto-mode` 路由指令并读取各端模型表：

- Antigravity：`~/.gemini/config/pstack-models.md`（回退兼容 `~/.gemini/config/rules/pstack-models.md`）
- Claude Code：`.claude/pstack-models.md`、`${CLAUDE_CONFIG_DIR:-~/.claude}/rules/pstack-models.md` 或 `${CLAUDE_CONFIG_DIR:-~/.claude}/pstack-models.md`
- Codex：`${CODEX_HOME:-~/.codex}/pstack-models.md`
- GitHub Copilot：`${COPILOT_HOME:-~/.copilot}/pstack-models.md`
- CodeBuddy：`<project>/.codebuddy/pstack-models.md` 或 `~/.codebuddy/pstack-models.md`。Windows 上 Hook 优先读取 `USERPROFILE`，因为 Git Bash 可能把 `HOME` 指向别处。

如需关闭自动路由指令（仅保留合法角色覆盖，视运行端支持情况而定），在对应模型表中加入 `session hook: off`，或设置环境变量 `PSTACK_SESSION_HOOK=off`。

## 各端验证状态

| 运行端 | 验证状态 |
| --- | --- |
| Cursor / Claude Code | 产物清单与术语覆盖校验通过；Claude `SessionStart` Hook 已通过本地单测验证。 |
| Antigravity | 已验证无顶层 `agents/`、适配器条款完整、`SessionStart` JSON 输出合法以及全局/工作区安装幂等。 |
| Codex / GitHub Copilot | 已完成清单格式、Marketplace 索引、适配器术语及 `SessionStart` Hook 本地单测；未在当前环境实际运行第三方 `codex`/`copilot` 客户端。 |
| CodeBuddy | 已在 Windows 上对 CodeBuddy CLI 验证 marketplace 安装、`SessionStart` 注入、`/pstack:<name>` 调用与用户级模型表角色行；IDE 自身的 Hook 执行器用独立探针插件验证过，未用本产物复验。 |
| 通用 `~/.agents/skills/` | 已本地验证软链接安装幂等性及局部相对适配器链接可解析；未实测 Gemini CLI / DeepSeek Harness / Prime Agent 在线会话。 |

## 从上游同步与本地校验

```bash
npm run sync          # 从 cursor/plugins@main 同步最新 pstack 并重新生成各端树
npm run check         # 校验生成产物、README 链接、marketplace、版本号及中文速查表
npm test              # 运行全套 node:test 单测（harness、hooks、installer）
npm pack --dry-run    # 预览 npm 发布包内容（不打包重复的 harness/ 目录，按需现场渲染）
```

## Skills 速查表

`pstack` 当前共包含 **60 个 skills**（36 个工作流/工具类 skill + 24 个工程原则类 skill）。

<details open>
<summary>工作流与工具类 Skills（36 个）</summary>

| Skill | 适用场景 |
| --- | --- |
| [`/poteto-mode`](./pstack/skills/poteto-mode/SKILL.md) | 所有非平凡任务的默认入口；按任务匹配 22 套 playbook，并按需调度其他 skill。 |
| [`/poteto-help`](./pstack/skills/poteto-help/SKILL.md) | 刚接触 pstack 或不确定该用哪个 skill/playbook/原则时使用；帮你理清目标并给出可直接输入的提示词（仅手动触发）。 |
| [`/setup-pstack`](./pstack/skills/setup-pstack/SKILL.md) | 配置各角色使用的模型与推理预算，生成持久化模型规则。 |
| [`/in-your-own-words`](./pstack/skills/in-your-own-words/SKILL.md) | 开始前让 Agent 用自己的话复述你的目标与问题，确认理解一致（仅手动触发）。 |
| [`/sharpen`](./pstack/skills/sharpen/SKILL.md) | 发送任务前把提示词打磨得更深入（补充专家视角、原始材料、方法与外部验证），只输出改写后的提示词而不执行任务（仅手动触发）。 |
| [`/reframe`](./pstack/skills/reframe/SKILL.md) | 说不清自己在做什么时使用；基于现有文件和描述区分问题类型、给出 8–12 个高价值专业术语并借用相邻领域概念重写需求（仅手动触发）。 |
| [`/how`](./pstack/skills/how/SKILL.md) | 想系统了解某个子系统是如何运作的。 |
| [`/why`](./pstack/skills/why/SKILL.md) | 追查某段实现「为什么这样设计」；从 commit 与 PR 讨论等历史记录求证，区分事实引用与推断。 |
| [`/recall`](./pstack/skills/recall/SKILL.md) | 开始或恢复某项工作时，从最近对话记录与共享记录中重建上下文，输出紧凑的当前状态简报。 |
| [`/ketchup`](./pstack/skills/ketchup/SKILL.md) | 快速同步自你上次发言以来的所有进展，用直白语言和简图列出所有等你拍板的事项。 |
| [`/ketchup-video`](./pstack/skills/ketchup-video/SKILL.md) | 将 `/ketchup` 的进展汇总制作成带字幕的幻灯片短视频，并在下方列出待决策项。 |
| [`/blast-radius`](./pstack/skills/blast-radius/SKILL.md) | 评估一个看似很小的改动可能影响的范围，并通过实际运行代码（而非口头断言）证明其安全性。 |
| [`/architect`](./pstack/skills/architect/SKILL.md) | 准备编写跨函数边界的代码前，先敲定调用方式、类型定义与模块形态。 |
| [`/arena`](./pstack/skills/arena/SKILL.md) | 并行发起 N 次方案赛马（对比多个实现/提案），再综合取长补短。 |
| [`/swarm`](./pstack/skills/swarm/SKILL.md) | 并行派出 N 个 worker 处理不同分片或对照实验，最终汇总为一份统一报告。 |
| [`/interrogate`](./pstack/skills/interrogate/SKILL.md) | 让多个评审模型尝试攻破当前 diff，仅保留经运行验证属实的问题。 |
| [`/automate-me`](./pstack/skills/automate-me/SKILL.md) | 挖掘你近期的会话记录，基于你的实际工作习惯生成专属的 `<your-name>-mode` skill。 |
| [`/make-bot-ui`](./pstack/skills/make-bot-ui/SKILL.md) | 构建带按钮的页面或面板，通过 webhook（含 sender-key 与 Tailscale）唤醒 Grok Bot。 |
| [`/reflect`](./pstack/skills/reflect/SKILL.md) | 一项耗时任务完成后，复盘并把经验沉淀为对 skill 的直接修改。 |
| [`/correct`](./pstack/skills/correct/SKILL.md) | 当你反复纠正 Agent 犯同一类错误时，从历史中归类错因，按「架构 → 类型/lint/CI → 测试 → 文档」的最高有效层级固化防线。 |
| [`/teach`](./pstack/skills/teach/SKILL.md) | 真正弄懂某个改动或子系统（而不只是看摘要）；结合 `how` + `why` 用循序渐进的图示讲透。 |
| [`/tdd`](./pstack/skills/tdd/SKILL.md) | 本地测试成本低时修 bug：先写失败测试，再写修复。 |
| [`/benchmark-checklist`](./pstack/skills/benchmark-checklist/SKILL.md) | 跑完基准测试或测出性能变化后，在汇报或决策前核查瓶颈、调优、误差、复测与端到端相关性。 |
| [`/no-comments`](./pstack/skills/no-comments/SKILL.md) | 提审前清理冗余注释；调用 `comment-sicko` 审查、修复可接受项，并将声称的约束转化为代码结构。 |
| [`/no-prose`](./pstack/skills/no-prose/SKILL.md) | 审计面向 Agent 的非结构化文档（如 `AGENTS.md`、rules、skills），将可机检规则转化为代码/类型/lint/测试，并对剩余文本做盲测消融裁剪（仅手动触发）。 |
| [`/typescript-best-practices`](./pstack/skills/typescript-best-practices/SKILL.md) | 阅读或编写 TypeScript 时，将「类型系统纪律」原则落到具体语法实践。 |
| [`/figure-it-out`](./pstack/skills/figure-it-out/SKILL.md) | 内置 playbook 都不匹配时，为当前任务设计一套严谨、可审计的临时 playbook。 |
| [`/show-me-your-work`](./pstack/skills/show-me-your-work/SKILL.md) | 需要可审阅的决策轨迹时，将关键决策记录到可提交的 TSV 文件中。 |
| [`/create-verification-skill`](./pstack/skills/create-verification-skill/SKILL.md) | 项目缺少脚本化的应用行为验证手段时，为任意语言/平台生成带功能地图的项目级验证 skill。 |
| [`/maintain-verification-skill`](./pstack/skills/maintain-verification-skill/SKILL.md) | 验证 skill 的功能地图与实际应用发生漂移时，结合源码与一次实测修正并产出已验证的变更。 |
| [`/create-formal-verification-skill`](./pstack/skills/create-formal-verification-skill/SKILL.md) | 普通测试覆盖不到竞态、重试、状态机、解析器或 unsafe 代码问题时，选用合适工具形式化验证关键属性并生成项目级复验 skill。 |
| [`/maintain-formal-verification-skill`](./pstack/skills/maintain-formal-verification-skill/SKILL.md) | 被形式化验证覆盖的代码发生变更后，同步更新模型/harness/属性并重跑，区分「验证漂移」还是「代码真 bug」。 |
| [`/statechart`](./pstack/skills/statechart/SKILL.md) | 检查 TLA+ / Lean 形式化模型，将用户可见行为绘制为 Mermaid 状态图或证明图，标出违背规则的状态并给出最短触发路径。 |
| [`/unslop`](./pstack/skills/unslop/SKILL.md) | 润色文本、去除 AI 腔（slop）。 |
| [`/bro`](./pstack/skills/bro/SKILL.md) | 把上一条回复翻译成不带术语的大白话。 |
| [`/technical-writing`](./pstack/skills/technical-writing/SKILL.md) | 分层技术写作规范（Diátaxis + Google 开发者文档风格 + STE + Global English），用于文档、RFC、README、PR 描述和 commit message。 |

</details>

<details>
<summary>工程原则类 Skills（24 个 <code>principle-*</code>）</summary>

| 原则 Skill | 分组 | 核心规则 |
| --- | --- | --- |
| [`principle-laziness-protocol`](./pstack/skills/principle-laziness-protocol/SKILL.md) | 核心 | 倾向于删代码，用最小改动解决问题。 |
| [`principle-foundational-thinking`](./pstack/skills/principle-foundational-thinking/SKILL.md) | 核心 | 写逻辑前先想清核心类型、数据结构、脚手架与功能顺序及并发共享状态；数据结构对了，下游代码自然清晰。 |
| [`principle-redesign-from-first-principles`](./pstack/skills/principle-redesign-from-first-principles/SKILL.md) | 核心 | 把新需求当成第一天就存在的基础假设来重新设计，而不是硬打补丁。 |
| [`principle-attack-the-premise`](./pstack/skills/principle-attack-the-premise/SKILL.md) | 核心 | 基于同一前提的两次及以上修复都失败时，写出该前提并直接验证它，再决定下一步。 |
| [`principle-subtract-before-you-add`](./pstack/skills/principle-subtract-before-you-add/SKILL.md) | 核心 | 先清理死代码、冗余校验与废弃引用，再在更简洁的基础上叠加新逻辑。 |
| [`principle-minimize-reader-load`](./pstack/skills/principle-minimize-reader-load/SKILL.md) | 核心 | 减少读者从问题到答案之间的跳转层数与隐式状态；折叠单调用方包装函数，缩小可变作用域。 |
| [`principle-outcome-oriented-execution`](./pstack/skills/principle-outcome-oriented-execution/SKILL.md) | 核心 | 在分阶段重写/迁移中直接向目标架构收敛，不为一时的平滑过渡保留一次性兼容代码。 |
| [`principle-experience-first`](./pstack/skills/principle-experience-first/SKILL.md) | 核心 | 用户体验优先于实现便利；宁可少做几个但打磨精致，也不要堆砌粗糙功能。 |
| [`principle-exhaust-the-design-space`](./pstack/skills/principle-exhaust-the-design-space/SKILL.md) | 核心 | 面对无先例的新设计时，先做 2–3 个竞争原型并排对比，再定方案。 |
| [`principle-build-the-lever`](./pstack/skills/principle-build-the-lever/SKILL.md) | 核心 | 任何非平凡工作优先构建可复跑的工具（codemod、脚本、生成器或 skill），而非纯手工操作。 |
| [`principle-model-the-domain`](./pstack/skills/principle-model-the-domain/SKILL.md) | 架构 | 用显式数据结构（状态机、类型模型、表/注册表等）表达领域逻辑，而非到处散落条件分支。 |
| [`principle-boundary-discipline`](./pstack/skills/principle-boundary-discipline/SKILL.md) | 架构 | 将校验与防护集中在系统边界（CLI、配置、网络、外部 API），内部信任类型并用纯函数承载业务逻辑。 |
| [`principle-type-system-discipline`](./pstack/skills/principle-type-system-discipline/SKILL.md) | 架构 | 让非法状态在类型上不可表示、为语义原语加 brand、在边界解析外部数据、穷举分支并从权威 schema 派生类型。 |
| [`principle-make-operations-idempotent`](./pstack/skills/principle-make-operations-idempotent/SKILL.md) | 架构 | 确保操作幂等，无论此前是否部分执行或重试，最终都收敛到同一状态。 |
| [`principle-migrate-callers-then-delete-legacy-apis`](./pstack/skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md) | 架构 | 在同一波变更中迁移全部调用方并删除旧 API，不长期遗留兼容层。 |
| [`principle-separate-before-serializing-shared-state`](./pstack/skills/principle-separate-before-serializing-shared-state/SKILL.md) | 架构 | 并发写冲突时先尝试消除共享状态，只有单一共享写入者是真实不变量时才结构化串行化。 |
| [`principle-prove-it-works`](./pstack/skills/principle-prove-it-works/SKILL.md) | 验证 | 宣告完成前必须对着真实产物实测验证（跑功能、看实际输出、查 diff），不以「能编译」或口头汇报代替。 |
| [`principle-fix-root-causes`](./pstack/skills/principle-fix-root-causes/SKILL.md) | 验证 | 沿症状回溯到系统最初出错的位置做根因修复；只有当该状态本身合法时，防御性判断才算修复。 |
| [`principle-sequence-verifiable-units`](./pstack/skills/principle-sequence-verifiable-units/SKILL.md) | 验证 | 将多步工作拆成各自可独立验证的小单元，按顺序逐一验证交付，让提交序列本身向审阅者自证正确。 |
| [`principle-test-behavior-not-implementation`](./pstack/skills/principle-test-behavior-not-implementation/SKILL.md) | 验证 | 测试断言应面向外部可观测行为，而非内部实现细节，保证重构内部时测试仍稳健。 |
| [`principle-explain-the-number`](./pstack/skills/principle-explain-the-number/SKILL.md) | 验证 | 汇报或依据任何性能/评测数据做决策前，先弄清限制因素，排除测错对象的可能。 |
| [`principle-guard-the-context-window`](./pstack/skills/principle-guard-the-context-window/SKILL.md) | 委派 | 大批量读取、输出与扇出交给子代理处理，主线程只保留精炼摘要。 |
| [`principle-never-block-on-the-human`](./pstack/skills/principle-never-block-on-the-human/SKILL.md) | 委派 | 可逆操作直接推进并呈现结果供人类事后微调，仅在不可逆操作前暂停确认。 |
| [`principle-encode-lessons-in-structure`](./pstack/skills/principle-encode-lessons-in-structure/SKILL.md) | 元原则 | 同一条教训需要写第二遍时，把它固化为 lint、元数据标志、运行时检查或脚本，而不是继续堆文档。 |

</details>

## 许可证

MIT（见 [`pstack/LICENSE`](./pstack/LICENSE)）。
