# pstack-all

[![npm version](https://img.shields.io/npm/v/pstack-all)](https://www.npmjs.com/package/pstack-all)

English | [简体中文](./README.zh-CN.md)

Standalone mirror of [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) with multi-harness plugin distributions, `SessionStart` automatic routing hooks, and a zero-dependency CLI installer for **Cursor**, **Claude Code**, **Google Antigravity**, **Codex**, **GitHub Copilot**, **CodeBuddy**, and shared **`~/.agents/skills/`** harnesses.

This repository syncs only upstream `pstack/` (60 skills, 2 agents) with zero source modifications, and generates per-harness bundles from standalone adapters.

## Structure

- [`pstack/`](./pstack/) — verbatim standalone sync of `cursor/plugins/pstack` (Cursor-native).
- [`adapters/`](./adapters/) — harness adapters (`antigravity.md`, `codebuddy.md`, `codex.md`, `copilot.md`, `skills.md`) mapping Cursor tools, subagents, models, rules, and paths.
- [`hooks/`](./hooks/) — cross-harness `SessionStart` automatic routing hooks, plus the POSIX `awk` model-sheet validator most harnesses share and a Node hook for CodeBuddy.
- [`lib/`](./lib/) & [`bin/pstack-all.mjs`](./bin/pstack-all.mjs) — shared harness renderer and zero-dependency CLI installer.
- [`harness/pstack/`](./harness/pstack/) — generated plugin trees for `claude-code`, `antigravity`, `codex`, `copilot`, `codebuddy`, and `skills` (shared `~/.agents/skills/`).
- [`scripts/sync-pstack.mjs`](./scripts/sync-pstack.mjs) — sparse-clones `pstack/` from `cursor/plugins`, records [`.pstack-upstream.json`](./.pstack-upstream.json), bumps [`package.json`](./package.json), and regenerates all harness trees.
- [`scripts/generate-pstack-harness-trees.mjs`](./scripts/generate-pstack-harness-trees.mjs) — validates adapter coverage & links and builds all 6 harness trees (`--check` for CI).
- [`scripts/check-docs.mjs`](./scripts/check-docs.mjs) — validates README links, marketplace manifests, version lockstep, and the Chinese skill reference table.

## Install

### Unified CLI (`pstack-all`)

Install directly via [`pstack-all` on npm](https://www.npmjs.com/package/pstack-all) (Node >= 20, zero dependencies):

```bash
npx pstack-all            # interactive picker (TTY)
npx pstack-all --list     # show harnesses and detected CLIs
npx pstack-all --yes      # install into every detected CLI on PATH
```

Or install globally (`npm install -g pstack-all` -> `pstack-all`), or run from a local clone with `node bin/pstack-all.mjs`.

Common flags:

| Flag | Effect |
| --- | --- |
| `--only <ids>` | Install specific harnesses (`agy,claude,codex,copilot,codebuddy,skills`) |
| `--workspace <dir>` | Install into `<dir>/.agents/plugins` (`agy`) or `<dir>/.agents/skills` (`skills`) |
| `--symlink` | Symlink plugin directory instead of copying (`agy`) |
| `--cli` / `--copy` | Force `agy plugin install` or direct file copy for Antigravity |
| `--dry-run` | Print planned steps without changing files or running commands |

> Note: `skills` (`~/.agents/skills/`) is excluded from `--yes` auto-selection so Codex does not load every skill twice alongside its native plugin.

### Per-harness install

#### Antigravity

- **4x billing protection**: Antigravity bills plugin custom agents under `agents/` at 4x the standard quota rate ([antigravity-cli#1890](https://github.com/google-antigravity/antigravity-cli/issues/1890)). Therefore [`harness/pstack/antigravity/`](./harness/pstack/antigravity/) omits top-level `agents/`, ships agent prompts under `references/agents/`, and routes subagents through built-in `self` and `research`.
- **Automatic routing**: Includes root [`hooks.json`](./harness/pstack/antigravity/hooks.json) running `SessionStart` to inject the `poteto-mode` routing mandate and validated tiers (`inherit`, `pro`, `flash`, `flash_lite`) from `~/.gemini/config/pstack-models.md` (with fallback to `~/.gemini/config/rules/pstack-models.md`).

```bash
# Via unified CLI (uses `agy plugin install` if `agy` is on PATH, else copies to ~/.gemini/config/plugins/pstack)
npx pstack-all --only agy --yes

# Via Antigravity CLI directly from a clone
agy plugin install ./harness/pstack/antigravity

# Via standalone shell installer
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

Uses [`.agents/plugins/marketplace.json`](./.agents/plugins/marketplace.json) and [`harness/pstack/codex/`](./harness/pstack/codex/). Invoke skills with `$pstack:<name>` or `/skills`.

#### GitHub Copilot (CLI & App)

```bash
copilot plugin marketplace add qiwihui/pstack-all
copilot plugin install pstack@pstack-all
```

Uses [`.github/plugin/marketplace.json`](./.github/plugin/marketplace.json) and [`harness/pstack/copilot/`](./harness/pstack/copilot/). Load skills by bare name via `skill` or type `/pstack:<name>` in the CLI.

#### CodeBuddy

Add this repository as a marketplace, then install the plugin.

In the CodeBuddy IDE, open the plugin manager, add the plugin source `qiwihui/pstack-all`, and install `pstack`. Restart the IDE, or run `/reload-plugins`, to load it.

With the standalone CLI:

```bash
/plugin marketplace add qiwihui/pstack-all
/plugin install pstack@pstack-all
```

The IDE's built-in CLI has no `marketplace add` command, so use the plugin manager there. `--plugin-dir` is the development path, pointing at a checkout:

```bash
codebuddy --plugin-dir .
```

From an npm install or a staged tree, run the installer first. It writes a marketplace directory with `plugins/pstack` and `.codebuddy-plugin/marketplace.json`:

```bash
node bin/pstack-all.mjs --only codebuddy --yes
codebuddy --plugin-dir "<stage dir>/codebuddy"
```

`--plugin-dir` installs the plugin into `~/.codebuddy/plugins/cache` and keeps it for later sessions.

To give a team the marketplace automatically, add it to `.codebuddy/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "pstack-all": { "source": { "source": "github", "repo": "qiwihui/pstack-all" } }
  }
}
```

Uses [`.codebuddy-plugin/marketplace.json`](./.codebuddy-plugin/marketplace.json) and [`harness/pstack/codebuddy/`](./harness/pstack/codebuddy/). The IDE slash menu lists these skills by their bare names, so `/poteto-mode` works there. The standalone CLI registers them under the plugin namespace, so use `/pstack:poteto-mode` in the CLI. The tree ships `agents/`, so `pstack:poteto-agent` and `pstack:comment-sicko` are available for delegation. Per-role model choices live in `~/.codebuddy/pstack-models.md` or `<project>/.codebuddy/pstack-models.md`, and the bundled `SessionStart` hook injects them.

#### Shared `~/.agents/skills/` (Gemini CLI, DeepSeek Harness, Prime Agent, skills-only Codex)

```bash
npx pstack-all --only skills --yes
```

Links each skill directory into `~/.agents/skills/` (or `<workspace>/.agents/skills/` with `--workspace`). Shared skills installations have no `SessionStart` routing hook; request `poteto-mode` explicitly or add a standing instruction in `AGENTS.md` / `GEMINI.md`.

#### Cursor

Use [`pstack/`](./pstack/) directly or add `qiwihui/pstack-all` as a Cursor plugin marketplace via [`.cursor-plugin/marketplace.json`](./.cursor-plugin/marketplace.json).

## SessionStart hook & configuration

All plugin harnesses with hook support (`claude-code`, `antigravity`, `codex`, `copilot`, `codebuddy`) bundle a `SessionStart` hook that injects the `poteto-mode` routing prompt and reads role overrides from the runtime's model sheet:

- Antigravity: `~/.gemini/config/pstack-models.md` (fallback: `~/.gemini/config/rules/pstack-models.md`)
- Claude Code: `.claude/pstack-models.md`, `${CLAUDE_CONFIG_DIR:-~/.claude}/rules/pstack-models.md`, or `${CLAUDE_CONFIG_DIR:-~/.claude}/pstack-models.md`
- Codex: `${CODEX_HOME:-~/.codex}/pstack-models.md`
- GitHub Copilot: `${COPILOT_HOME:-~/.copilot}/pstack-models.md`
- CodeBuddy: `<project>/.codebuddy/pstack-models.md` or `~/.codebuddy/pstack-models.md`. On Windows the hook reads `USERPROFILE` first, because Git Bash can point `HOME` at a different directory.

To disable the automatic routing mandate while keeping validated role overrides (where supported), add `session hook: off` to the model sheet or set `PSTACK_SESSION_HOOK=off`.

## Runtime verification status

| Runtime | Verification status |
| --- | --- |
| Cursor / Claude Code | Upstream tree & generated manifests validated; Claude `SessionStart` hook tested locally. |
| Antigravity | Adapter terms, omitted `agents/`, `SessionStart` JSON output, and workspace/global installers verified locally. |
| Codex / GitHub Copilot | Manifests, marketplace entries, adapter coverage, and `SessionStart` hooks tested locally; live third-party `codex`/`copilot` CLIs were not executed in this environment. |
| CodeBuddy | Marketplace install, `SessionStart` injection, `/pstack:<name>` invocation, and user model-sheet role lines verified against the CodeBuddy CLI on Windows. The IDE's own hook runner was checked with a separate probe plugin, not with this tree. |
| Shared `~/.agents/skills/` | Symlink installer and relative adapter resolution (`./references/skills-adapter.md`, `../poteto-mode/references/skills-adapter.md`) verified locally; live Gemini CLI / DeepSeek Harness / Prime Agent sessions were not executed here. |

## Syncing from upstream & checks

```bash
npm run sync          # pull latest pstack from cursor/plugins@main and regenerate trees
npm run check         # verify harness trees, docs, links, marketplaces, and version lockstep
npm test              # run node:test suite (harness, hooks, installer)
npm pack --dry-run    # inspect npm tarball contents (omits prebuilt harness/ to stay compact)
```

## License

MIT (see [`pstack/LICENSE`](./pstack/LICENSE)).
