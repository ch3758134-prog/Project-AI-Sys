**2026-12-21 · W04/W05 冷启动决定时序与未决边界。** 固定 main `b9e47c14da3d1a800f170d24da92c605a5c36215` 独立回读 AGENTS、STATUS、INDEX、PROJECT_VIEW、104条管理事件（ab7b616e96294264e82e061647ce4299ab9ca8dc）、C4及相关方法；当前真实管理3项已处理决定，最新 CI [50857907633](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50857907633) 知识通过、runtime skipped，前序 [50856290411](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50856290411) 完整 Windows 运行通过。实际 WorkspaceView.chatContext 通过 portableRecoveryText 使用 replay 的决定集合；集合按提案顺序，而接续取末10项，长期等待的早期提案在最近被处理时可能反被排除，AI漏掉最新有效约束。按原事件顺序派生处理身份与序号，接续按处理顺序优先呈现并保留事件ID；未决超过20项显式指向原件，历史快照不称当前未决。仅派生状态，无事件格式或授权变更；实际现行三项未触发截断，新增反例覆盖超过10项、同时间戳、拒绝决定、项目及指定工作、历史及未决截断，待独立CI。现行23/32（严格22）不加分；用户原截图/profile/DPI、另一模型独立生产、真实多身份及质量成本对照未取得；不改状态投影、正式管理或其他项目。

**2026-12-21 · W06/W08 已读原件近邻反证定位。** 从固定 main `0d8acbf750f0bc604c42d4310fd01e0618b9cbe2` 读取 AGENTS、STATUS、INDEX、PROJECT_VIEW、104 条正式事件（ab7b616e96294264e82e061647ce4299ab9ca8dc）及相关 Skill，独立回读 CI 50851500853（知识成功，runtime skipped）和 50844348719（完整 Windows runtime 成功）。实际 searchObserved 原来在首次命中后直接从摘录末尾继续搜索，导致相邻不同物理行或HTML章节即使有相反证据也只有首个引用定位，覆盖提示还可能认为完整。保留匹配本身的起止位置（[RegExp lastIndex](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/lastIndex)），同定位且已完整包含的重复项合并，不同定位单独保留，维持每原件3处输出并限制每原件64次候选检查，尚有命中即显式标记部分覆盖。实际 KnowledgeSearch 消费现有 limited 与各自引用位置，无须增设界面或数据格式。新增物理行、相邻 HTML 章节、同定位合并及密集命中限额回归，待独立CI。未复核用户原截图/profile/DPI、不同真实身份、另一模型独立专业生产及跨任务成本质量，现行23/32（严格22）不加分；不改正式管理、状态投影或其他项目。

**2026-12-21 · 远端 ELF 研究并入、Windows 全量验证及 Desktop 重启。** 在既有 `main` 工作树上通过 SSH 读取远端 `9cfe9d0339beeb7340b2ebca48e9aa6c80e22994`，审查其 GNU ld/objcopy 与 ELF 加载地址、运行地址和初始化 RAM 数据镜像研究，正常合并形成 `36ae8ccded43f10d733be515d18e0a1217d8b9e7`。不执行 reset、clean、重新安装或升级依赖。使用固定锁 SHA-256 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`，Windows x64、Node 24.14.1 的精确 `npm run verify:candidate -- 36ae8ccded43f10d733be515d18e0a1217d8b9e7` 环境检查、完整构建和测试通过，433/433，0失败、0跳过。完整日志、summary 与锁文件在 `D:\08_DevCache\Project-AI-Sys Local Evidence\36ae8cc-20261221`。

随后正常关闭前一 Desktop 实例，以同一既有隔离 profile `D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800` 执行 `npm run launch -- "--pais-data-dir=D:\08_DevCache\Project-AI-Sys C4 Isolated Runs\self-main-ee839db-20261221-041800"` 启动该本机受测候选。窗口标题显示隔离数据目录；实际导航保留 `Project-AI-Sys` 与 `BrakeSync` 项目，项目树、研究记录、固定旧版原件标签和远端 main `9cfe9d03` 索引标签存在，固定原件正文仍显示 Git 字节已核验。该次检查证明同一隔离数据在候选切换与重启后可加载，不覆盖原用户 profile，不改 BrakeSync 仓库。由于本轮是同一执行者，未发现能支持提高评分的新独立证据，23/32（严格22）不变。仍缺另一执行者的冷启动、用户原环境、不同真实授权主体往返及跨任务质量/成本对照；本地自测、隔离 UI 与 CI 均不代替这些事项，28分门槛未达到。

**2026-12-21 · Desktop 同步与双原件引用跨重启复核。** 在本机 `fa5984554d20a9c5cc11361def661f1784f68329` 上完整构建并通过432/432测试后，关闭并重开同一 Desktop 隔离资料副本。实际在应用中同步 Project-AI-Sys 到远端 main `9c141c6bd0d4fda94286aa79975481314d0be8ef`，读取新固定版本的 `project/INDEX.md`，UI 显示固定 Git 字节已核验。此前保存的一条隔离研究记录在搜索中仍展示两条分别锚定 `project/INDEX.md` 与 `project/STATUS.md` 的旧版引用结果，提交和资料快照更新后身份未混合。完整构建、测试、锁文件及启动日志位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\fa59845-20261221`。本轮没有修改业务源码、用户原 profile 或 BrakeSync 仓库。该系统自测由同一执行者完成，评分保持23/32（严格22）；原用户环境、独立执行者接续、跨身份工作往返及质量/成本对照尚未取得，28分门槛未达到。
**2026-12-21 · Desktop隔离资料与历史恢复只读复核。** 现有源码候选 5ca05e346da7a7be7e33314c88426894e54df1bc 在真实资料的隔离副本继续运行。实际窗口打开 project/INDEX.md，显示固定来源 SHA 674649355cbb05de08ca5ebe6bea1c1fd8da660a；该路径的6517字节缓存与本地 Git 对象相等。现有 system-reassessment.md 历史缓存来自 077773ced2fb93081f7b927c36e5313f55f59d72，49895字节与对应 Git blob相等。调用源码中的 RecordHistory.read 检查隔离 profile 中12个真实记录历史，结构和内容摘要12/12通过；11个Project-AI-Sys固定文件来源的正文与相应版本原始 Git blob 11/11完全相等，另1条为 Issue URL。没有发现当前可复现的历史版本串换或正文变化。该证据只覆盖现有隔离副本和本地已有Git对象，不等同原用户环境、真实离线网络条件或独立执行者验证。评分保持23/32（严格22）。

# 系统再研究：从管理记录到知识生产与实际能力

**2026-12-21 · W06/W08 多原件调查线索的完整性。** 从固定 main `9c141c6bd0d4fda94286aa79975481314d0be8ef` 回读 AGENTS、STATUS、INDEX、PROJECT_VIEW、104条管理事件（ab7b616e96294264e82e061647ce4299ab9ca8dc）、W01–W12 与 C4 约束。独立核对 [50833996636](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50833996636) 知识检查成功（runtime skipped），[50832293949](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50832293949) 完整 Windows runtime 成功。实际检索代码只保留命中原文，或者首个匹配字段；即使同一研究记录中另一固定版本的名称或位置也命中，仍被静默排除。合并检索的非摘录去重还忽略原件身份，令同名同位置的不同版本互相吞并。本轮保留不同原件的调查线索，与真实原文命中严格区分；同原件位置已有摘录时不重复展示元数据，合并检索保留不同版本，选取与结果界面显示来源版本并标明线索打开的是研究记录。回归覆盖同名三版本、原文与元数据混合、全元数据搜索、重复合并、限量计数以及实际 AI 上下文和保存引用。此次修改未改变格式、正式管理或状态投影，候选待独立CI；没有另一模型盲测、用户原profile/DPI、真实身份往返及成本质量对照。现行23/32（严格22）不新增评分。

**2026-12-21 · W06/W08 同一研究记录的多原件反证复用。** 本轮从固定 main `1f9190ea597d19e8aa82d0c8e7fcc26e20aa1b37` 读取入口、状态、索引、认识投影及104条管理事件（ab7b616e96294264e82e061647ce4299ab9ca8dc），独立回读 CI 50822264912（知识成功、runtime skipped）与 50820699617（完整Windows runtime成功）。现有 findEntries 在同一研究笔记的多个真实引用命中时只取第一条，后续支持、反对或另一版本的原件被静默排除；即使无截断提示，也无法从实际消费者选择其他命中。此次保留全部不同的匹配引用，沿用现有去重与数量上限，按命中数量报告覆盖；在检索结果与选取预览显示原件版本、名称和位置。补充同一历史研究笔记中相反原件、同路径不同版本、限量与重复的回归。未改变持久格式、正式管理、其他项目固定框架或发布；不替代专业史料核验。本轮源码回归待独立 CI；未取得用户原 profile/DPI、真实多身份、另一模型盲测和成本质量对照，维持现行23/32（严格22），不另加分。

**2026-12-21 · W06/W08 已保存研究的原文复用。** 独立从 main `5ca05e346da7a7be7e33314c88426894e54df1bc` 接管，核对 104 条正式事件（原件 ab7b616e96294264e82e061647ce4299ab9ca8dc）、现行23/32（严格22）自评，回读最新知识CI 50816381664（runtime skipped）与完整Windows CI 50809824307。实际消费者反例：搜索已保存研究笔记的“引用原文”时，结构化引用含固定版本和位置，但点击结果走笔记入口；只命中引用名称或位置时，复制上下文与搜索UI仍称为摘录原件，易将元数据当作证据。修正现有搜索打开路径，实际引用直接定位原件，缺失原件明确阻断而不静默替代；元数据只作为查找线索；已读正文的引用详情也从真实引用生成。以历史HTML笔记的固定版本、章节anchor、标题和位置命中分别补充回归。未改变原件、正式管理、数据格式、发布或其他项目。当前修订待独立CI，不声称Windows实际点击、另一模型专业产出、真实身份或用户原profile已验证；本轮不追加评分。局部复用改善不代表跨项目专业成果已完成。

**2026-12-21 · W02/W06/W12 原件缺失判断及知识来源冲突。** 从 SSH 读取的 main `765307c` 后续收到 `d4b9ddb` 与 `b0bad6b`。远端源码调查发现，项目认识、计划、结构和状态的 HTTP 404 若无同一固定提交的完整文件树佐证，可能掩盖仍存在但受权限限制的原件。实现复用单次固定树观察，仅在树完整且确实不含目标路径时确认缺失，覆盖树截断、未知完整性和树请求失败。远端完整 Windows CI `50809824307` 对 `d4b9ddb` 通过430/430，runtime 成功，实际Desktop Git、审计及归档检查通过。之后的 `b0bad6b` CI `50811040478` 只执行知识检查，runtime skipped。

本地还发现另一项来源冲突，同一仓库和SHA不保证记录键与正文路径对应。对该问题增加按登记键和项目索引约束的导入引用保护。两项修复保留在本地合并候选 `391aa477ed743df18ddde519fe08a79a6473e152`。Windows 精确候选构建通过，430/430测试通过，隔离Desktop实际加载项目知识索引。固定锁未变。日志、summary、锁文件及运行观察在 `D:\08_DevCache\Project-AI-Sys Local Evidence\391aa47-20261221`。现行评分23/32（严格22），本轮只把整体认知与优先判断从2/4升到3/4。该证据属同一执行者，尚无真实用户环境、独立AI接续和双授权主体往返，28分门槛未达到。
**2026-12-21 · 固定引用必须同时匹配记录身份与正文路径。** 在 main 代码 `38850db` 上完成上一轮完整验证后，复审登记消费边界。旧修复只核对来源仓库前缀、blob URL 形态和版本 SHA，仍允许 `owner/repo:document:docs/STATUS.md` 指向同一 SHA 下的 `docs/INDEX.md`，进而把 STATUS 正文标成 INDEX 固定原件。以实际 `recordEntries`、`findEntries`、`researchReferences` 合成精确反例，确认错误引用确实产生。新增 `importedPin`，使用已登记项目索引对 `:index`、`:status`、`:document:<path>`、`:readme:<branch>` 的确切文件路径和同版本 SHA 做约束；无法映射的键不生成来源引用，正文仍作为“原件待核对”的检索线索。两个真实消费者均传入索引基线。17 项知识搜索回归覆盖正确匹配与同仓错路径、错键型、缺索引、错仓、错 SHA、移动链接和缺字段。该做法把外部证据来源绑定到真实身份，而非只确认它来自同一仓库。

随后通过 SSH 获取远端 main `ebe9c4ac7f81aeef72b152960727c0040304b1f2`，审查其独立嵌入式研究变化，并普通合并形成候选 `5bd41e550fcb274f1d8cd8e478635b23b4377d35`。Windows x64、Node 24.14.1、npm 11.12.1 的精确 `npm run verify:candidate -- 5bd41e550fcb274f1d8cd8e478635b23b4377d35` 完整构建通过，429/429 测试通过，0 失败、0 跳过；依赖锁 SHA-256 保持 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整本机证据位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\5bd41e5-20261221`。

使用实际源码版 Desktop 并复用原资料隔离副本启动 `5bd41e5`。UI 窗口标题及 Electron 启动参数均显示隔离数据目录。项目知识索引 `project/INDEX.md` 实际加载，固定原件标记为“固定Git字节已核验”，管理记录和认识视图入口可见。自动测试核对错路径情况，UI 只读验证正常匹配路径，未改 profile 或仓库。日志只验证当前窗口的文档阅读，不覆盖真实用户目录、DPI、真实多身份往返或离线失效恢复。将“整体认知与优先判断”从2/4调整至3/4，总分23/32（严格22）。理由是本轮发现记录身份与固定路径冲突会错引正文，优先修复这一可信度阻断，再以17项专项回归、429/429全量测试、真实Desktop索引读取及远端CI运行类型核对下游。所有观察仍出自同一执行者，本轮没有增加独立接续、用户实际使用或跨身份证据。

**2026-12-21 · W06/W08 登记正文的来源身份。** 从固定 main `674649355cbb05de08ca5ebe6bea1c1fd8da660a` 重新读取接续、104 条正式事件、原八维评分及实际消费者。独立回读 CI 50797985088（知识检查通过，runtime 跳过）和 50789132623（完整 Windows runtime 含构建、测试、实际桌面、打包通过）。发现 `recordEntries` 只要远端知识项的固定链接解析失败或版本不匹配，就回落到本地事项更新时间，给同一份远端观察正文制造本地原件引用。来源登记不匹配、缺字段或移动链接应保留搜索线索而不生成新原件引用；真正的本地笔记及匹配的固定来源保持既有行为。新增回归覆盖实际搜索、选择、生成引用和 AI 接续，包括来源仓库、记录键、固定版本及字段缺失的反例。当前提交尚待 CI，不声称旧缓存正文已重新核验、用户实际 Windows 或真实多身份已验证；原八维仍为 22/32（严格21）。依据 [GitHub Contents API](https://docs.github.com/en/rest/repos/contents) 的固定 ref 与文件内容身份语义；未修改正式管理、状态投影或其他业务仓。

**2026-12-21 · 前一轮 65ecae3 合并、Windows 自检与 Desktop 工程搜索（历史候选，现由 5bd41e5 取代）。** 在已有 main 工作树中先对比 976255b 与更新后的 GitHub main 3365a，普通 merge 汇入 W06/W08 工程检索消费者修复及嵌入式能力研究，后者区分 elapsed tick 与 serial ordering，并限定为 host evidence，不宣称目标硬件已验证；形成候选 `65ecae32c5087b0fe0381090ce8cb10983431c40`。复用 Node 24.14.1、npm 11.12.1 和原依赖，受控环境检查及完整构建通过，428/428 项测试通过，0 失败、0 跳过，锁 SHA-256 仍为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。完整验证和运行观察位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\65ecae3-20261221`。

使用既有 Desktop 源码运行目录和现有 C4 隔离数据副本，窗口标题及启动参数均显示同一个隔离路径。Project-AI-Sys 实际加载 104 条管理记录、17 项工作和 5 个领域。在此隔离副本内通过 Desktop 关联现有源码工作树，测试查询 `engineeringScanIncomplete`，实际扫描 313 文件、47 目录、8 项命中；检索覆盖说明列出排除 3、非文本 15、不可读取 0，并明确标记覆盖不完整。研究上下文保留当前查询范围、既选片段可来自先前查询及“未命中不代表原件不存在”的限制。原用户 profile 未运行，源码工作树与其他项目仓库未写入，BrakeSync 未在本轮检查，未打包。此次验证是同一执行者在隔离 Windows 上的系统自测，不增加独立性评分，原八维继续 22/32（严格21）。


**2026-12-21 · W06/W08 研究消费者覆盖边界。** 该研究轮从固定 main `976255b2282a7963aad1c5a34bda8f65ca405b9b` 读取接续入口、104 条正式事件、原评分和源码，并核对独立 CI 50786129354 与 50784305385。当时本地执行者正在调查总览来源提示，因此该研究轮没有修改同一消费路径或状态文件。研究发现，工程检索逐个工程返回后会过早标记已扫描，通用 403 或离线错误可能未被文字正则识别，合并结果的 400 项展示上限也未传入复制上下文。修订在既有流程显式保留进行中/结束状态及结构化限制，任一请求失败均标记覆盖不完整，查询变化会清除旧扫描，研究上下文写入当前范围与显示截断。同期研究未改正式管理或评分，原八维为 22/32（严格21）；用户原件、另一执行者的非代码交付与真实跨身份往返仍待取得。

**2026-12-21 · 本地接续与 Desktop 实测。** 按当时仓库入口识别 `D:\08_DevCache\Project-AI-Sys Desktop` 为已有 Desktop 运行目录，源码工作树为 `C:\Users\ming\AppData\Local\Temp\Project-AI-Sys-Desktop-8c73b781-verification`。先前 main 在本地实施期间前进到 `9fd3798`、`38ba38f`，再以正常合并保留双方提交，没有 reset、clean 或覆盖忽略文件。R123 细化 GitHub 401/403/404/429/服务错误说明，并统一移除 Electron IPC 错误包装。候选 `9caafbd075a67fdbdd99fe4fe4e56f73235e9ffb` 在 Windows x64、Node 24.14.1 / npm 11.12.1 完成受控构建和 427/427 项测试，锁 SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`，证据目录为 `D:\08_DevCache\Project-AI-Sys Local Evidence\9caafbd-20261221`。

**2026-12-21 · R123、本机 main 与 Desktop 复核。** 现有干净 main 工作树在上述源码目录，接手时核实 SSH 只读 HEAD、HTTPS fetch 和 `origin/main` 均为 `976255b2282a7963aad1c5a34bda8f65ca405b9b`。R123 错误说明改进及 W09/W12 本地补丁路径复核均已包含。Windows x64、Node 24.14.1 / npm 11.12.1 受控构建完整通过，427/427 项通过，锁 SHA-256 同上。日志、summary、锁文件位于 `D:\08_DevCache\Project-AI-Sys Local Evidence\976255b-20261221`。

**实际界面与来源判断。** 同版 Electron 通过固定隔离数据目录从现有源码目录运行，窗口标题与进程参数一致，工作台显示 Project-AI-Sys、修订 104 和真实项目内容。同步到的认识与结构可用，读取错误为 0。旧知识入口 `docs/INDEX.md` 曾在 GitHub 返回 404，使用现有项目设置修正为 `project/INDEX.md` 后读取成功。Desktop 显示当前认识仍基于 `de7963376ee93e44ad08945bb1edc9087a450af1`，当时 main 相较它有 18 个变化路径，包含认识本身。界面标注来源待复核及与主题证据路径相交，现有证据不足以判定认识失效或完成验收。

**产品判断与边界。** Electron 45.6.1 依赖目录最初缺少运行文件；核对已安装同版 runtime 后，将 73 个运行文件及匹配的 `path.txt` 放入忽略的 `desktop/node_modules/electron`，没有修改源码或 package-lock。此后 `npm run verify:candidate` 完整构建并通过 427/427 测试，隔离目录中的 `npm run launch` 也实际成功，未打包。原用户目录没有用于运行，BrakeSync 仓库未被修改。原八维仍为 22/32（严格21），没有原用户环境、真实跨身份往返或另一执行者独立恢复的证据。

**独立恢复反例与当前接续。** 第一份 GitHub 干净检出读到 `ce5d024` 后发现状态文字仍把已推送写成待推送；修订后第二份干净检出读到 `976255b2282a7963aad1c5a34bda8f65ca405b9b`，又发现入口仍把第二次克隆写成待完成。此次正常合并已保留双方变化并验证 `65ecae3`，当前状态与研究资料记录了新候选及实测范围。SSH 可读取远端，但此前认证账号的 SSH 写权限被拒绝；提交前仍会再尝试普通 SSH 推送，失败后再核对 HTTPS 是否支持普通快进，不会强推。

**自评与仍缺证据。** 当前原八维23/32（严格22）。同一执行者的本机回读、同机 Desktop 和构建测试不增加独立性、用户实际工作或跨身份分数。仍缺用户原环境、独立 AI、真实身份往返、另一执行者独立恢复及跨任务质量/成本对照。只有逐项满足仓库评分证据后才更新分数，28 分前不安排集中验收。

---

**2026-12-21 · W09/W12 独立消费者反例：预览与实际补丁路径必须一致。** 从 [固定 main](https://github.com/ch3758134-prog/Project-AI-Sys/commit/9fd3798edde6d08edfe388632240f3dacc2b6794) 核对实际源码、W01–W12 实施合同、104 条管理事件（与 R118 的前 76 条逐项相同）及 [Windows 原始作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50778952210/job/156700260406)；该版本 420/420 通过、0 失败/跳过，含前轮忽略文件预览与应用保护。此次独立在 Linux Git 2.47.3 临时仓按现行 diff/apply 参数实测四类配置的原命令与修正命令（8 组）。预览对象为 src/main.c、src/gpio.h，根目录另有被忽略的同内容 main.c，普通 status 干净。diff.noprefix=true 时原 apply --check 与 apply 均返回 0，却修改了根目录的私有 main.c，新增根目录 gpio.h，原 src 未更新；diff.dstPrefix=custom/extra/ 时原命令也返回 0，但将 src/main.c 移至 extra/src/main.c，并在错误目录新增头文件。diff.srcPrefix 多级前缀时旧检查拒绝，mnemonicPrefix 对照正常。固定 --src-prefix=a/ --dst-prefix=b/，检查和应用均显式 -p1 后，四类配置均正常修改目标文件，原忽略文件与 index 不变，无额外路径。依据 [Git 固定版本 diff 选项](https://git-scm.com/docs/diff-options/2.54.0.html) 与 [apply 路径剥离语义](https://git-scm.com/docs/git-apply#Documentation/git-apply.txt--pltngt)。在实际候选应用函数修正补丁格式，并补充复用现有真实 Git 仓测试的四配置回归；不改变个人 Git 配置、不另建流程。命令级对照已执行；新增 TypeScript 测试及真实 Windows UI 待本提交 CI 和本地实测，不将前版 420/420 移作新版本证据。外部进程竞态、实际用户 profile、多模型和多身份仍未验证，保留原八维 22/32（严格21），正式管理和授权不变。

**2026-12-21 · W09/W12 候选预览与本地保护。** 从 [实际 main 原件](https://github.com/ch3758134-prog/Project-AI-Sys/commit/a7f42905274be753f902fc56e533bf4ef6b36e94) 独立接续，回读 104 条正式事件、R121 已成功的 Windows CI 50769452727，以及当前仅知识检查成功的 50774501642（runtime 跳过）。本轮源码审查发现旧候选预览只依据普通 dirty 状态，而同名忽略文件、特殊索引及进行中的 Git 操作要到实际应用才被发现，用户会先看到可应用的错误判断。共用非写入检查，预览显示实际阻塞原因，应用前再次核对，路径读取除 ENOENT 外不按不存在处理；文件/目录形态冲突保守交由人工处理。补充真实 Git 临时仓回归：预览后才出现的忽略文件不能被覆盖，原 HEAD、索引和未涉及内容保持；另外通过现有原生工程入口覆盖切换和快进的保护及无冲突对照。依据 [Git apply](https://git-scm.com/docs/git-apply) 与 [Git merge](https://git-scm.com/docs/git-merge) 的实际语义。普通预检仍不能消除外部进程并发写入窗口。候选尚待独立 CI，未验证用户实际 Windows profile/DPI、另一模型及真实多身份；不改变原 22/32（严格 21）评分、不改正式管理、授权或发布。后续本地继续用真实 W09 版本和证据链复验。


**2026-12-21 · R121 的实际反例**　负责人明确本地 Codex 承担长任务，可独立研究、开发、审查与留档。GitHub main 服务于共享和恢复，网页可完全退出。借本系统研发检验本系统。沿用方案 B 与[本地首轮步骤](../design/V1_CONVERGENCE_PLAN.md)。

直接重放 [R119 事件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/849e043670a22ae4f89d61fb4e686556b620e5d5/project/PROJECT_MANAGEMENT.json) 后发现，W09 要求允许本地研发，实际分配却仍限于验证，13 项进行中工作全部有同一冲突。此前只改了一处要求，未从接手人的视角检查分配。由现有管理程序追加修订和分配共 26 条，保留前 78 条事件。对照 17 项回放结果，除对应说明和执行边界外，工作、依赖、责任、条件、目标及决定不变。未启用滚动规划，未写入接受事件。经 Node 24 运行本仓管理及接续两组测试通过 38/38，另逐项检查真实接续文本。后续真实检验以本地同一项目改动、回写、再获取和复原为准，不能以一次程序重放加分。

**回读与桌面复验。** [R121 受测提交](https://github.com/ch3758134-prog/Project-AI-Sys/commit/de7963376ee93e44ad08945bb1edc9087a450af1) 推送后，从 GitHub 在空目录读取 29 个关键文件，逐个比对实际 Git 对象。使用未改的三组测试通过 46/46，13 项进行中和 4 项未分配的接续材料均保留各自条件。[Windows 执行日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50769452727/job/156668378120) 和[实际验证入口](https://github.com/ch3758134-prog/Project-AI-Sys/blob/de7963376ee93e44ad08945bb1edc9087a450af1/.github/verification/smoke.mjs) 覆盖源码及打包版，打开 W09 核对分配，点击“复制给任意 AI”后仍停留在原工作，读取剪贴板核实工作 ID、分配、受测 SHA 且未见 session ID 标签。已绑定真实外部账号的 UI、个人电脑及独立模型长期接替仍未验证。保留原分数。

**本机对齐试验。** 本次在隔离 Linux 临时 Git 仓库用本项目修订前后的管理原件演练。两边相同直接继续，只有远端领先时快进，本地领先保留未推送提交。已修改文件、未跟踪草稿与分叉三类现场均保留。再从临时远端克隆，得到与快进副本一致的 104 条记录。此项验证操作顺序，不代表用户电脑已拉取、桌面自动执行同步或真实跨账号恢复。

**为什么这样选。** 以本仓实际接续为例，R118 的 [状态与结果](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 和 [当时的领域认识](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/PROJECT_VIEW.json) 对 R117 是否通过的描述不同。已有检查对验证领域与桌面产出取引用并集，能查出证据完全缺失，仍可能放过分栏文字冲突。R116 环境决定已存在，W09 合同和更早项目定义仍写固定场所。[接续生成逻辑](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/desktop/src/shared/recovery-text.ts) 先写旧定义，后列已处理决定。只保存了对话入口仍会把旧限制交给下一个执行者。R119 已更正投影，按原协议追加 W09 文字修订和原分配恢复，保留最初 76 条原始事件、PAIS-MGR 责任和原验收条件。项目初始定义作为历史依据，与后续明确决定合读。这次原分配恢复带回了旧限制。R121 纠正该错误，单独的只验证委派仍按原范围。

| 路径 | 更换模型时实际能带走什么 | 本期处理 |
|---|---|---|
| 只依赖旧聊天或会话 ID | 取决于客户端、账号和本机存储，无法单凭 ID 独立还原工作 | 作为可选快捷入口 |
| 按厂商另建插件和台账 | 还要维护本地状态与 GitHub 对应关系。仅拿到仓库时可能无法恢复任务 | 不增加前置依赖。只有真实阻塞反复出现且收益可测时再评估 |
| 原仓库工作、固定原件、可选的本地桌面 | 能明确指向目标、来源、版本、证据与下一步。未同步修改仍需在本机辨认 | 采用此路径。先消除三处使用者看到的矛盾，再比较独立任务的质量和代价 |

**客户端差异。** [Codex 的项目说明发现](https://developers.openai.com/codex/guides/agents-md) 有目录层级和容量限制。[DeepSeek CLI](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/cli/README.md) 的工作目录、profile 与应用参数需要以安装版本为准。[DeepSeek ACP](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/acp/acp/README.md) 能恢复特定工作区的持久会话，恢复时不回放旧更新。两者都可以从仓库显式读取原件。未实测本机配置、API 花费和模型效果。执行路径应先确认能否正确找到当前合同、目标和依据，不能从某个客户端的默认发现机制推断其他工具能力。

**可比较的起点。** [R118 Windows 日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/job/156514163620) 的 PAIS_SELF_RECOVERY_METRICS 记录完整 26,418 字符、简版 7,567、指定 W01 为 5,664，测量的是脚本取得的上下文。字符量不能换算成实际 Token 或订阅额度。单测含旧链接和本地会话持久化。真实应用的 Git 工作流与这些单测不能代替另一模型独立接管。[当时的桌面路由](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/desktop/src/renderer/WorkspaceView.tsx) 会把本机会话 ID 拼入部分复制内容。[R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) 已将工作复制和会话恢复分开。提交前检查发现主线变化，保留该实现并在它上面处理未分配工作被占位角色过滤、私有工作区资料混入、旧约束排序和实际分配冲突。普通复制不拼接本机代次、交接备注和会话 ID。实际工作内容仍须使用者在发送前复核。本轮已核对隔离 Windows 的实际剪贴板，个人电脑旧登记和本地开发路径待核。

**原八维自评与后续复评依据。** 更新为 **23/32**，知识复用按更严格口径为 **22/32**。本次新增的认知与优先判断证据及边界见本文当前首段。达到 28 分才安排集中查看。每轮更新本节的变化、反证和未测项，旧版通过 Git 保留。表中给出需要观察的行为，不预支分数。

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

**R120 源码候选记录（基于 R119）。** 实际回读 W09 现行合同及 78 条管理事件，发现普通工作接续调用 `sessionPrompt` 将本地会话 ID 与私有交接摘要传给通用剪贴板；工作详情未分配时没有通用入口。此次把通用复制和打开原会话分开，通用复制不附会话引用、代次或私有交接摘要；显式本地恢复只在本机提示会话 ID。未分配工作也可复制原件和合同，不据此授予实施权限。其他显式研究/提交/验证接续入口保留，统一不再自动附本机会话 ID。新增真实调用共享函数的回归覆盖未绑定、网页、本地、显式打开和剪贴板失败。尚待本候选 CI、实际 Windows 剪贴板及 W09 操作验证；不宣称另一模型独立接管或实际用户数据验证。原八维评分不变，管理记录不改。下一步核对候选 CI 与工作详情中的现行决定、证据和恢复链。

**历史依据。** [R118 原研究首段及 R106–R117 反例](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/research/system-reassessment.md#L1-L47) 保留完整版本。当前工作优先读上文和状态页，再按需展开历史。

**历史全文与锚点保护**：下列全部原章节标题均按原顺序保留，因此历史深链接仍能落到同名标题；各标题后的固定Git链接可打开**当时完整正文的确切原文件行范围**。原全文在 [R103固定历史原件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md)，这不是删除历史或让旧判断变成现行权威；原始正文、判断、失败与研究来源不改。不要每次接续再加载全部历史章回。

---

## 当前综合判断（研究候选，持续修正）

[当时的完整章节 · 5–18行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L5-L18)

## 1. 可追溯的自我审查

[当时的完整章节 · 19–28行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L19-L28)

## 2. 知识为何能够成为生产能力

[当时的完整章节 · 29–42行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L29-L42)

## 3. 人机职责与信息表示的假设

[当时的完整章节 · 43–48行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L43-L48)

## 4. 可复用性检查与下一步研究

[当时的完整章节 · 49–60行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L49-L60)

## 5. 首次实际应用及回读（2026-12-11 UTC）

[当时的完整章节 · 61–67行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L61-L67)

## 6. 第二次实际迭代：使用体系、检验体系、修订体系（2026-12-11 UTC）

[当时的完整章节 · 68–102行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L68-L102)

### 6.1 实际接续与发现

[当时的完整章节 · 70–78行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L70-L78)

### 6.2 外部研究与对立假设

[当时的完整章节 · 79–94行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L79-L94)

### 6.3 研究场景反证与下一步

[当时的完整章节 · 95–102行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L95-L102)

## 7. 第三轮：主动发现工作及价值判断（2026-12-11 UTC）

[当时的完整章节 · 103–135行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L103-L135)

### 当前问题与事实

[当时的完整章节 · 105–108行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L105-L108)

### 外部依据与推导

[当时的完整章节 · 109–117行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L109-L117)

### 本轮实际选择与行动（非独立对照实验）

[当时的完整章节 · 118–129行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L118-L129)

### 对产品方向的具体影响（候选）

[当时的完整章节 · 130–135行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L130-L135)

## 8. 负责人澄清：框架维护者与使用者的分离（2026-12-11 UTC）

[当时的完整章节 · 136–139行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L136-L139)

## 9. 第四轮：从实际工作连接反向推导产品（2026-12-11 UTC）

[当时的完整章节 · 140–178行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L140-L178)

### 实际使用与证据

[当时的完整章节 · 142–152行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L142-L152)

### 关键判断：连接实际对象而不是连接管理页面

[当时的完整章节 · 153–167行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L153-L167)

### 产品反向取舍与下一步验证

[当时的完整章节 · 168–178行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L168-L178)

## 10. 第五轮：综合产品定义与自身实际使用（2026-12-11 UTC）

[当时的完整章节 · 179–226行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L179-L226)

### 10.1 真实现状与反证

[当时的完整章节 · 181–190行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L181-L190)

### 10.2 产品定义候选（供共同讨论）

[当时的完整章节 · 191–205行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L191-L205)

### 10.3 集中产品取舍（候选，不改变已批准架构/合同）

[当时的完整章节 · 206–218行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L206-L218)

### 10.4 本轮实践：使用现有真实成果投影

[当时的完整章节 · 219–226行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L219-L226)

## 11. 第六轮：实际解析验证、产品布局与改造方案（2026-12-11 UTC）

[当时的完整章节 · 227–262行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L227-L262)

### 11.1 实际验证，而非自评

[当时的完整章节 · 229–239行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L229-L239)

### 11.2 一份具体的产品组织方案（待采纳，不是已实现 UI）

[当时的完整章节 · 240–251行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L240-L251)

### 11.3 实施映射与检验（不是新工作包）

[当时的完整章节 · 252–262行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L252-L262)

## 12. 方案 B 已明确选择，恢复实际实施（2026-12-11 UTC）

[当时的完整章节 · 263–265行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L263-L265)

## 13. 方案 B 第一批真实实施与验证（2026-12-11 UTC）

[当时的完整章节 · 266–277行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L266-L277)

## 14. 方案 B 第二批：专业工具与实际对象连续性（2026-12-11 UTC）

[当时的完整章节 · 278–287行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L278-L287)

## 15. 方案 B 第三批：成果审查、实际验证与反馈（2026-12-11 UTC）

[当时的完整章节 · 288–299行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L288-L299)

## 16. 方案 B 第四批：空间使用、编辑保护与恢复（2026-12-11 UTC）

[当时的完整章节 · 300–336行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L300-L336)

### 2026-12-16：四批集成真实验证与交付门槛

[当时的完整章节 · 314–317行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L314-L317)

### 安全升级验证

[当时的完整章节 · 318–321行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L318-L321)

### 受控构建链双审计清零

[当时的完整章节 · 322–324行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L322-L324)

### 综合候选交付：从自身研发反馈到实际证据

[当时的完整章节 · 325–328行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L325-L328)

### 自身真实使用反馈：来源分裂与无效组织（2026-12-16 UTC）

[当时的完整章节 · 329–336行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L329-L336)

## 17. 自身连续系统再认识：初始基线与第一轮入口实验（2026-12-16 UTC）

[当时的完整章节 · 337–346行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L337-L346)

### 第一轮实际回读与自评

[当时的完整章节 · 344–346行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L344-L346)

## 18. 第二轮：让框架运行协议服从真实活动，而非固定读档流程

[当时的完整章节 · 347–351行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L347-L351)

## 19. 第三轮：以真实项目贯通认识、正式管理、源码和验证

[当时的完整章节 · 352–357行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L352-L357)

## 20. 第四轮：跨项目真实只读反例与框架适配性

[当时的完整章节 · 358–362行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L358-L362)

## 21. 第五轮：工作对象、必要依赖和整体认知的按需展开

[当时的完整章节 · 363–367行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L363-L367)

## 22. 第六轮：来源状态、事实边界及可恢复性

[当时的完整章节 · 368–371行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L368-L371)

## 23. 第七轮：整个项目认识如何进入实际活动

[当时的完整章节 · 372–375行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L372-L375)

## 24. 第八轮：专业研究不是管理任务的附属品

[当时的完整章节 · 376–379行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L376-L379)

## 25. 第九轮：用自身真实原件检验完整链路

[当时的完整章节 · 380–383行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L380-L383)

## 26. 第十轮：历史接受不是当前有效成果

[当时的完整章节 · 384–391行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L384-L391)

### 当前整体诊断及连续推进条件

[当时的完整章节 · 388–391行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L388-L391)

## 27. 第十一轮：知识复用必须保留原件的确切身份

[当时的完整章节 · 392–395行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L392-L395)

## 28. 第十二轮：发现真实工作，不制造管理活动

[当时的完整章节 · 396–399行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L396-L399)

## 29. 第十三轮：部分成功与并发同步需要一致的来源边界

[当时的完整章节 · 400–403行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L400-L403)

## 30. 第十四轮：成果状态由实际生命周期和依赖共同决定

[当时的完整章节 · 404–407行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L404-L407)

## 31. 第十五轮：实际桌面生产链与工具链反例

[当时的完整章节 · 408–412行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L408-L412)

## 32. 第十六轮：公共能力方法本身的整体收敛

[当时的完整章节 · 413–423行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L413-L423)

### 最新整体结论（覆盖第26节末尾的历史验证观测）

[当时的完整章节 · 417–420行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L417-L420)

### 第十五至十六轮后续实证和纠错

[当时的完整章节 · 421–423行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L421-L423)

## 33. 第十七轮：项目数据身份及完整隔离恢复

[当时的完整章节 · 424–433行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L424-L433)

### 当前核对结论

[当时的完整章节 · 427–430行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L427-L430)

### 第17轮后续实际验证（覆盖上方早期观察）

[当时的完整章节 · 431–433行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L431-L433)

## 34. 第18轮：完整工作合同与实际依赖

[当时的完整章节 · 434–437行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L434-L437)

## 35. 第19轮：研究原件检索与证据选择

[当时的完整章节 · 438–441行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L438-L441)

## 36. 第20轮：实际仓库入口与读取成本

[当时的完整章节 · 442–445行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L442-L445)

## 37. 第21轮：主要产出与研究问题贯通检索

[当时的完整章节 · 446–449行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L446-L449)

## 38. 第22轮：公共方法与真实项目模式一致

[当时的完整章节 · 450–453行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L450-L453)

## 39. 第23轮：普通项目实际工作面与结果路径

[当时的完整章节 · 454–457行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L454-L457)

## 40. 第24轮：大规模项目的接续与依赖计算

[当时的完整章节 · 458–470行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L458-L470)

### 当前整体认识与后续反证

[当时的完整章节 · 462–465行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L462-L465)

### 第21–23轮最终验证与自身接续材料实测

[当时的完整章节 · 466–470行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L466-L470)

## 41. 第25–30轮：实际使用、独立证据与集中复核

[当时的完整章节 · 471–509行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L471-L509)

### 41.1 独立使用与复用证据（外部项目匿名化）

[当时的完整章节 · 484–492行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L484-L492)

### 41.2 按原八维尺度的集中自诊断 V1.29（非验收率）

[当时的完整章节 · 493–509行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L493-L509)

## 42. 实际桌面体验反证：撤回25分查看门槛（2026-12-16 UTC）

[当时的完整章节 · 510–524行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L510-L524)

## 43. 负责人澄清：自我演进为主，桌面同步受益

[当时的完整章节 · 525–533行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L525-L533)

## 44. 第31–34轮：从真实入口断链到自主治理闭环

[当时的完整章节 · 534–548行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L534-L548)

## 45. 第35–37轮：扩大适用范围与实际管理消费

[当时的完整章节 · 549–559行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L549-L559)

## 46. 第38–39轮：失效知识的使用约束与共同消费

[当时的完整章节 · 560–573行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L560-L573)

### 第40轮：知识更新的自触发循环

[当时的完整章节 · 567–573行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L567-L573)

## 47. 第41轮：接续与成果的来源身份必须贯通

[当时的完整章节 · 574–578行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L574-L578)

## 48. 第42轮：实际自身知识消费与更新闭环

[当时的完整章节 · 579–583行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L579-L583)

## 49. 第43轮：从知识积累转向实际消费效率

[当时的完整章节 · 584–588行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L584-L588)

## 50. 第44轮：实际专业接续与长认识反例

[当时的完整章节 · 589–595行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L589-L595)

## 51. 第45轮：真实原件定位及框架版本选择

[当时的完整章节 · 596–602行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L596-L602)

## 52. 第46轮：验证输入闭包与维护成本

[当时的完整章节 · 603–607行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L603-L607)

## 53. 第47轮：长期演进中的确切历史定位

[当时的完整章节 · 608–612行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L608-L612)

## 54. 第48轮：指定工作接续的实际关联范围

[当时的完整章节 · 613–619行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L613-L619)

## 55. 第49轮：真实依赖根因与接续证据闭环

[当时的完整章节 · 620–626行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L620-L626)

## 56. 第50轮：从真实交付根因检验自主推进

[当时的完整章节 · 627–631行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L627-L631)

## 57. 第51轮：共享权威原件完整性

[当时的完整章节 · 632–636行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L632-L636)

## 58. 第52轮：现行知识入口收敛

[当时的完整章节 · 637–641行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L637-L641)

## 59. 第53轮：共享协作失败后的真实资料恢复

[当时的完整章节 · 642–648行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L642-L648)

## 60. 第54轮：共享产出与正式权威同一证据原则

[当时的完整章节 · 649–653行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L649-L653)

## 61. 第55轮：真实产出首次登记与项目身份

[当时的完整章节 · 654–658行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L654-L658)

## 62. 第56轮：专业研究原件复用而非派生替代

[当时的完整章节 · 659–665行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L659-L665)

## 63. 第57轮：真实专业证据复核与消费闭环

[当时的完整章节 · 666–676行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L666-L676)

## 64. 第58轮：专业返工理由在实际接续中持续

[当时的完整章节 · 677–681行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L677-L681)

## 65. 第59轮：专业成果版本与检查决定闭环

[当时的完整章节 · 682–686行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L682-L686)

## 66. 第60轮：真实合同上的完整返工往返验证

[当时的完整章节 · 687–691行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L687-L691)

## 67. 第61轮：从实际版本差异定位专业复核

[当时的完整章节 · 692–696行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L692-L696)

## 68. 第62轮：固定比较在真实责任接续中的使用

[当时的完整章节 · 697–701行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L697-L701)

## 69. 第63轮：现行综合认识与历史来源收敛

[当时的完整章节 · 702–710行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L702-L710)

## 70. 第64轮：实际文件身份与增量接续

[当时的完整章节 · 711–717行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L711-L717)

## 71. 第66轮：首读优先级不是变化影响覆盖全集

[当时的完整章节 · 718–722行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L718-L722)

## 72. 第68轮：实际旧项目重复登记与安全修正

[当时的完整章节 · 723–727行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L723-L727)

## 73. 第70轮：实际多领域工程资料验证后位证据漏报

[当时的完整章节 · 728–732行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L728-L732)

## 74. 第77轮：真实 Windows 交互反例驱动可见错误与数据安全

[当时的完整章节 · 733–737行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L733-L737)

## 74. 第71轮：真实旧登记重复防护的验收断链

[当时的完整章节 · 738–742行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L738-L742)

## 75. 第82轮：从多次失败的Windows验收反推验证可诊断性

[当时的完整章节 · 743–747行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L743-L747)

## 76. 第83轮：验收脚本自身成为受测版本的一部分

[当时的完整章节 · 748–752行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L748-L752)

## 77. 第84轮：真实Windows窄窗口截屏驱动消费端修复

[当时的完整章节 · 753–757行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L753-L757)

## 78. 第85轮：真实可视布局与内部滚动尺寸分离

[当时的完整章节 · 758–762行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L758-L762)

## 79. 第86轮：自身认知过期反证与实际知识一致性

[当时的完整章节 · 763–769行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L763-L769)

## 80. 第88轮：窗口可操作控件与展开容器的真实边界

[当时的完整章节 · 770–774行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L770-L774)

## 81. 第89轮：当前活动证据与历史资料全量边界

[当时的完整章节 · 775–779行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L775-L779)

## 84. 第93轮：真实专业原件与系统当前认识同步

[当时的完整章节 · 780–788行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L780-L788)

## 86. 第95轮：实际Windows原件旧缓存在线恢复验收

[当时的完整章节 · 789–798行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L789-L798)

## 88. 第97轮：异步专业原件与当前身份的一致性

[当时的完整章节 · 799–803行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L799-L803)

## 89. 第98轮：冲突来源历史阅读与错误身份隔离

[当时的完整章节 · 804–808行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L804-L808)

## 90. 第99轮：真实非代码研究原件、章节定位与跨项目复用

[当时的完整章节 · 809–819行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L809-L819)

## 87. R99完整公开非代码实测与R100章节证据边界

[当时的完整章节 · 820–826行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L820-L826)

## 88. R101：专业研究引文返回真实HTML源行，而不是假装章节定位

[当时的完整章节 · 827–831行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L827-L831)

## R102. 真实Windows应用中的无锚点研究引用回访

[当时的完整章节 · 832–836行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L832-L836)

## R103. 真实Windows既有登记修复窗口的操作可见性

[当时的完整章节 · 837–840行](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e29b5174770cee4e9f8b002b0c288b45d8e36796/project/research/system-reassessment.md#L837-L840)
