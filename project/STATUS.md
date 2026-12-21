# 当前研发状态

## 当前接续（2026-12-21）

**main 对齐与合并。** 使用已有源码工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。SSH 获取的远端 main 包含 `d4b9ddb4711477393b0c859fb05226f242f7d79d` 与 `b0bad6b3fde79f06465bc6c6b365f104708d810e`。远端修复了可选项目原件的404判定，本地 `02a3445ca3ffc00ed1269a05292194135b2ffc5b` 修复了导入引用记录键与固定文件路径错配。两项变化在 `391aa477ed743df18ddde519fe08a79a6473e152` 正常合并，没有 reset、clean、强推、依赖安装或锁变更。

**精确版本完整验证。** 对 `391aa477ed743df18ddde519fe08a79a6473e152` 执行 `npm run verify:candidate -- 391aa477ed743df18ddde519fe08a79a6473e152`。Windows x64、Node 24.14.1、npm 11.12.1 的完整构建通过，430/430 项测试通过，0失败、0跳过。受控 package-lock SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整日志、summary、锁文件和 runner 输出在 `D:\08_DevCache\Project-AI-Sys Local Evidence\391aa47-20261221`。

**Desktop 隔离运行。** 使用现有 Desktop runtime 和既有真实资料的隔离副本，按 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355"` 启动。窗口标题、Electron 实际路径和参数显示一致的数据目录。Project-AI-Sys `project/INDEX.md` 正常打开，目录、正文、`PROJECT_VIEW.json` 与管理记录链接可见，固定来源状态显示“固定Git字节已核验”。软件保持运行。未使用原用户 profile、未向业务仓库写入、未在本机打包。运行观察记录在 `D:\08_DevCache\Project-AI-Sys Local Evidence\391aa47-20261221\runtime-observation.md`。

**远端 CI 与版本边界。** 最新完整远端 Windows CI 为 [50809824307](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50809824307)，它测试远端提交 `d4b9ddb`，runtime 成功，430/430通过，并完成实际 Desktop Git 流程、依赖审计和隔离归档检查。其后远端 `b0bad6b` 的 [50811040478](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50811040478) 只完成知识检查，runtime 被跳过。最新完整CI不等同本机合并候选 `391aa47`，本机的精确候选已有独立 430/430 证据。

**评分复评。** 原八维为23/32，严格口径为22/32。“整体认知与优先判断”从2/4调整为3/4，依据来源记录键与固定路径冲突修复、远端可选文件缺失证据的范围判断，以及 17 项来源回归、430/430全量测试、Desktop实际知识索引和完整CI运行类型核对。上述研发与验证由同一执行者完成，不增加独立AI、用户实际工作或跨身份维度。真实用户profile、另一AI冷启动、双授权主体往返及跨任务成本质量对照未取得，28分门槛未达到，也未进行正式接受。

**下一步接续。** 按 W06/W08 的实际资料与固定引用合同，只读检查隔离副本中已有来源身份、Git路径及历史版本回读。只对可复现缺陷实施源码修改，并用现有资料验证，不修改原用户profile。其他真实主体证据继续保留为未完成。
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
