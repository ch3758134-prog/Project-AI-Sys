# 本地优先研发管理：技术调查与最小产品候选

## 结论与决策状态
R08/R11/R12：用户在本地实时查看和管理项目；GitHub 连接网页 AI 与本地；减少人工 Git 操作及日志搬运；本地不假定 AI 常驻。此前云端控制和通用执行节点仅为历史候选，本阶段暂缓。建议一套本地 HTML 界面 + 启动时运行的轻量普通程序，复用 Git、GitHub CLI 和已有编译工具，不新增云端数据库、通用调度器或 AI 运行时。此为待共同讨论的架构建议，未实施生产软件。

## 成熟产品与可复用能力
- [GitHub CLI](https://github.com/cli/cli)、[gh api](https://cli.github.com/manual/gh_api)、[gh auth login](https://cli.github.com/manual/gh_auth_login)：复用官方 GitHub 登录和 API，分页获取 Issue/PR/refs/文档，显式 GET；认证留在系统凭证存储，不向浏览器导出 token；若凭证存储不可用，需停止并由人选择安全方案。公共只读可匿名访问，私有或写入需要单独授权；gh 登录并不等于任务级隔离。
- [gh-dash](https://github.com/dlvhdr/gh-dash)：已有原生 Issue/PR 聚合，证明无需另建任务数据库。其终端 UI 不直接满足本地 HTML、项目知识和实际工程视图，借鉴信息组织而非移植全部。
- [GitButler](https://github.com/gitbutlerapp/gitbutler)：桌面版本管理、Git 与 PR 联动；不引入其虚拟分支模型，不把本产品变为 Git 客户端。
- [Material for MkDocs](https://github.com/squidfunk/mkdocs-material)：Markdown 目录、检索、链接化知识视图可参考；不必引入完整静态构建流程才能浏览项目资料。
- [Git REST best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api)：优先 webhook 的建议适用于可接收事件服务；本地应用无公网入站需求，采用有界串行轮询、条件请求、分页、退避和按需刷新。304 免主限额要求已认证等条件，不承诺毫秒实时。
- [git fetch](https://git-scm.com/docs/git-fetch)、[git worktree](https://git-scm.com/docs/git-worktree)、[git status](https://git-scm.com/docs/git-status)：直接复用真实 Git 语义；独立 worktree 保护日常工作区但不是安全沙箱。
- [Codex non-interactive](https://learn.chatgpt.com/docs/non-interactive-mode)：按需 CLI 可承担分析或交互研发，现阶段不要求常驻、自动唤醒或自动登录；实际 Windows 权限、额度与工具支持待检验。

## 本地产品最小闭环
1. 一次登记项目管理 repo/ref、工程 repo/ref、本地选定目录、可用工具及测试入口；不假设各项目均单仓库、main 或固定目录。项目注册与本地配置保存本机，不重复存储正式任务。
2. 启动工作台时自动读 GitHub：任务、PR、分支、项目知识入口、重要决定、候选成果。管理数据按源 ref/SHA 和最后成功时间缓存；分别标示最新观测、缓存、未知、失败。网络断开仍可浏览最后已知信息；不能在旧权限上自动执行写操作。GitHub Issue 正文有任务权威；读原生状态和结构化工作包字段，不能从任意自由文本猜任务已经验收。管理 AI 按约定维护工作包和索引；数据不规范时显示原文和待整理，不虚构依赖图。
3. 本地观察仅执行固定的 Git 读操作，如 rev-parse/status。远端 SHA 由 API/ls-remote 得到；本地 origin/ref 是上次 fetch 的快照，不应冒充实际远端。区分未提交改动、实际 HEAD、未获取远端对象；图不可知时不报 ahead/behind。浏览项目不触发 fetch/pull。
4. 工作台提供实际可执行的最短操作路径：进入原生 Issue/PR/知识页面、复制任务启动语句、查看待实测目标版本、经用户点击准备指定版本、经用户点击按本机已配置的可信项目构建入口执行、查看结果。无需本地 AI 做 Git、编译命令或日志捕获。代码准备先检查 repo/ref/SHA；默认在单独受控目录而非日常工程上执行，不自动合并、清理、切换现有目录。可根据项目选择 worktree、独立 clone 或用户现有工作区，自动操作范围须明确。
5. 只有用户信任的源版本和本地配置允许执行。仓库中的脚本、编译工程、远程 Issue/PR 文本均为输入数据，不是本地命令授权；不接受任意远程命令、不默认构建每个公开 PR。需要硬件的操作先按项目实际条件人工执行；程序运行及自动测试是否适用由本地配置决定。
6. 构建回执记录实际源码版本、dirty 状态、工具、退出码、时间、日志与产物摘要；人工实测记录实际产物、设备与观测。默认完整日志本地保留，允许公开的精简结果可由人预览后提交 GitHub Issue/关联成果；自动回传仅在字段和上传范围已获授权时再做。网页 AI 下一次运行主动读取回执，不假设远程通知唤醒 ChatGPT。
7. 日常管理操作优先原生 GitHub 链接；确有高频需求再提供本地受控表单。重大决策和发布保留人明确确认；本地程序不代替管理 AI 判断项目方向，也不绕过 GitHub 保护。

## 本地技术形态比较
A 单文件 HTML：适合公开仓库只读和离线快照；浏览器不能普遍执行 Git、编译器或随意扫描文件，不能承载完整本地辅助。
B 本机 loopback 小程序 + HTML：建议首先验证。程序仅绑定 127.0.0.1，打开浏览器；无公网服务、无持续 AI、无独立数据库需求。读取固定目录，使用成熟工具及本地缓存；后续写操作需校验 Origin/Host、CSRF、会话、用户授权及固定参数，防止恶意网页调用 localhost；不返回凭证、不将远程 HTML/Markdown 未净化插入页面。先实现只读与用户触发操作。
C 桌面封装/WebView：可后续改善启动与安装体验，非验证闭环所必需。
D 独立云服务：只有实际证实原子认领、硬权限隔离等无法由现有机制满足且用户仍要求时再研究。不能依靠本地软件给共享 GitHub 账号赋予真正的会话级权限。

## 运行现状与实验
远程 connector 实际查询 Project-AI-Sys：Issues 列表 2 条（其中 PR #2，真实 Issue #1 一条），PR 一条且 open，两分支；main 与候选均未保护，Rulesets 空。Issue #1 评论列表 0 条，读取成功不证明评论写入接口可用。当前未具备实际硬控制。
隔离 Git 实验（Linux、Git 2.47.3）实测通过：模拟远端 v2、用户工作树 v1 含暂存、未暂存和未跟踪修改；ls-remote 发现远端变化而 HEAD 和 origin/main 不变；fetch 更新 origin/main 而 HEAD 不变，图关系 0/1；detached worktree 准备 v2；原目录文件及 index 的 SHA-256 和 status 均未变。另运行固定 Python 文件内容检查通过。此为技术机制验证，不是用户 Windows、产品编译、硬件或端到端运行测试。可复现脚本见 [git-local-probe.sh](../../prototype/experiments/git-local-probe.sh)。

## 后续最小验收与退出条件
- 首个可用增量：配置真实项目，显示真实 GitHub 数据和真实本地 Git 状态，断网保留最后观测，按需刷新；无须 clone 管理仓库，无须本地 AI。
- 第二个增量：用户触发指定版本准备、已配置的真实编译、回执采集，验证原日常目录不受影响；先使用独立测试工程。
- 第三个增量：将获准回执写入 GitHub，另一个网页对话从 GitHub 正确恢复任务并使用证据；验证多个工作单元的委派与交接。
在最小闭环通过前不建设通用远程执行/云调度系统。若用户接受此架构，优先实现可在 Windows 打开的本地试验版；仍须验证实际 Git/gh、工具链、身份和权限，未具备实际环境不能宣称已完成。

## 实际试用后的产品修正
初始化即接入本地项目空间，允许零个有效工程和多个工程模块；不必等待产品代码出现，不强制 clone 管理或历史分支。V0.1 只有读取管理数据与已有 Git 工程观察，不能把它当完整本地项目管理。下一增量按 [工作台本地项目生命周期](../../product/WORKBENCH.md) 实现，先解决工程发现、工作区准备、版本与本地执行路径，再扩展界面。
