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
