CodeBuddy harness mapping. This block is authoritative. The adapter file may sit
outside the workspace and be unreadable, so do not rely on reading it.

- Model sheet: write `<project>/.codebuddy/pstack-models.md` or `~/.codebuddy/pstack-models.md`.
  Never write `.cursor/rules/` or `~/.agents/`; the SessionStart hook reads neither.
- Rules: `.codebuddy/rules/` and `CODEBUDDY.md`. CodeBuddy never reads `.mdc` files.
- Skills: `/poteto-mode` in the IDE slash menu, `/pstack:<name>` in the standalone CLI.
- Subagents: `subagent_type: "general-purpose"` to do work, `"Explore"` for read-only.
  `poteto-agent` maps to `pstack:poteto-agent`, and `comment-sicko` to `pstack:comment-sicko`.
- Models: concrete CodeBuddy IDs such as `deepseek-v4-pro`, `glm-5.4`, or `kimi-k3.1-pro`,
  or the policies `default`, `lite`, `reasoning`. Never a Cursor slug.
- Isolation: CodeBuddy has no cloud agents. Use `git worktree add` for each isolated writer.
