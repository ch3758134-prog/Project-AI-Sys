# 当前研发状态

## 当前接续（2026-12-21）

**本地工程与主线。** 已有 Desktop 运行目录为 D:\08_DevCache\Project-AI-Sys Desktop，源码目录为 C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification。本轮开始时现有 main 工作树干净，HEAD 与 origin/main 同为 976255b2282a7963aad1c5a34bda8f65ca405b9b，没有重克隆或改写历史。SSH 只读查询与现有 HTTPS remote fetch 都回读到同一完整 SHA。该版本包含 R123 错误说明改进，以及已合入的 W09/W12 候选路径保护和复核实现。

**完整验证候选。** R123 的源码改动在 d88776e，经正常合并纳入主线。npm run verify:candidate -- 976255b2282a7963aad1c5a34bda8f65ca405b9b 在 Windows x64、Node 24.14.1 上完整构建成功，427/427 项通过，0 失败、0 跳过。package-lock SHA-256 为 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。完整日志、summary 和锁文件位于 D:\08_DevCache\Project-AI-Sys Local Evidence\976255b-20261221。

**Desktop 实际运行与数据边界。** npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355" 已成功启动。实际 Electron 进程来自上述源码目录，标题含同一隔离数据路径；工作台显示 Project-AI-Sys、修订 104、已有项目内容和管理活动。同步得到 main 的项目认识与结构，读取错误为 0。原用户目录没有作为运行目录。用户数据备份及隔离副本仍分别位于 D:\08_DevCache\Project-AI-Sys Desktop UserData Backups\self-main-f84ca83-20261221-014355 与 D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-f84ca83-20261221-014355。未打包，也未向其他业务仓库写入。

**认识版本提示的实际判断。** 运行界面仍显示“来源版本已变化，待复核”。当前项目认识依据 de7963376ee93e44ad08945bb1edc9087a450af1，而经过 SSH 与 HTTPS 读回的 main 为 976255b2282a7963aad1c5a34bda8f65ca405b9b，实际比较为 18 个变化路径，含 PROJECT_VIEW.json。Desktop 对受影响领域显示路径相交及待复核。该提示符合固定版本证据边界，现有 UI 也提供“复制认识更新要求”路径；本轮没有把来源变化误判成代码故障或接受结论。

**独立恢复与下一步。** 第一份干净检出已回读 ce5d024，暴露它之前的状态文字仍把已推送步骤记为待推送。第二份干净检出现在为 976255b2282a7963aad1c5a34bda8f65ca405b9b，再次读出该接续文字仍称“待完成第二次干净克隆”，确认根因是状态入口未及时同步，而不是 Git 回读失败。本轮把实际主线、验证、运行和提示原因写回现行入口，随后更新项目认识投影并用现有 Desktop 同步核验。原八维仍为 22/32（严格 21），尚未取得另一执行者、真实跨身份往返或用户原环境独立验收证据。

**当前阶段**　V1.0 方案 B，唯一 main。17 项工作，104 条事件，5 个领域，3 项主要产出。R121 保留 R119 全部 78 条事件，修正 13 项进行中工作的本地分工。工作内容、依赖、责任、验收条件不变。原八维 22/32（严格 21），达到 28 分再集中查看。未正式接受或发布。[研究与评分](research/system-reassessment.md) · [实施合同](design/V1_IMPLEMENTATION_PLAN.md) · [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md)

## 核实过的版本

- **R123 及合并后当前完整验证** 976255b2282a7963aad1c5a34bda8f65ca405b9b。R123 源码从 d88776e 经 9caafbd 合并，后续 main 还包含 W09/W12 实际补丁路径约束与复核。Windows x64、Node 24.14.1、npm 11.12.1；npm run verify:candidate -- 976255b2282a7963aad1c5a34bda8f65ca405b9b 完整构建通过，427/427 项通过，0 失败、0 跳过，锁 SHA-256 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。日志、summary、锁文件和运行观察保存在 D:\08_DevCache\Project-AI-Sys Local Evidence\976255b-20261221。隔离副本与原数据备份路径见上文。使用同版 Electron runtime 实际 npm run launch，未打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：GitHub Windows CI（本机 976 的完整验证另见上文）[R121](https://github.com/ch3758134-prog/Project-AI-Sys/commit/de7963376ee93e44ad08945bb1edc9087a450af1) / [CI 50769452727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727) 运行作业 [156668378120](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/job/156668378120)。Windows 构建、419/419 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。已在隔离 Windows 的源码版和打包版核对本仓 W09 工作、授权与实际提交的剪贴板内容。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17424837388) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/artifacts/17425255038) 有保留期。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。项目总览的待核对提示对应 de796 到 976 的 18 个实际变化路径，现未发现代码缺陷。下一步更新共享认识投影并复核。
