# 当前研发状态

## 当前接续

| 工作 | 真实状态与下一步 |
|---|---|
| R0 | **正式已接受**，候选 `c7be250c10683b1016a3c2b647d347608a379fe3`，A1/A2 初始只读，13/13 CLI、79/79 相关 TS、Windows 发布。 |
| R0-A | **正式已接受**，候选 `27cdcc995a173e8141ade38d1d032d217d76a0cc`，B01–B09，双账号真实只读，13/13 + 7/7。 |
| 原 R1 | 已取消；历史服务合同保留，不执行。 |
| 新 R1 | **blocked，实施检查点已同步，未提交正式验收**。原 Windows 本机只同步 assign/start；远端新增 `core/workflow/**` 候选 [01fac54](https://github.com/ch3758134-prog/Project-AI-Sys/commit/01fac54b1ac816338f518f88a7d8533eb0a6f159)。实际 Linux Git/M2 5/5，1 项 Windows native 跳过；缺完整 .NET/Windows、真实 LAB-1/LAB-2、E01–E12。 |
| R2–R4 / 旧 W/S | 未授权、暂缓，不自动进入。 |

[M2](PROJECT_MANAGEMENT.json) 为真实状态权威；[现行 R1 合同](design/R1_WORKFLOW_LAB_CONTRACT.md) 未修改。 [本轮实际证据及逐项缺口](verification/R1_WORKFLOW_LAB.md)。原 AGENTS/INDEX 的 planned 是冻结时历史描述；当前以 M2 与本 STATUS 为准。

- 原本机远端起点 `f912a4a9c7706a38744b16f3c620eb439e368723`，实际未同步文件和运行进程未知；原工作授权窗口已过。后续恢复公司电脑必须核对并保护原成果。
- 远端续作的实际结果仅为 source checkpoint；不要称 Windows runner/两任务通过，不得正式 accept 或自行开展下一阶段。
- 下一步待明确 Windows 验证环境或授权仅 R1 的独立 GitHub Actions 验证流程（超出当前合同允许路径），再恢复同一 R1 的有界实施。保留原 profile 警告与 Desktop 484/487 三项失败；不修改旧工程/账号。
