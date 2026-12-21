# 当前研发状态

## 当前接续（2026-12-21）

**main 接管与合并。** 使用现有源码工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。SSH fetch 核对远端 main 已从 `9c141c6bd0d4fda94286aa79975481314d0be8ef` 前进到 `5e31fd826063aeafd6f28c11763beaae0192a8c0`，新增 W06/W08 多原件调查线索修复，修改 `KnowledgeSearch.tsx`、共享搜索、测试和研究记录。本地 `fa5984554d20a9c5cc11361def661f1784f68329` 保留此前4个未推送提交，目前相对远端 ahead 4、behind 1。精确本机验证仍适用于 fa，但该新远端修复尚未整合或验证。

**精确 Windows 验证。** 对 fa5984554d20a9c5cc11361def661f1784f68329 执行 `npm run verify:candidate -- fa5984554d20a9c5cc11361def661f1784f68329`。Windows x64、Node 24.14.1，完整构建通过，432/432 测试通过，0 失败、0 跳过。依赖锁 SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。验证日志、summary、锁文件与启动记录位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\fa59845-20261221`。

**Desktop 隔离使用验证。** 使用现有真实项目资料隔离副本 `D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800`，正常关闭后用相同固定数据目录重启 fa 候选。窗口标题及 Electron 进程参数显示该隔离目录，未用原用户 profile。实际使用 Desktop 同步 Project-AI-Sys，快照从旧 `1f9190e` 更新至远端 main `9c141c6`。UI 打开最新 `project/INDEX.md`，显示固定 Git 字节已核验。检索隔离研究记录后，仍见两条分别指向旧固定 `project/INDEX.md` 和 `project/STATUS.md` 的引用结果，记录经重启及同步仍在。该观察只覆盖隔离资料和本机执行者，未验证原用户 profile、真实授权参与者或跨身份接替。

**远端验证边界。** 远端 `0bfcb10` 对应 Windows 运行 CI 50832293949 完成成功，432/432 通过。远端 `9c141c6` 的 CI 50833996636 为文档/知识范围，runtime skipped。fa 候选尚待回写后的 workflow 结果，当前本机精确 Windows 验证单独成立。

**评分与差距。** 维持23/32（严格22/32）。本轮实测仍由同一执行者完成，不提升独立性和真实用户使用评分。未取得原用户数据目录操作、另一执行者不依赖旧对话的冷启动、不同授权主体的多次往返及跨任务质量/成本对照，因此28分目标尚未达到，也未进入集中验收。

**下一步接续。** 在保留已有 main 提交与本轮三份文档改动的前提下，正常合并 SSH 回读的 `5e31fd826063aeafd6f28c11763beaae0192a8c0`，完整验证合并后的精确候选，并将 Desktop 隔离运行更新至该候选。之后按 W01–W12 实际依赖持续推进；需要负责人或另一授权主体的证据保持未验证。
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
