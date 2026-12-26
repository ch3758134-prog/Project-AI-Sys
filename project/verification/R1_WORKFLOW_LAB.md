# R1 远端接续验证记录 — 实施检查点，非验收

## 现场与授权

负责人不在公司、无法访问原 Windows 电脑，明确要求从 GitHub 接续同一 R1。远端初始 main [f912a4a](https://github.com/ch3758134-prog/Project-AI-Sys/commit/f912a4a9c7706a38744b16f3c620eb439e368723)，2026-12-25 原本机提交只改变 M2（145 entries），已 assign/start。start 记录 Node 24.14.1、.NET 10.0.400、Git 2.55.0.windows.2、R0 13/13、R0-A 7/7 和 isolated archive ignored 指纹；本轮仅回读该声明，不重新执行或确认原日志。未找到 core/workflow 实现或 R1 实验报告；本地未推送成果和原执行进程状态未知，不能据此认为丢失或已停止。原 150 分钟窗口已过；本轮是负责人明确续作，不自行扩展合同或新阶段。

本轮代码候选 [01fac54](https://github.com/ch3758134-prog/Project-AI-Sys/commit/01fac54b1ac816338f518f88a7d8533eb0a6f159)，只新增 `core/workflow/**` 内 14 个文件；不改 R0/R0-A、Desktop、冻结设计、CI、真实配置、其他仓库或公司工程。现行合同两份 SHA-256 已实际重新核对一致。当前执行环境 Linux、Node v24.24.0、Git 2.56.1、无 dotnet；不能代替 Windows/.NET 10 实验。候选源代码为实施检查点，不是已经验证的交付版。

## 实际完成与测试

- 普通用户 CLI init/status/begin/authorize/submit/accept/stop/recover；复用当前原版 management.ts parser、append、replay、workValid。
- 真 local bare 和独立 work clone，固定设计/配置摘要、单写者、管理-only 提交、真实 push/readback、候选逐 commit 路径和 mode 检查、独立 clone、真实同步 intent 与只读状态。
- 独立向量、未完成 CAN-Lab skeleton、固定 Windows Job runner 源码及实际 native test 源码；Windows 路径没有编译或执行，后续可能需要修复。真实 Windows 验证不可用时拒绝正式提交。
- 实际执行 `node --test core/workflow/tests/*.test.mjs`：6 tests，5 pass，0 fail，1 skip（非 Windows），耗时 67.727 秒。没有运行完整 E01–E12 或 .NET 编译。真实 Git 例子均在独立 disposable root、本地 bare，无真实 GitHub 测试写入。测试为真实协议原语及反例，不是已经完成两个软件研发任务。

| 实际测试 | 结果 |
|---|---|
| 重复 JSON key（含转义等价）和尾随内容 | 拒绝 |
| 真 init、LAB-2 前置未接受拒绝、LAB-1 begin/回读、重复 begin 拒绝、实际普通提交、跨新 CLI 进程接续、dirty 保护、超范围 commit 再 revert 仍拒绝、错 SHA 拒绝、无 Windows 不同步 | 通过 |
| 另一独立 clone 普通直接 push；受管入口发现 remote 变化、拒绝 begin | 通过；证明可绕过，非独占 |
| 真 Git 管理提交、实际 push 前 not-applied 保留、推送后故意省略 receipt、recover 一次对账、event 唯一、工作区安全快进 | 通过（协议恢复原语，不是正式软件 submit 丢响应全链） |
| authority profile 更改、错误远端 | 拒绝 |
| Windows Job root/child/grandchild timeout/stop/runner-close | SKIP，未在 Windows 运行 |

## 冻结验收矩阵（严格保留未验证）

| ID | 状态 / 剩余 |
|---|---|
| E01 | 部分：原本机 start 声明 CLI 回归通过；本轮实际独立 root/remote、已存在路径与错误 origin；原机现场指纹及完整重解析点测试未重新确认。 |
| E02 | 部分：M2 真实 begin、固定摘要、依赖/重复 start、错误 authority；完整过期/损坏/截断矩阵未跑。 |
| E03 | 未通过：实际 CAN-Lab skeleton 及普通 checkpoint 已有，尚未真正开发 LAB-1 解码和 .NET 构建。 |
| E04 | 部分：实际脏内容/精确 C 与范围检查；没有故意错误 C# 构建失败并修复的真实结果。 |
| E05 | 部分：实际范围违规、revert、错 SHA；merge、特殊 mode 等仍须补实测。 |
| E06 | 部分：新 CLI 接续 dirty 工作区通过；Windows Job 实际进程树未运行，native test 跳过。 |
| E07 | 部分：真 start 管理提交推进 bare 和回读，不可用验证时拒绝同步；完整实际验证 C→M submit 待跑。 |
| E08 | 部分：真实外部普通推送检测，真 push 后缺 receipt 恢复；完整正式 submit 反例、非快进和显式同意图重试仍待验证/补齐。 |
| E09 | 部分：真实 LAB-2 前置拒绝；两任务实际开发、独立接受及回归未执行。 |
| E10 | 未验证：实际控制开销及普通研发对照。 |
| E11 | 部分：status、dirty 恢复、意图保留与对账；完整异常锁/未知进程/损坏记录矩阵仍待验证。 |
| E12 | 未满足：固定候选和管理历史可追溯；尚无两项真实软件研发、Windows 原始证据和完整低负担对照，不能提交验收。 |

## 边界及阻塞

- `mode=lab-protocol`，`processControl=unknown`（Windows runner 未实测），`ledgerTamperProtected=false`，`gitWriteIdentity=unknown`，`formalSyncAuthorized=false`。不是 OS 沙箱、不阻止普通 Git、外部 AI 不受该 runner 控制。
- 仍需在实际 Windows x64、Node 24 与 .NET 10 下编译 runner、运行 Job 实验、真实逐任务实现 CAN-Lab、验证全部 E01–E12、补完整反例和负担测量。尚未实现/验证显式同一未应用 intent 重试、全部损坏与崩溃恢复等完整合同细节；目前明确拒绝而非默默跳过。
- GitHub 已有的 CI 只针对旧知识/desktop 验证，不会执行本 R1 原生验证。若负责人明确同意，可以另加一个只读、独立 R1 Windows Actions 验证流程，超出原允许路径，故本轮不擅改；即使 hosted Windows 通过，也不能冒充公司工作空间/真实绑定侧车验证。
- 本轮在真实 R1 M2 只登记 block、保留原历史，未 self-accept、未进 R2–R4。原公司机器恢复后先安全读取其实际未提交/未推送内容，与远端候选对比，不 reset/clean/覆盖。
