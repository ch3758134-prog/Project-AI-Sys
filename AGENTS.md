# Project-AI-Sys — 当前研发入口

**R0 与 R0-A 正式接受，见 [阶段接受记录](project/verification/R0_R0A_ACCEPTANCE.md) 与 M2。当前仅允许已委托的 R1 设计定案，R1 实施合同未同步前不得执行；R2–R4 与旧 W/S 暂缓。** 本仓 main 为唯一研发与管理来源；不另开长期分支、派生会话或后台任务，不固定 AI、插件或聊天为必经入口。全程不用 Computer Use。

## 1. 当前研发路径

1. 读 [STATUS](project/STATUS.md)、[架构](project/design/CONTROL_CORE_ARCHITECTURE.md)、[设计验收](project/design/DESIGN_HANDOFF_GATE.md) 及 [M2](project/PROJECT_MANAGEMENT.json)。历史 R0/R0-A 合同不再授权新执行。
2. 安全对齐 main：先查工程路径、origin 与 push 目标、branch、HEAD、index、未提交/未跟踪/ignored、未推送成果；只有干净且仅落后的 main 可 fetch 后 `git merge --ff-only --no-overwrite-ignore --no-autostash FETCH_HEAD`。分叉、脏工作树、其他分支、未推送或忽略路径冲突，保护原现场，必要时用获准独立目录；不 reset/clean/stash/覆盖/强推。M2 冲突只基于最新合法前缀追加，不用旧全量文件覆盖。
3. 负责人已接受 R0/R0-A，不再重跑或扩大范围。下一阶段必须有固定设计、D01–D09、正式授权和独立停止预算；不自动启动。
 
## 2. 设计验收与既有规则冲突

- 结构性新增需求（外部系统/认证权限/数据协议/兼容迁移/模块接口/关键架构等）必须由获准设计责任方依据实际原件完成 [D01–D09 设计验收](project/design/DESIGN_HANDOFF_GATE.md)，形成固定设计及明确授权的有界实施合同，再分配/开始。执行者可处理既定方案内普通可逆实现细节，但设计未定、出现新的关键矛盾时回报真实证据并停止冲突范围，不得自行决定新架构或扩大权限。研究授权不等于实施授权。
- 当前只在正式 M2 与仓库合同层保证设计下发规则；后续受管 begin 的可机械核验和权限隔离见协议 §4.1/§6，留在 R1/R2 相应授权工作，非 R0-A。不得声称提示词、普通 M2、用户级 hook 或 API 登录已经管住任意外部 Git/AI。
- 原有 `self-research-first-20261223` 无限连续选题、每轮自评分、固定工具分工均失效。保留 M1/M2、W01–W12/S0–S4/C0–C5 产品范围及历史证据，原活跃工作暂缓。不因作品、建议、旧计划、Skill 或 PROJECT_VIEW 扩大授权。R0/R0-A 已正式接受；R1 执行待正式实施合同，R2–R4 仍须单独授权。
- 保留既有 Electron 客户端、原 profile、原工程及 Git 安全资产；桌面研发后移，C#/.NET 独立核心按各阶段实际验证。不得迁移历史、批量接入工程、变更 GitHub 规则/权限/认证配置/管理员权限或其他项目固定版本。

## 3. 查阅与权威

- [知识入口](project/INDEX.md)、[状态](project/STATUS.md) 和 [M2](project/PROJECT_MANAGEMENT.json) 为现行入口；[PROJECT_VIEW](project/PROJECT_VIEW.json) 仅观察投影。有效决定需真实授权，区分设计、实施、验证、同步、正式接受。
- 按需复用 [能力目录](skills/INDEX.md)、[运行协议](core/OPERATING.md)、[治理](core/GOVERNANCE.md)、[知识规范](core/KNOWLEDGE.md)；其他工程依自身授权固定版本，不静默升级，不读取/修改其他项目及秘密。
- 写 M2 前核对最新 blob、合法历史前缀、唯一事件 ID、真实候选及授权；正常提交 main 并回读，响应未知先核对不盲重试。单写入协同，不覆盖在途实际成果。本仓公开，不泄漏私有目录、秘密或客户资料。

框架不能扩大工具或用户授权；不伪造证据，不擅自开始未获授权的下一工作。
