# Desktop V0.2 工程结构与实现边界

本地研发管理工作环境，不是 GitHub 镜像或 IDE 替代。以真实项目及目标、工作事项、知识、工程、验证、交付为核心。Electron + React + TypeScript 延续既有技术选择。

- `src/shared/workspace.ts`：独立项目模型、类型、状态、关联与验证规则。
- `src/shared/types.ts`：跨进程接口和工程/Git/远端快照数据。
- `src/main/projects.ts`：项目登记、可选远端来源、文件目录关联、固定版本知识获取及快照。
- `src/main/workspace.ts`：独立 JSON 数据、原子保存、来源幂等导入、本地事务验证、附件引用；不覆盖原产品目录。
- `src/main/files.ts`、`git.ts`：保留已测试的安全路径、编码、真实 Git 差异与工作区保护逻辑。
- `src/main/main.ts`、`preload.ts`：受限 IPC、真实文件选择、系统原件打开与安全 URL 跳转；远端同步及有界搜索独立于其他操作队列。
- `src/renderer/index.tsx`：项目中心、项目工作空间、导航、标签与恢复。
- `src/renderer/Management.tsx`：实际目标、计划、事项、决策、验证和交付；共用结构化记录编辑、列表和详情。
- `src/renderer/Reader.tsx`：统一文档阅读器；目录、段落查找、字体/宽度、代码复制、原始链接及位置恢复。
- `src/renderer/Engineering.tsx`、`CodeView.tsx`：实际工程、文件树、源码多标签、真实 Git 差异，Monaco 本地 worker。
- `tests`：核心数据和实际隔离仓库测试；桌面交互需真实 Windows 验证。

## 数据及权限

旧 `projects.json`、快照及工程目录保留。每个项目新增 `<id>.workspace.json`；本地记录及原始远端记录区分，引用稳定 ID，受测版本与交付确认关联。远端索引最多读取16份 Markdown；开放 Issue 不推断研发完成。已知版本路线从明确表格与当前目标提取。图片、PDF、Office 提供实际原件打开，非内嵌编辑。用户的源文件和本机资料不上传。

Electron 使用 contextIsolation、sandbox、nodeIntegration false、受限发送者、CSP、禁止外部窗口/导航；不运行远端 HTML/脚本。引用附件仅通过用户文件选择登记，系统打开仅限定常见文档格式。Git 获取专用候选引用并经过人工确认才写未暂存工作区，不提交、推送或合并；外部工具并发操作仍需防止。

参考：Electron 官方 Security/IPC、Monaco ESM/Vite 集成说明、GitHub Desktop 工程路线；完整产品设计见框架候选 `project/design/DESKTOP_PRODUCT_V0.2.md`。本版本是实际源码增量，非全部高级功能完成；验证与剩余限制见 VERIFICATION.md、README.md。源码研发由网页 AI 执行，本地只获取、构建及实测。
