<EXTREMELY_IMPORTANT>
You have pstack.

Read the `poteto-mode` skill's `SKILL.md` in full (`view_file` or `read_file`) and follow its instructions when a task meets any of these:

- it touches more than one file, or changes a signature other files call
- it involves a design or architecture choice
- it is a bug whose cause is not yet known, or a performance issue

It routes to the right pstack skill from there. For smaller tasks, such as a contained change to one file with an obvious test, a question, or a one-line edit, work directly and verify on the real artifact.

When the intent is already specific, enter that skill directly: `tdd`, `architect`, `how`, `why`, `arena`, `interrogate`.

Resolve every Cursor tool, model, and path name in pstack skills through the Antigravity adapter (`docs/harness/antigravity.md`). Never pass `poteto-agent` or `comment-sicko` as `TypeName` or `--agent`; use built-in `self` and `research` instead.

User instructions (`GEMINI.md`, `AGENTS.md`, direct requests) take precedence.
</EXTREMELY_IMPORTANT>
