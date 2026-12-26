# R1 Windows 实验交付记录

本次范围为 GitHub 托管 Windows 的独立实验工程。两次实验 owner 接受只作用于 CAN-Lab。Project-AI-Sys 自身由 M2 单独记录提交和验收。

- [实现候选](https://github.com/ch3758134-prog/Project-AI-Sys/commit/78a8e70f7d21152f05578f84a057c046773f483b) · [独立 Windows 运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51926812847/job/160546575198) · [运行证据与实验 Git bundle](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51926812847/artifacts/17903962524)
- 运行工件仅保留 14 天。GitHub 报告保留固定提交、日志摘要及下列实验对象。bundle 中的提交只属于临时 bare 仓库。
- 实验环境采用 Node 24、Git、.NET SDK 10 和 Windows x64。GitHub Actions 仅有 contents: read，不持久化 checkout 凭据。旧 Desktop CI 独立运行。
- 旧窗口从公司电脑推送的 `f912a4a` 开始。Linux 续作候选 `01fac54` 的 5 组协议回归已在 [先前记录](https://github.com/ch3758134-prog/Project-AI-Sys/blob/346c97014bd876d46feb69a1295ed56b55f88cab/project/verification/R1_WORKFLOW_LAB.md) 留档。

## 真实对象和工作过程

| 事件 | LAB-1 | LAB-2 |
|---|---|---|
| 开始 R | 08e5a3bf75f4d844e2686de3356f8d5295f29b34 | 0862a5f48b9546dce14183c8126c5fd5f4fd52f2 |
| 验证通过的 C | 7906547445c70783ec6b20b2912a4087f9b7991a | d29c2e9f4b7e7f665fad2c0e88a6b693bf169204 |
| 仅追加 M2 的提交 M | e917399fa0398ea626227e36a62cf027139ec683 | cd7c45b50ca942c2ab42bbdc82f0cc6bb35f273b |
| 实验 owner 明确接受 | b28ffe336db0155caa7f8de4d3193741f2310cb5 | 5c44832759b3868a86ab08d2c307c8b615b339dc |

初始仓库 7db7a2145a5d07ad007132fdb9b7f146c6ad2025。首次构建错误的候选为 789a23fcd5109c88be4cb8938851e2b415a1f039。错误大端实现为 42779f92f98dbc8b475be3c22321e8b707e87f53，首个输入实际得到 31488 和 51201。正确输入 321 7B00C801 应得到 123 和 456。修复只改变解码字节序。第二项工作在单独分配 7ce636036a8c1c451847ea72ed9f28a38aefd674 后开始，保留三组正例并增加五组非法输入验证。

## 验收复核

| 编号 | 实际检查及结果 |
|---|---|
| E01 | 真实 R0 13/13、R0-A 离线 7/7。R0 从独立 work 读到 R。托管 checkout 的 HEAD、索引、跟踪差分、未跟踪及 ignored 文件、Git 配置和显式隔离样本前后一致。已有目录、错误 origin、junction 均拒绝。 |
| E02 | 既有 M2 回放、真实授权/依赖检查、重复开始、错误任务、过期、缺失及重复历史、验证器和 profile 篡改均实测。 |
| E03 | 初始 skeleton、真实修改、普通 Git 提交、独立 clone 编译执行。LAB-1 三个向量逐项通过。 |
| E04 | 编译错误与错误字节序分别拒绝，远端仍在 R。新 CLI 检查未提交修改后修复，验证只覆盖精确 C，后续草稿与索引保留，旧 SHA 与错证据均不能验收。 |
| E05 | 多余路径、改设计/M2/构建工程、越界再撤回、非普通 mode、错误 SHA、合并均未进入正式提交。 |
| E06 | Windows Job 真实 timeout、stop、runner 关闭均确认子孙退出，独立对照仍存活。另一个 CLI 请求停止实际验证，run 6db47927-a2f9-4144-9b4e-71f12b400d16 观察到 0 个剩余受管进程，远端未变。 |
| E07 | 回读 M 的父提交为 C，树差只有管理文件，确认 M2 中的候选和证据摘要。失败不推送。 |
| E08 | LAB-2 在真实 push 后、写本地回执前由测试进程以 86 中断。新进程核对 M、唯一事件及历史后恢复。另验未应用意图需原 ID 单次重试、外部直推可绕过且能发现、分叉非快进被拒绝。 |
| E09 | LAB-1 接受前禁止分配第二项。接受后第二项仍为 planned，单独授权并实际开发后，重复回归及非法输入共 8 项通过。两项接受与原候选均可回查。 |
| E10 | 普通仓库同一解码工作，编辑/提交 52 ms，构建测试 2134 ms。受管 begin + submit + accept，独立验证 3472 ms，扣除验证的三步开销 4909 ms，低于 60 s。仅一次托管样本，排除初始化、异常处理和人工等待。 |
| E11 | 显示本地/远端状态、候选、步骤、时限、待核对意图与后续动作。真实损坏状态、冲突锁、已退出写入者、重启回读、不覆盖草稿。 |
| E12 | GitHub 固定源码、CI 日志、实验 bundle、真实运行记录与 M2 全前缀回读。仅交付实验能力。 |

## 能力边界

mode=lab-protocol，processControl=owned-job-only，ledgerTamperProtected=false，gitWriteIdentity=unknown，formalSyncAuthorized=false。普通 Git、编辑器、外部 AI 都可独立工作。托管机可验证工作区无损和隔离样本，未连接公司电脑，无法确认该机未推送的改动、真实 profile 和绑定侧车。不得自动重置公司工作区。未验证管理员防篡改、真实 GitHub 独占写权或 Desktop 产品接受。

初次运行暴露 Git 提交身份缺失、临时 ACL 差异、8.3 短路径和 SDK 默认选取为 11。仅处理隔离环境、真实路径与 SDK 约束，保留所有原回归断言。[首个 LAB-1 成功运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51926376923) 提供独立对照。

固定工件摘要 sha256:90aaf4746855c7b986e76401f93a1577a38cfecfb1edd5829c0f70e18cea3c78。Windows 13 组、零失败、零跳过。工作区比对记录如下。

```text
CHECKOUT_UNCHANGED {"head":"78a8e70f7d21152f05578f84a057c046773f483b","index":"b2e95295be8b7c1f39f0b7c9b06d24b84fc8366862d637da78a6f415483041be","tracked":"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","untracked":"4434795b8d66b5097ddfc618b5711ebd7ddd60147c9b1691640ba9d60c01c3d2","ignored":"ab8a3004aab38e1e670c86cbc1a49495d24ec1e937033d39e086893f7e9bdda0","config":"dd32d91c82bd9a6e7c4235bdab831384df2422bbffbe78b2ee4e2fcded4b72f2","sentinels":"fb0f67e2a28272e3ac0ef6d7029b744a947ff447d87e11ce4510114dfa4595ee"}
```
