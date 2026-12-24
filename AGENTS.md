# Project-AI-Sys — 当前研发入口

**负责人现行决定：`bounded-control-core-20261224`。仅授权 R0，完成或遇阻/时间预算到达即停止并汇报。** 本仓 main 是唯一研发与管理来源；不另开长期分支、会话或后台任务。任意获准本地研发工具均可接续，不指定特定 AI、插件或聊天作为必经入口。全程不用 Computer Use。

## 1. 当前唯一工作

1. 阅读 [当前状态](project/STATUS.md)、[现行控制核心架构与 R0–R4 验收方案](project/design/CONTROL_CORE_ARCHITECTURE.md)，重点读取第 9 节和 9.1 节；核对最新 [正式 M2 管理记录](project/PROJECT_MANAGEMENT.json) 中 `bounded-control-core-20261224` 决定、`r0-baseline-observation-20261224` 分配及现状。
2. 安全对齐 `ch3758134-prog/Project-AI-Sys` 的 `main`：先查工程路径、origin 和 push 目标、branch、HEAD、index、未提交/未跟踪/ignored、未推送成果；核对远端后 fetch，仅干净、仅落后的 main 可按 `git merge --ff-only --no-overwrite-ignore --no-autostash FETCH_HEAD` 快进。分叉、脏工作树、其他分支、已有未推送工作或忽略路径冲突留原样，必要时在获准空闲目录独立 clone，不 reset/clean/stash/覆盖/强推。对齐后重读本入口。接入的只读发现本身不改变工程 refs。
3. 按 9.1 节实施并验证 R0 的只读身份/状态观察切片，保留既有 desktop、原 profile、M1/M2、证据和源码；不得迁移、批量接入其他工程或变更权限。报告明确工作、当前步骤、已用时间、进展和缺口。单次试验不超过30分钟，初始工作窗口总预算90分钟，至少每15分钟给出进展；预算不足、有实际阻塞、用户取消或 R0 达到验收条件时保存成果并停。没有独立控制器之前这些是执行合同，不宣称已实现进程硬限制。
4. 对已实施的有限结果按实际证据确认，安全同步获准 R0 变更到 main，读取实际远端结果。遇不明结果先核对，不盲目重试。M2 仅真实 start、submit/block 等，不伪造接受；R0 完成后待负责人验收。无论 R0 成败，**不得开始 R1、R2、R3 或 R4，不得自行领取 W01–W12、S0–S4 或其他工作，不以自评分触发续跑。** 后续阶段需新授权。

## 2. 当前有效规则与历史的冲突处理

- 已生效架构和执行次序一律以 [CONTROL_CORE_ARCHITECTURE](project/design/CONTROL_CORE_ARCHITECTURE.md)、本入口、当前状态以及正式 M2 决定/实际授权为准。本次替代 `self-research-first-20261223` 的无限连续选题、每轮自评分和自动下一项安排；包括旧分配中默认持续研发的权限。旧工作已暂缓而非取消或接受，未实测产品保持候选。
- 继续保留 M1/M2 及其历史、W01–W12/S0–S4/C0–C5 产品范围、既有测试、资料与代码。在 R0–R4 分阶段放行之外，不以旧实现计划、工作队列、研究建议、Skill、聊天或旧 PROJECT_VIEW 扩大当前授权。
- 现有 Electron 桌面客户端保留，桌面体验/视觉重组后移；计划采用独立 C#/.NET 10 控制核心，R0 仅只读 CLI/模型。未来服务、验证、正式写入及严格控制要实际逐级验收。本机管理员及 GitHub 账号能力等边界不得假装解决。
- 工程实际工作、日常普通 Git 和正式控制能力有区别。不假定系统能拦住任意外部终端。禁止擅改 GitHub 规则、凭据、管理员权限或其他项目固定版本。

## 3. 查阅与权威

- [知识入口](project/INDEX.md) 指向现行设计、正式管理与历史。正式目标、工作、接受、决定由 [M2](project/PROJECT_MANAGEMENT.json) 记录；[PROJECT_VIEW](project/PROJECT_VIEW.json) 是观察投影，不是授权。[当前状态](project/STATUS.md) 区分设计、源码基线、实际测试、同步和接受。
- 既有领域能力按需读取 [能力目录](skills/INDEX.md)、[运行协议](core/OPERATING.md)、[治理](core/GOVERNANCE.md)、[知识规范](core/KNOWLEDGE.md)，专业方法不授予写权限。普通任务不强制加载全部研究、计划、组织和聊天资料。
- 写入 M2 前核对最新 blob/历史前缀、合法事件与实际授权、唯一 ID、真实成果引用；正常提交 main 并回读。保留所有历史。不同工具同一时间只有一方写入正式共享事实；同账号不能证明独立授权隔离。
- 其他项目继续依自身获准固定版本、AGENTS 和分支规则，不静默升级、不读取/修改未经授权的私有工程和客户数据；本仓公开，敏感信息禁止上传。

框架不能扩大工具或用户授权。区分事实、假设、设计、实现、验证和正式接受。不伪造证据，不自动开始新任务。
