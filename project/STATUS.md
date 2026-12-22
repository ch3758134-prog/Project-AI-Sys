# 当前研发状态

## 当前接续（2026-12-22 UTC）

**共享 main 与本机工作树。** SSH 与 git fetch 核实 GitHub main 为 [ce0d4f09433c5b9ca0e179df3077c9f3d29122fb](https://github.com/ch3758134-prog/Project-AI-Sys/commit/ce0d4f09433c5b9ca0e179df3077c9f3d29122fb)。本机在既有工作树安全合并，未重克隆、reset、clean、安装或升级依赖。依赖锁未变。

**本机完整候选验证。** 精确提交 93f552ede567f07fd1ba1d80850c7fae57716b78 在 Windows x64、Node v24.14.1 执行 npm run verify:candidate -- 93f552ede567f07fd1ba1d80850c7fae57716b78。环境、构建前置、完整 build 和全量测试全部通过，456/456通过、失败0、跳过0，sourceVerified=true。锁 SHA-256 为 9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。日志、summary 与锁副本在 D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-anchor-fixed-20261222。

**两项已定位的知识回归。** 精确候选 ccd861ef70f92f7905b0b8e25e72e083cf227f86 为455/456，workspace.test.ts:213发现状态锚点落后于投影首读CI，修正后93f552e完整456/456通过。后续候选a48ecbb86fa9b1f9e752f9bb327f47ede0ee459d又为455/456，workspace.test.ts:350发现knowledge首读顺序未与专业产出首两份固定原件对齐。已恢复原件优先顺序并保留当前main与CI引用，随后精确候选4fdb669完成完整构建与456/456测试。两次失败日志分别保存在main-ce0d-preanchor-failure-20261222-evidence和main-a48-knowledge-order-failure-20261222。

**远端 CI 与真实 Desktop 边界。** 最新 main ce0d4f0 的 [CI 51045891786](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51045891786) scope 与 knowledge 成功，runtime按文档范围跳过。最近完整 Windows runtime [CI 51032271101](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101) 对 ddc60d8 完成456/456、真实 Desktop Git 工作流及隔离 Windows 归档检查。production audit为0项，完整开发依赖树有12项high。本轮未目视检查最新窗口、刷新行为或重启持久化。

**知识投影与实时预检。** 本机实际 project-view 解析器通过。共享知识实时预检核对 main ce0d4f0 后返回132项活动引用、85项本仓固定原件检查、47项范围外引用、0项失败。§21专业资料固定源码SHA-256 89f1e0349ccb3743b64b35faec27d5297e10c2b82e854bd19957234f723eec3a 已核实与本机提取原件一致。

**§21跨环境复现边界。** 当前 WSL Ubuntu 为 Linux 6.18.33.2-microsoft-standard-WSL2、Python 3.14.4。原脚本立即非阻塞排空时读到0条并触发缺失数断言。单数据报与批量诊断显示本地 loopback 在短暂等待后可读。只改在本地诊断副本中每批及探针前等待10 ms，三轮都收到8/100，观察累计快照92、92、184、184，重复快照增量0。这个结果与原记录的 Linux 6.18.64、Python 3.13.5、9/100接收不同，不替代固定实验，也不代表 CAN、Windows CAN或目标MCU。完整命令输出在上述本地证据目录。

- **最新完整成功：[CI 51032271101](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101) Windows runtime。ddc60d8远端456/456通过，真实Desktop Git工作流及隔离归档成功，production audit 0，完整开发依赖树12项high。[runtime作业日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101/job/157559194375)。

**评分与后续。** 维持八维23/32，严格知识22/32，未到28分门槛。Linux socket同一执行者复现不作为独立接续或客户设备证据。真实缺口仍包括另一执行者盲接续、第二真实授权主体、负责人原profile与DPI操作、跨任务质量和成本对照。未宣布C4接受或正式发布。完整本轮记录见 [本地连续验证记录](verification/LOCAL_RECHECK_20261222.md)。
## 前序接续记录（2026-12-22）

**本轮接续及准确候选。** SSH认证及Git fetch核实共享main基线为`d2053c3d9ecdd4e2924f729f0d40e9b14b434635`。本地保留既有main历史并安全合并远端，无重置、清理或重克隆。候选`34659a7e3bc88a6fb7ec04e3c643d166fc504c1b`与该远端main树完全相同。随后记录了当前验证结果，提交`82988156605f68f568dc5cb58cec2034c34f8745`在Windows x64、Node v24.14.1下执行`npm run verify:candidate -- 82988156605f68f568dc5cb58cec2034c34f8745`，环境、依赖前置、完整构建及443/443项测试均通过，0失败、0跳过，`sourceVerified=true`。更新认识投影后`workspace`与`project-view`专项34/34通过。未安装或升级依赖。锁文件SHA-256为`9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整本机日志、summary和锁文件位于`D:\08_DevCache\Project-AI-Sys Local Evidence\main-8298815-20261222`。最新远端Windows真实Desktop Git工作流及归档CI仍固定在9e50afdd，不能将本机构建测试写成真实窗口刷新验收。

**共享知识预检。** 按仓库`knowledge-management` Skill运行只读预检，远端main`d2053c3`返回93项活动引用，其中61项本仓固定Git原件通过检查，32项其他来源不在本项范围，失败0项。输出保存在`D:\08_DevCache\Project-AI-Sys Local Evidence\main-34659a7-20261222\shared-knowledge-preflight-current-main-d205.log`。预检不替代外部来源核验、完整CI或Desktop实机验收。

**前序本机接管报告（以下三段，保留其原时点）。** SSH及Git fetch核实共享main基线为2a4219f2d6755f6b551e88dd45ee23831958423f。本地现有工作树安全合入该提交及其之前的536d88f验证器修复，最新完整验证候选为4570269955b7c9769b608a1aa6a45f40ffaf0cba，该次验证前工作树干净。未重置、清理、重克隆或升级依赖。SSH默认身份3105696055有读取权但无该仓库推送权；已核实ch3758134-prog连接器对本仓有push/admin权限，后续回写使用expected-SHA条件更新，不强推。

**本机完整候选验证。** 对精确候选4570269955b7c9769b608a1aa6a45f40ffaf0cba运行npm run verify:candidate -- 4570269955b7c9769b608a1aa6a45f40ffaf0cba。Windows x64、Node v24.14.1，环境检查、构建前置、完整build和443/443项全量测试均通过，0失败、0跳过，sourceVerified=true。完整日志、summary和实际锁副本位于D:\08_DevCache\Project-AI-Sys Local Evidence\main-4570269-20261222。依赖锁SHA-256仍为9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。验证器新增物理源码目录绑定保护；Windows候选夹具固定LF并断言克隆内容，避免继承用户全局autocrlf后产生假dirty结果。没有改桌面业务运行逻辑。

**前序共享证据预检与CI范围（历史时点）。** 当前main 2a4219f上的只读共享知识预检返回87项活动引用、57项固定本仓原件已检查、30项其他来源不在本项范围、失败0项。最后一次完整远端Windows runtime仍为CI 50943748266上的a060ca5，442/442、桌面Git工作流、依赖审计及隔离Windows归档通过；后续CI 50944971178只验证a4dff7a的knowledge。2a4219f带来的§15 DBC研究以及4570269候选尚无对应远端CI，本机预检不替代CI。

**历史完整成功：** [CI 50962029200](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50962029200) 对固定 9e50afdd606d3e0bef1acd6980b6c5b91b9dc6d5 完成Windows runtime：443/443、0失败、0跳过，完整构建、实际Desktop Git工作流、依赖审计与隔离Windows归档成功；knowledge按范围跳过。[实际作业日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50962029200/job/157326638881)。[CI 50954680135](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50954680135/job/157302442358) 对2a4219f完成knowledge 124/124（runtime跳过）。本轮独立回读两份原始日志，不把前序本机报告当本轮实测。

**前序独立专业消费与反例。** 固定9e50afdd的§16 C源码SHA-256 339e7c57d346ecb97ed8d02f1be2eecdeea3b401aee7aa1cadf19223e95dce06。GCC 14.2.0在Linux实际编译复跑，普通优化拒绝NaN且保持raw=99；fast-math接受NaN并返回raw=0，0.3输入分别为2/3码，结果与原研究一致。两个旧§15原件的Git blob均不同于9e50afdd的实际内容，旧路径正确仍可能遗漏新反例；本轮更新首读固定原件，并增加投影basis与首读专业blob一致性回归。该测试候选尚待CI。前序3dc6469远端全测443/443但桌面外部固定原件HTTP 403失败（[日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50954242418/job/157301040476)）；9e50afdd完整runtime复验成功，403确切根因未确定。无独立模型盲测、原用户环境或真实第二授权身份，八维不变。

**本轮候选回归及边界。** 在`34659a7`完整Windows候选中，新增的专业原件字节与认识basis一致性回归通过。共享main工作树与本机被测树哈希完全相同，精确候选全量测试为443/443。GitHub实际Electron窗口工作流在9e50afdd通过，当前main相较该runtime源码仅新增知识投影、测试与证据文档，没有桌面业务源码差异。此次没有重新操作实际窗口，也没有核验原用户profile、DPI、真实第二授权身份或另一执行者盲接续。八维仍为23/32，严格知识口径22/32。

**Desktop实际界面边界。** 既有35b候选在真实Electron窗口以隔离资料副本启动，197/197文件长度与SHA-256匹配，项目及3项研发工作可见；缓存认识仍是旧投影并显示来源变化。本轮验证了共享认识刷新与本地笔记持久化的项目回归，但没有再次完成当前候选窗口内的同步刷新实测，因此不声称UI刷新闭环通过。原用户profile及其他项目仓库未打开或写入。

**评分与正式接受。** 原八维自评仍为23/32，严格知识口径22/32，低于28分集中查看门槛。全量测试和同一执行者的自测不替代另一执行者盲接续、真实授权主体往返、负责人原profile/DPI与真实旅程、跨任务质量成本对照。M2、W01–W12和C4均未正式接受，未发布正式版本。

**下一项。** 在保护原profile的前提下继续定位当前候选的Desktop同步刷新实际界面路径，并把成功或失败接回W02/W06/W09/W10证据。随后继续按原C4矩阵处理可在本机完成的真实差距，外部独立身份和负责人环境证据保持明确未验，只有符合原评价标准的证据才能调整评分。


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
- **最新完整成功：[CI 51032271101](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101) Windows runtime。ddc60d8远端456/456测试通过，完整构建、真实Desktop Git工作流及隔离Windows归档检查成功，production audit 0、完整开发依赖树12项high，knowledge按范围跳过。runtime作业日志：[157559194375](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101/job/157559194375)。此前a22和1dbfa72保留为历史。
- 较早完整成功：GitHub Windows CI [精确 main 提交 765307c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/765307c74bfdf3a2c9fef1dfd6dfb4726dea4687) / [CI 50808587711](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711) / [运行作业 156800706987](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50808587711/job/156800706987)。Windows 完整构建和429/429测试通过，0失败、0跳过，实际桌面 Git流程、依赖审计及隔离Windows发行归档检查通过。该提交的业务源码等于 5bd41e5，运行确认可补充本机隔离 UI 证据，但不构成正式接受。
- 较早远端 main 的自动化运行 [CI 50800508681](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50800508681) 已完成知识检查；该运行的 runtime 作业为 skipped，因此没有替代上面的最新完整 Windows CI。
- 历史完整验证 [R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- [R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未构建桌面。[更早版本及证据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/project/STATUS.md) 可在固定历史中复核。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。R123 相关 Electron 启动依赖缺失已通过复用同版运行文件解决。新候选界面显示认识来源变化提示，保持对固定版本和未完全读取范围的保守说明。当前代码已在隔离 profile 内自检工程扫描，仍缺原用户环境和独立参与者的验证。
