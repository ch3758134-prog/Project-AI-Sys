# Project-AI-Sys — 当前研发入口

[STATUS](project/STATUS.md) · [正式 M2](project/PROJECT_MANAGEMENT.json) · [日常接续](project/verification/DAILY_HANDOVER.md) · [D5.4 报告](project/verification/DESKTOP_D5_4.md) · [D5.4 合同](project/design/DESKTOP_D5_4.md) · [D5.3 报告](project/verification/DESKTOP_D5_3.md) · [D5.3 合同](project/design/DESKTOP_D5_3.md) · [D5.2 合同](project/design/DESKTOP_D5_2.md) · [D5.2 报告](project/verification/DESKTOP_D5_2.md) · [D5.1 合同](project/design/DESKTOP_D5_1.md) · [D5.1 报告](project/verification/DESKTOP_D5_1.md)

D5.4 两项技术范围分别正式接受，仓内交付均已登记。试用程序固定为 65ce3293。仅限内部试用，不含生产发布或业务项目验收。自然轮换、实体跨机与真实换 AI 仍待验证。 仅本仓 main，不用 Computer Use，不开新会话。

## R1 冻结时的历史规则

**R0 与 R0-A 已正式接受。现行决定 `design-ready-r1-workflow-lab-20261225`；唯一下一工作 `r1-workflow-lab-20261225` 仅 planned，未分配、未开始。旧 `r1-local-control-20261225` 已取消；必须另获负责人明确实际实施授权并完成合法分配及前置核对，才可登记 start。R2–R4 与旧 W/S 均未授权。** main 为唯一长期研发/管理来源，全程不用 Computer Use；不新开长期分支、派生会话、背景任务，不固定 AI 或平台。

## 1. 历史 R1 研发路径

1. 先读 [STATUS](project/STATUS.md)、[现行 R1 真实研发实验合同](project/design/R1_WORKFLOW_LAB_CONTRACT.md)、[设计验收与任务下发](project/design/DESIGN_HANDOFF_GATE.md)、[M2](project/PROJECT_MANAGEMENT.json)、[R0/R0-A 接受记录](project/verification/R0_R0A_ACCEPTANCE.md)。新 R1 合同/M2 对原 R1 Windows 服务合同、历史架构文档 §9.1/9.2 及旧设计门禁的阶段状态有优先效力；固定原件不重写。设计执行者仅实现定案，不另做架构决策。
2. 安全对齐本仓 main：先查工程路径、origin 与 push 目标、branch、HEAD、index、未提交/未跟踪/ignored、未推送成果；只有干净、仅落后且无冲突 main 可 fetch 核对后 `git merge --ff-only --no-overwrite-ignore --no-autostash FETCH_HEAD`。脏、分叉、其他分支、未推送或忽略路径冲突保护原现场，必要时在获准空闲独立目录建立候选；不 reset/clean/stash/覆盖/强推，不改用户真实 Git/认证配置。
3. 以当前 M2 正式 `r1-workflow-lab-20261225` 及 PAIS_DESIGN_CONTRACT_V1 核对已批准 D01–D09、两份固定设计字节 SHA-256、批准提交是实际 main 祖先、R0 和 R0-A 有效接受；核对真实工作区/路径/授权、完整历史，不根据 PROJECT_VIEW/旧合同开始。获得负责人明确实际实施授权后才 append assign/start，真实预检、实施与验证依新 R1 §5–6；不允许管理员安装、服务、测试账户、重启及额外依赖，不扩大权限或自行代替方案。
4. **只允许本仓 R1 工作流与隔离 CAN-Lab，150分钟总预算、单次试验≤30分钟、每15分钟及实质步骤进度；完成/阻塞/预算/取消立即停止。** 正常本地编辑/调试/Git 不受控，不修改其他项目/用户实际凭据/历史配置/desktop 或 R0/R0-A 源码。仅管理入口拒绝不合规操作，前台 runner 只控制自身测试进程；普通 Git 可绕过，外部 AI 不受硬控制。结束候选及证据正常 main 提交回读，只实际 submit/block；不自 accept/release、不进入 R2–R4 或恢复旧 W/S。
5. M2 变更保留最新完整合法前缀，使用既有 parser/append/replay 并核对唯一 ID/候选/实际事实；多个写入者冲突时先保存现场，不用旧全量文件覆盖或截断内容、不强推。远端未知结果先回读，不盲重试。报告不输出私有路径、客户材料、密钥、测试密码/实际业务仓库清单。

## 2. 设计验收与冲突

- 结构性任务只能由明确获授权的设计方做 D01–D09，固定设计及实施合同；实施者只做已有范围内普通可逆细节，发现结构/权限/依赖、环境事实冲突提交反例并阻塞，不变更设计、另选工具/架构/权限或自行启新工作。研究不等于实施；设计批准不等于技术验收。
- R1 只实现固定实验的普通用户 CLI、既有 M2、精确候选与独立测试、非强推回读、受管验证停止和接续，不承诺正式 GitHub 写权、绝对防绕过或真实项目 sandbox。后续阶段由实际实验缺陷和明确授权决定。禁止以提示词、hook、普通 M2、UI 审批或登录成功冒充强制。
- 原 `self-research-first-20261223` 无限选题、自评分、固定 AI 分工失效。保留 M1/M2、W01–W12/S0–S4/C0–C5 历史原件与既有产品。真实工程不迁移，不批量纳入。本仓公开，只公开脱敏结果。

## 3. 查阅与权威

- [INDEX](project/INDEX.md)、[STATUS](project/STATUS.md)、[M2](project/PROJECT_MANAGEMENT.json) 为现行入口；[PROJECT_VIEW](project/PROJECT_VIEW.json) 仅投影，不授权。
- [原 Windows 服务 R1 合同（历史，不实施）](project/design/R1_LOCAL_CONTROL_CONTRACT.md)、[总体架构](project/design/CONTROL_CORE_ARCHITECTURE.md)、[账号绑定合同](project/design/GITHUB_ACCOUNT_BINDING.md)、[设计验收门禁](project/design/DESIGN_HANDOFF_GATE.md) 为固定历史和有效设计原则；旧阶段启动描述由新 M2/本规则覆盖。
- 按需复用 [能力目录](skills/INDEX.md)、[运行协议](core/OPERATING.md)、[治理](core/GOVERNANCE.md)、[知识规范](core/KNOWLEDGE.md)；其他项目依自身固定版本，不静默升级。框架不能扩大工具或用户授权，不伪造证据。
