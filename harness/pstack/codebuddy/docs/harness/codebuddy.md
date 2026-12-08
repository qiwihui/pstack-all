# pstack in CodeBuddy

pstack skills use Cursor names. In CodeBuddy, read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/`, `references/`, `hooks/`, and `docs/`. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects.

## Tools

| Cursor | CodeBuddy |
| --- | --- |
| `Task` | `Agent` with `subagent_type`, `model`, `run_in_background`, `resume`, `max_turns`, `mode`, and `name`. |
| `AskQuestion` | `AskUserQuestion`. |
| Open a todolist, or copy steps into the todolist tool | `TaskCreate` to add each step, `TaskUpdate` to move it between pending, in progress, and completed, and `TaskList` to review the plan. Keep the verbatim playbook steps. |
| Run another pstack skill (`/name` or "the **name** skill") | Call the `Skill` tool with the plugin-namespaced name `/pstack:<name>`, such as `/pstack:poteto-mode`. Bare names do not resolve inside the plugin. Tell users to type `/pstack:<name>`. |
| `Read`, `Write`, `Edit`, `Bash`, `Glob`, `Grep`, `WebSearch`, `WebFetch`, `Skill`, `Agent` | Same names; pass plugin skills by their namespaced name. |
| `StrReplace` | `Edit`. |

## Subagent policy & fields

| Cursor | CodeBuddy |
| --- | --- |
| `subagent_type: generalPurpose` | `subagent_type: "general-purpose"`. |
| `poteto-agent` | `subagent_type: "pstack:poteto-agent"`; fall back to `"general-purpose"` reading `<pstack>/agents/poteto-agent.md` in full first only if `/agents` does not list it. |
| `comment-sicko` | `subagent_type: "pstack:comment-sicko"`; fall back to `"general-purpose"` reading `<pstack>/agents/comment-sicko.md` in full first only if `/agents` does not list it. |
| `readonly: true` | `subagent_type: "Explore"`. |
| `readonly: false` | `subagent_type: "general-purpose"` or `"pstack:poteto-agent"`. |
| `environment: "cloud"` | CodeBuddy has no cloud agents. Run `git worktree add <path> <base>` for each isolated writer and pass `<path>` in the `Agent` prompt. |
| `environment: "local"` | Omit isolation fields and run in the repository root. |
| `cloud_base_branch: <b>` | Use `<b>` as the base ref of the local `git worktree add`. |
| `run_in_background: true` | Pass `run_in_background: true` to `Agent`. |
| `resume` | Pass `resume` with the prior agent's name or ID. If that agent is gone, spawn a fresh `Agent` with the prior report and worktree path in its prompt. |
| `file_attachments` | List the absolute file paths in the `Agent` prompt; there is no separate attachment field. |

## Models

`Agent` accepts concrete model IDs from the eight-vendor panel (`deepseek-v4-pro`, `glm-5.4`, `kimi-k3.1-pro`, `minimax-m4`, `hy4std`, `step-5`, `mimo-v2.6-pro`, `space-bunny`, and their siblings) or the policy values `default`, `lite`, and `reasoning`. Cursor slugs such as `claude-`, `grok-`, `gpt-`, and Gemini names are not valid CodeBuddy IDs and must not be passed. The tool has no effort parameter, so a Cursor `@xhigh` suffix has no field of its own: show effort by choosing a model whose saved role or family runs at that level.

| Cursor | CodeBuddy |
| --- | --- |
| `claude-`, `grok-`, `gpt-`, or `gemini-*` role slugs | Take the model ID from the validated role line the `SessionStart` hook injects (sourced from `${CODEBUDDY_PROJECT_DIR}/.codebuddy/pstack-models.md` or `~/.codebuddy/pstack-models.md`). Pass it as `Agent` `model` and drop any `@<level>` suffix. If no sheet is loaded, pass `default`. |
| `auto` or `inherit-parent` | Omit `model` so the subagent uses the session model. |
| Diverse-model panels (`arena`, `interrogate`) | Pick distinct vendors from the eight available model families. Cross-vendor panels are real here; no single-vendor fallback is needed. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `.codebuddy/pstack-models.md` (project) or `~/.codebuddy/pstack-models.md` (user). Do NOT read it in a skill when the `SessionStart` hook already injected its role lines. |
| `default effort` role line | No effort field exists on `Agent`; treat the level as guidance for which model to pick and drop the suffix. |

## setup-pstack & SessionStart hook

- In `setup-pstack`, list the `Agent` model IDs available in the session and ask the user with `AskUserQuestion` before writing `${CODEBUDDY_PROJECT_DIR}/.codebuddy/pstack-models.md` or `~/.codebuddy/pstack-models.md`. Store a CodeBuddy ID (or `default`, `lite`, `reasoning`, `auto`, `inherit-parent`) per role; never write a Cursor slug.
- Role lines accept comma-separated model IDs, plus `default effort:` and `panel vendors:` lines for bookkeeping, even though `Agent` exposes no effort field.
- The bundled `SessionStart` hook runs `node "<plugin>/hooks/session-start.mjs"` and injects the routing mandate and validated role lines. Set `session hook: off` in the model sheet or `PSTACK_SESSION_HOOK=off` to omit the mandate entirely.

## Paths

| Cursor | CodeBuddy |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.codebuddy/skills/`, `~/.codebuddy/skills/`. |
| `.cursor/agents/`, `~/.cursor/agents/` | `.codebuddy/agents/`, `~/.codebuddy/agents/`; the plugin ships its agent prompts at `<pstack>/agents/`, discovered as `pstack:<name>`. |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `~/.codebuddy/plugins/`, `.codebuddy-plugin/plugin.json`, `.codebuddy-plugin/marketplace.json`. |
| `.cursor/rules/*.mdc`, always-applied rules | `.codebuddy/rules/` and `CODEBUDDY.md`. CodeBuddy never reads `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists locally. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.codebuddy/projects/<slug>/*.jsonl`; the hook also passes `transcript_path` with the session transcript. |

## Cursor-only features

CodeBuddy has no Cursor Automations, Bugbot, Cursor cloud agents, or Cursor's built-in PR tool, and it ships no `deslop`, `control-ui`, or `/loop` command. When a step needs one, put one line in your reply, `Skipped in CodeBuddy: <step>. <reason>.`, then go on to the next step.

| Cursor | CodeBuddy |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Triage Bugbot PR comments as standard GitHub review threads using `gh`. Skip steps that start or configure Bugbot. |
| Cursor cloud agents | Map `environment: "cloud"` to a local `git worktree add`; skip Cursor cloud dashboard steps. |
| A built-in PR tool | Use `gh pr create` or the forge command named in the skill. |
| `deslop`, `control-ui`, `/loop` | Use the fallback already written in the skill prompt, or skip with the line. |
