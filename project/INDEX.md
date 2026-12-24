# Project-AI-Sys 自身项目知识入口

## 当前有效入口（先读本节）

- [现行架构与完整阶段实施验收](design/CONTROL_CORE_ARCHITECTURE.md)：负责人确认的设计、代码处置、九类实际验收试验及 R0–R4 顺序；第 9/9.1 节为唯一当前 R0 执行合同。
- [AGENTS.md](../AGENTS.md) · [STATUS.md](STATUS.md)：现行权限、真实状态和安全对齐。R0 已授权待开始；完成/阻塞/预算到达停止，并等待新授权。禁止自行进入 R1。
- [正式 M2 管理记录](PROJECT_MANAGEMENT.json)：`bounded-control-core-20261224` 已确认，`r0-baseline-observation-20261224` 已分配，旧 active 工作暂缓（保留旧工作合同、历史及未验收事实）。既有 M1 原计划仅历史，不能作为当前委派。
- [PROJECT_VIEW.json](PROJECT_VIEW.json)：项目认识及精确受测产品候选投影，不是任务授权或接受。
- [Desktop](../desktop/README.md) · [旧 C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) · [专业能力](../skills/INDEX.md)：按需复用，桌面端后移。历史 `self-research-first-20261223` 的连续自主选题、评分和后续循环已被新决定替代；不自动领取旧工作或后续阶段。

以下为专题与历史导航，不是每次必须加载的清单。

## 产品再研究与方案 B 实施
- **方案 B 历史设计依据**：[系统再研究：知识生产、人的能力与 AI 自我迭代](research/system-reassessment.md) 第11–13节。负责人明确选择保留基础能力、整体重组实际工作方式，已进入源码实施，正式决定及接受记录见 PROJECT_MANAGEMENT.json。现有正式合同和验收状态保留。
- [Git-first 初轮综合决策与分批实施合同](design/GIT_FIRST_PRODUCT_DECISIONS.md)：记录已研究的方案、实际源码改造及未完成范围；不替代正式验收。
- [Git 基础上的通用项目工作台：产品再研究与设计决策计划](design/GIT_FIRST_PRODUCT_RESEARCH_PLAN.md)：负责人明确所有个人项目均使用 Git；研究实际生产、版本管理、主要产出和项目演进。保留既有候选及正式验收状态，重大设计集中确认后实施。

## V1.0 收敛历史合同（保留，原执行授权暂缓）
- [全范围详细实施计划（W01–W12）](design/V1_IMPLEMENTATION_PLAN.md)：以 V0.15 实际基线为起点，继承原 R01–R12、B1、C1 与工作空间设计；十二个具体工作与原五个验收关口均在正式管理记录中。不以本文件替代状态或另建台账。
- [总体迭代及正式交付路线](design/V1_RELEASE_ROADMAP.md)：以 V0.12 为起点，先验证可运行基线，再贯通真实协作、资产阅读、综合验收和正式发布。不代表现有项目目标已接受，不自动启用其他项目扩展。
- [S0 真实验收及回滚](verification/V1_S0_ACCEPTANCE.md)。自身项目实际管理以 [统一管理记录](PROJECT_MANAGEMENT.json) 为准。

## M2 整体重构候选
- [统一管理记录](PROJECT_MANAGEMENT.json) · [M2 整体设计](design/MANAGEMENT_SYSTEM_M2.md)。项目已开展 V1.0 收敛，S0–S4 正式工作已组织；未获得正式阶段验收。M1 原计划保留历史，不再作为新管理界面的有效状态。

## 历史管理设计
- [候选项目计划](PROJECT_PLAN.json)：原 M1 历史目标、接受条件与工作引用，不是当前管理权威。
- [M1 管理合同与实施顺序](design/MANAGEMENT_CONTRACT_M1.md) · [管理方法研究](research/controlled-autonomy-lifecycle.md)。

- 项目定位和原始需求：[README](../README.md)
- 当前框架设计：[运行协议](../core/OPERATING.md)、[知识规范](../core/KNOWLEDGE.md)、[治理规则](../core/GOVERNANCE.md)
- [能力目录](../skills/INDEX.md)、[接入协议](../adapters/chatgpt-web.md)
- [现状和推进方向](STATUS.md)
- [参考研究](research/references.md)
- [初始架构决策](decisions/001-repository-native.md)
- [验证方案](verification/scenarios.md)
- [研发组织职责模型](../organization/ROLES.md)：已确认的十类职责

自身 V1.0 实际成果及历史集中到 main；旧研发分支仅属历史。未正式接受或发行，不改变其他项目固定引用。
- [组织责任](../organization/CONTROL.md) · [工作包与调度](../orchestration/WORK.md) · [GitHub 治理](../github/GOVERNANCE.md) · [平台启用](../github/ACTIVATION.md)
- [治理参考研究](research/github-governance.md) · [协作验收](verification/governance.md)
- [用户需求基线](requirements/BASELINE.md) · [网页环境研究](research/operating-environment.md) · [全系统验收](verification/operating-environment.md)
- [工作单元与授权](../organization/WORKERS.md) · [会话恢复](../context/RECOVERY.md) · [研发环境](../orchestration/ENVIRONMENT.md) · [透明度](../github/VISIBILITY.md) · [硬控制架构选项](../github/CONTROL-OPTIONS.md)
- [管理工作台产品设计](../product/WORKBENCH.md) · [云端控制架构候选](../architecture/CLOUD-CONTROL.md) · [接入研究](research/cloud-workbench.md) · [验收](verification/cloud-workbench.md)
- [本地与远程研发现场架构](../architecture/LOCAL-WORKSPACE.md) · [本地现场验收](verification/local-workspace.md)
- [本地研发执行节点](../architecture/LOCAL-EXECUTION.md) · [执行验收](verification/local-execution.md)
- [本地优先方案技术调查、隔离实验与最小产品候选](research/local-first.md)（历史技术研究，现行架构以首节为准）
- [本地工作台 0.1 试用候选](../prototype/local-workbench/README.md) · [实际验证记录](../prototype/local-workbench/VERIFICATION.md)
- [项目初始化与管理重建](../core/INITIALIZATION.md)
- [专业研发协作与成果通道](../orchestration/COLLABORATION.md) · [首次 BrakeSync 多会话反馈与整改验收](verification/brakesync-collaboration.md)
- [嵌入式专业研发能力复审（研究候选）](research/embedded-capability-review.md)

- [Desktop 产品研究](../desktop/docs/PRODUCT_MANAGEMENT_RESEARCH.md) · [业务设计 B1](../desktop/docs/PRODUCT_BUSINESS_DESIGN.md) · [协作设计 C1](../desktop/docs/WEB_GITHUB_COLLABORATION.md) · [当前候选和验收入口](../desktop/README.md)

- [共享项目结构](PROJECT_STRUCTURE.json) · [项目资产接入规则](../desktop/docs/PROJECT_ASSET_INTEGRATION.md)：V0.8 候选，将实际 Issue、原文和稳定项目内容关联，不复制台账。
