# 当前研发状态

## 当前接续（2026-12-24）

| 工作 | 真实状态与下一步 |
|---|---|
| 原 R0（r0-baseline-observation-20261224） | **真实 submit 与证据回读已确认**，固定候选 c7be250c10683b1016a3c2b647d347608a379fe3，M2 事件与报告已在 fb7d2236ee8b42cb34330c0eca3e0abf45e0f308 回读；R0 技术提交待负责人验收。|
| R0-A（r0a-github-account-binding-20261224） | **本机实现与离线验收完成，因 B08 外部阻塞而 block 并停止**。基线 fb7d2236ee8b42cb34330c0eca3e0abf45e0f308。Release 构建0警告/0错误，既有 CLI 13/13、新增绑定组7/7通过。机器没有现存 gh.exe，未安装工具，真实账号/仓库/ref 未验证。|
| R1–R4 及旧 W/S 工作 | 未授权或暂缓；不得自动执行，R0-A 结束后等待负责人。|

**最新正式决定：** [M2 决定 `design-ready-account-binding-20261224`](PROJECT_MANAGEMENT.json)。负责人明确委托设计方定案，把 [账号绑定实施合同](design/GITHUB_ACCOUNT_BINDING.md) 与 [设计验收下发协议](design/DESIGN_HANDOFF_GATE.md) 同步，R0-A 前置满足后直接实施。D01–D09 设计检查与冻结文件字节 SHA-256 已核对。本轮完成范围、验证和 B08 阻塞见 [R0-A 实施记录](verification/R0-A_ACCOUNT_BINDING.md)。

**R0 结果**：最新 `a8f9ece` 基线上 Release 构建及自包含发布成功，隔离 Windows CLI 样本 `13/13` 通过，既有相关 TypeScript 测试 `79/79` 通过。固定软件 baseline/current M2、实际保留 profile registry/workspace 与旧 snapshot 对照一致。登记索引为 `docs/INDEX.md`，当前检出无此文件且有 `project/INDEX.md`。CLI 明确报告冲突，原 profile 不变。完整证据见 [R0_READ_ONLY_CONTROL_20261224](verification/R0_READ_ONLY_CONTROL_20261224.md)。未跑完整 Desktop 测试套件或 Electron UI。

**执行路径**：R0 submit、候选和证据回读已确认。M2 曾出现截断/缺失历史，已用和父候选完整前缀一致的保留 M2 恢复并在 fb7d2236ee8b42cb34330c0eca3e0abf45e0f308 回读。R0-A 按固定合同独立计时90分钟、单次试验≤30分钟、至少每15分钟报告；仅实现和验证，不变更设计、不启动 R1 或扩大工作。

设计方在远端定案/冻结合同，负责人授权阶段，实际本地工具实施/验证/提交，GitHub 保存事实和共享记录，负责人验收；不固定工具或 AI 的角色，不需要重开对话或逐条重发大段设计。R0-A 现已按实际本机证据记录 block。GitHub 更新不能自动唤醒本地程序；下一次接续应依据新的本机 gh 条件和授权核对，不自动把 R0-A 视为通过。

## 核实过的版本

- **最新完整成功：[CI 51503050881](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881)。** 精确软件基线 `727386e5227a05b0b86d78c1bb2e86f724fea918` 的 [runtime job 159166294337](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51503050881/job/159166294337)：Windows 受控锁安装、构建、489/489 测试（0失败、0取消、0跳过）、Electron/Git smoke、审计步骤及打包归档 smoke 成功。知识 job 按范围跳过；审计步骤成功不等于证实无漏洞。该 SHA 对应旧产品技术验证，非本次文档提交的本地验证或正式接受。
- 原先各阶段具体实测、旧工作树保护、历史审计、未取得证据，保留于[重定向前固定 STATUS](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/project/STATUS.md)；[旧 C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与 [旧研究记录](research/system-reassessment.md) 可追溯。不将旧评分或旧持续选题视为现行放行条件。

## 验收与边界

R0：候选 c7be250c10683b1016a3c2b647d347608a379fe3 已提交并回读，负责人验收待定；R0-A：本机 B01–B07、B09 的合同内验证通过，B08 因本机 gh.exe 缺失而 block，未声称完成或接受；R1–R4：未启动，未授权。
