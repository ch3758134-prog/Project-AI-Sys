# 当前研发状态

## 当前接续（2026-12-21）

**main 对齐与源码修复。** 使用已有源码工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。通过 SSH 只读获取并核对远端 main `ebe9c4ac7f81aeef72b152960727c0040304b1f2`，普通合并保留嵌入式研究变化。同步复核本地 `recordEntries` 与两个真实消费者，发现同一仓库、同一 SHA 仍可因记录键与路径不匹配而误发固定原件引用。提交 `02a3445ca3ffc00ed1269a05292194135b2ffc5b` 将索引、状态、README 与文档记录键绑定到登记路径，并保留不匹配正文作为未核对搜索线索。候选 `5bd41e550fcb274f1d8cd8e478635b23b4377d35` 是本地修复与已读取 main 的正常合并结果。没有 reset、clean、强推、安装依赖或修改锁文件。

**精确版本完整验证。** 对 `5bd41e550fcb274f1d8cd8e478635b23b4377d35` 执行 `npm run verify:candidate -- 5bd41e550fcb274f1d8cd8e478635b23b4377d35`。Windows x64、Node 24.14.1、npm 11.12.1 的完整构建通过，429/429 项测试通过，0 失败、0 跳过。package-lock SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整日志、summary、锁文件与 npm 输出位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221`。

**Desktop 隔离运行。** 使用已有 Desktop 运行目录，以 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355"` 启动构建产物。Electron 可执行路径来自上述源码工作树，进程参数和窗口标题均显示该隔离数据路径。实际界面打开 `project/INDEX.md`，索引目录及正文可见，固定原件状态显示“固定Git字节已核验”，来源 SHA 为 `674649355cbb05de08ca5ebe6bea1c1fd8da660a`，管理记录和 `PROJECT_VIEW.json` 链接可见。只读检查后窗口保持运行。此次未使用原用户 profile、未写入业务仓库、未打包。运行观察记录在 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221\runtime-observation.md`。这只确认正确匹配来源的正路径。错路径反例由 17 项专项回归覆盖，不向 profile 加入伪造记录。

**评分复评。** 本轮将“整体认知与优先判断”从 2/4 调整为 3/4。两项实证促成这次判断。知识记录键与固定仓库路径冲突会把正文绑定到错误原件，研发优先修复来源可信度并用17项专项回归、429/429全量测试及Desktop真实索引读取核对下游。同步核实GitHub自动运行50800508681只通过知识检查且runtime被跳过，保留50769452727为最新完整远端Windows CI，并将两类证据与本机验证分开。总分为23/32，严格口径为22/32。以上均由同一执行者完成，不增加独立AI、用户实际使用或跨身份维度。真实用户profile、另一AI冷启动、两个真实授权主体往返及跨任务质量/成本对照仍未取得，28分目标尚未达到，也未进行正式接受。

**回写与远端复核。** 普通 HTTPS 推送提交 `765307c74bfdf3a2c9fef1dfd6dfb4726dea4687` 成功。其后 SSH 只读回读确认 GitHub `main` 与该提交一致，STATUS、研究、PROJECT_VIEW、修复源码和回归测试的远端 blob SHA 均匹配。远端核对不代表另一执行者接手，也不增加跨主体评分。完整证据仍在本机独立目录。

**下一步接续。** 按 W06/W08 真实资料与固定引用合同，检查已有隔离资料中的来源身份、路径和历史回读是否一致，优先使用实际数据做只读验证。发现新缺陷才在现有源码和回归测试中实施最小修复。真实用户 profile、授权主体和多人往返继续作为未完成证据。
## 核实过的版本

- **当前源码版 Desktop 0.15 验证基准** `5bd41e550fcb274f1d8cd8e478635b23b4377d35`。Windows x64、Node 24.14.1、npm 11.12.1；完整构建及 429/429 项测试通过，0 失败、0 跳过。锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。在既有真实资料的隔离副本启动，实际打开本项目 `project/INDEX.md` 并观察到固定原件状态。完整证据在 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221`。未使用原用户 profile 或打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：GitHub Windows CI（本机精确候选 5bd 的 429/429 结果见上文，远端完整 Windows CI 仍为 R121）[R121](https://github.com/ch3758134-prog/Project-AI-Sys/commit/de7963376ee93e44ad08945bb1edc9087a450af1) / [CI 50769452727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727) 运行作业 [156668378120](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/job/156668378120)。Windows 构建、419/419 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。已在隔离 Windows 的源码版和打包版核对本仓 W09 工作、授权与实际提交的剪贴板内容。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17424837388) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17425255038) 有保留期。
- 远端 main 的后续自动化运行 [CI 50800508681](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50800508681) 已完成知识检查；该运行的 runtime 作业为 skipped，因此没有替代上面的最新完整 Windows CI。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
