# 当前研发状态

## 当前接续（2026-12-21）

**确切主线与最新 Windows runtime。** 当前 main 为 baa1cd9a8de3641a267d5a06b939f4f223b09691。其唯一差异是项目结构、项目认识投影与嵌入式研究文档，尚未改变 Desktop runtime。最新完整成功：[CI 50913120402](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50913120402) 精确检出父提交 409ebc04f8a45c50af834afaa7db523f460fca3a，Windows runtime job 157162964413 的受控 npm ci、Electron安装核验、完整构建、439/439测试、实际 Desktop Git 工作流、依赖审计与 Windows 归档检查均成功；0失败、0跳过，scope成功，knowledge job按范围跳过。随后 baa1cd9 的知识消费者 CI 50914792197 实际124/124通过，runtime按范围跳过。两项证据分别代表各自作业，不合并成一次全量通过。

**本机验证与依赖审查。** 现有固定检出目录安全快进到 baa1cd9a8de3641a267d5a06b939f4f223b09691，保留并叠加本轮4份资料修改，复用已有依赖及受控锁 SHA-256 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。对其父版本409源码，本机 npm run typecheck、npm run build 及 npm test 均通过，439/439、0失败、0跳过；当前文档提交尚待完整验证。npm audit --omit=dev --json为0项；全量审计有12个high级dev-only包记录，集中在Electron Forge 8.1.1、Packager与plist 3.1.1。未执行自动修复或升级。原始日志及审计JSON位于 D:\08_DevCache\Project-AI-Sys Local Evidence\409ebc0-20261221-142425。

**共享知识预检。** 按现行Skill在仓库根运行 node --experimental-strip-types desktop/scripts/verify-candidate.mjs --shared-knowledge，实时查询并核对当前main baa1cd9a8de3641a267d5a06b939f4f223b09691。76项活动引用中49项本仓库固定原件可达且对象类型正确，27项其他来源留待独立核验，失败0项。预检仅证明所检查的Git原件可达，不替代外部来源核查或独立执行者验证。最新日志在 D:\08_DevCache\Project-AI-Sys Local Evidence\409ebc0-20261221-142425\shared-knowledge-preflight-baa1-draft.log。

**Desktop 真实启动与下一项实测。** Desktop已从当前clone的409构建成果启动在隔离恢复profile D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-restored-AFwMSf。当前clone的Electron payload缺失，复用了已存在且同版v45.6.1运行文件；实际窗口的数据目录正确，Project-AI-Sys、104条管理修订与固定工程关联可见。窗口启动时知识摘要仍是旧a22版本，因baa1新投影尚未同步。本轮写回后将实际同步，检查项目总览与复制项目接续消费的知识内容。原固定用户数据目录和BrakeSync仓库未打开或写入。

**评分与真实边界。** 八维评分维持23/32，严格知识口径22/32，未达到28分集中查看门槛。同一执行者的隔离目录自测不提升独立协作分数。仍缺原用户profile实际使用、负责人DPI与全页面/弹窗验收、另一执行者不看旧聊天的独立接续、真实授权主体往返，以及跨任务质量、时间、成本对照。C4正式接受和正式发布授权均未记录。

**下一项。** 对当前提交执行完整候选验证，复核Desktop实际同步与知识接续；随后检查全量审计中的12个开发依赖漏洞及Electron Forge版本兼容，依据官方公告决定是否进行最小升级。保留生产依赖零漏洞事实，不将npm audit建议的主版本降级作为默认方案。
## 前序接续记录（d017af0 / d2b1eed，历史）

**独立远端复核（2026-12-21）。** 当前已回读 [d017af0](https://github.com/ch3758134-prog/Project-AI-Sys/commit/d017af052a856a118b3ed9f73ad351ccb8d089b8)；[知识CI 50901654079](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50901654079/job/157123559190) 完整检出124/124、0失败，69项活动证据中46项本仓库固定对象可读、23项外部引用未由该测试读取，runtime 跳过。此前 [bb5477f 知识CI 50901102098](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50901102098/job/157121644761) 因未共享 d2b1eed 对象失败（123/124），本次复验关闭该失败。最近完整 Windows 运行验证仍为 [1dbfa72 CI 50891609104](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50891609104/job/157089141672)：438/438、0失败/跳过，构建、实际 Desktop Git 工作流、审计与归档成功，knowledge 跳过。两提交间仅四个资料/Skill路径变化，不等于 d017af0 自身运行过 Windows。下方本机报告是前序执行者所报，尚无独立本机原始证据，不等于已共享候选。

**主线并发更新及合并。** 初次 fetch 时 main 为 924d2b03488e0e9f51bd113ecb42d1b9294d5e45，本机候选 ea11a630927f6547e51940b473a01f8ca4c9bb83 完整构建及438/438测试通过。写回前远端推进到1dbfa72，新增同一 notice 返回值的显式 string 类型收窄。已正常合并远端 main，并保留其完整断言。合并后的确切候选 `d2b1eed8d8267aee132a1ad9d327175ffed5a2fc` 已重新通过完整 Windows 验证。没有 reset、clean、重新克隆、升级依赖或业务数据修改。

**Windows 完整验证。** 对确切合并候选 `d2b1eed8d8267aee132a1ad9d327175ffed5a2fc` 执行 `npm run verify:candidate -- d2b1eed8d8267aee132a1ad9d327175ffed5a2fc`。Windows x64、Node 24.14.1，环境检查、npm 版本、构建前置检查、完整构建及全部测试均通过；438/438，0失败、0跳过。复用已有依赖，未安装或升级。锁文件 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整日志、summary 和实际锁副本保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\d2b1eed-20261221`。验证器结果通过，sourceVerified=true、passed=true。

**Desktop 自身使用检查。** 以 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-restored-AFwMSf"` 启动已构建的 `d2b1eed` 候选。窗口标题中的数据目录与预期相符，现有 Project-AI-Sys 项目及104条管理修订正常出现，工程关联可见。界面内触发项目同步后同步操作正常结束；当时共享认识投影仍是尚未回写本机验证结果的旧版本，故本轮不把该次操作称为已刷新到最新摘要。UI没有实际触发固定祖先比较失败分支，因此明确错误文案由完整回归验证，不能称已在该数据副本界面复现。原始 profile 未使用，BrakeSync 与其他业务仓库未写入。

**前置失败及修正记录。** 首次完整验证在 `desktop/tests/github-read.test.ts:113` 因 TypeScript 未能将可选 notice 收窄而失败，438项测试本身通过。仅补测试中的显式存在分支，没有修改业务源码；`npm run typecheck`、该文件13项专项与随后完整验证均通过。两轮的实际日志和summary分别保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\f90975c-20261221` 与 `D:\08_DevCache\Project-AI-Sys Local Evidence\ea11a63-20261221` 证据目录。

**评分与边界。** 评分仍为23/32（严格22/32），未到28分门槛。同一执行者的隔离 UI 自测不提升独立接续、真实身份协作或用户体验分。原用户资料目录未打开或修改，BrakeSync 等其他仓库未写入。本轮没有验证原用户 profile、不同真实授权主体往返、跨任务质量/成本对照、其他 PDF 类型、所有页面/弹窗或实际DPI；这些边界继续保留，不把本机隔离验证写成正式接受。

**下一步。** 远端知识原件缺失失败已复验关闭。若本机合并候选后续实际共享，再核对精确提交与本机原日志；当前不将其列为已验证共享候选。优先取得独立消费者专业生产质量与成本对照；真实原用户使用及独立授权主体往返仍按原标准取证。评分仍为23/32（严格22/32），未到28分。

**W12 缓存容量提示与备份恢复实测。** 在既有隔离 profile `D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800` 实际打开“项目数据”，UI 显示14.2 MB、69个资料文件，其中项目管理记录993.4 KB/9文件、历史正文168.6 KB/21文件、历史原件13.0 MB/39文件。Desktop 说明固定版本原件和文档缓存随阅读增长、当前不自动清理，并提醒备份会包含缓存。应用生成 `D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-backup-czP2f0`，再恢复到新副本 `D:\08_DevCache\Project-AI-Sys Local Evidence\PAIS-restored-AFwMSf`。清单69个文件、14,843,043字节，逐项与恢复副本核对，文件长度及 SHA-256 均69/69匹配。当时使用候选762e233冷启动恢复副本，Project-AI-Sys既有项目、104条管理历史、研发工作、工程路径和本地 `main` `762e2330` 均可见。保存的项目摘要来自旧候选391aa47，UI提示来源版本已变化；BrakeSync缓存记录日期为2026/12/8并显示刷新失败，本轮未刷新或写入BrakeSync。原用户profile未打开或修改。损坏清单、目标无权限、磁盘不足、清理/归档及长历史容量仍未验证。

**W07 PDF 实际阅读。** 官方 [Infineon TriCore TC1.6.2 指令集手册](https://www.infineon.com/assets/row/public/documents/10/44/infineon-aurix-architecture-vol2-usermanual-en.pdf) 共482页，PDF SHA-256 `66F42CACF28DBB8F80FC2E1A2EBF20597574C027598C26A380159C473AD0853E`。通过 Desktop 文件选择器导入既有隔离资料副本，实际检查正文渲染、页50输入跳转、目录书签跳转、全文搜索 `advanced_overflow` 的命中与页21定位、单页/连续阅读和缩放。正常关闭并以相同隔离数据目录重启后，PDF 标签、正文及482页计数恢复。最新本机构建已使用同一隔离目录重新启动，项目管理历史104条及 Project-AI-Sys 项目可见，并保持运行。

**W10 实际窗口尺寸检查。** 使用 Windows 窗口 API 将真实 Electron 窗口分别设为1280×720、1440×900和1600×900，检查项目管理历史页及PDF阅读页。管理页的项目导航、104条历史提示、筛选器、记录列表与继续滚动区域可见；PDF 页码、阅读模式、目录、全文搜索等控制和正文可见。截图及 SHA-256 清单位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\desktop-pdf-20261221`。检查后恢复为最大化窗口。此次只覆盖这两个实际页面，不代表全部页面、弹窗和实际DPI完整走查。

**评分与边界。** 评分仍为23/32（严格22/32），未到28分门槛。同一执行者的隔离 UI 自测不提升独立接续、真实身份协作或用户体验分。原用户资料目录未打开或修改，BrakeSync 等其他仓库未写入。本轮没有验证原用户 profile、不同真实授权主体往返、跨任务质量/成本对照、其他 PDF 类型、所有页面/弹窗或实际DPI；这些边界继续保留，不把本机隔离验证写成正式接受。

**下一步。** 按项目合同从真实缺口继续工作；区分可由本机补齐的产品/测试证据与必须依赖负责人或另一真实授权主体的验收证据。继续提交并正常推送可回读的主线成果，评分只随符合原评价口径的新证据调整。
## 核实过的版本

- **当前 main Windows runtime** a22c559d926ee0f170ba652b965d21048bd5c95c。GitHub CI 50903549931 和本机完整验证均438/438、0失败/跳过，构建成功；远端实际 Desktop Git 工作流和隔离 Windows 归档成功。本机隔离恢复副本冷启动后，项目、104条管理修订和 a22 工程关联持久化。锁 SHA-256 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。本机原日志、summary 和锁位于 D:/08_DevCache/Project-AI-Sys Local Evidence/a22c559-20261221-133926。
- 历史源码基线 Desktop 0.15：5bd41e550fcb274f1d8cd8e478635b23b4377d35。Windows x64、Node 24.14.1、npm 11.12.1；完整构建及429/429项测试通过。在既有真实资料的隔离副本启动，实际打开本项目 project/INDEX.md。完整证据在 D:/08_DevCache/Project-AI-Sys Local Evidence/5bd41e5-20261221。未使用原用户 profile 或打包。
- R121 受测源码与后续仅更新资料的提交分开核对。回读确切版本，29 个关键文件的 Git 对象逐项匹配，管理、接续及会话路由专项 46/46。用户电脑尚未核对。
- 最新完整成功：[CI 50903549931](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50903549931) Windows runtime。a22c559d 本机与远端均438/438、0失败/跳过；实际 Desktop Git 工作流、依赖审计及隔离 Windows 归档通过，knowledge 跳过。远端 runtime 作业日志：[157130074883](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50903549931/job/157130074883)。此前1dbfa72保留为历史。
- 较早完整成功：GitHub Windows CI [精确 main 提交 765307c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/765307c74bfdf3a2c9fef1dfd6dfb4726dea4687) / [CI 50808587711](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711) / [运行作业 156800706987](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711/job/156800706987)。Windows 完整构建和429/429测试通过，0失败、0跳过，实际桌面 Git流程、依赖审计及隔离Windows发行归档检查通过。该提交的业务源码等于 5bd41e5，运行确认可补充本机隔离 UI 证据，但不构成正式接受。
- 较早远端 main 的自动化运行 [CI 50800508681](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50800508681) 已完成知识检查；该运行的 runtime 作业为 skipped，因此没有替代上面的最新完整 Windows CI。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
