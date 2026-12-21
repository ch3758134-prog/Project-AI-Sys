# 当前研发状态

## 当前接续（2026-12-21）

**安全接续到当前 main。** 使用已有源码工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。接手时本地与远端都在 `976255b2282a7963aad1c5a34bda8f65ca405b9b`，随后 GitHub main 前进到 `3365a9533ce73cfdd5d3dc66bec95ee297beea93`。已正常合并远端 W06/W08 工程检索覆盖实现及嵌入式研究，同时保留本地记录，合并后的代码候选 HEAD 为 `65ecae32c5087b0fe0381090ce8cb10983431c40`；该候选验证时工作树干净。没有 reset、clean、强推或依赖升级，package-lock 与已安装依赖保持不变。

**当前完整候选验证。** 对精确 commit `65ecae32c5087b0fe0381090ce8cb10983431c40` 运行 `npm run verify:candidate -- 65ecae32c5087b0fe0381090ce8cb10983431c40`。Windows x64、Node 24.14.1、npm 11.12.1 环境检查和构建通过，428/428 项测试通过，0 失败、0 跳过。package-lock SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整 `verification.log`、`summary.json`、package-lock、运行观察及 npm 输出保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\65ecae3-20261221`。未重新安装依赖。

**Desktop 实际运行和已有项目。** 从源码工作树执行 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355"`。Electron 进程、窗口标题和固定隔离数据目录一致。实际工作台加载 Project-AI-Sys、管理记录修订 104、17 项工作、5 个领域及原项目内容。运行沿用既有真实资料的隔离副本，没有使用原用户目录。

**真实工程检索自测。** 仅在隔离 profile 中将现有源码工作树关联为 Project-AI-Sys 工程，没有改动工作树文件或其他仓库。Desktop 工程正文搜索 `engineeringScanIncomplete` 实际检查 313 文件、47 目录并返回 8 项。界面记录不可读取 0、排除 3、非文本范围 15，并将结果标为覆盖不完整。研究上下文实际写明当前查询范围、既选片段可能来自此前搜索，并保留未命中不能证明资料不存在的警告。该观察验证了合并后的 Desktop UI 与真实本地检索链路；不代表固定版本原件验证或完整覆盖。

**数据和验收边界。** 本轮没有在原 profile 运行、改写实际 Project-AI-Sys 源码或向 BrakeSync 等业务仓库写入资料。BrakeSync 内容本轮未单独检查。没有打包。原八维维持 22/32（严格 21），尚未取得用户原环境、另一执行者独立接续、两名真实授权主体往返及跨任务成本质量证据，未达到 28，也未进行正式接受。

**后续接续。** 当前测试 profile 保持运行于上面的隔离副本。推送后将通过独立干净检出核对 main 的精确 SHA、接续状态和知识入口，再依据评分原件只在存在可复现新证据时更新分数。

## 核实过的版本

- **当前 Desktop 0.15 本机候选** `65ecae32c5087b0fe0381090ce8cb10983431c40`。Windows x64、Node 24.14.1、npm 11.12.1；精确执行 `npm run verify:candidate -- 65ecae32c5087b0fe0381090ce8cb10983431c40`，完整构建和 428/428 项测试通过，0 失败、0 跳过。锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整日志、summary、锁文件、运行观察和执行输出在 `D:\08_DevCache\Project-AI-Sys Local Evidence\65ecae3-20261221`。已使用现有 Desktop runtime 在原资料隔离副本启动，并实际测试 Project-AI-Sys 工程正文搜索。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：GitHub Windows CI（本机 976 的完整验证另见上文）[R121](https://github.com/ch3758134-prog/Project-AI-Sys/commit/de7963376ee93e44ad08945bb1edc9087a450af1) / [CI 50769452727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727) 运行作业 [156668378120](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/job/156668378120)。Windows 构建、419/419 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。已在隔离 Windows 的源码版和打包版核对本仓 W09 工作、授权与实际提交的剪贴板内容。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17424837388) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17425255038) 有保留期。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
