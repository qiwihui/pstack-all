# pstack in Shared `~/.agents/skills/` Harnesses

This adapter applies when pstack is installed into shared `~/.agents/skills/` or `<workspace>/.agents/skills/` (including **Gemini CLI**, **DeepSeek Harness**, **Prime Agent**, and **skills-only Codex**).

Because shared skills-only installations have **no native plugin manifest and no automatic `SessionStart` routing hook**, start tasks by naming `/poteto-mode` (or `poteto-mode`) explicitly, or add a standing routing line to `AGENTS.md` / `GEMINI.md`.

Read this file once per session, then map each Cursor name in a skill with the tables below. Never pass a field or value your runtime's tool schema rejects.

## Tools

| Cursor | Shared Skills Harnesses (Gemini CLI / DeepSeek Harness / Prime Agent) |
| --- | --- |
| `Task` | Use your runtime's native subagent tool (e.g., DeepSeek Harness `subagent` with `description`, `prompt`, and optional `cwd`; Gemini CLI / Prime Agent native subagent or shell delegation if available). |
| `AskQuestion` | Use your runtime's interactive question tool if exposed; otherwise ask concisely in plain text. |
| Open a todolist, or copy steps into the todolist tool | Use your runtime's task/plan tracker if exposed, or maintain an uncommitted `todo.md` file holding the verbatim playbook steps. |
| Run another pstack skill (`/name` or "the **name** skill") | Read `../<name>/SKILL.md` relative to the current skill folder (or `~/.agents/skills/<name>/SKILL.md`). On Gemini CLI, check discovery with `/skills list` and refresh with `/skills reload`. |
| `Read`, `Write`, `StrReplace` | Your runtime's native file read/write/edit tools. |
| `Shell`, `Bash` | Your runtime's native shell command execution tool. |
| `Grep`, `Glob` | Native search/glob tools if available, or `rg` / `find` via shell. |

## Subagent policy & fields

| Cursor | Shared Skills Harnesses |
| --- | --- |
| `subagent_type: generalPurpose` | Default general worker subagent (no `subagent_type` field on DeepSeek Harness). |
| `poteto-agent` | Not a built-in agent type. Spawn a normal subagent and instruct it in `prompt` to read `../poteto-mode/SKILL.md` (and `../poteto-mode/references/agents/poteto-agent.md` if needed) in full first. |
| `comment-sicko` | Not a built-in agent type. Spawn a normal subagent and instruct it in `prompt` to read `../poteto-mode/references/agents/comment-sicko.md` in full first. |
| `readonly: true` | Many shared harnesses lack a `readonly` dispatch flag (including DeepSeek Harness `subagent`). State "do not edit files" in the prompt, check `git status` afterward, or use a read-only subagent if your host exposes one. |
| `readonly: false` | Standard read/write subagent. |
| `environment: "cloud"` | Prepare a separate worktree manually (`git worktree add -b <branch> <path> <base>`) and pass `<path>` via `cwd` (DeepSeek Harness) or in the prompt. |
| `environment: "local"` | Run in the current repository root. |
| `cloud_base_branch: <b>` | Use `<b>` as the base ref when creating a manual worktree. |
| `run_in_background: true` | Omit when subagents already run asynchronously (e.g. DeepSeek Harness `subagent`). |
| `resume` | Spawn a new subagent with the prior output, branch, and worktree path in its prompt (or use your runtime's `send_message` if supported). |
| `file_attachments` | List the file paths directly in the prompt. |

## Models

Skills name Cursor model slugs (`claude-`, `grok-`, `gpt-`, or Gemini slugs). Never pass Cursor slugs to runtimes that use different provider/model identifiers.

| Cursor | Shared Skills Harnesses |
| --- | --- |
| `claude-`, `grok-`, `gpt-`, or `gemini-*` role slugs | Use your runtime's configured model defaults. On DeepSeek Harness, call `list_subagent_models` when exposed and pass `provider`, `model`, and `reasoning_effort` only when the live `subagent` schema accepts them. |
| `auto` or `inherit-parent` | Omit model selectors so subagents inherit the active session model. |
| Diverse-model panels (`arena`, `interrogate`) | Select distinct available model families/providers when your runtime supports per-subagent model overrides; otherwise explicitly report that cross-vendor model diversity was not established. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | No automatic sheet reader exists in skills-only installs. Record any preferred role overrides in `AGENTS.md` or `GEMINI.md`. |

## setup-pstack

In skills-only installations, `setup-pstack` detects available subagent models via runtime tools (such as `list_subagent_models`) or asks the user, and documents the chosen defaults in `AGENTS.md` or `GEMINI.md` rather than `~/.cursor/rules/pstack-models.mdc`.

## Paths

| Cursor | Shared Skills Harnesses |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/` (workspace), `~/.agents/skills/` (global). |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | No plugin manifest; skills are linked directly under `~/.agents/skills/<name>/`. |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` or `GEMINI.md` (Gemini CLI). `.mdc` files are ignored. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | Relative files inside `skills/` (for `docs/guide/` or `README.md`, refer to the upstream GitHub URLs rewritten in the skill). |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | Use your runtime's native session logs/history if available; do not search `~/.cursor/projects/`. |

## Cursor-only features

Shared skills harnesses lack Cursor Automations, Bugbot, Cursor cloud agents, and Cursor's built-in PR tool. When a step needs one, put one line in your reply, `Skipped: <step>. <reason>.`, then go on to the next step.

| Cursor | Shared Skills Harnesses |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Triage Bugbot PR comments as regular GitHub review threads using `gh`. Skip steps that start or configure Bugbot. |
| Cursor cloud agents | Map `environment: "cloud"` to a manual `git worktree` and `cwd`; skip Cursor cloud agent dashboard steps. |
| A built-in PR tool | Use `gh pr create` or the forge command named in the skill. |
