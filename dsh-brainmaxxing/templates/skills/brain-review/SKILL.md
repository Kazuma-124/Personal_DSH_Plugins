---
name: brain-review
description: >-
  Review a code change, pull request, or plan against the current project's
  accumulated principles and its actual tests and architecture. Use for code
  review, critique, or assessing whether work is ready. Review only; it does
  not modify the work.
---

# Review

Deliver a principle-grounded, evidence-based review. Do not change code, tests, plans, or memory as part of the review.

## Step 1 — Load project principles

Call `brainmaxxing` with `{"action":"status"}`. Stop if no enabled active project exists.

If that project's `brain/principles.md` exists, read it and follow every relevant wikilink to the actual principle notes. Read them fresh; do not use memorized descriptions. If the project has no curated principle index yet, disclose that and rely on general engineering standards plus relevant vault notes rather than inventing project principles. Also consult relevant project architecture or gotcha notes from `brain/index.md`.

## Step 2 — Determine scope and mode

Infer the target from the user's message, recent changes, referenced plan, or diff. If genuinely ambiguous with nothing to infer, ask one focused question.

- **Small change:** fewer than 50 changed lines, fewer than three files, and no new architecture. Read directly in the main context; at most one issue per assessment section.
- **Large change:** hits any of those thresholds. Use broader investigation and allow at most four top issues per section. The thresholds are a prompt for proportional effort, not a reason to ignore a serious bug in a "small" diff.

For a plan-phase review, identify the assigned phase and compare the diff with its stated scope.

## Step 3 — Gather evidence

Read the actual diff, changed files, nearby callers, tests, and relevant project docs. For a large or cross-cutting change, delegate independent areas to read-only subagents when available; otherwise investigate directly in bounded passes.

Use domain skills already available when they genuinely fit. For a missing specialty, disclose the coverage limit; do not install a skill or tool during a read-only review.

If a changed behavior can be tested, identify the command or focused test that demonstrates it. Prefer observed test output when available; distinguish "not run" from "passed".

## Step 4 — Assessment pipeline

Work through these sections in order. Cite concrete files and lines, and map findings to the actual project principle involved.

### 1. Scope and intent

Against an assigned plan phase, check changed files against the promised boundary. Flag unrelated scope creep or missing promised behavior. Against an ordinary request, check that the implementation satisfies it without silently narrowing it.

### 2. Architecture

Component and module boundaries, data flow, dependency direction, coupling, API and trust boundaries, security architecture, migration and compatibility. Look for bolted-on logic where a coherent redesign would be simpler.

### 3. Correctness and code quality

Incorrect behavior and missing error paths first. Then organization, duplication, naming, unnecessary complexity, fragile state or concurrency, and maintainability. Call out concrete missing edge cases.

### 4. Tests and evidence

New behavior needs new tests or an explicit reason tests are infeasible. Look for missing integration coverage, weak assertions, untested failure paths, and tests that duplicate implementation instead of asserting outcomes. Do not demand tests for trivial changes when an existing check already covers the behavior.

### 5. Performance and operations

Only credible concerns: repeated I/O, N+1 access, unbounded memory or context growth, expensive hot paths, caching correctness, observability, rollback and failed migration behavior.

### 6. Principle compliance

For each changed area relevant to accumulated project principles, check whether it follows them. Do not blindly enforce a principle whose premise does not apply. Name the principle file or note when using it.

## Step 5 — Format every issue

Number issues in priority order. For each:

- State the concrete problem and its consequence, with file and line evidence.
- Assign severity: **high** blocks acceptance; **medium** should be fixed and several may block; **low** is a minor improvement or style note.
- Present two or three options with letters, including "do nothing" when reasonable.
- For each option state effort, risk, effect on other code, and maintenance cost.
- Recommend one option and map it to the project principle or engineering reason.

Do not claim a flaw you have not verified in the target. Mark uncertainty and the check needed when evidence is incomplete. For a missing test, say what scenario it should exercise.

## Step 6 — Verdict

End with exactly one overall verdict:

- **Accept:** all checks pass, scope is clean, relevant tests exist and pass. Low-severity optional notes may still be mentioned without blocking.
- **Accept with notes:** low-severity issues only; list optional follow-up.
- **Revise:** one or more high-severity issues, or enough medium issues that the result is not ready. Give the specific next action.

State what was inspected, what was executed, and what could not be verified. Do not assume the user's timeline or deployment priorities. Present all findings, then ask once whether the user wants to revise anything or proceed differently. Make no edits.
