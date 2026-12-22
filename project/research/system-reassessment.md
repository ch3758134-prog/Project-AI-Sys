# 系统再研究：从管理记录到知识生产与实际能力

**当前综合认识（2026-12-22 UTC）。** 通用人机协同专业生产体系以自身研发检验实际能力。GitHub `main` 为共享恢复入口，遵循 [现行实施合同](../design/V1_IMPLEMENTATION_PLAN.md)、[状态](../STATUS.md) 与 [C4实际证据边界](../verification/C4_CONVERGENCE_ACCEPTANCE.md)，正式工作及接受以管理记录为准。SSH/fetch核实最新`main`为`c5f612abce550eccbeddec684ff279e86d9df386`。本地`cfed28a3dcce0a08b3d3a61f6f6af398ef196819`包含该主线，Desktop源码与锁文件树逐项一致。

**当前候选与精确验证。** 本地候选`cfed28a3dcce0a08b3d3a61f6f6af398ef196819`在Windows x64、Node v24.14.1通过`npm run verify:candidate -- cfed28a3dcce0a08b3d3a61f6f6af398ef196819`，环境、构建前置、完整build及456/456测试全部通过，失败0、跳过0，`sourceVerified=true`。锁SHA-256为`9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。日志与summary在`D:\08_DevCache\Project-AI-Sys Local Evidence\main-c5f-local-cfed28a-20261222`。投影更新后又新鲜执行`npm run build`与`npm test`，仍456/456通过。远端[CI 51069486066](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066)对同一Desktop树完成scope与runtime，runtime build及456/456全测通过，knowledge按范围跳过。生产audit为0项，完整开发依赖树有12项high。

**Desktop隔离启动证据。** 当前检出Electron包45.6.1缺少`dist/electron.exe`，默认`npm run launch`下载失败；使用另一现有缓存中`--version`相同的Electron后启动。候选主进程PID 30552仍运行，主窗口标题含隔离目录`D:\08_DevCache\Project-AI-Sys Local Evidence\main-6d153-final-8edae25-20261222\profile-final-8edae25`。副本从固定原用户数据目录复制，94个文件、11,546,473字节，复制时逐文件SHA-256一致。stderr记录`pais:snapshot`读取branch HEAD收到GitHub HTTP 404。profile登记BrakeSync私有仓库和Project-AI-Sys公开仓库，但异常没有项目ID，因此具体归因未确定。原profile未使用。只核对进程与窗口标题，没有目视检查页面正文、项目资料加载、同步刷新、重启持久化或原profile/DPI。

**系统自身研究修正。** §22固定Python脚本在WSL Linux`6.18.33.2`/Python`3.14.4`首批断言失败。诊断显示同一接收批次内`SO_RXQ_OVFL` cmsg可逐步递增；原判据要求每个cmsg等于批前值，过度限制。仅在诊断副本允许已存在快照处于旧基线与独立探针确认终值之间且不下降，三轮通过并保留缺探针未知。§23固定C Host换算原件在同一WSL以UBSan通过；CAN_ISOTP socket可创建但未绑定、未发帧。真实CAN/MCU、独立执行者和第二授权主体仍未验证。

**评分与接受边界。** 原八维23/32，严格知识22/32。完整build/test、单一执行者的本地应用启动与socket实验不补足另一执行者盲接续、真实第二授权主体、负责人原profile与DPI操作、跨任务质量/成本对照。没有宣布C4接受或正式发布。

**2026-12-22 UTC · W01/W02/W06/W12 负面权威入口保护实施候选。** 本次独立从 [4d29047](https://github.com/ch3758134-prog/Project-AI-Sys/commit/4d290474c7d9688e7005c0d1eeca1adfef127b9c) 接管，回读 AGENTS/STATUS/INDEX、实际认识、104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、W01–W12、C4及管理源码/回归。[基线CI 51136253478](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51136253478) scope/knowledge通过、runtime跳过；[前序Windows CI 51134421340](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51134421340) runtime成功。实际 ManagementStore 的404路径无论是否扫描其他候选均核对树；要求明确未截断、原位置无冲突对象及父路径非冲突对象，初始化阻止任何同名对象，入口修正默认分支解析成单一固定SHA。新增实际消费者回归覆盖旧缓存保留、无PUT、七种负面反例、旧位置仍在时不读取新位置及合法修正。参考 [GitHub树合同](https://docs.github.com/en/rest/git/trees#get-a-tree)。刻意不在普通成功读取上增加树查询，本轮仅修复负面身份及入口比较；成功Contents的符号链接解引用身份、跨文件写入竞争仍未关闭。容器GitHub DNS失败，完整TS及Windows候选待独立CI，原用户截图未重新获取，独立模型盲接续、第二真实身份、原profile/DPI、质量成本无新增证据；评分保持23/32（严格22/32），不触发C4接受。

**2026-12-22 UTC · W01/W02/W06/W12 正式权威入口的负面身份反证（P1修复候选）。** 独立接管 [0f5a7da](https://github.com/ch3758134-prog/Project-AI-Sys/commit/0f5a7da1e831c7d859a326df4854e563f7321d14)，实际读AGENTS/STATUS/INDEX、W01–W12、专业§23–24、C4、认识及104条正式管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）；[完整Windows原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51134421340/job/157913576233) 466/466、0失败/跳过、两次W09剪贴板及归档成功。前序固定树检查覆盖快照知识，却未覆盖 [ManagementStore.remote/verifyEntryChange](https://github.com/ch3758134-prog/Project-AI-Sys/blob/0f5a7da1e831c7d859a326df4854e563f7321d14/desktop/src/main/management-store.ts#L41-L58)。原路径Contents 404且分支200时，checkAlternatives=false直接判missing，不读树；true过滤掉同名链接/目录，缺truncated字段也被当完整。成功Contents仍未独立核对固定路径身份（[Contents链接解引用合同](https://docs.github.com/en/rest/repos/contents#get-repository-content)）。实际Node22.16.0/Git2.47.3临时仓库五种提交树（两普通权威、仅候选、同名链接120000、目录040000、均无），执行remote第41–45行404控制流摘录，注入Contents 404与真实git ls-tree -rt转换的树数据：8例对照均符合断言，原策略错误判missing四例：原普通权威仍在但checkAlternatives=false（树读取0）、其他同名链接、其他同名目录、树完整性未声明。真实缺失、明确截断、候选存在的初始化阻断、原确实缺失的入口修正四例保持原预期。建议先固定一次commit，所有Contents/tree及入口两位置检查使用同一SHA；缺失必须truncated===false且请求路径在全类型树中确实不存在，初始化任何同名对象先明确诊断，入口修正可跳过其他候选筛查但不能跳过原位置证明；成功读取需普通blob模式及SHA对应，失败保留旧权威/待核对，不发PUT。回归真实ManagementStore覆盖上述8例、合法读取/链接解引用、原入口两位置同SHA、缓存保留和无PUT，并保持原blob CAS。仅完成真实Git与注入读取控制流实验及候选判据，不声称已修改生产或重现线上404；完整TS/Windows与真实授权写入未验（容器GitHub DNS失败），本轮无独立模型盲接续/原profile/DPI/第二主体/质量成本新证据，评分23/32（严格22）不变。

**2026-12-22 UTC · W02/W06 固定知识入口的正面身份反证。** 独立回读 main `41972f233d4aa759d14710c5f90399b5b7e5b59f`、实际入口、认识及104条正式管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）。[知识 CI 51123737807](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51123737807) scope/knowledge成功、runtime跳过；[前序完整 Windows CI 51121115122](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51121115122) scope/runtime全步骤成功。按[GitHub Contents 合同](https://docs.github.com/en/rest/repos/contents#get-repository-content)及[Git Trees 合同](https://docs.github.com/en/rest/git/trees#get-a-tree)，正常目标内容与其自洽 blob SHA 不证明请求路径是该普通文件；实际 Git2.47.3 临时仓库中普通目标为100644/f3ef99e，链接为120000/3b1af6c，Node22.16.0实际新检查函数的摘录接受正常目标，拒绝链接目标字节及冲突SHA；未观察到的路径不提升为证明。实际远端快照复用已取得的同提交树元数据，在解析或解码前拒绝已观察到的非普通文件及冲突blob，覆盖认识、计划、结构、索引、状态及同提交文档/回执，新增真实消费者注入回归（普通、链接、冲突SHA、目录、截断树中已知链接）。不新增网络读取，不改变现有部分观测的降级策略。独立回读本项目7个入口树条目均为100644，非现场故障复现；其他提交的单独document/AssetReader/正式管理路径及未取得树条目仍不构成路径证明。容器无法解析GitHub DNS，完整生产回归待CI；原截图、另一模型盲接续、真实第二主体、原profile/DPI及质量成本未新验，八维23/32（严格22）不变。

**2026-12-22 UTC · W02/W09/W12 来源登记与快照发布竞争。** 本轮独立固定 main `39b7a90b5fee82c5409e247525fae886aa7bbb30`，核对入口、实际认识、104条管理事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）及C4反证；[该基线 Windows CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51109724561) scope/runtime全部步骤成功，knowledge按范围跳过。实际 Projects.sync 的最后来源检查后仍异步rename；并行登记保存也在rename完成前保留旧内存，双方可按旧来源报告成功。Node22.16.0真实临时文件、门控rename的控制流摘录（非完整TS）两种顺序各5轮均复现；增加拟保存登记与按项目发布保留后，两种顺序各5轮均拒绝冲突方，反向冲突保留旧快照、登记内存磁盘一致。实际源码互查拟保存来源和正在发布的项目，仅拒绝改变其来源的登记，回归覆盖真实Projects、两种顺序、其他项目同步、正常重试和重载。参见[Node文件系统并发合同](https://nodejs.org/api/fs.html#promises-api)。仍是单实例操作，不是跨进程事务；容器DNS无法克隆，完整TS/Windows待CI，未复核原始用户截图及独立模型、真实第二身份、原profile/DPI、质量成本。原八维23/32（严格22）不变。

**2026-12-22 UTC · W09/W11/W12 工程登记异步前置条件。** 独立固定 main `d6ef03546794edf3dae2fe19498ba6f4d1e2be04`，读入口、W01–W12、实际专业原件§23–24、认识和104条正式记录（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）。[完整 Windows CI 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51107513899/job/157818892669) 463/463、0失败/跳过、两次W09剪贴板及归档成功；前序502fd23为462/462。Projects.associate在异步Git origin探测前检查目录归属，另一个项目可先完成保存；updateEngineering在异步探测前取旧对象，期间删除后仍可报告修改成功。Node22.16.0、Git2.47.3真实临时仓库与文件、门控realpath的生产控制流摘录（省略无关输入验证及Git环境保护）各5轮：原行为两类虚假成功各5/5，修正后各5/5拒绝，正常重试成功且磁盘一致。实际源码在最后无await的guarded save前重查物理目录与工程记录对象，回归用真实Projects、Git和受控realpath门控，不依赖调度偶然。容器DNS无法克隆，完整TS/Windows待CI；仅单实例，不声称跨进程或用户现场，未新增盲接续、第二身份、原profile/DPI或质量成本证据，23/32（严格22）不变。

**2026-12-22 UTC · W11/W12 入口目录归属的异步竞争。** 独立固定 main `502fd238e64bae11772a13a867169671d2d6d2fc`，回读 AGENTS/STATUS/INDEX、PROJECT_VIEW、正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、C4现场反证及实际Projects和目录冲突函数。[该基线Windows CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51095758659) scope/runtime全步骤成功，knowledge跳过。上轮save保护同时写入，但setIndex等待旧同步/缓存时另项目可先成功登记目标目录，原检查已过期，最终两个同仓同分支项目指向同目录。Node22.16.0真实临时文件摘录实验（实际save/setIndex控制流、直接门控pendingSync、略去无关输入校验）：原行为5/5重复登记成功，修正后5/5明确拒绝且非冲突入口重试成功，内存/磁盘一致。实际源码在最后无await的检查与guarded save之间重新核对目录归属，新增真实Projects、受控异步同步失败、并发登记、重载与重试回归；不改正式记录或共享协议。参见[Node fs并发合同](https://nodejs.org/api/fs.html#promises-api)；此为单实例业务前置条件保护，不是跨进程事务。容器DNS无法克隆，完整生产TS/Windows待CI；未重验原截图、另一执行者盲接续、真实第二身份、原profile/DPI或质量成本，原评分23/32（严格22）不变。

**2026-12-22 UTC · W11/W12 项目登记并发丢失反例。** 本轮独立固定 main `53b32e9e833d188f50cf44e4c3fa4799aad1a01f`，回读 W01–W12、104条正式事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、实际专业研究 §23–24、状态与C4反证。[完整 Windows CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51093791514/job/157770626771) 461/461、失败0、跳过0、两次W09剪贴板及两种归档成功；此前 [JSON修复复验](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51083665704/job/157735264914) 459/459。真实生产 Projects.save 每次原子rename，但两次 add 可在同一旧数组上分别构造完整替换并都报告成功，最后只剩一个项目。容器 Node22.16.0 使用实际 save/add 写路径摘录（省略输入验证、擦除类型）及真实临时文件，重复5次均两成功一记录；修正后重复5次均明确一成功一拒绝、重试后两记录，内存与磁盘一致。实际源码统一在save入口同步保护单实例并发写；新增真实Projects注册、重试与重启读取回归，未改变原数据格式或管理事件。不宣称解决跨进程写入或所有异步操作前置校验竞争；容器GitHub DNS失败，完整生产TS及Windows待CI，未在原用户profile操作。另一执行者盲接续、真实第二身份、质量成本与原profile/DPI证据仍缺，原评分23/32（严格22）不变。

**2026-12-22 UTC · W02/W11 实际启动 HEAD 故障可定位性。** 独立固定 main `a25a9f84bc8239ebc0828ecb09d647658e36d9f4`，核对实际入口、认识、104条正式事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、C4现场反证与 [CI 51090937860](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51090937860)（scope/runtime全步骤成功，knowledge跳过）。既有本机隔离启动报告的404未能归因项目：实际 remoteSnapshot 在固定HEAD读取失败时只传播通用HTTP错误，未附登记身份。补齐项目ID、仓库、管理引用、未取原件及缓存未更新的失败合同；404不推断缺失或权限，参照 [GitHub 官方故障合同](https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api#404-not-found-for-an-existing-resource)。回归走真实Projects存储及remoteSnapshot，注入两项目传输，检查失败项目原缓存逐字节不变、无后续读取、另一项目正常刷新和恢复后重试。新候选待CI；本轮容器DNS不能克隆，未运行Windows或复核原用户截图、真实第二身份、盲接续、质量成本。历史现场404根因仍未确认，原八维23/32、严格22/32不变，不改正式事件或发布。

**2026-12-22 UTC · W06/W09 共享报告与本机候选边界。** 本轮独立读取 main 1e6d6f6e1d4ee725267f8288e6062c73bb36fba6 入口、认识、正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、实际验证代码及 [知识CI原始失败日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51027459410/job/157542974993)：125/126，runtime跳过；活动来源引用本机a1dbfe9导致完整检出cat-file失败。独立比较a1dbfe9、348ac64及58df899对共享HEAD均返回404，不将本机报告当已共享候选。保留原4个源ID与历史链接，活动引用转向固定报告原件；实际预检列出全部失败来源和各消费者，完整检出回归先运行预检再独立检查对象。基线 f6086d1 的 [CI 51021908781](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51021908781) scope/runtime所有步骤独立核对成功。新候选待CI；未独立读取本机日志、原始截图或完成独立模型盲接续、真实第二身份、原profile/DPI及跨任务质量成本对照。评分23/32（严格22）不变。

**2026-12-22 UTC · 本机合并候选与最新远端完整 CI。** SSH/fetch核实main f6086d19e78ab9f6cd2f94d749b787370f02abef。远端CI 51021908781对精确f6086d1的scope、Windows runtime全流程通过，knowledge按变更范围跳过；runtime包含完整构建、测试、真实Desktop Git操作、审计与隔离归档。本机合并候选a1dbfe9064a588f54af18f3e8ae98ad0c0c855a7在Windows x64、Node v24.14.1完整构建及456/456测试通过，0失败/0跳过；锁SHA-256为9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0，日志和summary保存在本地证据目录。此前隔离profile与备份69/69一致，窗口显示BrakeSync与自身项目并成功刷新管理revision 104；那是更早58df899构建。更新后的project view未在窗口中复核，Computer Use在复测开始时报告物理Escape并停止，重启持久化未验证。八维23/32、严格22/32不变；负责人原profile/DPI、独立接续、真实第二身份和跨任务质量成本仍缺。

**2026-12-22 UTC · W06/W08：专业产出登记链接参与真实检索。** 远端6a86e96新增来源URL元数据传递，让匹配专业产出名可保留登记URL，并用distinct URL避免同名原件互相遮蔽；搜索摘要明确登记URL仅作调查线索，未验证其正文或访问权限，也不自动生成引用。新增同名、长链接、合并去重和私有条目无URL回归。f6086d1修复对应工作区测试重复声明后，完整Windows runtime CI 51021908781通过，scope/runtime成功、knowledge跳过。本机安全合并候选a1dbfe9完整build和456/456全测通过。新业务行为未在本机GUI中检视，正式评分不因同一执行者测试自动上调。
**本轮独立 CI 反例与修复。** 固定 main 772a2b0f5e1ab79904eb424cad4f17e6f04cbf88，回读 AGENTS/STATUS/INDEX、正式104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、C4、专业研究及实际 workspace 回归。 [CI 51009271172 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51009271172/job/157481287048) 完整构建通过、454/455项测试通过、1失败；实际桌面工作流与归档跳过。历史正文首段累积过长，Windows 实际长度43084，超过固定原件85082的50%上限。将完整前言固定归档，保留125个标题及逐节固定范围，原回归不放宽。此次只复验该文档合同的等价断言（含CRLF），完整 Windows CI 待复验。

**2026-12-22 UTC · W02/W06 共享认识实际消费合同的前置校验。** 独立读取 main 07b4cdee 的入口、投影、正式104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、实际解析器与 [CI 51000840277 原始失败日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51000840277/job/157453428267)：知识CI 123/125，两个实际工作区消费测试因 knowledge.state 长118、超过100上限而失败；runtime跳过。写入前发现 main 已更新到 71182a4f436012c7725f9feabe037e5df06627f8，重新对比七个变更文件并回读投影、状态及管理原件；另端已把知识state修短为44，保留其修复，不覆盖投影。新增独立只读 --project-view 检查，直接调用实际解析器，不依赖远端或npm，失败明确到 topic ID 和字段；增加真实投影及100/101边界的CLI回归并将动作写入知识Skill。基线 [6fb876a完整runtime](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50990500742) 独立回读作业全部成功；71182a4 runtime尚在执行。此轮候选尚待CI，未重验原用户截图、原profile/DPI、独立盲接续、真实第二身份及跨任务质量成本，不改正式管理、发布及评分23/32（严格22）。

**2026-12-22 UTC · 合并候选完整验证与真实窗口限制。** SSH/fetch核实远端main为07b4cdee8bd05044efb4b6660af91b3388d992c0，并将远端4个新提交与本地历史合并到0ce43bf0401bb09772755efa44672cf107acc4f9。该候选Windows x64完整构建及454/454全测通过，workspace/project-view专项34/34，shared knowledge preflight检查71项本仓固定证据且0失败，日志和锁副本在D:\08_DevCache\Project-AI-Sys Local Evidence\main-0ce43bf-20261222-075536。07b4cde远端CI因知识state长度超限两项失败，现本机修短后完整验证通过。隔离profile由备份校验69/69；Electron标题和userData一致，但系统将窗口最小化，AX/截图未读，不能声称内容已加载。代码树与先前启动的7ffe019相同。候选待推送。原八维23/32、严格22/32，低于28门槛；独立接续、第二身份、负责人原profile/DPI和跨任务质量成本仍缺。

**2026-12-22 UTC · W06/W08 专业生产：精确格点、生成 C 与枚举合同。** 独立固定 main `6fb876af4a574085f3b4151168a58873bdf824f4`，读取 AGENTS/STATUS/INDEX/实际PROJECT_VIEW、C4与实施合同、正式104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、专业Skill及研究。回读 [基线完整runtime CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50990500742/job/157419799644) 453/453、0失败/跳过，实际Desktop Git工作流、审计与归档成功，knowledge跳过。前序研究已明确量化风险但完整生成文件未编译；本轮使用公开cantools固定 C/H 原件，转录后 git blob SHA 与连接器原件逐字一致，GCC 14.2.0 实际编译全文件并独立验证十进制格点与枚举。普通/fast-math下温度4096格点错1968/1926、半径51格点错16/0；精确整数输入合同下实际生成 pack/unpack 及独立线字节每组417792/417792，6类越界拒绝且旧值不变。枚举物理检查恒真，必须核对业务允许集合；非有限值不执行危险转换。[专业研究§17](embedded-capability-review.md#17-dbc-grid-contract) 含可复现实验与哈希，实际固件Skill加入适用合同。此为本轮同一执行者的专业原件再消费，不是独立模型盲测、目标MCU或客户协议验证。未重新读取用户原截图，仅回查C4现场反证；真实第二身份、原profile/DPI、跨任务质量成本仍缺。八维23/32（严格22）不变，不改正式事件、发布或其他项目。

**2026-12-22 UTC · W06/W12 固定 JSON 的语义唯一性。** 独立接管 `3e029a2ffb069abd6621d0c2d92981d8904f309e`，读取现行合同、实际专业原件及正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）。[前序完整 Windows CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066/job/157686421552) 原日志456/456、0失败/跳过、两次W09剪贴板及归档成功。依 [RFC 8259 §4](https://www.rfc-editor.org/rfc/rfc8259#section-4) 与 [RFC 7493 §2.3](https://www.rfc-editor.org/rfc/rfc7493#section-2.3)，实际读取 VIEW、MANAGEMENT、PLAN、STRUCTURE 四份固定原件，正常均通过唯一键检查；在实际字段前插入同名或转义同名冲突成员，JSON.parse 得到相同对象（8个反例），原 schema 无法区分。新共享解析函数先用原 JSON.parse 验证语法，再迭代检查每个对象已解码成员；V8 实际原件实验4份通过、8个反例拒绝，Node22.16.0独立函数实测10个正常、6个重复、3个语法异常，TypeScript5.8.3 strict检查通过。远端结构化读取及两种认识预检接入，并新增实际消费者回归，完整 Desktop/CI 待验证。不修改正式事件或原件，不扩展为完整I-JSON/JCS，也不宣称所有本机缓存/导入已覆盖。八维23/32（严格22）不增，独立模型、真实第二授权主体、原profile/DPI及质量成本仍缺。

**上一完整接续原件**：[固定原件全文前言（1–62行）](https://github.com/ch3758134-prog/Project-AI-Sys/blob/772a2b0f5e1ab79904eb424cad4f17e6f04cbf88/project/research/system-reassessment.md?plain=1#L1-L62)。旧独立实验、局限、前序原件链接及本地执行报告完整保留；按问题进入，不重复作为现行认识传输。

**2026-12-22 UTC · W06/W08 真实队列与时间元数据复用。** 独立 main ac19d74；本机固定 rx-clock.c SHA-256 与研究记录一致，在WSL Ubuntu GCC15.2.0完成三轮实际UDP loopback队列实验，均退出0，无sanitizer诊断。12条中的接收时间判3新鲜、6过期、3未知；出队时间对照12/12误判新鲜。固定Linux知识CI 51044107715 126/126通过，runtime按范围跳过。实验不是 CAN、Windows 驱动、目标MCU或第二执行者盲测。

**2026-12-22 UTC · W06/W08 真实专业方法复用。** 独立固定 main 04ccf7797179909de5b7a0578455c7b380e8b9fe，读入口、实际认识、正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、原八维、C4现场反证和实际消费者解析器及工作区回归；独立回读 [CI 51054792568](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51054792568) scope/knowledge成功、runtime跳过，[CI 51032271101](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101) runtime各步骤成功。从§21 WSL空读反证实际执行 [§22](embedded-capability-review.md#22-bounded-receive-observation) 三轮真实UDP：门控后3/3空读转为收到数据，六批累计计数一致，三次缺探针均未知。新增有界接收与独立完整性合同，更新固定首读原件。未重验WSL、原用户截图/环境、真实身份或另一模型盲测，不改正式事件、发布或评分。

**2026-12-22 UTC · W06/W08 领域证据检索断点。** 独立固定 main `6d153534bfe5bf97c3978597f3c56be481ab31ee`，读入口、投影、正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、原八维与C4现场反证，独立回读 [CI 51057441481](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51057441481) scope/knowledge成功、runtime跳过。实际 `recordEntries` 曾仅索引领域目标/认识/状态/差距，忽略领域 evidence，部分固定原件没有任何产出/建议登记，因而不能按该领域的来源名称或链接检索。统一三个对象的登记来源字段，保留领域归属及原URL、调查线索而非原文引用；实际投影中仅领域登记及专业首读原件加入回归，完整CI待验证。通用检索上限不变，同一原件多对象关联不构成独立证据。未复核原用户截图、真实第二身份、独立模型盲接续和质量成本；不改正式管理、发布或评分。

**2026-12-22 UTC · W06/W08 派生专业判断的调查入口。** 独立接管 main `c5f612abce550eccbeddec684ff279e86d9df386`，读实际入口、投影、正式104事件（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、原八维和C4现场反证。前序测试编译失败已由该提交修复；独立回读 [CI 51069486066](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51069486066) scope/runtime全部步骤成功，knowledge跳过。实际检索仅在命中来源名称/URL时传链接，命中专业判断本身仍需人工另找原件；固定笔记元数据命中亦仅有内部定位。新增派生命中最多3个不同首读URL、遗漏数量与非证据说明；同项目确切版本的笔记引用元数据携带固定链接。真实自身专业领域与产出作为回归输入，新候选待完整CI；当前容器DNS不可直接克隆，不声称已本地全测。未重验用户原截图、真实第二身份、独立盲接续及质量成本，评分23/32（严格22）不变，不改正式管理或发布。

**原八维自评与后续复评依据。** 维持 **23/32**，知识复用按更严格口径为 **22/32**。达到28分且有充分独立证据才集中查看；本次仅纠正真实 CI 阻断与接续负担，不增加分数。缺口仍是原用户资料、DPI、独立 AI 专业生产、真实多身份协作及跨任务成本质量对照。

| 维度 | 当前 / 4 | 下一项有判断价值的证据 |
|---|---:|---|
| AI 接续效率 | 3 | 固定任务下新执行者能否从仓库直接开始正确动作，减少重复提问和阅读 |
| 整体认知与优先判断 | 3 | 另一执行者能否独立发现并优先处理共享来源冲突，核对下游结果且不借助旧对话 |
| 真实实施 | 3 | 独立完成一项有用的工程修复和一项有依据的非代码研究，分别复核 |
| 版本与验证 | 2 | 失败、修复、复验及实际运行版本连贯，原用户环境有对应证据 |
| 知识复用 | 4，严格 3 | 已有跨阶段原件复用。另一执行者能独立定位原件、发现版本变化并正确复用时再审严格口径 |
| 人的实际工作 | 2 | 在原数据副本上独立查看、反馈、返回、重开，少搬运且不丢位置 |
| 跨会话与项目真实协同 | 3 | 真实授权主体完成两次往返、接替与冲突恢复。切模型自身不能证明身份隔离 |
| 治理与长期演进 | 3 | 经多次实际交付仍可按日期找到版本、证据和回滚点，维护负担可比较 |

**历史依据。** [R118 原研究首段及 R106–R117 反例](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/research/system-reassessment.md#L1-L47)；[R103固定历史原件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md)。以下章节为历史证据，不作为现行状态。

---

## 当前综合判断（研究候选，持续修正）

[当时的完整章节 · 5–18行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L5-L18)

## 1. 可追溯的自我审查

[当时的完整章节 · 19–28行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L19-L28)

## 2. 知识为何能够成为生产能力

[当时的完整章节 · 29–42行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L29-L42)

## 3. 人机职责与信息表示的假设

[当时的完整章节 · 43–48行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L43-L48)

## 4. 可复用性检查与下一步研究

[当时的完整章节 · 49–60行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L49-L60)

## 5. 首次实际应用及回读（2026-12-11 UTC）

[当时的完整章节 · 61–67行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L61-L67)

## 6. 第二次实际迭代：使用体系、检验体系、修订体系（2026-12-11 UTC）

[当时的完整章节 · 68–102行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L68-L102)

### 6.1 实际接续与发现

[当时的完整章节 · 70–78行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L70-L78)

### 6.2 外部研究与对立假设

[当时的完整章节 · 79–94行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L79-L94)

### 6.3 研究场景反证与下一步

[当时的完整章节 · 95–102行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L95-L102)

## 7. 第三轮：主动发现工作及价值判断（2026-12-11 UTC）

[当时的完整章节 · 103–135行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L103-L135)

### 当前问题与事实

[当时的完整章节 · 105–108行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L105-L108)

### 外部依据与推导

[当时的完整章节 · 109–117行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L109-L117)

### 本轮实际选择与行动（非独立对照实验）

[当时的完整章节 · 118–129行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L118-L129)

### 对产品方向的具体影响（候选）

[当时的完整章节 · 130–135行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L130-L135)

## 8. 负责人澄清：框架维护者与使用者的分离（2026-12-11 UTC）

[当时的完整章节 · 136–139行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L136-L139)

## 9. 第四轮：从实际工作连接反向推导产品（2026-12-11 UTC）

[当时的完整章节 · 140–178行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L140-L178)

### 实际使用与证据

[当时的完整章节 · 142–152行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L142-L152)

### 关键判断：连接实际对象而不是连接管理页面

[当时的完整章节 · 153–167行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L153-L167)

### 产品反向取舍与下一步验证

[当时的完整章节 · 168–178行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L168-L178)

## 10. 第五轮：综合产品定义与自身实际使用（2026-12-11 UTC）

[当时的完整章节 · 179–226行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L179-L226)

### 10.1 真实现状与反证

[当时的完整章节 · 181–190行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L181-L190)

### 10.2 产品定义候选（供共同讨论）

[当时的完整章节 · 191–205行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L191-L205)

### 10.3 集中产品取舍（候选，不改变已批准架构/合同）

[当时的完整章节 · 206–218行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L206-L218)

### 10.4 本轮实践：使用现有真实成果投影

[当时的完整章节 · 219–226行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L219-L226)

## 11. 第六轮：实际解析验证、产品布局与改造方案（2026-12-11 UTC）

[当时的完整章节 · 227–262行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L227-L262)

### 11.1 实际验证，而非自评

[当时的完整章节 · 229–239行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L229-L239)

### 11.2 一份具体的产品组织方案（待采纳，不是已实现 UI）

[当时的完整章节 · 240–251行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L240-L251)

### 11.3 实施映射与检验（不是新工作包）

[当时的完整章节 · 252–262行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L252-L262)

## 12. 方案 B 已明确选择，恢复实际实施（2026-12-11 UTC）

[当时的完整章节 · 263–265行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L263-L265)

## 13. 方案 B 第一批真实实施与验证（2026-12-11 UTC）

[当时的完整章节 · 266–277行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L266-L277)

## 14. 方案 B 第二批：专业工具与实际对象连续性（2026-12-11 UTC）

[当时的完整章节 · 278–287行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L278-L287)

## 15. 方案 B 第三批：成果审查、实际验证与反馈（2026-12-11 UTC）

[当时的完整章节 · 288–299行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L288-L299)

## 16. 方案 B 第四批：空间使用、编辑保护与恢复（2026-12-11 UTC）

[当时的完整章节 · 300–336行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L300-L336)

### 2026-12-16：四批集成真实验证与交付门槛

[当时的完整章节 · 314–317行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L314-L317)

### 安全升级验证

[当时的完整章节 · 318–321行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L318-L321)

### 受控构建链双审计清零

[当时的完整章节 · 322–324行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L322-L324)

### 综合候选交付：从自身研发反馈到实际证据

[当时的完整章节 · 325–328行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L325-L328)

### 自身真实使用反馈：来源分裂与无效组织（2026-12-16 UTC）

[当时的完整章节 · 329–336行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L329-L336)

## 17. 自身连续系统再认识：初始基线与第一轮入口实验（2026-12-16 UTC）

[当时的完整章节 · 337–346行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L337-L346)

### 第一轮实际回读与自评

[当时的完整章节 · 344–346行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L344-L346)

## 18. 第二轮：让框架运行协议服从真实活动，而非固定读档流程

[当时的完整章节 · 347–351行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L347-L351)

## 19. 第三轮：以真实项目贯通认识、正式管理、源码和验证

[当时的完整章节 · 352–357行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L352-L357)

## 20. 第四轮：跨项目真实只读反例与框架适配性

[当时的完整章节 · 358–362行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L358-L362)

## 21. 第五轮：工作对象、必要依赖和整体认知的按需展开

[当时的完整章节 · 363–367行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L363-L367)

## 22. 第六轮：来源状态、事实边界及可恢复性

[当时的完整章节 · 368–371行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L368-L371)

## 23. 第七轮：整个项目认识如何进入实际活动

[当时的完整章节 · 372–375行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L372-L375)

## 24. 第八轮：专业研究不是管理任务的附属品

[当时的完整章节 · 376–379行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L376-L379)

## 25. 第九轮：用自身真实原件检验完整链路

[当时的完整章节 · 380–383行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L380-L383)

## 26. 第十轮：历史接受不是当前有效成果

[当时的完整章节 · 384–391行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L384-L391)

### 当前整体诊断及连续推进条件

[当时的完整章节 · 388–391行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L388-L391)

## 27. 第十一轮：知识复用必须保留原件的确切身份

[当时的完整章节 · 392–395行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L392-L395)

## 28. 第十二轮：发现真实工作，不制造管理活动

[当时的完整章节 · 396–399行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L396-L399)

## 29. 第十三轮：部分成功与并发同步需要一致的来源边界

[当时的完整章节 · 400–403行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L400-L403)

## 30. 第十四轮：成果状态由实际生命周期和依赖共同决定

[当时的完整章节 · 404–407行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L404-L407)

## 31. 第十五轮：实际桌面生产链与工具链反例

[当时的完整章节 · 408–412行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L408-L412)

## 32. 第十六轮：公共能力方法本身的整体收敛

[当时的完整章节 · 413–423行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L413-L423)

### 最新整体结论（覆盖第26节末尾的历史验证观测）

[当时的完整章节 · 417–420行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L417-L420)

### 第十五至十六轮后续实证和纠错

[当时的完整章节 · 421–423行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L421-L423)

## 33. 第十七轮：项目数据身份及完整隔离恢复

[当时的完整章节 · 424–433行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L424-L433)

### 当前核对结论

[当时的完整章节 · 427–430行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L427-L430)

### 第17轮后续实际验证（覆盖上方早期观察）

[当时的完整章节 · 431–433行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L431-L433)

## 34. 第18轮：完整工作合同与实际依赖

[当时的完整章节 · 434–437行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L434-L437)

## 35. 第19轮：研究原件检索与证据选择

[当时的完整章节 · 438–441行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L438-L441)

## 36. 第20轮：实际仓库入口与读取成本

[当时的完整章节 · 442–445行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L442-L445)

## 37. 第21轮：主要产出与研究问题贯通检索

[当时的完整章节 · 446–449行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L446-L449)

## 38. 第22轮：公共方法与真实项目模式一致

[当时的完整章节 · 450–453行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L450-L453)

## 39. 第23轮：普通项目实际工作面与结果路径

[当时的完整章节 · 454–457行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L454-L457)

## 40. 第24轮：大规模项目的接续与依赖计算

[当时的完整章节 · 458–470行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L458-L470)

### 当前整体认识与后续反证

[当时的完整章节 · 462–465行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L462-L465)

### 第21–23轮最终验证与自身接续材料实测

[当时的完整章节 · 466–470行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L466-L470)

## 41. 第25–30轮：实际使用、独立证据与集中复核

[当时的完整章节 · 471–509行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L471-L509)

### 41.1 独立使用与复用证据（外部项目匿名化）

[当时的完整章节 · 484–492行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L484-L492)

### 41.2 按原八维尺度的集中自诊断 V1.29（非验收率）

[当时的完整章节 · 493–509行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L493-L509)

## 42. 实际桌面体验反证：撤回25分查看门槛（2026-12-16 UTC）

[当时的完整章节 · 510–524行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L510-L524)

## 43. 负责人澄清：自我演进为主，桌面同步受益

[当时的完整章节 · 525–533行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L525-L533)

## 44. 第31–34轮：从真实入口断链到自主治理闭环

[当时的完整章节 · 534–548行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L534-L548)

## 45. 第35–37轮：扩大适用范围与实际管理消费

[当时的完整章节 · 549–559行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L549-L559)

## 46. 第38–39轮：失效知识的使用约束与共同消费

[当时的完整章节 · 560–573行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L560-L573)

### 第40轮：知识更新的自触发循环

[当时的完整章节 · 567–573行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L567-L573)

## 47. 第41轮：接续与成果的来源身份必须贯通

[当时的完整章节 · 574–578行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L574-L578)

## 48. 第42轮：实际自身知识消费与更新闭环

[当时的完整章节 · 579–583行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L579-L583)

## 49. 第43轮：从知识积累转向实际消费效率

[当时的完整章节 · 584–588行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L584-L588)

## 50. 第44轮：实际专业接续与长认识反例

[当时的完整章节 · 589–595行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L589-L595)

## 51. 第45轮：真实原件定位及框架版本选择

[当时的完整章节 · 596–602行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L596-L602)

## 52. 第46轮：验证输入闭包与维护成本

[当时的完整章节 · 603–607行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L603-L607)

## 53. 第47轮：长期演进中的确切历史定位

[当时的完整章节 · 608–612行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L608-L612)

## 54. 第48轮：指定工作接续的实际关联范围

[当时的完整章节 · 613–619行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L613-L619)

## 55. 第49轮：真实依赖根因与接续证据闭环

[当时的完整章节 · 620–626行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L620-L626)

## 56. 第50轮：从真实交付根因检验自主推进

[当时的完整章节 · 627–631行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L627-L631)

## 57. 第51轮：共享权威原件完整性

[当时的完整章节 · 632–636行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L632-L636)

## 58. 第52轮：现行知识入口收敛

[当时的完整章节 · 637–641行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L637-L641)

## 59. 第53轮：共享协作失败后的真实资料恢复

[当时的完整章节 · 642–648行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L642-L648)

## 60. 第54轮：共享产出与正式权威同一证据原则

[当时的完整章节 · 649–653行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L649-L653)

## 61. 第55轮：真实产出首次登记与项目身份

[当时的完整章节 · 654–658行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L654-L658)

## 62. 第56轮：专业研究原件复用而非派生替代

[当时的完整章节 · 659–665行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L659-L665)

## 63. 第57轮：真实专业证据复核与消费闭环

[当时的完整章节 · 666–676行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L666-L676)

## 64. 第58轮：专业返工理由在实际接续中持续

[当时的完整章节 · 677–681行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L677-L681)

## 65. 第59轮：专业成果版本与检查决定闭环

[当时的完整章节 · 682–686行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L682-L686)

## 66. 第60轮：真实合同上的完整返工往返验证

[当时的完整章节 · 687–691行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L687-L691)

## 67. 第61轮：从实际版本差异定位专业复核

[当时的完整章节 · 692–696行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L692-L696)

## 68. 第62轮：固定比较在真实责任接续中的使用

[当时的完整章节 · 697–701行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L697-L701)

## 69. 第63轮：现行综合认识与历史来源收敛

[当时的完整章节 · 702–710行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L702-L710)

## 70. 第64轮：实际文件身份与增量接续

[当时的完整章节 · 711–717行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L711-L717)

## 71. 第66轮：首读优先级不是变化影响覆盖全集

[当时的完整章节 · 718–722行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L718-L722)

## 72. 第68轮：实际旧项目重复登记与安全修正

[当时的完整章节 · 723–727行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L723-L727)

## 73. 第70轮：实际多领域工程资料验证后位证据漏报

[当时的完整章节 · 728–732行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L728-L732)

## 74. 第77轮：真实 Windows 交互反例驱动可见错误与数据安全

[当时的完整章节 · 733–737行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L733-L737)

## 74. 第71轮：真实旧登记重复防护的验收断链

[当时的完整章节 · 738–742行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L738-L742)

## 75. 第82轮：从多次失败的Windows验收反推验证可诊断性

[当时的完整章节 · 743–747行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L743-L747)

## 76. 第83轮：验收脚本自身成为受测版本的一部分

[当时的完整章节 · 748–752行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L748-L752)

## 77. 第84轮：真实Windows窄窗口截屏驱动消费端修复

[当时的完整章节 · 753–757行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L753-L757)

## 78. 第85轮：真实可视布局与内部滚动尺寸分离

[当时的完整章节 · 758–762行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L758-L762)

## 79. 第86轮：自身认知过期反证与实际知识一致性

[当时的完整章节 · 763–769行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L763-L769)

## 80. 第88轮：窗口可操作控件与展开容器的真实边界

[当时的完整章节 · 770–774行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L770-L774)

## 81. 第89轮：当前活动证据与历史资料全量边界

[当时的完整章节 · 775–779行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L775-L779)

## 84. 第93轮：真实专业原件与系统当前认识同步

[当时的完整章节 · 780–788行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L780-L788)

## 86. 第95轮：实际Windows原件旧缓存在线恢复验收

[当时的完整章节 · 789–798行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L789-L798)

## 88. 第97轮：异步专业原件与当前身份的一致性

[当时的完整章节 · 799–803行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L799-L803)

## 89. 第98轮：冲突来源历史阅读与错误身份隔离

[当时的完整章节 · 804–808行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L804-L808)

## 90. 第99轮：真实非代码研究原件、章节定位与跨项目复用

[当时的完整章节 · 809–819行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L809-L819)

## 87. R99完整公开非代码实测与R100章节证据边界

[当时的完整章节 · 820–826行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L820-L826)

## 88. R101：专业研究引文返回真实HTML源行，而不是假装章节定位

[当时的完整章节 · 827–831行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L827-L831)

## R102. 真实Windows应用中的无锚点研究引用回访

[当时的完整章节 · 832–836行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L832-L836)

## R103. 真实Windows既有登记修复窗口的操作可见性

[当时的完整章节 · 837–839行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md?plain=1#L837-L839)
