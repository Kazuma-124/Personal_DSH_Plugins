---
name: brain-notes
description: >-
  Read, write, and maintain the current project's Brainmaxxing vault. Use for
  adding durable project knowledge, viewing project memory, organizing notes,
  or editing brain files.
---

# Project memory

The vault is durable project memory shared by later sessions in this project. Low-value notes make every later task worse. Before adding anything, ask whether a capable agent working on a different task in this project would genuinely benefit. If not, leave it out.

## Orient

1. Call `brainmaxxing` with `{"action":"status"}` and confirm the active project and its `vaultPath`.
2. Read `brain/index.md` from that vault. Follow only the links relevant to the task.
3. Read an existing note before changing it. Prefer improving one strong note over adding another overlapping file.

Work only inside the active project. Never pull a note from another registered project because its title sounds related.

## Vault layout

The vault root is `brain/` in the project:

```text
brain/
  index.md                  generated root index; do not edit by hand
  principles.md             project-owned principle index (present when starter principles were seeded)
  principles/               reusable engineering and design principles
  codebase/                 project-specific facts, workflows, and gotchas
  plans/                    phased plans and their overviews
```

Create a new top-level category only when it has several durable notes and is not a better fit for an existing category. Give it a hand-maintained link-only entrypoint in the same style as `principles.md`, and make sure the root index can reach its notes.

## Writing contract

- One topic per file; names are lowercase and hyphenated, with `.md` omitted in wikilinks.
- Plain Markdown with one `#` title. No frontmatter or metadata required by the plugin.
- Keep a note under roughly 50 lines; split it when a second independent topic emerges.
- Prefer short, specific bullets that state a fact, a trigger, and an action or consequence. Record rationale and source evidence when they are not obvious.
- Use `[[section/file-name]]` to connect related notes. Do not inline another note wholesale.
- State when a fact is a snapshot of code that may change; verify it against current files before acting on it.

## Before writing: route the lesson

Ask what form of memory fits best:

1. **Can a check, script, lint rule, metadata field, or test prevent recurrence?** If the user asked to fix it and that mechanism is available, prefer the structural fix and add a short pointer only if future maintainers still need context.
2. **Is it durable project knowledge or a working preference?** Put it in the right vault category: codebase gotchas, architecture, tool quirks, decisions and why, or a reusable principle.
3. **Is it about how one of this project's workflows should operate?** Edit the relevant project-owned `.dsh/skills/brain-*/SKILL.md`; read it first and make the smallest change. Do not edit the installed plugin.
4. **Is it only a follow-up task?** Record it in the project's normal backlog if one exists. Otherwise list it as an unrecorded follow-up in the reply; do not misuse durable memory as a todo store.

## After writing

- Check that new files are linked from the relevant hand-maintained entrypoint when one exists. Create `brain/principles.md` as a link-only index if the project adopts its first principle without starter content.
- Call `brainmaxxing` with `{"action":"rebuild_index"}` after adding, renaming, moving, or deleting notes so `brain/index.md` reflects disk.
- Remove obsolete or subsumed notes. Preserve decisions that still explain present behavior; a rejected option can be useful context if future work is likely to revisit it.
- Report files changed, removed, and left unchanged. Do not claim a write succeeded until the tool result confirms it.
