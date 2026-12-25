# 当前研发状态

## 当前接续

| 工作 | 真实状态与下一步 |
|---|---|
| R0 | **正式已接受**，候选 `c7be250c10683b1016a3c2b647d347608a379fe3`，A1/A2 初始只读，13/13 CLI、79/79 相关 TS、Windows 发布。 |
| R0-A | **正式已接受**，候选 `27cdcc995a173e8141ade38d1d032d217d76a0cc`，B01–B09；双账号 + 不同 repo/ref + 私有仓库只读及默认切换，13/13 + 7/7。仅隔离侧车。 |
| 原 R1 | `r1-local-control-20261225` 分配已取消，历史 [R1_LOCAL_CONTROL_CONTRACT](design/R1_LOCAL_CONTROL_CONTRACT.md) 保留，不是当前实施入口。没有登记过 start，不据此宣称外部进程停止。 |
| 新 R1 | **设计冻结，planned（未分配、未开始）**。决定 `design-ready-r1-workflow-lab-20261225`、工作 `r1-workflow-lab-20261225`；[现行 R1 合同](design/R1_WORKFLOW_LAB_CONTRACT.md)。负责人明确实际实施授权后，安全对齐/核对设计及前置、实际分配和 start；目标是独立真实研发两项 CAN-Lab 工作，E01–E12。150分钟总预算、单次≤30分钟、15分钟报告，完成/阻塞/预算/取消即停。 |
| R2–R4 / 旧 W/S | 未授权、暂缓，不自动进入。 |

**正式接受提交** [1096f1b](https://github.com/ch3758134-prog/Project-AI-Sys/commit/1096f1b418385f879744284bbe021989e3a8f4e0) · [接受记录](verification/R0_R0A_ACCEPTANCE.md) · [M2](PROJECT_MANAGEMENT.json) · [R0 报告](verification/R0_READ_ONLY_CONTROL_20261224.md) · [R0-A 报告](verification/R0-A_ACCOUNT_BINDING.md)。

## 现行 R1：设计定案，未实施

- 以独立真实工程 CAN-Lab 为唯一实验，实际完成两个软件任务，从需求、授权、代码、失败整改、固定候选、独立构建验证、本地模拟远端提交回读、显式验收，到中断接续和下一任务授权。既有 M2+Git、Node 24 原生 TS CLI、.NET 10 小型前台验证 runner；无需服务/SQLite/管理员/新账户/重启/额外库。
- 只约束正式管理入口，不拦截普通本地编辑、Git 或 IDE；直接 push 可绕过并在后续受管检查发现，不能声称 GitHub 独占写权或外部 AI 已受控。
- 本轮真实隔离设计原语通过：现有 M2 append/replay、独立 clone 验证 exact C、管理提交 M、快进 bare 远端与回读、原 dirty 不变、普通直接推送可绕过及分叉非快进拒绝。尚未实际实施 R1、运行 Windows Job 或验证真实 GitHub 写隔离。
- 原 profile 索引冲突不修；Desktop 额外 484/487（缺失 react/typescript、过时 W08 状态断言）保留，不改 Desktop 或伪造状态。历史 [CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881) 非当前产品验收。
- M2 历史曾丢28条后恢复；本阶段仍按完整前缀/既有 parser/精确候选回读保护。现行合同及 M2 优先于原阶段描述；任何后续阶段不得自动启动。
