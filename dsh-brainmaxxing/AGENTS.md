# AGENTS.md — dsh-brainmaxxing

本目录是可在 DeepSeek Harness（DSH）中独立安装的 Brainmaxxing 多项目记忆插件。它不是一个项目的数据目录：插件包只保存共享模板和程序，项目数据由运行时创建在各自的项目目录中。

## 1. 结构与职责

- `index.js`：挂载管理路由、常驻的 `brainmaxxing` 入口 skill、当前项目的 `brainmaxxing` 工具和启动注入。
- `lib/project-manager.js`：共享模板与项目副本的清单、哈希继承、同步、显式采用、暂停、恢复、移除、重新接入及目录索引维护。
- `lib/interface.js`：已认证的 `/api/brainmaxxing` 设置路由和仅作用于当前项目的模型工具。
- `lib/history.js`：提取 DSH 中当前项目的可见对话文本为批次，生成脑/工作流审计快照，清理 scratch。
- `lib/assets.js`、`lib/brain.js`、`lib/util.js`：共享模板读取、索引生成、哈希与安全写文件。
- `templates/bootstrap/SKILL.md`：每个会话可见的常驻入口说明。
- `templates/skills/brain-*/SKILL.md`：六个可被复制到项目并由项目定制的默认工作流。
- `templates/starter/brain/`：原版 16 条起始原则和原则入口；上游来源、版本与许可见 `THIRD_PARTY_NOTICES.md`。
- `client.js`：注入 `settings.section` 的多项目工作台；`locale/` 提供中英文插件元数据；`icon.svg` 为原创图标。
- `tests/*.test.mjs`：单元与契约测试，只用临时目录和假会话服务，不接触真实 profile 数据。

## 2. 不能破坏的行为

- 包名 `@kazuma-124/dsh-brainmaxxing`、patch 行 id `@kazuma-124/dsh-brainmaxxing:workbench`、`client.js` 的模块 id 与部署目录名 `dsh-brainmaxxing` 互相对应。
- profile 数据根为 `$DSH_HOME/brainmaxxing/`；项目登记只在 `projects.json`。不要在插件包或仓库里保存真实项目路径、项目脑或凭据。
- 每个项目的数据只写入该项目的 `brain/`、`.dsh/skills/` 与 `.dsh/brainmaxxing/`。脑笔记是用户内容；程序只重写生成的 `brain/index.md`，不改写其他笔记正文。
- 清单中的资产 id、类型、名称、路径和哈希必须经过固定格式校验。不得信任项目提供的路径来读取、移动或删除项目外的文件。
- 项目归属、历史归属和 DSH 项目 skill 发现使用同一规则：最近的 Git 根，否则精确的当前目录。不能用简单字符串前缀把子目录或嵌套仓库归到父项目。
- 只有 `sourceHash` 记录与当前文件一致且共享模板变化时，才自动更新该资产；项目定制、缺失文件、未登记同名文件和冲突绝不能自动覆盖。
- 新增共享工作流可增量安装；新增起始原则只交付给初始化时选择 `followStarterPrinciples` 的项目。已有同名原则作为项目定制登记但不覆盖。
- 同步每个成功资产后立即持久化清单。初始化失败不得留下已登记却缺少文件的半成品。损坏、缺失或不可读的项目清单只能影响该项目自己的卡片。
- 暂停只移动已知受管工作流目录，不删除脑、定制或目录。移除登记不删除项目数据；重新接入不得覆盖已有项目文件。
- 模型工具只能操作当前会话所属的登记项目。`status` 不能列出其他项目的内容；`prepare_history` 只保留当前项目模型 surface 中来源为人类的用户消息与助手文本，排除推理、工具参数/结果、插件注入、subagent 与 side 会话。
- 插件程序本身不调用模型、不发起网络请求。历史提取和分析只使用用户主动触发的本机数据；scratch 必须可清理。
- `client.js` 不导入 DSH Client 包、不读取其他插件的 DOM、不直接操作 `document.body`；样式只使用 `--dsw-alias-*` 主题变量。可见文案、按钮的可访问名称与操作反馈必须支持中英文切换。

## 3. 测试与发布

- 在插件目录运行 `node --test tests/*.test.mjs`。不需要网络或真实 DSH 数据。修改清单、同步、历史过滤或客户端注册时同时更新相应回归测试。
- 改动本目录即需按仓库根 `AGENTS.md` 升版本并在 `CHANGELOG.md` 写对应条目；当前版本须与 `package.json`、变更记录及客户端模块版本说明一致。
- 包内 `files` 决定发布内容，须包含运行所需模块、全部 `templates/`、图标、locale 和说明；`tests/` 与 `AGENTS.md` 不进入发布包。
- 发布顺序遵循仓库根流程：升版本 → 测试 → 提交插件目录 → 生成索引 → 提交索引并推送。索引只能指向包含对应版本代码的提交。
- 本插件是 workspace 中日常修改副本的发布快照，两侧同版本内容应保持一致；不要把 profile 的 `link:` 改为本仓库或把真实项目/会话数据复制进来。
