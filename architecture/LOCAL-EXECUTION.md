# 本地研发执行节点（候选，待共同确认）

## 用户要求与定位
GitHub 是 ChatGPT 网页端与各项目共享工程资产的桥梁。本地是主要编译、运行、硬件调试及真实测试环境。打通 GitHub 与本地应依靠系统手段，尽量消除人手工拉取、切分支、传日志和整理版本的工作。R12 不等于授权任意远程命令或自动操作设备。

本设计继承 LOCAL-WORKSPACE.md 的版本独立性，并扩展其仅状态采集的能力。观测路径仍只读；执行路径由已注册本地研发节点提供，二者分权。HTML 是统一管理界面，云端是协调控制面，本地节点是执行面，GitHub 仍是工程资产和成果的权威来源。公共/共享仓库不自动意味着允许所有互联网用户访问本地设备或私人资料。

## 参考与取舍
[Buildkite Agent](https://github.com/buildkite/agent) 与 [架构](https://buildkite.com/docs/pipelines/architecture)：本地主动取任务、路由到可用能力、返回状态/日志/产物。吸收拉取式执行模型，不直接允许仓库任意命令在用户电脑上运行。
[GitHub Actions Runner](https://github.com/actions/runner) 和 [官方安全指导](https://docs.github.com/en/actions/reference/security/secure-use)：可用于隔离的可信构建环境，但公开仓库不应直接连接个人电脑的通用 runner。可在专用私有控制仓库、隔离 VM 或受限执行节点中评估，不强制所有项目采用 CI。
[Git worktree](https://git-scm.com/docs/git-worktree)：同仓库不同工作树独立 checkout，减少全量 clone；共享 Git 配置、对象和 hooks，故不当作安全沙箱。高风险构建用独立克隆、低权限账号或隔离 VM，必要时限制网络和设备访问。

## 本地节点组成
- 节点注册与能力目录：Windows 优先，登记用户选定的项目路径、编译器版本、许可证可用性、可运行平台、测试设备和并发容量；禁止全盘搜索及传递密钥。
- 状态观测：本地工作树、实际构建与运行版本、连接与资源；管理同步不触发代码同步。
- 任务客户端：出站 HTTPS 主动获取授权任务、确认认领/租约、续期及撤销、上传心跳与结果；不开放远程 shell；服务暂未确定，接口契约需先验证。
- 工程准备器：根据已授权任务自动 fetch 确切 ref，验证目标完整 SHA、仓库身份与可达性，按项目 profile 准备独立且可复用的工作树/克隆。只允许在节点专属执行根目录创建/更新工作区，绝不自动覆盖日常工程目录。管理信息刷新不 fetch。
- 工具适配：项目明确配置受信任的工具路径、工作目录、构建目标、参数类型、时间限制、日志产物规则与安全边界。固定操作类型及白名单 profile，不接收自由 shell/PowerShell 文本。即使编译脚本/项目文件也可能执行任意代码，需审查来源、固定提交、低权限隔离和按需禁网/设备访问；不把命令白名单当作沙箱。
- 实验执行与回执：本地 Codex 或人可参与复杂交互；不假定可自动调用 Codex 会话。记录真实运行条件、操作人员/节点、版本、产物摘要、结果、失败和证据位置。大型日志、敏感固件和原始数据留在本地或受权私有存储，公开 GitHub 仅同步允许的摘要/证据链接。
- 本地控制：用户可暂停节点、停止排队任务、查看实际动作、撤销授权。正在运行的硬件操作按设备安全协议处理，不盲目终止。电脑关机不阻塞云端管理；待节点重新连接后重新检查授权，不重放过期写入或硬件任务。

## 操作分级（建议，待用户确认）
L0 自动观测和已获准的结果同步；L1 已批准项目 profile 下自动获取版本、准备隔离工作区、编译、静态检查及无设备风险的自动测试；L2 启动桌面应用、连接设备、台架操作需要项目级授权和当前环境检查；L3 真实烧录、制动/执行器动作、危险设备操作或有破坏性的步骤默认要求人在现场确认并具备安全停止条件，具体重复任务授权由项目安全研究决定。L4 禁止未经授权删除/覆盖用户数据、改权限、任意命令或推送正式基线。自动化的授权可一次按 profile 配置，正常重复任务不逐次请示；不以一般研发授权替代设备安全授权。

## 任务接口契约
job-id/idempotency-key、project/issue、assignment/epoch/revision、node selector、repo/target-ref/target-sha、profile-id/profile-version、action type、typed args、workspace policy、resource reservation、approval reference、deadline、expected outputs、evidence/upload policy。
队列：queued → claimed → preparing → running / awaiting-human → result-submitted → accepted 或 failed/cancelled/blocked。节点失联标记 unknown，不自动重试可能已发生的物理副作用。服务记录实际版本和租约，节点启动关键操作前重新检查当前授权；外部操作结果不明先对账。受权自动编译结果不等于人工真实验收。
回执：job-id/attempt、node-id、实际源码 SHA 与 dirty 状态、profile/工具版本、时间、exit code、产物摘要、日志链接、实测设备/运行版本、观测和未验证项。任务验收由总管理按证据完成，普通结果不自动批准主线合并。

## 目标使用流程
网页 AI 完成候选代码 → 总管理创建版本绑定的编译/实验工作包 → 节点主动接收并安全准备对应版本 → 自动编译/适用测试 → 日志及产物自动回传 → AI 获取证据进行修正；需要真实台架时工作台提醒人完成设备连接、实际操作和验收。用户不再重复发 clone/pull/build 指令或复制日志。GitHub 代码候选变化不能自动触发用户电脑上任意代码执行。
分阶段：先用隔离非产品样例验证任务/版本准备与自动回执，随后 Windows 上位机构建 profile、嵌入式工具链、真实台架和移动端 profile；选定云端工具接入后再实现事务认领及调度。当前未安装节点、未部署服务、未执行编译或真实设备操作。

