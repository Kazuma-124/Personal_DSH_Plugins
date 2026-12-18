---
name: brain-plan
description: >-
  Break a medium-to-large project change into small phased plans grounded in
  that project's principles and memory. Use for new features, multi-file
  changes, architecture, or unclear scope. Planning only; it does not implement.
---

# Plan

Produce an implementation plan grounded in the active project's accumulated principles. The plan files are the deliverable. Do not implement the change they describe.

## Step 0 — Triage

Call `brainmaxxing` with `{"action":"status"}`. Stop if there is no enabled active project.

Assess whether a plan is warranted:

- **Trivially small:** one or two files with an obvious approach. Tell the user a plan is unnecessary and that it can be implemented directly. Do not implement it under this skill.
- **Needs planning:** spans three or more files or new architecture, has several materially different approaches, uncertain scope, cross-cutting constraints, or the user explicitly requested a plan. Continue.

## Step 1 — Load project principles

If `brain/principles.md` exists, read it from the active project's vault and follow every relevant `[[wikilink]]` to the actual principle files. Use the current files from disk, not remembered summaries. Principles guide tradeoffs and verification throughout the plan. If the project was initialized without starter principles and that entrypoint does not exist yet, say that no curated project principles are available and continue from relevant vault notes instead of inventing principles.

Also read relevant project notes from `brain/index.md`, especially architecture, deployment, and known failure modes.

## Step 2 — Pin down scope

Infer what is already clear. When ambiguity would materially change the design, use the available structured user-question tool with concrete options. Resolve:

- In scope and explicitly out of scope.
- Platform, dependency, compatibility, migration, and pattern constraints.
- What observable outcome means done.

If the request is already specific, state your assumptions briefly and proceed; do not interrogate the user about details code and docs can answer.

## Step 3 — Explore the project

Use read-only investigation to map the affected parts of the current project. When the change is broad or independent areas can be investigated separately, use the available subagent or workflow tool for exploration and keep the main context bounded. Read small local areas directly when delegation would cost more than it saves.

Map existing code, conventions, dependencies, tests, data shapes, and downstream callers. Do not base a plan only on the issue description.

## Step 4 — Check applicable skills

Use skills already available in this session that genuinely match the plan's domain. Invoke them when their guidance is needed and incorporate it. Do not install external skills automatically; if a missing capability is important, record it as an assumption or follow-up rather than changing the environment without authorization.

## Step 5 — Write the plan

Plans live in the project's `brain/plans/`. Choose the next numeric prefix by inspecting the existing directory.

For a small plan, one file such as `brain/plans/07-cache-boundaries.md` is enough. For a plan with roughly three or more phases, use `brain/plans/NN-slug/overview.md` and one file per phase.

### Phase sizing

- One function or type plus its tests, or one bug fix, is a phase. "One component" or "one file" is often too coarse or arbitrary.
- Prefer several independently shippable small phases over a few large ones; eight small phases can be safer than four broad ones.
- If a phase would touch more than three core files, contain more than about five test cases, or hide independent concerns, split it.
- Order shared types and infrastructure before features. Every phase leaves the project working.

### `overview.md`

Include:

- **Context:** the problem and why it matters now.
- **Outcome and scope:** included and explicitly excluded behavior.
- **Constraints and assumptions:** technical limits, compatibility, patterns to preserve.
- **Alternatives:** for architectural choices, sketch two or three credible approaches and state the choice and why.
- **Redesign check:** if changing existing code, ask what would be built from scratch for this requirement and avoid merely bolting onto an obsolete design.
- **Applicable skills:** domain guidance actually consulted or needed by implementers.
- **Phases:** ordered links such as `[[plans/07-cache-boundaries/phase-1-contract]]`.
- **Project verification:** commands and observable outcomes that prove the change works.

### Phase files

Each includes:

- A back-link to `[[plans/NN-slug/overview]]`.
- **Goal:** the smallest independently useful outcome.
- **Changes:** affected areas and intent, not code dumps.
- **Data structures:** names and one-line sketches of key shapes before behavior.
- **Verification:** static and runtime evidence.
- **Risks or rollback:** only when non-obvious.

Keep plans at brief-to-a-senior-engineer altitude: what, why, boundaries, key types, and how to prove it. No full implementations or pseudocode. If a phase changes a project workflow under `.dsh/skills/`, it must say that the copy is a local customization preserved by the workbench and that shared templates must not be edited from the project.

### Verification is part of every phase

List concrete checks for both:

- **Static:** types, lint, unit tests, conventions.
- **Runtime:** the executable path or manual scenario, integration tests, failure modes, and visual verification when UI is affected.

"It compiles" is not enough. State how the outcome is observed and what could falsely pass.

## Step 6 — Update indexes and present

Update `brain/plans/index.md` with a link to the new plan. Do not hand-edit `brain/index.md`; call `brainmaxxing` with `{"action":"rebuild_index"}`.

Summarize the phases, scope boundary, key alternatives, applicable skills, and verification strategy. Point the user to the plan paths. Ask for review or revision.

**Stop after planning.** Do not begin implementation or create application code; only the plan and plan indexes are written here.
