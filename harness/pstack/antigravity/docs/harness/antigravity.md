# pstack in Antigravity

pstack skills use Cursor names. In Antigravity (`agy`), read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/` (for example `~/.gemini/config/plugins/pstack` or `<workspace>/.agents/plugins/pstack`). If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects.

## Tools

| Cursor | Antigravity |
| --- | --- |
| `Task` | `invoke_subagent` (pass `Subagents` entries with `TypeName`, `Role`, `Prompt`, and optional `Model`/`Workspace`). Use `define_subagent` for transient custom subagents, `send_message` to message a running or idle subagent, and `manage_subagents` to list or kill subagents. |
| `AskQuestion` | `ask_question` with `questions` (`question`, `options`, `is_multi_select`). In headless CLI mode (`agy -p`) or when unavailable, ask in plain text. |
| Open a todolist, or copy steps into the todolist tool | `update_steps` if available in the session (at most 12 steps with 2–6 word titles and status `pending`, `in_progress`, `done`, `skipped`, or `failed`), plus an uncommitted `todo.md` or markdown artifact checklist holding the verbatim playbook steps. Keep the checklist updated at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | Call `lookup_skill` (or `lookup_skills`) with `<name>`, or read `<pstack>/skills/<name>/SKILL.md` in full with `view_file` / `read_file`. Antigravity's native skill loader includes only the first 24,000 bytes of a skill body, so read `poteto-mode/SKILL.md` in full directly from disk. When telling the user to type it, write `/<name>` (Antigravity does not prefix plugin skill slash commands). |
| `Read`, `Write`, `StrReplace` | `view_file` / `read_file`, `write_to_file` / `write_file`, `replace_file_content` / `edit_file` (use whichever file tool set your Antigravity App or CLI surface exposes). |
| `Shell`, `Bash` | `run_command` (use `IsDaemon: true` for long-running servers, and `manage_task` to inspect, send input to, or kill background tasks). |
| `Grep`, `Glob` | `grep_search` / `find_by_name` if available in the session, otherwise `run_command` with `rg` / `find`. |
| `/loop` / `ScheduleWakeup` | `schedule` (`DurationSeconds` for one-shot wake-up or `CronExpression` for recurring schedules) with `Prompt`. |

## Subagent policy & fields

Antigravity bills custom and plugin agents under `agents/` at 4x the standard Gemini quota rate ([antigravity-cli#1890](https://github.com/google-antigravity/antigravity-cli/issues/1890)), whereas built-in `self` and `research` subagents run at the standard rate. To avoid the 4x billing rate, the Antigravity pstack distribution omits top-level `agents/` and ships agent prompts under `<pstack>/references/agents/`. Never pass `poteto-agent` or `comment-sicko` as `TypeName` or `--agent`, even if an older install still lists them.

| Cursor | Antigravity |
| --- | --- |
| `subagent_type: generalPurpose` | `TypeName: "self"` (clones the calling agent with its full toolset and permissions), or `TypeName: "research"` for pure read-only tasks without shell, network, or MCP tools. |
| `poteto-agent` | `TypeName: "self"` (for edits, shell commands, or MCP tools) or `TypeName: "research"` (for pure read-only work without shell, network, or MCP). Pass the absolute path to `<pstack>/skills/poteto-mode/SKILL.md` in `Prompt` and instruct the subagent to read it in full first. |
| `comment-sicko` | `TypeName: "self"` (since it deletes comments and may run commands to verify constraints). Pass the absolute path to `<pstack>/references/agents/comment-sicko.md` in `Prompt` and instruct the subagent to read it in full first. |
| `readonly: true` | `TypeName: "research"` (built-in read-only sandboxed subagent with no network access). If the task needs `run_command`, network access, or MCP tools without editing files, use `TypeName: "self"`, state "do not edit files" in `Prompt`, and check `git status` afterward. |
| `readonly: false` | `TypeName: "self"`. |
| `environment: "cloud"` | `Workspace: "branch"` (isolated Git worktree) or `Workspace: "share"` when supported by the local Antigravity runtime. On remote cloud VMs where branched/shared workspaces are unsupported, use `Workspace: "inherit"` and create a git worktree manually if isolation is needed. |
| `environment: "local"` | `Workspace: "inherit"` (or omit). |
| `cloud_base_branch: <b>` | Tell the subagent in its `Prompt` to check out `<b>` first. |
| `run_in_background: true` | Omit. Antigravity subagents always run asynchronously in the background and automatically wake the parent when they report back. Never poll `manage_subagents` in a loop. |
| `resume` | Call `send_message` with the idle subagent's `conversationId` (an idle subagent automatically re-awakens and retains its prior context). If the subagent was killed or is from a prior session, spawn a fresh subagent with `invoke_subagent` and include the earlier summary or transcript path in `Prompt`. |
| `file_attachments` | List the absolute file paths in `Prompt`. |

## Models

Antigravity's `invoke_subagent` accepts only the `Model` tier enum (`inherit`, `pro`, `flash`, `flash_lite`) rather than raw Cursor model slugs or specific model names. Never pass a Cursor slug directly to `Model`. Omitting `Model` defaults to `inherit` (the parent session's active model).

| Cursor | Antigravity |
| --- | --- |
| `claude-`, `grok-`, `gpt-`, or `gemini-*` high-reasoning slugs (such as `claude-opus-5-5-xhigh-fast`, `claude-fable-5-2-high`, `gemini-4-neon-xhigh`) | Omit `Model` (equivalent to `inherit`, using the parent session model), or pass `Model: "pro"` only when explicitly configured in the user's model sheet. |
| Lightweight or fast mechanical worker slugs | Omit `Model` (`inherit`) by default, or pass `Model: "flash"` / `"flash_lite"` when explicitly configured in the user's model sheet. |
| `auto` or `inherit-parent` | Omit `Model` (or pass `Model: "inherit"`). |
| Diverse-model panels (`arena`, `interrogate`) | Do NOT fake cross-vendor diversity by mixing `pro`, `flash`, and `flash_lite` unless the user explicitly configured those tiers in the sheet. Keep the panel on the parent model (omit `Model`), skip `arena`'s Phase C cross-family judge when all candidates share one model family, and explicitly report that cross-vendor diversity was not established. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | Primary sheet: `~/.gemini/config/pstack-models.md` (read and validated by the plugin's `SessionStart` hook, which injects checked role lines into session context without letting the agent read the protected file directly). Backward-compatible fallback: `~/.gemini/config/rules/pstack-models.md` with `trigger: always_on` YAML frontmatter. |
| A role value (`inherit`, `pro`, `flash`, `flash_lite`) | Pass `Model: "<tier>"` on `invoke_subagent`; omit `Model` for `inherit`, `inherit-parent`, or `auto`. |

## setup-pstack & SessionStart hook

Antigravity loads plugins from `~/.gemini/config/plugins/` and `<workspace>/.agents/plugins/`. The plugin's `SessionStart` hook reads `~/.gemini/config/pstack-models.md` (falling back to `~/.gemini/config/rules/pstack-models.md` if present) and injects routing context plus any validated role tiers (`inherit`, `pro`, `flash`, `flash_lite`, `inherit-parent`, `auto`).

- **Disabling automatic routing**: Set `session hook: off` in `~/.gemini/config/pstack-models.md`, or set environment variable `PSTACK_SESSION_HOOK=off`. When off, the hook omits the routing mandate and emits only validated role lines (or `{}` if no sheet exists).
- **Detect**: The available subagent model tiers are `inherit`, `pro`, `flash`, and `flash_lite`.
- **Defaults**: Map roles to `inherit` (recommended default so subagents match the session model), or explicit `pro` / `flash` / `flash_lite` when chosen by the user.
- **Write**: Write `~/.gemini/config/pstack-models.md` (or `~/.gemini/config/rules/pstack-models.md` with `trigger: always_on` YAML frontmatter when managing it as a direct Antigravity rule; never omit `trigger: always_on` inside `rules/`, otherwise Antigravity silently discards the file). Overwrite the whole file so re-runs stay idempotent.

```markdown
# pstack model configuration for Antigravity. One line per role. Delete a line to fall back to `inherit`.
# Set `session hook: off` to disable the SessionStart routing mandate.
# defaults: 3
# budget: large (xhigh)
feature, refactoring: inherit
bug-fix: inherit
perf-issue: inherit
hillclimb: inherit
judgment and prose: inherit
arena runners: inherit, inherit, inherit
arena cross-judge pool: inherit
swarm workers: inherit
interrogate reviewers: inherit, inherit, inherit
```

## Paths

| Cursor | Antigravity |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/` (workspace), `~/.gemini/config/skills/` (global, shared across Antigravity App and CLI). |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `~/.gemini/config/plugins/` (global), `.agents/plugins/` (workspace), `.antigravity-plugin/plugin.json` (or `plugin.json`). |
| `.cursor/rules/*.mdc`, always-applied rules | `.agents/rules/*.md` (workspace) or `~/.gemini/config/rules/*.md` (global) with YAML frontmatter `trigger: always_on`, or `AGENTS.md` / `GEMINI.md` (plain Markdown, no frontmatter). Antigravity never reads `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists. The plugin ships `skills/`, `references/agents/`, `docs/guide/`, and `README.md`. Read the local copy and never fetch it. Give the user the URL when they need a link. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (compact) and `transcript_full.jsonl` (full). Use `manage_subagents` (`Action: "list"`) to get active subagent transcript URIs. |

## Cursor-only features

Antigravity has no Cursor Automations, Bugbot, Cursor cloud agents, or Cursor's built-in PR tool. When a step needs one, put one line in your reply, `Skipped in Antigravity: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, such as a URL or a key, leave a placeholder and name it in the line.

| Cursor | Antigravity |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Bugbot comments on a GitHub PR are ordinary review threads, so triage them with the forge command (`gh`) that the step gives. Skip a step that starts, waits for, or configures Bugbot when the PR has no Bugbot check or comment. |
| Cursor cloud agents | `environment: "cloud"` maps to `Workspace: "branch"` when available (or a manual git worktree), as in Subagent fields. Skip a step that needs the Cursor cloud agent dashboard or its own remote machine. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`. That is not a skip, so write no line. |
