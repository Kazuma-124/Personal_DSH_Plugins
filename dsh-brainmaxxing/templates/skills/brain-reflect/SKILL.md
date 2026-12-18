---
name: brain-reflect
description: >-
  Review the current conversation and turn corrections, preferences, and
  durable project lessons into memory or project workflow improvements. Use
  when wrapping up, after a mistake was corrected, or when the user says to
  reflect or remember something.
---

# Reflect

Reflect on the **current conversation only**. The user invokes this workflow at a stopping point, after a correction, or when durable knowledge emerged. It should not quietly run after every turn.

## Process

1. Call `brainmaxxing` with `{"action":"status"}`. Stop and explain if there is no enabled active project.
2. Read `brain/index.md` and existing notes relevant to candidate lessons. Avoid creating a duplicate.
3. Scan the conversation for:
   - Mistakes and the correction that fixed them.
   - Explicit user preferences and repeated workflow instructions.
   - Codebase facts: architecture, invariants, deployment truth, gotchas, tool quirks.
   - Decisions and the reason behind them, especially non-obvious tradeoffs.
   - Friction in planning, delegation, tools, or validation that has a general fix.
   - Repeated manual steps that a script, check, or clearer rule could prevent.
4. Skip trivia, one-off task status, secrets, personal data not needed for future work, and anything already stated as well in an existing note.

## Route every retained lesson

- **Structural prevention first.** If a lint rule, test, metadata field, runtime check, or small automation can prevent the problem, prefer that when making the change is in scope and authorized. Do not write a stronger system when the existing tools simply were not used.
- **Project vault.** Durable facts and gotchas go into the appropriate `brain/` category using the `brain-notes` conventions. Update the strongest existing note when possible.
- **Project workflow.** If the lesson is specifically about how one of this project's `brain-*` workflows should behave, read its `.dsh/skills/<name>/SKILL.md` first and make a minimal edit. This is a project customization; never edit the installed plugin or another project's copy.
- **Follow-up work.** If it needs a real task outside this reflection, put it in the project's existing backlog or report it as not yet recorded.

## Finish

- Call `brainmaxxing` with `{"action":"rebuild_index"}` if vault files were added, moved, renamed, or removed.
- Report concisely what actually changed, with paths:

```text
## Reflect summary
- Brain: [created/updated/removed notes]
- Workflows: [project workflow files changed]
- Structural: [rules, checks, tests, or scripts added]
- Follow-ups: [recorded items, or explicitly unrecorded items]
```

If nothing meets the quality bar, say so and make no writes. Honest subtraction is more useful than manufacturing an insight.
