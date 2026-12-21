# 当前研发状态

## 当前接续（2026-12-21）

**最新独立远端复核（2026-12-21）。** main [`924d2b0`](https://github.com/ch3758134-prog/Project-AI-Sys/commit/924d2b03488e0e9f51bd113ecb42d1b9294d5e45) 的 [Windows runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50890518327/job/157085412010) 显示全测438/438，但完整构建因 github-read.test.ts:113 TS2345 失败，实际运行、归档及知识作业未执行。已修复测试对 find 返回值的显式类型收窄，保留原全部断言。独立 Host 最小编译复现（TS5.8.3、Node22.16、@types/node25.1；非锁定 Windows 环境）修前退出2、修后0；运行断言2个正例及4个反例符合预期。新候选尚待完整CI，前序77bd8e9知识失败尚无完整复验，旧本机报告不作共享验证。评分不变。

**独立远端复核（2026-12-21）。** 远端 main `77bd8e9` 的 [CI 50888426218](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50888426218) 知识检查123/124失败，runtime未执行：共享认识以本机 `bbf4faa` 为 main 比较依据，完整检出无法解析此提交；GitHub固定提交读取也返回404。下列本机候选、运行及证据路径为既有本机报告，不表示独立远端已复核或本机成果丢失。共享认识基准须采用实际可回读的 main；后续缓存提示源码变化尚待完整远端验证。不放宽固定祖先测试。

**主线与候选。** 继续使用现有工作树 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification` 的 `main`。SSH同步远端 `d653991d8b96adb179d5cd8a28f2a9b573f0eced` 的历史原件链接修复，普通合并后的完整候选为 `bbf4faa1a1282afd5e47924794f8c1265957da2e`。保留W12缓存提示及恢复实测。没有 reset、clean、重克隆或依赖变更。

**Windows 完整验证。** 在 `desktop` 对精确候选 `bbf4faa1a1282afd5e47924794f8c1265957da2e` 执行 `npm run verify:candidate -- bbf4faa1a1282afd5e47924794f8c1265957da2e`。Windows x64、Node 24.14.1，环境、构建前置检查和完整构建通过，438/438测试通过，0失败、0跳过。复用已有依赖，没有安装或升级。锁文件 SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。证据在 `D:\08_DevCache\Project-AI-Sys Local Evidence\bbf4faa-20261221\candidate-run`，包含完整控制台日志、验证器日志、summary和锁文件。W04/W05及实际研究原件范围专项为55/55。

**W04/W05 决议依据与 Desktop 实际启动。** 接续分别呈现处理结论、原提案范围和反证。退回提案仅标为历史反证，历史决定不冒充现行授权。55项专项覆盖合成批准/退回案例和当前Project-AI-Sys真实管理记录，确认提案依据进入总览接续及指定工作的上下文。对独立恢复副本 `D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-restored-AFwMSf` 执行 `npm run launch -- "--pais-data-dir=..."`，窗口标题核对数据目录。实际界面显示Project-AI-Sys、104条管理修订、现有工程路径及本地 `main` `bbf4faa1`，复制项目接续操作出现成功提示。旧共享摘要仍明确标为来源已变化，本轮未刷新BrakeSync或写入其他仓库。软件保持运行。

**W12 缓存容量提示与备份恢复实测。** 在既有隔离 profile `D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800` 实际打开“项目数据”，UI 显示14.2 MB、69个资料文件，其中项目管理记录993.4 KB/9文件、历史正文168.6 KB/21文件、历史原件13.0 MB/39文件。Desktop 说明固定版本原件和文档缓存随阅读增长、当前不自动清理，并提醒备份会包含缓存。应用生成 `D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-backup-czP2f0`，再恢复到新副本 `D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-restored-AFwMSf`。清单69个文件、14,843,043字节，逐项与恢复副本核对，文件长度及 SHA-256 均69/69匹配。当时使用候选762e233冷启动恢复副本，Project-AI-Sys既有项目、104条管理历史、研发工作、工程路径和本地 `main` `762e2330` 均可见。保存的项目摘要来自旧候选391aa47，UI提示来源版本已变化；BrakeSync缓存记录日期为2026/12/8并显示刷新失败，本轮未刷新或写入BrakeSync。原用户profile未打开或修改。损坏清单、目标无权限、磁盘不足、清理/归档及长历史容量仍未验证。

**W07 PDF 实际阅读。** 官方 [Infineon TriCore TC1.6.2 指令集手册](https://www.infineon.com/assets/row/public/documents/10/44/infineon-aurix-architecture-vol2-usermanual-en.pdf) 共482页，PDF SHA-256 `66F42CACF28DBB8F80FC2E1A2EBF20597574C027598C26A380159C473AD0853E`。通过 Desktop 文件选择器导入既有隔离资料副本，实际检查正文渲染、页50输入跳转、目录书签跳转、全文搜索 `advanced_overflow` 的命中与页21定位、单页/连续阅读和缩放。正常关闭并以相同隔离数据目录重启后，PDF 标签、正文及482页计数恢复。最新本机构建已使用同一隔离目录重新启动，项目管理历史104条及 Project-AI-Sys 项目可见，并保持运行。

**W10 实际窗口尺寸检查。** 使用 Windows 窗口 API 将真实 Electron 窗口分别设为1280×720、1440×900和1600×900，检查项目管理历史页及PDF阅读页。管理页的项目导航、104条历史提示、筛选器、记录列表与继续滚动区域可见；PDF 页码、阅读模式、目录、全文搜索等控制和正文可见。截图及 SHA-256 清单位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\desktop-pdf-20261221`。检查后恢复为最大化窗口。此次只覆盖这两个实际页面，不代表全部页面、弹窗和实际DPI完整走查。

**评分与边界。** 评分仍为23/32（严格22/32），未到28分门槛。同一执行者的隔离 UI 自测不提升独立接续、真实身份协作或用户体验分。原用户资料目录未打开或修改，BrakeSync 等其他仓库未写入。本轮没有验证原用户 profile、不同真实授权主体往返、跨任务质量/成本对照、其他 PDF 类型、所有页面/弹窗或实际DPI；这些边界继续保留，不把本机隔离验证写成正式接受。

**下一步。** 按项目合同从真实缺口继续工作；区分可由本机补齐的产品/测试证据与必须依赖负责人或另一真实授权主体的验收证据。继续提交并正常推送可回读的主线成果，评分只随符合原评价口径的新证据调整。
## 核实过的版本

- **当前源码版 Desktop 0.15 验证基准** `5bd41e550fcb274f1d8cd8e478635b23b4377d35`。Windows x64、Node 24.14.1、npm 11.12.1；完整构建及 429/429 项测试通过，0 失败、0 跳过。锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。在既有真实资料的隔离副本启动，实际打开本项目 `project/INDEX.md` 并观察到固定原件状态。完整证据在 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221`。未使用原用户 profile 或打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：GitHub Windows CI [d653991](https://github.com/ch3758134-prog/Project-AI-Sys/commit/d653991d8b96adb179d5cd8a28f2a9b573f0eced) / [CI 50880510469](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50880510469)。独立日志438/438，运行与打包验证成功。后续77bd8e9失败，不能继承为通过。
- 较早完整成功：GitHub Windows CI [精确 main 提交 765307c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/765307c74bfdf3a2c9fef1dfd6dfb4726dea4687) / [CI 50808587711](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711) / [运行作业 156800706987](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711/job/156800706987)。Windows 完整构建和429/429测试通过，0失败、0跳过，实际桌面 Git流程、依赖审计及隔离Windows发行归档检查通过。该提交的业务源码等于 5bd41e5，运行确认可补充本机隔离 UI 证据，但不构成正式接受。
- 较早远端 main 的自动化运行 [CI 50800508681](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50800508681) 已完成知识检查；该运行的 runtime 作业为 skipped，因此没有替代上面的最新完整 Windows CI。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
