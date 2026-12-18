---
name: brain-meditate
description: >-
  Audit and improve a project's Brainmaxxing vault and its project-owned
  workflows. Use for pruning stale notes, resolving overlap, extracting
  evidence-backed principles, or checking workflow consistency.
---

# Meditate

Quality bar: a note earns its place only when it is high-signal (a capable agent would predictably get this wrong without it), high-frequency (it applies to most sessions or most tasks of a kind), or high-impact (omitting it causes substantial damage or wasted work). A precise small vault beats a comprehensive noisy one.

Do not change memory until the user approves the proposed diff. This deviates deliberately from automatic pruning: deletion and workflow rewrites deserve a reviewable target.

## 1. Prepare audit inputs

1. Call `brainmaxxing` with `{"action":"status"}`. Continue only for an enabled active project.
2. Call `brainmaxxing` with `{"action":"prepare_snapshot","resources":["brain","skills"]}`. Keep `runId` and returned file paths.
3. The snapshots include the vault Markdown and only this project's managed workflow definitions. Treat them as read-only evidence.

## 2. Auditor pass

Use a read-only subagent if available; otherwise perform this pass yourself before switching to the later perspective.

Read the brain snapshot. Build a map of wikilinks and flag:

- **Outdated:** referenced files, tools, APIs, commands, or decisions have changed. Verify against the current project when possible.
- **Redundant:** several notes say the same thing; identify the strongest and the notes it subsumes.
- **Low-value:** fails the quality bar above.
- **Verbose:** same meaning with fewer words and no lost constraints.
- **Orphaned:** exists but has no sensible route from the root or a category entrypoint.
- **Tense or contradictory:** conflicting guidance without a stated boundary.

Also audit the project workflow snapshot. It is a project customization at `.dsh/skills/`: flag workflow instructions that are outdated, redundant, contradicted by repeated experience, missing a structural enforcement opportunity, or duplicating the shared contract needlessly. Remember that untouched workflow copies are updated by the workbench; local edits become preserved customizations.

Produce separate lists for **vault** and **workflows**, each item with evidence and a suggested action: keep, condense, merge, reword, delete, or move.

## 3. Reviewer pass

If the auditor found fewer than three actionable items, skip this pass and present the small report.

Otherwise use a fresh read-only reviewer when delegation is available. Give it both snapshots and the auditor report. It returns three sections:

1. **Synthesis:** missing links between related notes, principle tensions and a boundary that resolves them, and unclear wording. It does not invent links merely to increase density.
2. **Distillation:** possible unstated principles from recurring codebase notes, preferences, and gotchas. A new principle must be independent of existing principles, evidenced by at least two separate notes or incidents, and actionable enough to change future choices. Restating an existing principle in a new domain is not independent.
3. **Workflow review:** contradictions with measured project experience, missing structural prevention, duplicated mechanisms, or missing guidance that would materially improve reliability. Prioritize scripts, tests, and runtime checks over adding more prose.

The reviewer reports only; it edits nothing.

## 4. Present one consolidated proposal

Summarize counts by category and each proposed change with its reason. Distinguish deletions, merges, wording changes, new links, new principles, and workflow edits. Note evidence counts for every proposed principle. Ask for approval of the concrete set. Do not bury destructive changes inside a broad "clean up" request.

## 5. Apply approved changes

- Update or delete outdated notes; merge into the strongest note; condense verbosity.
- Add only the links and principles the user approved. For a new principle, write `brain/principles/<name>.md` with its evidence and update the project-owned `brain/principles.md`, creating that link-only entrypoint if the project began without one.
- Rewrite a project workflow only when approved, preserving its frontmatter, scope statement, and useful existing rules. Read the current file first. Never change shared plugin files.
- Remove obsolete scratch artifacts created by this run, not unrelated files.
- Call `brainmaxxing` with `{"action":"rebuild_index"}` after vault files are added, renamed, moved, or removed.

## 6. Housekeeping and summary

Call `brainmaxxing` with `{"action":"cleanup_scratch","runId":"<runId>"}`. Report:

```text
## Meditate summary
- Pruned: [deleted, condensed, merged]
- Connections: [links or tensions resolved]
- Extracted: [new principles and evidence counts]
- Workflows: [reviewed and changed count]
- Cleanup: [index and scratch result]
```

If the user declines the changes, write nothing and still clean up scratch files.
