# 2026-12-22 本地连续验证记录

## 最新 main、全量测试故障及认识修正

- SSH/fetch核实GitHub main为502fd238e64bae11772a13a867169671d2d6d2fc，tree 8d8bea33e08bb43f34d5f9975b70ddaa5947a526。精确CI [51095758659](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51095758659) build、462/462测试、真实Desktop Git工作流、audit、Windows archive均成功。
- 本机安全合并后的7417ba40a5aa1a3df63a23dc635a4a7416cfc052完整build成功，首轮全测461/462。错误在tests/workspace.test.ts:365，self-embedded-firmware-stmin固定b7e1的路径blob为8552e531，但PROJECT_VIEW当前basis 502fd同一路径blob为c479091。日志明确 professional first-read original differs from recognition basis。
- 修复只更新自身项目知识投影：保留旧固定来源，加入502fd方法和研究两个确切来源，作为professional first-read与knowledge首读。无源码或实际业务仓库改动。最新投影解析5 topics、341 sources、1 action、4 outputs。专项project-view/workspace测试35/35通过。
- shared-knowledge对502fd预检158项活动引用、97项本仓固定原件、61项范围外、0失败。锁文件SHA-256仍为9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。
- 首轮失败原始verification.log、summary.json和package-lock.json已完整复制校验到外部本机证据目录main-7417-firstread-stale-failure-20261222。修正后的精确候选完整build与全测尚待重跑。
- 只读npm审计：生产0项，全依赖12个high影响项，同一plist公告从Forge打包链传播。当前上游依赖范围和plist 5 ESM导出形态不兼容，未运行audit fix或依赖升级。官方公告、Forge release与固定包清单已登记在PROJECT_VIEW。
- 隔离profile旧副本94文件、11,546,473字节逐项一致，旧PID 2380使用副本。其404错误未标项目ID，最新提交已增加上下文与缓存保持。新候选尚未本机重启、查看UI正文或验证持久化，未碰原profile。
- 评分保持23/32，严格知识22/32。独立执行者、第二真实授权主体、负责人原profile/DPI和跨任务质量成本证据仍缺。

## 历史候选记录



- 仓库为 `ch3758134-prog/Project-AI-Sys`，工作分支为既有本地 `main`。SSH 与 fetch 确认共享 main 为 `ce0d4f09433c5b9ca0e179df3077c9f3d29122fb`。本地保留原工作树并安全合并，未重克隆、reset、clean、安装或升级依赖。
- 精确本机候选 `93f552ede567f07fd1ba1d80850c7fae57716b78` 执行 `npm run verify:candidate -- 93f552ede567f07fd1ba1d80850c7fae57716b78`。Windows x64、Node v24.14.1，环境及构建前置通过，完整 build 通过，456/456 自动测试通过，失败0、跳过0，`sourceVerified=true`。
- 锁文件 SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。日志、summary 与锁副本保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-final-105204-20261222`。
- 随后候选 `a48ecbb86fa9b1f9e752f9bb327f47ede0ee459d` 构建通过但测试455/456。`desktop/tests/workspace.test.ts:350` 要求 knowledge evidence 前两项与专业产出首两项一致。我曾把 main/CI引用排在这两份固定专业原件之前，触发该合同。已把固定方法与研究原件移回前两位，再保留 ce0d4f0 与 CI 引用。失败日志、summary和锁在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-a48-knowledge-order-failure-20261222`。后续完整验证记录在本报告末尾。
- 先前候选 `ccd861ef70f92f7905b0b8e25e72e083cf227f86` 曾 455/456。`desktop/tests/workspace.test.ts:213` 把状态索引中的 50903549931 与投影首读的 51032271101 比较，发现状态锚点过期。已把 `project/STATUS.md` 的唯一当前成功锚点对齐至真实 456/456 runtime，随后精确候选 `93f552e` 全量通过。失败原始日志、summary 与锁副本保存在 `D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-preanchor-failure-20261222-evidence`。

## 共享知识与远端 CI

- 项目投影实际解析器通过，记录 5 个 topics、315 个 sources、1 个 action、4 个 outputs。
- 实时共享知识预检在 GitHub main `ce0d4f09433c5b9ca0e179df3077c9f3d29122fb` 上通过，132 项活动引用、85 项本仓固定原件检查、47 项范围外引用、0 项失败。
- 该 main 的 CI `51045891786` 中 scope 和 knowledge 成功，runtime 按文档范围跳过。最近完整 Windows runtime 为 CI `51032271101`，ddc60d8 的 456/456、真实 Desktop Git 工作流及隔离 Windows 归档均通过。它报告 production audit 0 项、完整开发依赖树 12 项 high。

## §21 UDP 队列研究的当前主机边界

- 从固定 §21 原件提取的 Python 脚本 SHA-256 与记录一致，为 `89f1e0349ccb3743b64b35faec27d5297e10c2b82e854bd19957234f723eec3a`。
- 当前本机 WSL Ubuntu 环境为 Linux `6.18.33.2-microsoft-standard-WSL2` 与 Python `3.14.4`。按原脚本立即排空时，非阻塞接收读到 0 条，首个断言 `0 < missing < 100` 失败。单数据报 loopback 和后续批量诊断都证明数据在短暂等待后可读，故此次结果不能与原文记录的 Linux 6.18.64、Python 3.13.5 及立即排空实验直接等同。
- 仅用于诊断的副本在每批后等待 10 ms，再运行三轮。每批收到 8/100，序号对照显示缺 92。后续快照为 92、92，再到 184、184，观察到累计快照的重复值增量为0。该副本不是固定原件，也不改变原实验结论。脚本及完整输出另存于上述本地证据目录。
- 对齐首读原件顺序后的精确候选 4fdb669de630a6da868f80846c60c19b66c9a8da 再次执行完整候选验证，完整构建和456/456测试通过，sourceVerified=true。日志、summary、锁及 §21 实验材料保存在 D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-final-4fdb-20261222。
- 这个差异说明该实验的严格数量断言具有内核与交付时序边界。它不能证明 SocketCAN、Windows CAN 驱动、目标 MCU 或产品波形行为。

## 验收边界

- 评分保持 23/32，严格知识口径 22/32。同一执行者的验证和 Linux socket 复现实验不补足另一执行者盲接续、第二真实授权主体、负责人原 profile 与 DPI 操作、跨任务质量和成本对照。
- 本轮没有目视检查最新 Electron 窗口，也没有声明桌面刷新或重启持久化实测通过。未宣布 C4 接受或正式发布。

## 后续共享写回与最终候选

- GitHub main 经 compare-and-swap 更新到 04ccf7797179909de5b7a0578455c7b380e8b9fe。最终树为 362c92d2134f4fb4b4d25746b53536c8911e9dfc，与本机候选 105204cd8d3803ad6a4946bbfba99ca37b44bdb3 的树完全相同。
- 本机候选 105204 在 Windows x64、Node v24.14.1通过环境检查、完整 build 及456/456全量测试。锁 SHA-256仍为9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。最终日志、summary、lock与§21复现实验材料在 D:\08_DevCache\Project-AI-Sys Local Evidence\main-ce0d-final-105204-20261222。
- 远端 CI 51054792568 scope与knowledge成功，runtime按文档变更范围跳过。最近完整 Windows runtime仍为51032271101。
- 本地未目视检查最新 Electron 窗口，未验证负责人原profile、DPI或重启持久化。评分保持23/32，严格知识22/32。

## main 6d153 §22/§23 WSL 交叉复核

- SSH/fetch核对当时GitHub `main` 为`6d153534bfe5bf97c3978597f3c56be481ab31ee`。远端CI `51057441481` scope与knowledge成功，runtime按资料范围跳过。main在一次共享知识预检过程中从`efa4e32`推进到`6d15353`，该次预检按合同失败、不计通过。之后fetch最新main并稳定复跑，142项活动引用、92项固定本仓原件、50项范围外、0失败。
- 精确提取§22与§23脚本后，字节SHA-256分别为`0a7a25df3cad60d70e18d7e670fa44d90bb009700f458f8bbb044335c42d63b2`和`04df5ebf2df24e9e91347166a5c2136cceb570a9ad2f26c441eee398a0fc7bce`，与固定研究记录吻合。
- 固定§22 Python脚本在WSL Linux`6.18.33.2-microsoft-standard-WSL2`、Python`3.14.4`运行时通过第一轮受门控EAGAIN反例，随后首批以`inconclusive first batch`失败。只加诊断输出并跳过不确定轮次的本地副本观察到批内cmsg递增。例如第一轮34/100收到、缺66，snapshot序列含`None,12,27,54`，尾部两个probe均报告66；第二批观察到78递增至112，最终探针112。第三轮41/100收到、缺59，snapshot递增到55，最终探针59。原谓词要求所有已收到包cmsg等于批前`prev`，过严地把递增快照判为不确定。
- 单独诊断副本把批内条件修为非空快照须处于`prev`至`prev+missing`且按接收顺序不下降，其他ID、范围、两个最终探针及缺探针未知合同不变。副本SHA-256`13516c7c02a124f16cb49d9d61f184f94682a39ed9fe5cd7cef7384d3d3d85ca`。三轮结果为`(59,59,59)/(35,94,94)`、`(68,68,68)/(53,121,121)`、`(38,38,38)/(38,76,76)`，依次表示缺失数、第一探针快照、第二探针快照。重复探针增量均0，缺探针仍为unknown。调度造成丢包数量变化，不可做产品常量。
- 固定§23 C原件在相同WSL环境用GCC`14.2.0`、`-Wall -Wextra -Werror -O2 -fsanitize=undefined`编译执行，算术、阈值和u32边界断言通过，无sanitizer诊断。`CAN_ISOTP` socket创建成功但未绑定、未发送。与另一Linux环境返回errno97不同，只证明本WSL允许socket创建，不代表存在CAN接口或实机传输。
- 全部原脚本、诊断副本、实际命令输出在`D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-cross-env-20261222`。这不是独立执行者、真实第二授权主体或硬件测试，不提升23/32（严格知识22/32）的评分。
- 这轮还发生了两项本地文档整合风险并已纠正：远端在预检期间推进，按合同重取最新HEAD；knowledge首读维持远端§23固定专业原件顺序。没有将任何失败隐藏或计作通过。

## 精确候选 eed7452 的 Windows 完整验证与真实启动

- 精确候选`eed7452e9e12d86b701d020dc30e988f6bb5c8af`，Windows x64、Node v24.14.1，执行`npm run verify:candidate -- eed7452e9e12d86b701d020dc30e988f6bb5c8af`。环境、npm、构建前置、完整build、完整测试均PASS，456/456通过，0失败、0跳过，`sourceVerified=true`。锁SHA-256仍为`9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。`verification.log`、`summary.json`和锁副本位于`D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-final-eed7452-20261222`。
- 原始数据`D:\08_DevCache\Project-AI-Sys Desktop UserData`保持未写入。测试副本逐文件核验94个文件、共11,546,473字节、全部SHA-256一致；副本位置为证据目录下`profile-existing-userdata-clone`及`profile-npm-launch-copy`。
- 不设置覆盖变量时`npm run launch`因本检出`desktop/node_modules/electron/dist/electron.exe`缺失而尝试下载，实际日志报`TypeError: fetch failed`，随后`Electron failed to install correctly`。没有执行npm install、删除依赖或改配置。
- 现有另一工程目录`D:\08_DevCache\Project-AI-Sys Desktop\node_modules\electron\dist\electron.exe`实际`--version`为`v45.6.1`，与本候选electron npm包45.6.1相同。仅对测试进程设置`ELECTRON_OVERRIDE_DIST_PATH`指向该已存在目录后，`npm run launch -- "--pais-data-dir=<profile-npm-launch-copy绝对路径>"`退出正常，窗口主进程PID 33200仍在运行，MainWindowTitle含隔离profile路径。
- 启动stderr记录`pais:snapshot` GitHub HTTP 404，异常发生在branch HEAD读取。clone登记两项目为BrakeSync与Project-AI-Sys，日志未含项目ID，故不把404归因到某个项目或授权原因。启动日志为`desktop-launch.stdout.log`、`desktop-launch.stderr.log`、`desktop-launch-cached-electron.stdout.log`、`desktop-launch-cached-electron.stderr.log`、`npm-launch-cached-electron.stdout.log`、`npm-launch-cached-electron.stderr.log`。没有执行GitHub数据写入、没有修改本地项目配置，原有其他Electron进程保持运行。
- 窗口标题及数据目录核验通过；未做截图、页面文本/项目内容目视检查，也未验证用户原profile、DPI、同步/刷新闭环或重启持久化。

## 精确候选 8edae25 的最终 Windows 复验与启动归因

- 在精确候选`8edae25aa8502a6d7f03d52fd9a329fec5b10f98`再次执行`npm run verify:candidate -- 8edae25aa8502a6d7f03d52fd9a329fec5b10f98`。Windows x64、Node v24.14.1，环境检查、build prerequisites、完整build、全部测试通过；456/456，失败0、跳过0，`sourceVerified=true`。锁SHA-256仍为`9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。本轮`verification.log`、`summary.json`和锁副本在`D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-final-8edae25-20261222`。
- 先按普通`npm run launch`启动，当前Electron包缺少运行文件后试图下载，返回`TypeError: fetch failed`及`Electron failed to install correctly`。未装包、改锁或源码。随后在新隔离profile `profile-final-8edae25`上，仅向启动子进程设置`ELECTRON_OVERRIDE_DIST_PATH`指向已有45.6.1缓存，再通过`npm run launch -- "--pais-data-dir=<绝对路径>"`启动。主进程PID 32864仍存活，标题为`Project-AI-Sys · D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-final-8edae25-20261222\profile-final-8edae25`；stdout实际打印同一userData目录。之前旧软件PID 26248及原数据目录未关闭或写入。
- 新副本取自`D:\08_DevCache\Project-AI-Sys Desktop UserData`，复制检查为94个文件、11,546,473字节、逐文件SHA-256一致。副本的`workspace/projects.json`保留BrakeSync（`ch3758134-prog/sync_Brake`、`management`）与Project-AI-Sys（`ch3758134-prog/Project-AI-Sys`、`main`）项目。未把副本覆盖回原profile。
- 启动stderr仍记录`pais:snapshot`于`head`阶段收到GitHub HTTP 404。日志没有项目ID。当前shell未安装`gh`，SSH对`sync_Brake`返回`ERROR: Repository not found.`，对Project-AI-Sys `main`返回6d153534；因此BrakeSync无凭据访问是最符合证据的解释，尚非IPC日志的直接项目归因。无凭据、无正确共享权限时不修配置、不重试私有仓库、更不伪造同步成功。
- 只核对了主窗口句柄、标题和userData路径，没有截图或读取renderer正文；未检查实际项目页、同步刷新、保存/重开、DPI及负责人原profile。当前隔离窗口保持运行。原八维仍23/32、严格知识22/32，不宣布C4接受或正式发布。

## dffd88c 回归、c5f612a 修复与本机合并候选

- SSH `git ls-remote` 与 `git fetch origin main` 核实当前共享 main 为`c5f612abce550eccbeddec684ff279e86d9df386`。本地`cfed28a3dcce0a08b3d3a61f6f6af398ef196819`包含该提交。`git rev-parse origin/main:desktop`与`git rev-parse HEAD:desktop`均为`c134ddaea088371d2accfa59d0f19f24b6e7fb5f`，两边`desktop/package-lock.json`对象均为`af48e985b1b02fc5742dbcf66ea115dc59dcaa51`。
- 上游`dffd88cb089729e24fff00dc06d1cdd765027008`新增领域证据检索后，CI `51067587218`的runtime失败，432/433测试通过。Windows完整构建发现`desktop/tests/workspace.test.ts`中`hit`推导触发TS7022，并有重复`knowledge`声明触发TS2451。初期本机修复候选也复现TS7022。后续main提交`c5f612a`修复该测试类型并重命名冲突变量。合并冲突处理保留了上游已验证的测试源码，没有放宽测试断言。
- 复核GitHub [CI 51069486066](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066)。scope与runtime成功，knowledge因变更范围跳过。runtime完整build与456/456通过，失败0。其生产audit为0项，完整依赖audit为12项high，证据包分别为[runtime evidence](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066/artifacts/17551592064)与[Windows archive](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066/artifacts/17550753450)。
- 本机在候选`cfed28a3dcce0a08b3d3a61f6f6af398ef196819`运行`npm run verify:candidate -- cfed28a3dcce0a08b3d3a61f6f6af398ef196819`。Windows x64、Node v24.14.1下环境与build prerequisites通过，完整build通过，完整测试456/456通过，失败0、跳过0，`sourceVerified=true`。锁SHA-256仍为`9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整`verification.log`、`summary.json`、`package-lock.json`在`D:\08_DevCache\Project-AI-Sys Local Evidence\main-c5f-local-cfed28a-20261222`。
- Electron包`45.6.1`缺少本检出目录下的`electron.exe`，默认`npm run launch`实际下载失败。设置当前启动进程`ELECTRON_OVERRIDE_DIST_PATH`使用现存同版本Electron缓存后，PID 30552保持运行，窗口标题与日志均指向profile `D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-final-8edae25-20261222\profile-final-8edae25`。该profile复制自固定原用户目录，复制时94个文件、11,546,473字节逐文件SHA-256一致。
- 启动stderr仍记录`pais:snapshot`读取branch HEAD收到GitHub HTTP 404。profile列出BrakeSync私有仓库与Project-AI-Sys公开仓库，但日志无项目ID，不能确认具体触发项目。没有读取窗口页面正文或做项目资料、刷新、重启验证。上一轮Computer Use收到用户物理Escape停止信号，故本轮没有再调用该桌面自动化工具。原用户数据目录未作为应用数据目录打开，也没有被写入。
- 将`PROJECT_VIEW.json`当前认识改到c5f612a与cfed28a精确树，登记GitHub main和CI证据。调用生产`parseProjectView`后为5个topics、327个sources、1个action、4个outputs。`project-view.test.ts`与`workspace.test.ts`新鲜运行35/35通过。自身项目实时检查打印144项活动引用、93项本仓固定原件、51项范围外引用、0项历史不可用；无失败。
- 对仅含文档与认识投影更新的当前工作树，在`desktop`重新执行`npm run build`和`npm test`。build退出0，456/456测试通过，失败0、取消0、跳过0。Vite保留既有大chunk提示，超500 kB chunk包括renderer `index`约4.59 MB及`script-outline`约3.60 MB；此提示不阻断构建，但本机尚未测启动时间。日志为`D:\08_DevCache\Project-AI-Sys Local Evidence\main-c5f-local-cfed28a-20261222\post-doc-full-validation.log`。
- 这组CI、候选和启动证据足以表明精确Desktop源码树可构建、测试并创建窗口进程，但不满足C4真实窗口内容、原profile/DPI、独立接续、第二授权主体或跨任务质量成本要求。原八维保持23/32，严格知识22/32。
