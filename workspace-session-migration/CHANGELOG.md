# 版本记录

版本号遵循 SemVer；每个版本对应一次提交，`docs/index.json` 保留各版本的固定 commit 与发布时间。

## 1.0.2 — 2026-12-13

- 适配 DSH 0.3 的投影缓存读取门面

## 1.0.2 — 2026-12-13

- 适配 DSH 0.3.0-rc.1：投影缓存移除了 `cachedSnapshot`/`coldSnapshot` 读取门面。清单标题改由 `ctx.get('sessionProjections').getProjectionsFromCache(header, ['title'], { acceptLowerFormatVersion: true })` 读取，旧接口仅在缺少新接口时回退。
- 新会话的缓存种子在缺少 `coldSnapshot` 时静默跳过，不再刷出 `coldSnapshot is not a function` 警告；新会话首次打开后由 DSH 自行补齐缓存。
- 新增 0.3 风格投影缓存（只有 `getProjectionsFromCache`）的端到端测试，覆盖清单标题与迁移结果。
- 已在 DSH 0.2.2-rc.5 与 0.3.0-rc.1 实测；`engines.dsh` 不变。

## 1.0.1 — 2026-11-23

- 同步发布元数据与文档；运行时代码未变。

## 1.0.0 — 2026-11-23

- 首个公开版本：左侧栏「工作区迁移」页面，以及 `list_workspace_sessions`、`migrate_workspace_sessions` 两个 Agent 工具。
- 把会话的完整事件日志复制到目标工作区并挂接；原会话默认把日志移入备份区，`keepOriginal` 为真时改为归档。
- 跳过打开中、待升级、无落盘日志和子代理会话；单会话失败回滚，不影响同批其他会话。
