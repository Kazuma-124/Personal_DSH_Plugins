# Changelog

## 1.0.1 — 2026-12-18

- 修复启动注入缺少消息 id 与 role 导致的会话校验失败（历史加载失败、发送消息报错）

## 1.0.0 — 2026-12-18

Initial release.

- Added one profile-level bundle that registers a multi-project Brainmaxxing workbench under **Settings → Brainmaxxing**.
- Added independent project vaults, editable project workflow copies, project-scoped tool operations, and startup memory indexing.
- Added hash-based inheritance: untouched assets can follow shared updates, customized or missing project files are preserved, and an individual shared version can be adopted explicitly.
- Added incremental delivery of newly introduced shared workflows and opted-in principles, with collision protection and per-asset durable progress.
- Added pause/resume and non-destructive detach/reattach for projects.
- Ported six brain workflows to DSH-native instructions and tools, with review before ruminate and meditate apply changes.
- Added DSH session history extraction, read-only audit snapshots, and scratch cleanup for the active project only.
- Contained corrupt project manifests to their own cards, validated every managed asset path against the fixed project layout, and assigned nested-project history to the deepest matching project.
- Added original icon, English and Chinese metadata/UI, documentation, and automated tests.
