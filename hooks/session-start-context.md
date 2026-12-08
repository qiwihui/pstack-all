<EXTREMELY_IMPORTANT>
You have pstack.

Invoke the `poteto-mode` skill (`pstack:poteto-mode` in Claude Code, `$pstack:poteto-mode` in Codex, `/poteto-mode` in the CodeBuddy IDE, `/pstack:poteto-mode` in the CodeBuddy CLI) and follow its instructions when a task meets any of these:

- it touches more than one file, or changes a signature other files call
- it involves a design or architecture choice
- it is a bug whose cause is not yet known, or a performance issue

It routes to the right pstack skill from there. For smaller tasks, such as a contained change to one file with an obvious test, a question, or a one-line edit, work directly and verify on the real artifact.

When the intent is already specific, enter that skill directly: `tdd`, `architect`, `how`, `why`, `arena`, `interrogate`.

Resolve Cursor tool, model, and path names in pstack skills through the session's harness adapter (`docs/harness/claude-code.md`, `docs/harness/codex.md`, or `docs/harness/codebuddy.md`). User instructions (`CLAUDE.md`, `AGENTS.md`, direct requests) take precedence.
</EXTREMELY_IMPORTANT>
