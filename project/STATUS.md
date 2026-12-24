# 当前研发状态

## 当前接续（2026-12-24）

| 工作 | 真实状态与下一步 |
|---|---|
| 原 R0（`r0-baseline-observation-20261224`） | **已真实 submit，固定候选 `c7be250c10683b1016a3c2b647d347608a379fe3`**。M2 事件 `r0-submit-20261224-c7be250` 将工作从 active 提交待验收。此记录与证据等待 main 回读。|
| R0-A（`r0a-github-account-binding-20261224`） | **设计已完成、条件分配、尚未开始**；等 R0 的实际 submit 和证据回读 main 后再核对条件。|
| R1–R4 及旧 W/S 工作 | 未授权或暂缓；不得自动执行，R0-A 结束后等待负责人。|

**最新正式决定：** [M2 决定 `design-ready-account-binding-20261224`](PROJECT_MANAGEMENT.json)。负责人明确委托设计方定案，把 [账号绑定实施合同](design/GITHUB_ACCOUNT_BINDING.md) 与 [设计验收下发协议](design/DESIGN_HANDOFF_GATE.md) 同步，R0-A 前置满足后直接实施。D01–D09 设计检查已记录；两个固定文件字节 SHA-256 与 R0-A 分配一同记录，具体实现、真实认证、权限/隔离和产品验收尚未进行。

**R0 结果**：最新 `a8f9ece` 基线上 Release 构建及自包含发布成功，隔离 Windows CLI 样本 `13/13` 通过，既有相关 TypeScript 测试 `79/79` 通过。固定软件 baseline/current M2、实际保留 profile registry/workspace 与旧 snapshot 对照一致。登记索引为 `docs/INDEX.md`，当前检出无此文件且有 `project/INDEX.md`。CLI 明确报告冲突，原 profile 不变。完整证据见 [R0_READ_ONLY_CONTROL_20261224](verification/R0_READ_ONLY_CONTROL_20261224.md)。未跑完整 Desktop 测试套件或 Electron UI。

**执行路径**：按 [AGENTS](../AGENTS.md) 安全保留并整合远端更新。原 R0 沿用已开始的90分钟窗口。M2 真实 submit 和候选/证据回读成功后，再核对 R0-A 固定合同前置。R0-A 如开始则使用独立90分钟窗口。不得自行架构设计、启动 R1 或扩大到其他工作。

设计方在远端定案/冻结合同，负责人授权阶段，实际本地工具实施/验证/提交，GitHub 保存事实和共享记录，负责人验收；不固定工具或 AI 的角色，不需要重开对话或逐条重发大段设计。GitHub 更新不能自动唤醒本地程序；原执行者应在同步/接续边界核对最新授权。状态中远程未知的实际进展或外部进程仍未知。

## 核实过的版本

- **最新完整成功：[CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881)。** 精确软件基线 `727386e5227a05b0b86d78c1bb2e86f724fea918` 的 [runtime job 159166294337](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881/job/159166294337)：Windows 受控锁安装、构建、489/489 测试（0失败、0取消、0跳过）、Electron/Git smoke、审计步骤及打包归档 smoke 成功。知识 job 按范围跳过；审计步骤成功不等于证实无漏洞。该 SHA 对应旧产品技术验证，非本次文档提交的本地验证或正式接受。
- 原先各阶段具体实测、旧工作树保护、历史审计、未取得证据，保留于[重定向前固定 STATUS](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/project/STATUS.md)；[旧 C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与 [旧研究记录](research/system-reassessment.md) 可追溯。不将旧评分或旧持续选题视为现行放行条件。

## 验收与边界

R0：本地 A1/A2 初始只读及 Windows CLI 证据完成，准备实际 submit 并回读后待负责人验收；R0-A：仅设计验收/条件授权，B01–B09 未执行，普通 Git 实际写身份仍未知；R1–R4：未启动，实际 Windows 控制、正式许可、写入隔离及真实自身研发对照未证明。当前设计门禁通过正式 M2 决定和固定合同落实，尚非不可绕过的运行时控制。
