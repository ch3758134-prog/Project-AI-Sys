# 2026-12-22 本地连续验证记录

## 检出与 Windows 候选

- 仓库为 `ch3758134-prog/Project-AI-Sys`，工作分支为既有本地 `main`。SSH 与 fetch 确认共享 main 为 `ce0d4f09433c5b9ca0e179df3077c9f3d29122fb`。本地保留原工作树并安全合并，未重克隆、reset、clean、安装或升级依赖。
- 精确本机候选 `93f552ede567f07fd1ba1d80850c7fae57716b78` 执行 `npm run verify:candidate -- 93f552ede567f07fd1ba1d80850c7fae57716b78`。Windows x64、Node v24.14.1，环境及构建前置通过，完整 build 通过，456/456 自动测试通过，失败0、跳过0，`sourceVerified=true`。
- 锁文件 SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。日志、summary 与锁副本保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-anchor-fixed-20261222`。
- 随后候选 `a48ecbb86fa9b1f9e752f9bb327f47ede0ee459d` 构建通过但测试455/456。`desktop/tests/workspace.test.ts:350` 要求 knowledge evidence 前两项与专业产出首两项一致。我曾把 main/CI引用排在这两份固定专业原件之前，触发该合同。已把固定方法与研究原件移回前两位，再保留 ce0d4f0 与 CI 引用。失败日志、summary和锁在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-a48-knowledge-order-failure-20261222`。新的完整验证仍待执行。
- 先前候选 `ccd861ef70f92f7905b0b8e25e72e083cf227f86` 曾 455/456。`desktop/tests/workspace.test.ts:213` 把状态索引中的 50903549931 与投影首读的 51032271101 比较，发现状态锚点过期。已把 `project/STATUS.md` 的唯一当前成功锚点对齐至真实 456/456 runtime，随后精确候选 `93f552e` 全量通过。失败原始日志、summary 与锁副本保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-preanchor-failure-20261222-evidence`。

## 共享知识与远端 CI

- 项目投影实际解析器通过，记录 5 个 topics、315 个 sources、1 个 action、4 个 outputs。
- 实时共享知识预检在 GitHub main `ce0d4f09433c5b9ca0e179df3077c9f3d29122fb` 上通过，132 项活动引用、85 项本仓固定原件检查、47 项范围外引用、0 项失败。
- 该 main 的 CI `51045891786` 中 scope 和 knowledge 成功，runtime 按文档范围跳过。最近完整 Windows runtime 为 CI `51032271101`，ddc60d8 的 456/456、真实 Desktop Git 工作流及隔离 Windows 归档均通过。它报告 production audit 0 项、完整开发依赖树 12 项 high。

## §21 UDP 队列研究的当前主机边界

- 从固定 §21 原件提取的 Python 脚本 SHA-256 与记录一致，为 `89f1e0349ccb3743b64b35faec27d5297e10c2b82e854bd19957234f723eec3a`。
- 当前本机 WSL Ubuntu 环境为 Linux `6.18.33.2-microsoft-standard-WSL2` 与 Python `3.14.4`。按原脚本立即排空时，非阻塞接收读到 0 条，首个断言 `0 < missing < 100` 失败。单数据报 loopback 和后续批量诊断都证明数据在短暂等待后可读，故此次结果不能与原文记录的 Linux 6.18.64、Python 3.13.5 及立即排空实验直接等同。
- 仅用于诊断的副本在每批后等待 10 ms，再运行三轮。每批收到 8/100，序号对照显示缺 92。后续快照为 92、92，再到 184、184，观察到累计快照的重复值增量为0。该副本不是固定原件，也不改变原实验结论。脚本及完整输出另存于上述本地证据目录。
- 对齐首读原件顺序后的精确候选 4fdb669de630a6da868f80846c60c19b66c9a8da 再次执行完整候选验证，完整构建和456/456测试通过，sourceVerified=true。日志、summary、锁及 §21 实验材料保存在 D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-final-4fdb-20261222。
- 这个差异说明该实验的严格数量断言具有内核与交付时序边界。它不能证明 SocketCAN、Windows CAN 驱动、目标 MCU 或产品波形行为。

## 验收边界

- 评分保持 23/32，严格知识口径 22/32。同一执行者的验证和 Linux socket 复现实验不补足另一执行者盲接续、第二真实授权主体、负责人原 profile 与 DPI 操作、跨任务质量和成本对照。
- 本轮没有目视检查最新 Electron 窗口，也没有声明桌面刷新或重启持久化实测通过。未宣布 C4 接受或正式发布。
