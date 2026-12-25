# 当前研发状态

## 当前接续

| 工作 | 真实状态与下一步 |
|---|---|
| R0 | **正式已接受**，固定候选 `c7be250c10683b1016a3c2b647d347608a379fe3`，A1/A2 初始只读部分；13/13 CLI、79/79 相关 TS、Windows 发布。 |
| R0-A | **正式已接受**，固定候选 `27cdcc995a173e8141ade38d1d032d217d76a0cc`，B01–B09；真实双账号、不同 repo/ref、私有仓库只读核验及默认切换通过，13/13 + 7/7。仅隔离绑定侧车。 |
| R1–R4 / 旧 W/S | 未启用执行：等待设计方完成 R1 固定合同及明确接续；其余不得自动领取。 |

[正式阶段接受记录](verification/R0_R0A_ACCEPTANCE.md) · [M2](PROJECT_MANAGEMENT.json) · [原 R0 报告](verification/R0_READ_ONLY_CONTROL_20261224.md) · [R0-A 报告](verification/R0-A_ACCOUNT_BINDING.md)。

## 当前未决边界

- Desktop 全量额外测试 484/487（缺失 react/typescript、旧 W08 状态断言）；旧 profile 索引冲突。保留真实未决，不属 R0/R0-A 冻结验收，不能据此宣称全产品合格。
- GitHub 只读 API 身份通过，不等于 Git push 写入身份或正式同步授权。未真实接管其他项目；不改变普通 Git 与研发环境。
- 既往 M2 截断已修复，需后续受信机制验证完整性与拒绝绕过。
- 软件旧完整成功基线为 [CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881) / `727386e5227a05b0b86d78c1bb2e86f724fea918`，不是当前完整 Desktop 验收。历史状态及报告详见[接受前固定 STATUS](https://github.com/ch3758134-prog/Project-AI-Sys/blob/87fc3346f5090eb9456b8f4b346bd892a29e3eb7/project/STATUS.md)。不修改冻结旧合同；现行授权以最新 M2、AGENTS 与 STATUS 为准。
