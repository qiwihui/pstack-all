# pstack in GitHub Copilot

pstack skills use Cursor names. In GitHub Copilot (CLI and Copilot app), read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/`, `agents/`, and `docs/`. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects.

## Tools

| Cursor | GitHub Copilot |
| --- | --- |
| `Task` | `task` (`agent_type`, `mode: "background"` or `"sync"`, `model`, `reasoning_effort`, `prompt`). |
| `AskQuestion` | `ask_user` with a `choices` list (or single-select `requestedSchema` `oneOf`). Treat `ask_user` as single-select only and emulate multi-select with sequential questions. |
| Open a todolist, or copy steps into the todolist tool | Use the `sql` tool against the session database's `todos` / `todo_deps` tables when exposed; otherwise keep a checklist in your reply or uncommitted `todo.md` and update it at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | Load `<name>` via the `skill` tool using its bare name (not `pstack:<name>`), or read `<pstack>/skills/<name>/SKILL.md` in full with `view`. Tell users to type `/pstack:<name>` in Copilot CLI. |
| `Read`, `Write`, `StrReplace` | `view`, `create`, `edit`. |
| `Shell`, `Bash` | `bash`. |
| `Grep`, `Glob` | `grep` / `glob` if exposed, otherwise `bash` with `rg`. |

## Subagent policy & fields

| Cursor | GitHub Copilot |
| --- | --- |
| `subagent_type: generalPurpose` | `agent_type: "general-purpose"`. |
| `poteto-agent` | `agent_type: "pstack:poteto-agent"` (in VS Code agents UI if unknown, fall back to `"general-purpose"` and instruct it to read `<pstack>/skills/poteto-mode/SKILL.md` in full first). |
| `comment-sicko` | `agent_type: "pstack:comment-sicko"` (with VS Code fallback `"general-purpose"` reading `<pstack>/agents/comment-sicko.md` in full first). |
| `readonly: true` | `agent_type: "explore"` (code reading) or `agent_type: "code-review"` (diff review). If the subagent needs `bash` or MCP tools without editing files, use `"general-purpose"`, tell it not to write files, and inspect `git status` afterward. |
| `readonly: false` | `agent_type: "general-purpose"` or `"pstack:poteto-agent"`. |
| `environment: "cloud"` | In the Copilot app, use `create_session` (worktree session per isolated writer). On Copilot CLI, run `git worktree add` manually and point `task` workers at each worktree path. |
| `environment: "local"` | Omit isolation fields and run in the local repository root. |
| `cloud_base_branch: <b>` | Use `<b>` as the base branch/commit when creating the worktree or session. |
| `run_in_background: true` | `mode: "background"` (use `mode: "sync"` only when the immediate next step blocks on its output). |
| `resume` | Spawn a fresh `task` with the prior summary and branch/worktree pointer in its prompt. |
| `file_attachments` | List the absolute file paths in the `task` prompt. |

## Models

Copilot ships no default pstack model IDs because available models depend on the user's Copilot plan and policy (`claude-`, `grok-`, `gpt-`, and Gemini slugs in Cursor skills must not be guessed).

| Cursor | GitHub Copilot |
| --- | --- |
| `claude-`, `grok-`, `gpt-`, or `gemini-*` role slugs | Read the validated role lines injected by the `SessionStart` hook (sourced from `${COPILOT_HOME:-~/.copilot}/pstack-models.md`). Pass the saved model ID as `task` `model` and any `@<level>` suffix (or `default effort`) as `reasoning_effort`. If no sheet is loaded or it is reported invalid, run `setup-pstack` via the `skill` tool first, or omit `model` when `ask_user` is unavailable. |
| `auto` or `inherit-parent` | Omit `model` so the subagent uses the session model. |
| Diverse-model panels (`arena`, `interrogate`) | Pick distinct model vendors from the `task` tool's `model` enum in `setup-pstack`. If only one vendor is available, vary `reasoning_effort` and note in the verdict that cross-vendor diversity was reduced. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `${COPILOT_HOME:-~/.copilot}/pstack-models.md`. Do NOT `view` it directly when the `SessionStart` hook already checked and injected its role lines (it sits outside the workspace sandbox). |

## setup-pstack & SessionStart hook

- In `setup-pstack`, list models directly from the `task` tool's `model` schema enum and ask the user via `ask_user` before writing `${COPILOT_HOME:-~/.copilot}/pstack-models.md`.
- Note: Copilot rejects underscores in effort/model checks on some surfaces; keep model IDs verbatim from the `task` enum, and optionally append `@low`, `@medium`, `@high`, `@xhigh`, or `@max` (plus `default effort: session|<level>` and `panel vendors: any` if single-vendor).
- Set `session hook: off` in `${COPILOT_HOME:-~/.copilot}/pstack-models.md` or `PSTACK_SESSION_HOOK=off` to omit the `SessionStart` routing mandate.

## Paths

| Cursor | GitHub Copilot |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.github/skills/`, `.agents/skills/`, `~/.copilot/skills/`. |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `${COPILOT_HOME:-~/.copilot}/installed-plugins/`, `.github/plugin/plugin.json`, `.github/plugin/marketplace.json`. |
| `.cursor/rules/*.mdc`, always-applied rules | `.github/copilot-instructions.md`, `~/.copilot/copilot-instructions.md`, or `AGENTS.md`. Copilot never reads `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists locally. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `${COPILOT_HOME:-~/.copilot}/session-state/<session-id>/`. |

## Cursor-only features

GitHub Copilot has no Cursor Automations, Bugbot, Cursor cloud agents, or Cursor's built-in PR tool. When a step needs one, put one line in your reply, `Skipped in GitHub Copilot: <step>. <reason>.`, then go on to the next step.

| Cursor | GitHub Copilot |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Triage Bugbot PR comments as standard GitHub review threads using `gh`. Skip steps that start or configure Bugbot. |
| Cursor cloud agents | Map `environment: "cloud"` to `create_session` (Copilot app) or `git worktree add` (CLI); skip Cursor cloud dashboard steps. |
| A built-in PR tool | Use `gh pr create` or the forge command named in the skill. |
