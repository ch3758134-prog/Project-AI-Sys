# 当前研发状态

## 当前接续（2026-12-21）

**main 对齐与合并。** 使用已有源码工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。SSH 获取的远端 main 包含 `d4b9ddb4711477393b0c859fb05226f242f7d79d` 与 `b0bad6b3fde79f06465bc6c6b365f104708d810e`。远端修复了可选项目原件的404判定，本地 `02a3445ca3ffc00ed1269a05292194135b2ffc5b` 修复了导入引用记录键与固定文件路径错配。两项变化在 `391aa477ed743df18ddde519fe08a79a6473e152` 正常合并，没有 reset、clean、强推、依赖安装或锁变更。

**精确版本完整验证。** 对本机合并候选 391aa477ed743df18ddde519fe08a79a6473e152 执行 npm run verify:candidate，Windows x64、Node 24.14.1、npm 11.12.1 的完整构建通过，430/430 项测试通过，0失败、0跳过。该候选的仅文档后继 5ca05e346da7a7be7e33314c88426894e54df1bc 也执行了精确候选完整验证，430/430通过。受控 package-lock SHA-256 为 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。391aa47 与 5ca05e3 的完整日志、summary、锁文件和 runner 输出分别在 D:\08_DevCache\Project-AI-Sys Local Evidence\391aa47-20261221 与 D:\08_DevCache\Project-AI-Sys Local Evidence\5ca05e3-20261221。

**Desktop 隔离运行。** 现有 Desktop 源码候选 5ca05e3 在既有真实资料的隔离副本中运行，启动参数使用 npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355"。实际窗口标题、Electron 路径和进程参数均显示该隔离目录。Project-AI-Sys 的 project/INDEX.md 正常显示，固定来源状态为“固定Git字节已核验”。运行记录见 D:\08_DevCache\Project-AI-Sys Local Evidence\5ca05e3-20261221\runtime-observation.md。未使用原用户 profile、未向业务仓库写入、未打包。

**远端 CI、回写与版本边界。** 最新完整成功：GitHub Windows CI 精确提交 d4b9ddb4711477393b0c859fb05226f242f7d79d，runtime成功、430/430通过，实际Desktop Git流程、依赖审计与隔离归档检查均通过，[CI 50809824307](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50809824307)。其后 b0bad6b 的知识检查通过、runtime跳过。本轮推送的 5ca05e3 触发 [CI 50816381664](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50816381664)，知识检查通过，runtime按变更范围跳过。普通HTTPS推送后，SSH回读确认当时 main 与本机完整SHA一致，8个关键源码、测试、状态及研究文件的 Git blob SHA 一致。精确本机候选及其文档后继均完成430/430全量测试，不把本机结果算作远端Windows CI。
**隔离资料与历史只读核验。** 在既有隔离 profile 中，实际窗口同时保留项目知识索引和系统研究的固定版本标签。用原始缓存字节与本地固定 Git 对象比对，67464935 的 project/INDEX.md 为6517字节且逐字节一致，077773c 的 project/research/system-reassessment.md 为49895字节且逐字节一致。再调用现有 RecordHistory.read 实际读取该 profile 的12条记录历史，12/12通过结构与摘要校验；其中11条指向 Project-AI-Sys 固定 Git 文件的历史正文，11/11与对应提交的原始 blob 字节一致，剩余1条是 Issue URL，不属于 Git 文件引用。原用户 profile 和其他项目未作为写入目标。

**评分复评。** 原八维为23/32，严格口径为22/32。来源记录键与固定路径冲突修复、缺失文件判断以及这轮真实 profile 副本的历史字节回读，均由同一执行者完成。未获得真实用户原环境实际操作、独立AI冷启动、双授权主体往返或跨任务成本质量对照，28分门槛未达到，也未进行集中验收。

**下一步接续。** 使用隔离 profile 实测从最新 main 同步自身项目资料，再重新打开当前索引与一条历史记录，核对同步后正文、固定版本和历史仍可读。若出现可复现差异，按实际消费者定位修复并复验。继续把用户原环境、独立接续和真实授权主体证据与单机自测分开。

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
