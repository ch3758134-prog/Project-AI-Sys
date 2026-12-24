# 当前研发状态

## 当前接续（2026-12-24）

| 工作 | 真实状态与下一步 |
|---|---|
| 原 R0（`r0-baseline-observation-20261224`） | **已实际开始**（M2 start 已回读，远端提交 bf3e7c8ac3b2ba808ff3cbdc7036ce87c1002e01），尚未提交完成证据；当前继续原合同，无损身份/状态 CLI。|
| R0-A（`r0a-github-account-binding-20261224`） | **设计已完成、条件分配、尚未开始**；仅当前一工作全部必需 A1/A2 初始只读与实际 Windows CLI 验证完成、候选及证据已提交回读 main、真实 submit 后才可直接实施。原 R0 无需伪造接受；若 R0 未完整/阻塞/预算/取消即止。|
| R1–R4 及旧 W/S 工作 | 未授权或暂缓；不得自动执行，R0-A 结束后等待负责人。|

**最新正式决定：** [M2 决定 `design-ready-account-binding-20261224`](PROJECT_MANAGEMENT.json)。负责人明确委托设计方定案，把 [账号绑定实施合同](design/GITHUB_ACCOUNT_BINDING.md) 与 [设计验收下发协议](design/DESIGN_HANDOFF_GATE.md) 同步，R0-A 前置满足后直接实施。D01–D09 设计检查已记录；两个固定文件字节 SHA-256 与 R0-A 分配一同记录，具体实现、真实认证、权限/隔离和产品验收尚未进行。

**执行路径**：按 [AGENTS](../AGENTS.md) 安全对齐，不覆盖已在途本地 R0 成果。阅读 [R0–R4 架构 §9.1/9.2](design/CONTROL_CORE_ARCHITECTURE.md)。R0 窗口保持原90分钟；R0-A 达门槛后单独90分钟（单次试验≤30分钟、至少每15分钟进展）。完成或停止条件到达，保存实际候选/证据并回读；不得自行架构设计、启动 R1 或扩大工作。本次 GitHub 提交仅设计规则和管理记录；本地实际执行由获授权执行者进行，不声明 R0 完成。

设计方在远端定案/冻结合同，负责人授权阶段，实际本地工具实施/验证/提交，GitHub 保存事实和共享记录，负责人验收；不固定工具或 AI 的角色，不需要重开对话或逐条重发大段设计。GitHub 更新不能自动唤醒本地程序；原执行者应在同步/接续边界核对最新授权。状态中远程未知的实际进展或外部进程仍未知。

## 核实过的版本

- **最新完整成功：[CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881)。** 精确软件基线 `727386e5227a05b0b86d78c1bb2e86f724fea918` 的 [runtime job 159166294337](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881/job/159166294337)：Windows 受控锁安装、构建、489/489 测试（0失败、0取消、0跳过）、Electron/Git smoke、审计步骤及打包归档 smoke 成功。知识 job 按范围跳过；审计步骤成功不等于证实无漏洞。该 SHA 对应旧产品技术验证，非本次文档提交的本地验证或正式接受。
- 原先各阶段具体实测、旧工作树保护、历史审计、未取得证据，保留于[重定向前固定 STATUS](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/project/STATUS.md)；[旧 C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与 [旧研究记录](research/system-reassessment.md) 可追溯。不将旧评分或旧持续选题视为现行放行条件。

## 验收与边界

R0：进行中，A1/A2 初始只读及真实 Windows CLI 证据待提交；R0-A：仅设计验收/条件授权，B01–B09 未执行，普通 Git 实际写身份仍未知；R1–R4：待明确新授权，实际 Windows 控制、正式许可、写入隔离及真实自身研发对照未证明。当前设计门禁通过正式 M2 决定和固定合同落实，尚非不可绕过的运行时控制。
