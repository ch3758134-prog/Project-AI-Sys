# 当前研发状态

## 当前接续（2026-12-21）

**main 对齐与候选。** 在现有工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification` 通过 SSH fetch 核对远端 main `9cfe9d0339beeb7340b2ebca48e9aa6c80e22994`，保留本地提交并正常合并，形成受测候选 `36ae8ccded43f10d733be515d18e0a1217d8b9e7`。远端最新专业研究补充 ELF 加载/运行地址及初始化数据镜像语义，更新研究原件与 FIRMWARE 技能。没有 reset、clean 或依赖升级。

**精确 Windows 验证。** 在 `desktop` 执行 `npm run verify:candidate -- 36ae8ccded43f10d733be515d18e0a1217d8b9e7`。Windows x64、Node 24.14.1，环境检查、完整构建和完整测试均通过，433/433 通过，0 失败、0 跳过。依赖锁 SHA-256 仍为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整日志、summary 和锁文件在 `D:\08_DevCache\Project-AI-Sys Local Evidence\36ae8cc-20261221`。

**Desktop 隔离运行。** 正常退出前一候选后，以 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800"` 启动受测构建。实际窗口标题显示该隔离目录，既有 `Project-AI-Sys` 与 `BrakeSync` 项目、资料目录、研究笔记和多个固定版本标签均已加载。打开的固定原件显示 `project/INDEX.md` 与 SHA `1f9190ea`，状态为“固定Git字节已核验”；另一既存项目索引标签显示远端 main 快照 `9cfe9d03`。同一隔离副本经退出重启后仍保留先前记录。未读取或更改用户原 profile、未改 BrakeSync 仓库。此为同一执行者的本机隔离观察。

**评分与差距。** 维持23/32（严格22/32）。本轮没有获得另一执行者冷启动、用户原数据环境、不同真实授权主体的协作往返或跨任务质量/成本对照。仅凭本轮自测不加分，28分门槛尚未达到。

**下一步接续。** 当前已将远端 `9cfe9d0` 合入并验证，依仓库正式 W01–W12 合同继续从真实生产链缺口中选择工作，完成实际界面与相邻证据闭环后再评估。独立主体和原用户环境证据继续明确列为未验证，不以隔离 CI 或本机 UI 代替。
## 核实过的版本

- **当前源码版 Desktop 0.15 验证基准** `5bd41e550fcb274f1d8cd8e478635b23b4377d35`。Windows x64、Node 24.14.1、npm 11.12.1；完整构建及 429/429 项测试通过，0 失败、0 跳过。锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。在既有真实资料的隔离副本启动，实际打开本项目 `project/INDEX.md` 并观察到固定原件状态。完整证据在 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221`。未使用原用户 profile 或打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：GitHub Windows CI [精确 main 提交 765307c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/765307c74bfdf3a2c9fef1dfd6dfb4726dea4687) / [CI 50808587711](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711) / [运行作业 156800706987](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711/job/156800706987)。Windows 完整构建和429/429测试通过，0失败、0跳过，实际桌面 Git流程、依赖审计及隔离Windows发行归档检查通过。该提交的业务源码等于 5bd41e5，运行确认可补充本机隔离 UI 证据，但不构成正式接受。
- 较早远端 main 的自动化运行 [CI 50800508681](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50800508681) 已完成知识检查；该运行的 runtime 作业为 skipped，因此没有替代上面的最新完整 Windows CI。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
