# 本地工程现场与云端管理（候选）

用户提出 HTML 使用方便、本地不必实时拉取 GitHub，同时应能实时管理本地与远程存在差异的研发现场。以下为架构建议而非已经确认、部署的实现。

## 核心原则
管理信息同步与工程源码同步分离。GitHub 远程 ref、最近一次本地 fetch 得到的 remote-tracking ref、本地 HEAD、index、工作树、实际编译产物与设备运行版本是不同对象，不能相互代替。远端更新不意味着本地应立即 pull，最新代码不意味着实际测试版本。未观测、离线与未知必须显式展示。保留用户在本地的工程工作，不自动 checkout、pull、merge、rebase、reset、clean、stash、commit 或 push，不强制安装本地组件才能查看云端项目。

## 系统拓扑
- HTML/CSS/JS 工作台优先由云端通过 HTTPS 提供，浏览器打开即可；本地 HTML 可用于离线只读快照或研发原型，不把单文件当作权限执行环境。
- 云端控制服务使用 GitHub App 读取授权仓库；接收签名校验后的 GitHub webhook，按事件更新只读投影。事件可能延迟、重复、漏送或乱序，需幂等处理与定期对账，保留最后观测时间。浏览器通过 SSE 或适当轮询接收管理状态；无需在每台电脑 clone 管理仓库或定期 git pull。
- 可选本地适配器：独立轻量进程，在用户明确选定的工程目录读取 Git 与构建/测试状态，经授权主动向云端发送最小必要状态；不开放互联网入站端口，不持有云端 GitHub App 私钥，不执行云端任意命令。电脑关闭或适配器未运行，云端管理继续，本地视图标记离线及最后观测时间。
- 第一阶段可用本地 Codex 或人手工提交版本/构建/测试回执，不要求先安装常驻进程；自动本地观测须实际安装、运行与用户授权。纯静态网页无法任意读取本机目录或执行 Git。离线管理可查看已缓存的只读信息，控制操作必须在线重新授权。

## 工程现场模型
每项目可登记多个工作区/设备，每个 workspace 对应 repo、工作树、设备标识、任务、当前分支或 detached HEAD、HEAD SHA、上游 ref、最近已知 remote-tracking SHA、index/工作树是否有改动与冲突、未跟踪文件数量（默认只传摘要，不传内容），观测时间与连接状态。远程实际目标 ref/SHA 由云端读取；只有两端同一 repo、目标 ref 且必要 commit 图可用时才报告 ahead/behind/diverged；远端对象缺失时只报告 SHA 不同和关系未知，不把过期 origin/* 当成当前远端。可选经明确授权执行限定 ref 的 git fetch 获取对象，但不自动更新本地 HEAD/index/工作树；默认不做 fetch。对 shallow clone、无上游、工作树冲突和 detached HEAD 单独处理。
构建记录包括来源 workspace、任务、实际源版本、dirty 状态及必要的源码快照/摘要、工具链、构建时间、产物哈希与日志引用。测试记录另绑定实际运行的二进制/固件、设备、条件及观测；若来源或运行版本无法证明，标记未确认，不能归为最新代码通过。产物、原始日志和未提交代码默认留本地，用户明确授权后再上传必要证据，敏感内容须过滤。

## 正常业务流程
1. 专项 AI 远程提交候选并关联任务、目标 ref 与确切 SHA，GitHub 事件更新云端，工作台显示候选已可供测试，不改变本地。
2. 本地工作区报告当前版本、未提交改动和资源；管理系统比较远程候选与本地状态，显示匹配、不同/未知、未提交改动、冲突或离线。
3. 管理 AI 形成测试工作包（目标 SHA、环境、允许动作、测试步骤与回执要求）。用户决定何时切换到目标版本；需要保留旧现场时可由获准本地执行者使用独立 worktree/目录，不能覆盖现有工作区。实际下载/checkout 属于工程操作，不属于管理刷新。
4. 人或本地 Codex 实际编译测试；回执带实际 SHA、产物、环境、结果与异常。工作台分别展示远程候选、实际受测版本和测试结论；在本地测试旧版本期间远端可继续研究。
5. 管理 AI 汇总证据，决定重测、补充研究或受控集成；不因远端更新自动作废所有旧测试，按影响范围判断证据适用性。离线期间记录保存在本地队列，恢复后按唯一事件 ID 去重；过期授权不得在重连时补执行写操作。

## 控制与隐私
适配器注册须人授权、限定根目录与项目/设备权限，使用可撤销凭证、安全存储、HTTPS、最小数据上传、明确的查看/撤销入口；不在 HTML、Git 或聊天中暴露密钥。未注册时不扫描全盘。读取命令通过固定参数调用，例如 git status --porcelain=v2 --branch、git rev-parse HEAD，避免 shell 拼接或信任仓库脚本；读取尽量不刷新 index（如 GIT_OPTIONAL_LOCKS=0），不借观测执行构建或 hooks。适配器与云端之间只同步状态/获准回执，不提供任意远程 shell。设备权限独立于 ChatGPT 工作单元授权。
远程控制候选仍遵循 CLOUD-CONTROL.md；本地适配器不可作为绕过 GitHub 保护、任务授权或人类确认的路径。

## 研究与分阶段落地
先实现云端只读状态投影与 HTML 工作台，再用手工/Codex 回执证明本地差异模型，之后评估轻量本地适配器（Windows 首要场景，跨平台协议）与实时事件。无需默认常驻服务、全量镜像或自动同步源码。是否需要离线可编辑管理功能、自动本地采集或一键受控执行，需通过实际使用场景与用户共同决定。
参考：[Git status](https://git-scm.com/docs/git-status)、[Git fetch](https://git-scm.com/docs/git-fetch)、[Git rev-list](https://git-scm.com/docs/git-rev-list/)、[GitHub webhook events](https://docs.github.com/en/webhooks/webhook-events-and-payloads)、[SSE](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)、[Browser file system](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API)。
