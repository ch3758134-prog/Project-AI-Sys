# Git-first 产品研究结论与分批实施合同（R0–R6 初轮）

研究依据：负责人明确所有项目使用 Git，批准连续研究并直接完善产品；以 fcb39a0 的研究计划、现有 V1 合同及真实源码为基础。本文记录初轮综合设计，不冒充全部研究/实机验收完成；未改变其他项目协议或正式工作接受。

## R0 实际活动
以持续软件研发、软硬件联合、开放历史研究、技术研究、学习、明确文档交付、探索转研发、既有工程恢复作为交叉样本。共同高频动作是打开实际产物、查看变化、比较版本、查找原件、建立研究认识、继续 AI 工作及确认成果。不同活动的主要产出、原件格式及验证方法不相同。Git 管理不等于编译，也不等于业务接受。此次真实样本为本项目 Git 源码与既有项目认识目录；历史研究和学习的全流程操作尚未实机走查。

## R1 Git 拓扑
优先一个项目可关联多真实工作目录；同仓/多仓和分支策略由项目决定。管理 repo/ref 是共享管理入口，不代表全部资产。Git 原生仓库、ref、commit、worktree、index 与项目业务身份独立。当前工程登记已可关联不需 IDE/候选的目录，暂复用登记以避免数据迁移；其全局路径唯一、单管理仓库及同仓远程资源限制仍需收敛。远端跟踪分支是本地观测，不冒充实时远端。参考 Git 官方手册 https://git-scm.com/docs/user-manual.html 、git-status https://git-scm.com/docs/git-status 及 git-log https://git-scm.com/docs/git-log 。

## R2 生产能力取舍
Git 日常原生操作应独立于候选验收。先提供真实分支、标签、提交、工作区与暂存区、任意确切提交比较；再完善 Fetch/Pull/Push、显式分支/标签操作、暂存与提交、冲突、工作树、远程仓库管理。现有 Git CLI 保留，不建设 Git 引擎；涉及写操作的行为必须保留正常 hooks/签名/权限语义，不利用旧只读命令封装绕过项目策略。复杂 rebase/冲突及 IDE/CAD/Office 高阶编辑先衔接成熟工具。参考 GitHub Desktop 历史、工作树、变更审查：https://docs.github.com/en/desktop/making-changes-in-a-branch 。不将所有项目强制纳入软件研发流程。

## R3 资产与主要产出
主要产出是持续发展的实际对象，不是任务或交付记录。保留已有原件、知识、管理内核和接受状态。第一步在现有 Git 管理的 PROJECT_VIEW.json 中增加可选 outputs 数组，显式引用已有 sources ID；无/一个/多个产出均可。字段 id,title,description,sources；不根据文件后缀猜测，不自动生成接受或复制正文。输出是带观测时点的认识投影，不是第二台账；旧文件保持可读。示例结构：outputs:[{id:"report",title:"研究报告",description:"持续修订的主要文稿",sources:["source-id"]}]，source-id 必须真实存在。后续研究稳定产出身份、跨仓/工作树定位、版本组合及编辑/同步，不静默升级其他项目。参考 Zotero 一原件多集合 https://www.zotero.org/support/collections_and_tags 。

## R4 产品与交互
现有导航保持，Git 提升为独立空间，项目首页直接提供实际工作环境及明确登记的主要产出。专业操作优先，不必经正式工作。代码/文件阅读和候选验证继续保留。当前 Git 页三栏（引用、历史/变化、差异），分页与上限如实提示。下一步统一仓库选择和关联入口、任意对象跳转、文档版本差异及阅读空间，消除重复导航，需真实 DPI/窗口验证，不把原型视为成熟交互。

## R5 技术收敛
保留 Electron/React/TS、Git CLI、既有管理权威、文件安全与缓存、真实候选保护。新增 repository.ts 原生只读观测层，Bridge/IPC/Preload 按已登记项目目录限制，固定 commit SHA，禁外部 diff/textconv，无工作树写入。新空间复用项目身份与本地工程登记，不增加数据库/依赖。outputs 为可选认识字段，现有缓存可读取，旧客户端不会显示该字段；不修改正式管理事件 schema。后续需要研究多仓共享索引、原件跨仓定位、数据迁移及 Git 写入的安全/签名/冲突契约。现有 C4 网络/可靠性缺陷与 C5 安全/锁文件/发行要求保留。

## R6 决策与实施顺序
D1 Git 是共用基础设施，非候选专用工具；D2 原生版本与业务接受独立；D3 项目不等于一个仓库；D4 专业能力按真实对象组合，不强制固定项目类型；D5 主要产出通过明确来源组织，允许变化；D6 复用存储和工具，不重复建模；D7 集中实机验证，不以源码或局部测试代替完成。已批准研究并完善，仍需遵守项目治理和发布确认。

实施批次：
1. Git 独立入口及只读精确版本审查（本轮已提交核心源码）；主要产出认识投影及总览入口（本轮源码）。
2. Git 普通写操作和多仓/工作树接入：安全同步、分支/标签、暂存/提交、冲突，真实仓库验证。
3. 主要产出长期身份、版本组合、跨仓原件、专业研究/文稿生产，既有数据回滚。
4. UI 全量统一、真实多项目场景与 AI 往返；网络/离线/数据保护、发行前安全处理。
5. 同一准确候选 Windows 全构建、全测、综合验收；负责人接受后才发行。

已实测证据：新 repository.ts 与 repository.test.ts 的首个提交 Git Blob 分别为 7b31c05d77e6644a0357a0ffb1c059add949e059 和 1744db650e5ece93e99ffed7b6474d413da8ad04；Linux Node 22.16、Git 2.47.3 使用真实临时仓库及从原有 helper 抽取的实际 Git CLI 函数执行 2/2 通过（非整仓测试）。本轮后续更改需重新验证。当前环境 GitHub 下载 DNS 不可用；完整依赖、TypeScript/Electron/Windows UI、实际网络及所有项目场景未完成。不得宣布 R0–R6 全部关闭或 C4 接受；以真实执行结果继续收敛。对应 W02/W06/W08/W09/W10/W11，原 W/S 合同仍生效。


## 后续实施：原生 Git 写操作与同步（2026-12-09）
在独立 Git 空间内增加暂存、取消暂存、提交已暂存内容、创建分支/标签、安全切换本地分支及 origin 获取、快进更新、推送确切提交。写操作须由用户触发主进程原生确认，对照工作目录、HEAD、分支和 index 内容指纹，在确认后重新检查；不绕过正常 hooks 与签名规则，不自动暂存、强推、重置、清理或合并分叉历史。此机制不能将外部 Git 进程与应用之间的全部竞态消除，实际 Git 锁及命令结果仍是权威。Git 本地状态不代表已实时同步。远端仅支持登记并实际一致的单一 GitHub origin，获取不删跟踪引用、不获取标签、只更新 origin 跟踪分支；快进以已获取 SHA 为目标，推送明确单分支，不自动建立 upstream。复杂冲突、多远端、标签远端同步、分支删除、worktree 操作及无本地克隆的远端管理仍待收敛。没有执行任何实际 GitHub 业务仓库写入。

专项验证：Linux Node 22.16.0、Git 2.47.3，使用原生临时仓库运行 repository.test.ts 及 repository-actions.test.ts，共 7/7；涵盖原生只读、中文研究文稿、暂存与提交、过期 index、分支保护、pre-commit hook 拒绝、真实本地快进以及远端命令预检。使用与现有 git.ts/files.ts 相关函数一致的提取测试环境，非整仓构建。核心 repository-actions.ts Blob 0d7c67c8de0df066c5bbe9bd9ae1c9f0330f4974，repository-actions.test.ts Blob 7b5194ef5458eb230d90c4959cc8be36538297e6；需核对提交实际 SHA。未测试真实网络 Fetch/Push、Windows hooks、签名交互、Electron IPC/渲染及全量回归，均不作为通过。继续按原计划推进多仓库与主要产出，不要求用户分批实机验收。

## 多仓、主要产出与实际工作环境连续实施（2026-12-10）
源码基线 c00b53984bc6110eb782047dc350bfc4f3eac32c。连续提交 cb37bd8、73d30a8、9a21b56、52a12c8、927ba8a、07afb8e、c00b539。
- 远端关联与本地检出分离；一项目关联多个 GitHub 仓库、同仓多个工作树。已有项目不迁移；目录移除不自动解除仓库身份。关联仓库不授予协作权限。
- 文件原件和目录以 repo+commit+path 定位；管理仓库旧 source:file 引用保持兼容，额外仓库 source:repo 单独编码。优先读取缓存和明确关联且 origin 一致的本地 Git 对象，不把工作区变化当成历史原件。未取得时再走远端；不隐式克隆。目录读取上限明确显示。
- 独立主要产出页面读取 PROJECT_VIEW 的显式 outputs，直达原件、确切版本目录；可由项目 AI 按实际证据更新，不依据文件名推断，不建立第二套成果账本。basis 的可选 repo 区分同名分支；观测缺失不宣称最新。跨仓原件可纳入正式工作关联、AI 上下文及本地研究引用。
- GitHub 克隆由用户选父目录与确认；不覆盖、不嵌套已有项目目录、不获取子模块/LFS 内容。任意明确提交可在独立工作树检出；原候选工作树验证仍保留。文件页普通版本操作归 Git 页，候选验证单独保留。读取失败不丢已有正文；版本列表保留实际选择。
- 未改其他项目源码或共享协议，未改变正式接受，未增加依赖。暂不内置复杂合并/rebase 冲突编辑、强推、历史重写、远端删除、全部多 remote 同步等高风险操作；保留原生 Git 工具作为外部操作途径。主要产出历史依托 Git，尚没有独立可编辑的成果版本组合/跨项目交付管理器。不得以当前投影冒充该能力。
- 实际专项复核：Linux Node 22.16.0 / Git 2.47.3；候选工作树原仓测试 5/5；提取验证的跨仓固定原件与目录 1/1（真 Git 对象）；关联校验/保留 2/2。合计 8/8。本次受检模块 Blob：local-git-asset.ts b2f6fc1506c665f185707645eb147fcc8002efaf；associated-repositories.ts fa41b4fea7176a031fbf8e60474a158429dea969；candidate-worktree.ts 2093cc61537138ddf1c5914edc5ac78f751365e0；candidate-worktree.test.ts 41a11eaf6542a744d12682d7ee6f2d49af3ef1ee。Git/files 辅助来自原代码提取环境，非整仓。完整 renderer/IPC/TypeScript、真实网络克隆/推送、旧数据运行及所有新测试均未在 Windows 实测。GitHub/npm DNS 失败，无法获得完整依赖与构建环境。C4 集中候选必须通过真实构建、全量测试及综合场景后才能交付；C5 安全依赖及发行仍需独立处理。


## 接入、日常操作及关联保护复核（2026-12-10）
- d557ee38ad090f5574d530a4743133c0af8ffa64 增加基于已观测路径的批量暂存/取消暂存，NUL 路径清单避免命令行长度与通配符问题；工作文件不改写；原有 Git hooks 保持。仓库仍被认识来源、版本依据、笔记、正式工作或历史记录引用时，不允许解除最后的有效关联；本地目录仍被正式工作引用时亦保护。项目总览显示其他关联仓库。
- 本轮复跑 15/15 实际 Linux 专项测试：既有 8 项、关联保护新增 1 项、repository-actions 原有 5 项及新增批量暂存 1 项。repository-actions.ts Blob 482ed8b41a3a3033db2c89db8915067e32128109、repository.ts 28d8f0adb3a325ef2aff4b5e87d849840d6c7ba9、repository-actions.test.ts f5fa5ef5990b1fd10297f072d5676ee24edeb5c7、associated-repositories.ts e1fb07d20b7b32aaf7d2f76286e66954f041bec5、associated-repositories.test.ts e70a3dbe6007ff82bc05d7955eb15aa2c64970af 与远端逐一核对一致。使用 Git/files 真实相关函数提取环境，并非整仓测试。
- 本次继续修正普通 Git 仓库接入：知识索引可选，空索引表示根目录，真实文件树可独立取得；缺少可选管理文档不是失败。新增管理路径和普通仓库快照回归用例，尚未执行这两项新测试。保留旧项目索引规则，不改变已存在管理文件路径。不要求其他业务仓库写入测试内容。
- 完整 npm 依赖及 GitHub/npm 网络仍不可用，未完成 TypeScript/Electron 整仓构建及 Windows 实机验证。当前统一代码集需要一次完整构建、全量测试和隔离运行作为交付门槛；不得以专项测试替代。


## 远端 Git 审查与严格检查（2026-12-10）
- 245f28c797735ca70ba5fc3ad57438e77634a746：关联仓库可在尚未克隆时直接查看远端提交历史和变化文件，分页固定分支观测到的完整 SHA；显示 GitHub 提供的 patch，明确本地显示截断与未提供 patch，重命名保留两侧路径，打开原件仍使用相同 repo+commit+path。GitHub 官方提交接口：https://docs.github.com/en/rest/commits/commits 。API 字段已使用本项目真实提交 f95aa9b 的只读 GitHub 响应核对，不代表 Electron 联网已验收。
- 本轮严格 TypeScript 5.8.3 局部检查发现并修复 associated-repositories.ts 的两个 TS7006 隐式 any（校验后的仓库、名称、分支明确为 string）。修复后实际检查 repository.ts、repository-actions.ts、remote-repository.ts、associated-repositories.ts、对应三组专项测试及传递依赖通过；未覆盖 React/Electron 或完整项目的 TypeScript 5.9.2。
- 复跑 17/17 PASS（前次 15 + 远端历史/提交数据两项传输注入测试）。实际本地 Git 仍使用临时真实仓库。受检 Blob：remote-repository.ts 5239c5d49052298892021ea32b83436023fd8d24；remote-repository.test.ts fe7108a350866604c01a21b7e2a277252ca31913；github-read.ts 7f6f51e8bb355c8ff24232eab9e30ac28ff617f9；github-transport.ts 71a1693e92d4ca8ecf9629dd8261911609a9245a；repository.ts 28d8f0adb3a325ef2aff4b5e87d849840d6c7ba9；associated-repositories.ts 修复后 ac20ca1dbcb24b74cf13361286ef4ea32179e03b。核心辅助函数为既有实现提取；整仓构建尚不可用。普通仓库接入测试仍待整仓执行；C4/C5 尚不满足接受门槛。


## 实机反馈后的连续产品改造（2026-12-10）
实际截图基线 089fc4d823f1da26b4563c5762c2a88a7899c482，已确认软件启动并呈现计划、文件、Git 和资料页面；未据截图推断全量测试通过。此次优先收敛跨工作区实际操作而非扩展管理模型，实施提交 8cba314、344ac6a、0bb88a1、5037cbd、b9751ef。
- 本地 Git 历史采用宽列表与下部变化审查，自动选择提交和变化文件，提供页内检索、合并父提交选择、基于实际父提交的拓扑；复杂宽度超限或搜索时不绘制虚假的连续图。固定版本原件入口与项目阅读器贯通。Git 审查和仓库登记页面在读取原件期间保持挂载；仍需实机检查返回位置和异步读取。
- 项目总览展示实际本地工作目录的最近 Git 提交（最多 6 个目录、每目录 3 条），点击进入确切提交；明确为本地观测，不能冒充远端最新情况或业务验收。无本地目录则进入远端仓库历史。项目认识和工作环境置于目标条件前。
- 资料侧栏按既有项目领域的明确关联组织，多主题同一原件在全览仅出现一次，主题筛选保留其多重关系，未关联原件独立显示，不复制原件、不引入新的分类模型。文件树精简为可选显示，保留当前文件及其祖先；支持同名文档标签路径/版本区分及可收起的源码大纲。未静默改变真实目录、内容身份或既有管理结构。
- 本地及远端提交详情均可接续总管理 AI：复制实际仓库、完整 SHA、父提交、所选文件和既有项目上下文，再打开已绑定对话；不自动发送、不自动授权、不将原始提交说明当作指令。未登记远端的仓库不会生成虚假链接。
- 实际验证：Linux Node 22.16.0/Git 2.47.3。新增资源分组/阅读呈现/提交拓扑/提交接续逻辑测试 9/9 PASS，四个共享模块及传递类型严格 tsc 检查通过；原真实 Git 专项提取环境 17/17 PASS（含实际 Git 仓库与受控 API 响应），当前 repository.ts Blob 0288ea956768a28645769a9f27f8b1da13320de7。新模块和测试 Blob 已逐一核对：1886809b510438d4bf9a90da807cdcae38ebb5a1 / 530f2496843fe832d863d4c35d7ceff76aecc219；a767ceb3ff72f58d608bf838f1c57cb3ae03fab1 / 9f5e153ba66654d44bffbb59f850ae9dda53d4b8；c69a7d0632c062046991761987cbf1010c28a945 / 30c4177232c530d59efe8978c137a5e0ccd91931；86f13a37bb9b6fffaf4989494b48e82076b3aad6 / 9e17286df1635c79aebd70dfe53ed5d4e9c9028a。共 26 项专项测试，不是整仓测试。GitHub DNS 仍无法解析，npm 缓存未取得依赖；新界面的 React/Electron 整仓编译、真实运行、视觉比例、Git 返回位置、AI 剪贴板及多项目走查仍需本地验证。未提交发行或 C4 接受，未修改其他业务仓库。


## 产出与跨环境版本审查的连续改造（2026-12-10）
前次候选 e88f66345547acdfe58b7e2c473986d9d8949eb5。本批实施 574e50f、6abf4b2、7d9b9c3、29b8bb2。
- 项目总览本地/远端活动分开读取并标示实际观测时间；远端只读明确登记的仓库分支（最多 6 项，单次最多 2 个并发），点击实际提交按完整 SHA 审查，不将分支移动后 HEAD 作为替代，不隐式克隆或拉取。总览观测及模式、主要产出选择与筛选由项目工作区保持，返回不重新初始化。远端审查采用与本地一致的宽幅历史和下方文件差异布局，历史/详情可独立重试。
- 主要产出为独立的列表/详情阅读场景，显示明确关联的项目领域、原件和版本；正式工作提交单独呈现，不自动认定为主要产出或验收。Git 资产身份与预览能力分离：已关联仓库的固定 SHA 文件（含二进制）、目录、完整提交都能定位真实版本目录和提交审查。二进制仍交外部工具打开，未新增执行或自动下载机制。旧 preview-only 原件识别保持不变。
- 成果提交审查优先查询已登记的工作树，复用本地原件既有 origin 唯一性、真实根目录及 SHA 核对；未取得才进入远端固定提交审查。不做分支切换、fetch 或改变工作树。
- 验证：新 project-activity 与 git-output-identity 四项原仓测试实际 4/4 PASS，两个模块严格 TypeScript 检查 PASS；上一批共享模块 9/9、Git 专项提取环境 17/17 PASS（含更新后 localCommitLocation 的确切对象、未登记仓库、错误 origin、缺失提交、拒绝分支名与脏工作区断言）。共 30 项专项测试。四个新模块/测试 Blob 已核对：project-activity.ts 5f195f0063d7a2d3e24ac65bfda8e1f22e51a631、project-activity.test.ts 4a10b3fd5f6a3f2c277162fd322379d02376d1b3、asset-format.ts 1280eee6026df9fc7eb8a8261346a1582639bdab、git-output-identity.test.ts ffc16ed52c7f4827bb4a2df61f3d821dd1777101；更新后的 local-git-asset.ts 989bc5a910820b9164e1f8c7e9d2eba93278bd54 与远端一致，本地专项用例为原仓真实 Git 用例的提取并增补断言，不宣称整仓测试。
- 当前执行环境 Node 22.16.0、TypeScript 5.8.3，缺 Electron/React/Monaco 及项目 node_modules，GitHub/npm 域名无法解析。未执行最新 renderer/Electron 完整编译、全量测试及新界面 Windows 运行，尚未达到 C4/C5 或产品交付门槛；未要求负责人验收，不修改正式 main 与其他项目仓库。产出定义仍由既有 PROJECT_VIEW 提供，未建设直接编辑、独立版本组合或跨项目发行管理器，不将只读投影误称为完整成果编辑系统。


## 成果直接编辑与首次整仓验证（2026-12-10）
源码候选 4151625721fb41c4dbdaabbb091a93c76c20bfbe。d0b1247、2057e5e、32eff57、266943e、4151625 实现主要产出直接登记、编辑、移除及真实仓库原件选择（远端分支或本地 HEAD）。复用 PROJECT_VIEW.json 的 outputs/sources，保留其他认识、原来源、扩展字段和认识时间；已有 GitHub 文件按当前 blob SHA 条件写入，旧编辑草稿拒绝覆盖，取消不丢编辑内容，未知写入结果回读核对而不自动重试。首次普通仓库允许经确认建立仅登记成果的认识文件；不虚构专业认识。新增固定原件经实际 GitHub commit/tree 对象验证，包含二进制、目录与整个提交，不接受尚未发布的本地对象作为共享成果。未自动改写其他项目、目标、验收或管理历史。
本地分离专项回归 42/42 PASS（17+9+4+12；Git 相关旧组为提取环境，新成果 12 项原仓测试及被测实现均核对 Blob）。成果模块严格 TypeScript 5.8.3 通过，Project 类型使用隔离投影。关键 Blob：output-edit.ts faf3909ec6145f7f6b9bffb4b4a09b972d78310d、output-store.ts f47ec0b82eb4be492e8aeac7eba3c3c025886c6d、output-object-verification.ts 95cf3d99a5b3590016b0673da3dfbeeca3094b27、三组测试 312a728bc9960f87d5cd3ed2d75df9b854531b1a / f597a7e5bb52598a9d6233a3ad3b867458219c51 / 6106281df65643e537bf0905146d5ee1cadba529。
当前容器不能获取整仓及 npm 依赖，为避免让负责人承担中间编译，临时建立独立验证分支 verify/desktop-4151625（仅验证，不合并）。真实 Windows Server 2025 / Git 2.56.1.windows.1 / Node 22.16.0 / npm 10.9.2，检出确切源码 4151625721fb41c4dbdaabbb091a93c76c20bfbe；npm install 新鲜独立依赖（非负责人旧锁环境），完整 npm run build（含 tsc --noEmit、主进程及 Vite）PASS，npm test 287/287 PASS，0 fail/cancelled/skipped/todo。原始运行：https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/48517436507 。Vite 有 chunk size 警告；该运行没有打包发布、没有用户 profile 验证。第一次隔离运行 https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/48518297406 在尝试 spawn 固定路径 electron.exe 时 ENOENT，尚未执行应用交互；验证脚本已改用已安装 Electron 包解析的实际路径并检查运行时，独立重试 https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/48518790113 。这些运行不代表 C4 接受或 C5 发行。main 不变。


### 2026-12-10 — 独立 Windows 真实运行补充证据

- 被验证源码：`4151625721fb41c4dbdaabbb091a93c76c20bfbe`。验证分支 `verify/desktop-4151625` 独立于产品分支；运行 `48518790113` / job `149055760345` 完成成功。第一次运行因 Electron executable 路径不存在未进入 UI，修正测试环境后复跑通过，不是产品缺陷修复。
- 9/9 实际 Electron UI smoke 检查通过，无 renderer exception：真实项目仓库启动、Git 历史/选中提交、固定提交源文件打开且内容可见、返回时保留提交/文件选中状态、普通 Git 项目发起成果登记、本地确切 SHA 目录读取、选择真实固定版本原件并达到可提交状态、取消不写成果。使用独立临时 profile，未读取用户私有项目数据，未向业务仓库写入测试成果。
- 实际截图与日志 artifact：`16389039039`（https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/48518790113/artifacts/16389039039）。截图为 1008×655：窄屏 Git 操作区换行、历史显示空间有限；源码大纲截图处于加载/无符号状态，不能据此认定大纲完全验证通过；成果编辑弹窗需要滚动。未完成完整尺寸/视觉走查、旧 profile 升级及真实多项目 AI 往返、共享实际授权写入、原锁依赖复验和 C5 安全/发行验收。不得将 smoke 通过标记为正式 C4 验收。
- 完整构建及 287/287 测试的独立证据仍为 https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/48517436507 。两次验证均使用相同产品源码提交，而非后续文档提交。
