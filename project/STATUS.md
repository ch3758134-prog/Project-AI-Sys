# 当前研发状态

## 当前接续

| 工作 | 真实状态与下一步 |
|---|---|
| R0 | **正式已接受**，候选 `c7be250c10683b1016a3c2b647d347608a379fe3`，A1/A2 初始只读，13/13 CLI、79/79 相关 TS、Windows 发布。 |
| R0-A | **正式已接受**，候选 `27cdcc995a173e8141ade38d1d032d217d76a0cc`，B01–B09；双账号 + 不同 repo/ref + 私有仓库只读及默认切换，13/13 + 7/7。仅隔离侧车。 |
| R1 | **设计批准、工作已分配，未实际开始**。固定合同 [R1_LOCAL_CONTROL_CONTRACT](design/R1_LOCAL_CONTROL_CONTRACT.md)，决定 `design-ready-r1-local-control-20261225`、工作 `r1-local-control-20261225`。等待负责人将本地接续指令交适当执行者、真实前置核对；只允许独立 Windows 控制 lab，C01–C12，150分钟、单次≤30分钟、15分钟进展、完成/阻塞/预算/取消即停。管理员安装/测试身份/实机重启需现场确认。 |
| R2–R4 / 旧 W/S | 未授权、暂缓，不自动进入。 |

**正式接受提交** [1096f1b](https://github.com/ch3758134-prog/Project-AI-Sys/commit/1096f1b418385f879744284bbe021989e3a8f4e0) · [接受记录](verification/R0_R0A_ACCEPTANCE.md) · [M2](PROJECT_MANAGEMENT.json) · [R0 报告](verification/R0_READ_ONLY_CONTROL_20261224.md) · [R0-A 报告](verification/R0-A_ACCOUNT_BINDING.md)。

## 现行 R1 设计及未决边界

- 技术架构已确定：.NET 10 隔离 lab、LocalService 专用服务 SID、授权标准账户、Named Pipe、SQLite、原子 Job List；固定实验、真实停止/权限/恢复。此次仅设计同步，不写源码、不安装服务、不假称正在运行。R1 详细合同和 M2 取代旧冻结文件的历史状态/授权描述，其余仍保留。
- 真实研发继续自由编辑、构建、实板、Git；无 hook、全盘 ACL、真实工程接管、凭据变更。R1 只约束服务创建的 Job/受保护记录，普通 Git 写身份/正式同步仍 unknown/false。任何用户管理员安装与 reboot 必须现场许可。
- 原 profile 索引冲突不修；Desktop 额外 484/487（缺失 react/typescript、过时 W08 状态断言），留为已知缺项；不要在 R1 另改 Desktop 或伪造业务状态。旧完整成功 [CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881) / `727386e5227a05b0b86d78c1bb2e86f724fea918` 非当前完整产品验收。
- M2 历史曾丢28条后恢复；本阶段按完整前缀/现有 parser/精确候选提交回读，受信 SQLite 仅 lab 账本，正式 M2/Git 写入防绕过需 R2/R3。不得新增未批准任务或工具会话。
