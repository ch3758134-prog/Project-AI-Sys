# 当前研发状态

## 当前接续（2026-12-21）

**本地工程已识别并对齐。** `D:\08_DevCache\Project-AI-Sys Desktop` 是已有 Desktop 运行目录，实际源码在 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。使用现有 main 工作树，未 reset、clean 或重克隆。GitHub main 在接手期间先后前进到 `9fd3798` 与 `38ba38f`，已逐项核对并以正常合并保留本地 R123。当前源码与文档 commit 为 `ce5d0246917c3c803ef3cf0579fa6c5bbffa4627`，已推送并从 GitHub main 精确回读；独立干净检出 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-main-recovery-ce5d024-20261221-1050` 也读取到该 SHA。

**首项实做已完成第一轮。** R123 细化 GitHub HTTP 错误说明，并统一去掉界面错误中的 Electron IPC 包装。合并候选完整构建通过，427/427 项自动化测试通过，0 失败、0 跳过。软件从源码工作树实际运行在独立数据副本，显示原 Project-AI-Sys 工作台和已有记录。旧 profile 的 `docs/INDEX.md` 确实返回 404，真实入口 `project/INDEX.md` 返回 200；用现有设置修正后已持久化，界面同步完成且不再显示原 404。总览仍提示“来源待核对”，因为远端已有变化，尚未把这条保守提示算作完整认识核验。原用户数据未作为运行目录或写入目标。

**运行限制及未完成证据。** 原 checkout 的 Electron 45.6.1 包初始缺少 `dist/electron.exe` 与 `path.txt`，直接 `npm run launch` 曾尝试联网下载。核对已安装同版 runtime 后，只补齐忽略目录 `desktop/node_modules/electron` 下的二进制文件与 `path.txt`，未改源码或锁文件；随后 `npm run launch` 实际启动通过，受控构建与 427 项全测也在该状态下通过。尚未打包。原八维仍为 **22/32**（严格 21），未取得用户原环境、真实跨身份往返或另一执行者的独立恢复证据。

**独立恢复发现**　从 GitHub main 干净克隆并读回本节时，发现上一次状态文字仍称“待推送”，尽管 `ce5d024` 已成功推送；这是接续证据滞后的实际反例。现已据实更正为精确回读 SHA。待本次更正推送后，再从独立检出确认恢复到正确候选、npm launch 证据、现存提示和下一动作。

**下一步**　修正并推送本节的接续误差，完成第二次干净克隆核验。之后继续检查桌面总览仍显示“来源待核对”的实际原因和下一项共同瓶颈；评分不因单一构建或克隆通过而增加。

**当前阶段**　V1.0 方案 B，唯一 main。17 项工作，104 条事件，5 个领域，3 项主要产出。R121 保留 R119 全部 78 条事件，修正 13 项进行中工作的本地分工。工作内容、依赖、责任、验收条件不变。原八维 **22/32**（严格 21），达到 28 分再集中查看。未正式接受或发布。[研究与评分](research/system-reassessment.md) · [实施合同](design/V1_IMPLEMENTATION_PLAN.md) · [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md)

## 核实过的版本

- **R123 当前 main 候选** `ce5d0246917c3c803ef3cf0579fa6c5bbffa4627`（源码改动在 `9caafbd`，该提交只追加验证记录）。Windows x64，Node 24.14.1、npm 11.12.1，依赖未重新安装，锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`；`npm run verify:candidate -- ce5d0246917c3c803ef3cf0579fa6c5bbffa4627` 完整构建通过，427/427 项通过，0 失败、0 跳过。日志、summary、锁文件及运行观察保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\ce5d024-20261221`。隔离副本为 `D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355`，原用户数据备份为 `D:\08_DevCache\Project-AI-Sys Desktop UserData Backups\self-main-f84ca83-20261221-014355`。使用同版 Electron 依赖实际 `npm run launch`，未打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：[R121](https://github.com/ch3758134-prog/Project-AI-Sys/commit/de7963376ee93e44ad08945bb1edc9087a450af1) / [CI 50769452727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727) 运行作业 [156668378120](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/job/156668378120)。Windows 构建、419/419 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。已在隔离 Windows 的源码版和打包版核对本仓 W09 工作、授权与实际提交的剪贴板内容。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17424837388) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17425255038) 有保留期。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 的启动链已在本机依赖层解决；项目总览在来源变化后的待核对提示仍需继续判断。
