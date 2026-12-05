# pstack in Codex

pstack skills use Cursor names. In Codex, read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/`. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects.

## Tools

| Cursor | Codex |
| --- | --- |
| `Task` | `spawn_agent` to launch a worker, `wait` to gather results, `send_input` to steer an existing worker, and `close_agent` to release completed slots. |
| `AskQuestion` | `request_user_input` when exposed; otherwise ask in plain text (avoid blocking in non-interactive `codex exec` runs). |
| Open a todolist, or copy steps into the todolist tool | `update_plan` if available in the session, plus an uncommitted `todo.md` checklist holding the verbatim playbook steps. Update both at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | Read `<pstack>/skills/<name>/SKILL.md` in full and follow it. Tell the user to invoke skills with `$pstack:<name>` (such as `$pstack:poteto-mode`) or pick from `/skills`. |
| `Read`, `Write`, `StrReplace` | Read files via shell commands (`sed`, `cat`, `rg`) and apply edits with `apply_patch`. |
| `Shell`, `Bash` | The shell command execution tool (`shell` / `exec_command`). |
| `Grep`, `Glob` | Run `rg` and `rg --files` via the shell tool. |

## Subagent policy & fields

A thread-limit error from `spawn_agent` is a capacity error, so changing the model does not fix it. Call `close_agent` on finished workers before spawning more because completed agents count toward the slot limit until closed.

| Cursor | Codex |
| --- | --- |
| `subagent_type: generalPurpose` | `spawn_agent` with `agent_type: "default"` (when the exposed schema accepts a role; omit role on `fork_context: true` or when absent). |
| `poteto-agent` | No native `poteto-agent` type exists. Dispatch `spawn_agent` (`agent_type: "default"`) and instruct it in its prompt to read `<pstack>/skills/poteto-mode/SKILL.md` in full first. |
| `comment-sicko` | No native `comment-sicko` type exists. Dispatch `spawn_agent` (`agent_type: "default"`) and instruct it in its prompt to read `<pstack>/references/agents/comment-sicko.md` in full first. |
| `readonly: true` | `agent_type: "explorer"` when available, or `default` with explicit instructions "do not edit files" in the prompt. Note that role names do not enforce filesystem read-only isolation unless the host sandbox is read-only; inspect `git status` afterward. |
| `readonly: false` | `agent_type: "default"` with `fork_context: false` (or `fork_turns: "none"`) for isolated tasks. |
| `environment: "cloud"` | Codex `spawn_agent` has no built-in worktree isolation field. Run `git worktree add -b <delegate-branch> <path> <base-sha>` for each isolated writer and pass `<path>` in the prompt. |
| `environment: "local"` | Omit isolation fields and run in the current working directory. |
| `cloud_base_branch: <b>` | Use `<b>` as the `<base-sha>` / base ref when creating the manual `git worktree`. |
| `run_in_background: true` | Omit. `spawn_agent` calls run concurrently with your turn; collect results with `wait`. |
| `resume` | Call `send_input` with the existing agent ID if still open, or spawn a fresh `spawn_agent` with the prior report and worktree path in its prompt. |
| `file_attachments` | List the absolute file paths in the worker's prompt. |

## Models

Skills name Cursor model slugs such as `claude-`, `grok-`, `gpt-`, or `gemini-*`. Only pass `model` and `reasoning_effort` on `spawn_agent` when the live tool schema exposes them. Never pass Cursor-only slugs that Codex does not support.

| Cursor | Codex |
| --- | --- |
| `claude-`, `grok-`, `gpt-` high-reasoning slugs | Use your primary configured Codex model (or omit `model` to inherit the session model). When `reasoning_effort` is exposed, pass the configured effort level. |
| `auto` or `inherit-parent` | Omit `model` so the subagent inherits the session model. |
| Diverse-model panels (`arena`, `interrogate`) | Dispatch distinct Codex models available in your account (for example differing `gpt-*` tiers or families if supported). If only one model family is available or `spawn_agent` omits `model`, vary `reasoning_effort` where supported and state in the verdict that cross-vendor diversity was not established. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `${CODEX_HOME:-~/.codex}/pstack-models.md`. Read it when checking role overrides (`@<level>` suffixes map to `reasoning_effort`). If absent, inherit the session model and default effort. |

## setup-pstack

Codex does not auto-load `~/.cursor/rules/*.mdc` files. Store per-role overrides in `${CODEX_HOME:-~/.codex}/pstack-models.md` (`model [@effort]`, `inherit-parent`, or `auto` per role, plus optional `session hook: off`).

## Paths

| Cursor | Codex |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/` (workspace), `~/.agents/skills/` (global shared skills; avoid duplicating skills already installed via the Codex plugin). |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `${CODEX_HOME:-~/.codex}/plugins/`, `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json`. |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` (workspace or global `${CODEX_HOME:-~/.codex}/AGENTS.md`). Codex never reads `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists locally. Read the local copy and never fetch it. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `${CODEX_HOME:-~/.codex}/sessions/` (`*.jsonl` session rollout logs indexed by `CODEX_THREAD_ID`). |

## Cursor-only features

Codex has no Cursor Automations, Bugbot, Cursor cloud agents, or Cursor's built-in PR tool. When a step needs one, put one line in your reply, `Skipped in Codex: <step>. <reason>.`, then go on to the next step.

| Cursor | Codex |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Triage Bugbot PR comments as standard GitHub review threads using `gh`. Skip steps that trigger or configure Bugbot directly. |
| Cursor cloud agents | Map `environment: "cloud"` to `git worktree add`; skip steps requiring the Cursor cloud agent dashboard. |
| A built-in PR tool | Use `gh pr create` or the forge command named in the skill. |
