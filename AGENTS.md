# Project-AI-Sys — 当前研发入口

**现行决定：`design-ready-account-binding-20261224`（增补 `bounded-control-core-20261224`）。原 R0 正在执行；原 R0 的全部必需验收实际通过、真实 submit 并回读 main 后，唯一条件授权接续 R0-A。R0 不完整/阻塞/取消/预算不足即停止；R0-A 完成、阻塞、预算到达或取消即停止。R1–R4 均未授权。** 本仓 main 为唯一研发与管理来源；不另开长期分支、派生会话或后台任务，不固定 AI、插件或聊天为必经入口。全程不用 Computer Use。

## 1. 当前研发路径

1. 读取 [当前状态](project/STATUS.md)、[控制核心架构](project/design/CONTROL_CORE_ARCHITECTURE.md) §9.1–9.2、[设计验收与任务下发](project/design/DESIGN_HANDOFF_GATE.md)、[账号绑定实施合同](project/design/GITHUB_ACCOUNT_BINDING.md)，核对 [正式 M2](project/PROJECT_MANAGEMENT.json) 中两件工作的实际状态与授权。设计方定案、执行者依固定合同实现，不下发未定架构任务。
2. 安全对齐 `ch3758134-prog/Project-AI-Sys` main：先查工程路径、origin 与 push 目标、branch、HEAD、index、未提交/未跟踪/ignored、未推送成果；核对远端后 fetch，仅干净且仅落后的 main 可 `git merge --ff-only --no-overwrite-ignore --no-autostash FETCH_HEAD` 快进。有分叉、脏工作树、其他分支、未推送成果或忽略路径冲突，保护原现场；需独立候选在获准空闲目录建立，不 reset/clean/stash/覆盖/强推。现有 R0 执行中出现本次远端文档更新时，**先保存与隔离本地成果、fetch 核对新增权威设计及 M2 事件，正常非强制整合并回读**。若管理日志冲突，基于最新合法前缀只追加真实事件，不用旧全量文件覆盖；方案或 Git 整合有未知/风险则停并报告。不得为对齐丢失原工程成果；对齐后重读当前规则。
3. 原 R0（`r0-baseline-observation-20261224`）按原 §9.1 执行，无新增码改范围，不重新开始或延长原预算。保存真实 A1/A2 初始只读检查与 Windows CLI 验证，合法提交、回读 main、实际 submit，完成报告区分技术完成与负责人尚未接受。预算、不完整、阻塞、取消、用户新要求等不能自动跳过此门槛。
4. **仅前项实际达到全部必需验收且已 submit、候选/证据远端回读后，才可直接开展 `r0a-github-account-binding-20261224`。** 已由负责人预先条件授权，不需重复请求 R0-A 启动授权，但不得代替负责人接受 R0。开始前核对 M2 的 designDecisionId、workId、固定两份设计文件字节 SHA-256 和 D01–D09 完成记录；与实际前置不符或设计冲突，停止，不另选技术路线。追加真实 R0-A start，按账号绑定合同既定 C#/.NET、gh 认证、侧车、CLI、B01–B09 和不可做范围实施，原 R0 之外的预算不得挪用。
5. 每个已授权工作窗口90分钟、单次试验不超过30分钟、至少每15分钟报告实际步骤/最近证据/阻塞/剩余时间；R0-A 为独立预算、上一窗口不得自动续时。受信控制核心未实现之前是执行合同，不声称已实现运行硬限制。R0-A 真实成果合法提交并回读、仅 submit/block、不自行 accept 或发布；**本次最多 R0 + R0-A 两项，R0-A 达成或停止条件触发即收束，不进入 R1–R4、不领取 W01–W12/S0–S4 或其他工作。**

## 2. 设计验收与既有规则冲突

- 结构性新增需求（外部系统/认证权限/数据协议/兼容迁移/模块接口/关键架构等）必须由获准设计责任方依据实际原件完成 [D01–D09 设计验收](project/design/DESIGN_HANDOFF_GATE.md)，形成固定设计及明确授权的有界实施合同，再分配/开始。执行者可处理既定方案内普通可逆实现细节，但设计未定、出现新的关键矛盾时回报真实证据并停止冲突范围，不得自行决定新架构或扩大权限。研究授权不等于实施授权。
- 当前只在正式 M2 与仓库合同层保证设计下发规则；后续受管 begin 的可机械核验和权限隔离见协议 §4.1/§6，留在 R1/R2 相应授权工作，非 R0-A。不得声称提示词、普通 M2、用户级 hook 或 API 登录已经管住任意外部 Git/AI。
- 原有 `self-research-first-20261223` 无限连续选题、每轮自评分、固定工具分工均失效。保留 M1/M2、W01–W12/S0–S4/C0–C5 产品范围及历史证据，原活跃工作暂缓。不因作品、建议、旧计划、Skill 或 PROJECT_VIEW 扩大授权。本轮唯一增补为考核完成后的条件 R0-A；R1–R4 仍须单独授权。
- 保留既有 Electron 客户端、原 profile、原工程及 Git 安全资产；桌面研发后移，C#/.NET 独立核心按各阶段实际验证。不得迁移历史、批量接入工程、变更 GitHub 规则/权限/认证配置/管理员权限或其他项目固定版本。

## 3. 查阅与权威

- [知识入口](project/INDEX.md)、[状态](project/STATUS.md) 和 [M2](project/PROJECT_MANAGEMENT.json) 为现行入口；[PROJECT_VIEW](project/PROJECT_VIEW.json) 仅观察投影。有效决定需真实授权，区分设计、实施、验证、同步、正式接受。
- 按需复用 [能力目录](skills/INDEX.md)、[运行协议](core/OPERATING.md)、[治理](core/GOVERNANCE.md)、[知识规范](core/KNOWLEDGE.md)；其他工程依自身授权固定版本，不静默升级，不读取/修改其他项目及秘密。
- 写 M2 前核对最新 blob、合法历史前缀、唯一事件 ID、真实候选及授权；正常提交 main 并回读，响应未知先核对不盲重试。单写入协同，不覆盖在途实际成果。本仓公开，不泄漏私有目录、秘密或客户资料。

框架不能扩大工具或用户授权；不伪造证据，不擅自开始未获授权的下一工作。
