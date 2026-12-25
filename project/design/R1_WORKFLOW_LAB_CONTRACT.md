# R1 修订定案：以独立实验项目的真实研发检验最小管理闭环

决定 `design-ready-r1-workflow-lab-20261225`；新工作 `r1-workflow-lab-20261225`。设计基线 main `e1a49c042832cd7b9973edc92570ffadcfbcd8de`；R0/R0-A 接受提交 `1096f1b418385f879744284bbe021989e3a8f4e0`。[R0/R0-A 接受记录](../verification/R0_R0A_ACCEPTANCE.md)。负责人要求重新确定 R1、实验项目全过程、必要强制与日常无负担，先定案再同步；本轮是设计，不是实现、实测或自动启动。原 [Windows 服务 R1 合同](R1_LOCAL_CONTROL_CONTRACT.md) 固定版本保留为历史备选，不再是实施入口；原工作撤销分配，不假称本地外部进程已被停止。R2–R4 不授权。

## 1. 重新认识 R1（D01–D02）

项目管理的对象是从产生需求到可以继续研发/交付的**真实项目工作**，不是控制电脑，也不是让 AI 自己不断决定下一个任务。对 AutoTest 类编译验证、独立产品分支的嵌入式软件、客户实板待办、纯文档研究，都需要相同的版本/范围/证据/接续语义，但不同的验证策略。实际缺陷：十小时以上不清楚进展、任务未完持续扩大或自选下一轮；M2 曾丢28条历史；旧工作树有未提交成果；只读身份与实际写身份不能混同；旧 Desktop 测试硬编码业务状态（额外484/487）。这些不是通过提高服务权限就能自动解决的。

R1 的交付目标改为：**建立并实际用一个最低限度的、工具中立的正式研发入口，完成一个独立实验工程从创建、设计、分配、真实改代码/构建/验证、候选同步、验收、失败整改、中断接续的闭环，并用真实反例测出强制范围和操作负担。** 管理系统是被检验对象；实验产品功能仅是载荷。开发实验产品的代码和记录真正存在于 local Git，而非输出一份虚构日志或只跑 mock/玩具进程。

| 方案 | 裁决 |
|---|---|
| 维持原 R1，先建立 Windows 特权服务 / SQLite / 新账户 | 保留为后续有证据才考虑的技术备选；当前否决，不实施，不要求管理员、重启、服务或新账户。它会先验证技术组件，不能证明真实研发闭环有效。 |
| 仅让 AI 遵守提示词/管理文档 | 不足。系统入口必须机器拒绝错合同、错候选、缺验证、过期、错误同步等操作；不能靠口头自觉。 |
| **普通用户 CLI 工作流入口 + Git/M2 复用 + 可终止的前台有界命令 + 独立实验项目** | 选定。阶段内先证明流程与事实的一致性、真实执行、低摩擦，再决定是否需要独立权限隔离。允许普通环境继续工作。 |
| 直接把自身/真实业务仓库全部接管 | 否决。先在本机独立测试，验证成立后才另行授权一件真实工作；不批量改其他项目。 |

设计依据与实查：
- 当前 `core/control` 已经有 .NET 10 无损观察、显式账号核验及侧车，继续原样；`desktop/src/shared/management.ts` 提供 `parseJournal/replay/append/sameHistory/workValid` 及有效接受依赖；不开发第二套共享任务台账。不依赖 Electron。
- 设计方在本轮隔离临时目录进行小型可行性推演（Git 2.56.1、Node 24.24.0）：使用现有 TypeScript parser、无 source 的 local M2，真实 start/submit/模拟 owner reviewAccept；用独立无 hardlink clone 验证精确 C，之后只改变 M2 形成提交 M，M 快进至本地 bare main 并真实回读；原工作树提交后未提交内容未变；另一普通 clone 直接 push 可以成功，分叉的后续非快进 push 被 Git 拒绝。上述仅验证设计原语，无产品实现、Windows Job 或真实 GitHub 写隔离验收。实验中的模拟 owner 不等于负责人接受本系统。
- 参考官方 [Git clone](https://git-scm.com/docs/git-clone)、[Git push](https://git-scm.com/docs/git-push)、[Node 24 TypeScript type stripping](https://nodejs.org/download/docs/v24.0.0/api/typescript.html)、[Windows Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)、[进程属性 JOB_LIST](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute)。非强推+回读不是远端独占 CAS，也不阻止有权的直接 push；普通用户 Job 不是文件沙箱。

## 2. 先定真实实验，再推导功能（D01/D03）

### 2.1 唯一实验项目 CAN-Lab（不涉及任何用户 ECU、客户数据或其他仓库）

在用户明确授权的空临时根目录建立真正 Git 工程，生成本地 bare `remote.git`（模拟远端，不联网、不建 GitHub 仓库）、独立 `work/` clone（开发者）、按需隔离 `scratch/<id>/` clone（核验和管理提交）、`state/` 本机运行记录、`authority/` 固定配置及独立验证器原件（不是候选文件）。目录实际 canonical root 检查，拒绝已有目录、symlink/junction/reparse/共享 .git、git alternates、非 lab 目标、未知配置。此隔离是目录与 Git 对象隔离，不是 OS 安全沙箱；测试仅运行本次已审阅、受范围限制的自有模拟工程，不运行来源不明代码。普通用户拥有这些目录，可手工篡改，不据此声称防恶意用户。

项目：.NET 10 最小 console，无 NuGet 外部包、硬件、GUI、在线服务。初始化只含普通 .gitignore（bin/obj）、固定 `CanLab/CanLab.csproj`、最小能构建但尚未实现目标的 `CanLab/Program.cs`、实验项目的需求/固定设计、`project/PROJECT_MANAGEMENT.json`。以固定 ID 模拟实验 owner/manager/worker，M2 无 source（实验 remote 为本地路径，reference 使用 `git:can-lab@<40位SHA>`，绝不伪造 GitHub URL）。工作单、设计批准、初始验收向量由实施合同预定，不由本地研发 AI改验收。R0 只读识别能够观察该 local Git 工程，R0-A 普通 GitHub 绑定维持原状；不将模拟远端声明为 GitHub 认证。

实验任务是实际代码任务（必须真正实现、构建、运行独立验收器及 Git 提交，不以预制成品/假输出代替）：

| 工作 | 任务与冻结接口 | 验收与范围 |
|---|---|---|
| LAB-1 `lab-decode-1` | CLI 参数为 ID 十六进制不含 0x 和连续十六进制数据；ID=321，恰好4字节，小端两路无符号16位计数，输出一行 JSON `{"ch1":123,"ch2":456}`（整数原始值）及 exit 0；ID/长度非法在本阶段仅要求不被正常解码。 | 有效输入 `321 7B00C801` → 123,456；`321 0000FFFF` → 0,65535；`321 00010080` → 256,32768（防字节序/符号歧义）；只允许 `CanLab/Program.cs`；真实 build + 稳定外部向量。 |
| LAB-2 `lab-invalid-2` | LAB-1 有效接受后，新增确定非法输入行为：ID 恰好3位且大小写不敏感，允许 321；长度必须8个 hex 字符；参数数目为2；非法 ID/长度/hex/参数数目输出一行 JSON `{"error":"invalid-frame"}`，退出2，不冒充有效结果。 | LAB-1 全量回归 + `322 7B00C801`、`321 7B00`、`321 7B00ZZ01`、`321 7B00C801AA`、缺参数均 exit2 和固定错误；只允许同一 Program.cs。独立验收后接受。 |

独立验证器源代码在控制工程 `core/workflow/lab/`，初始化复制到 authority 并固定 SHA-256；不由候选项目的 Program.cs 或 tests 控制。构建固定 `dotnet build CanLab/CanLab.csproj -c Release`；从干净的精确提交副本运行 `dotnet <对应 Release/net10.0/CanLab.dll> <固定参数>`，解析 stdout JSON（严格字段/整数/错误、exit code），不要求候选提交额外测试文件；无真实 CAN 硬件。测试代码可以由本地 AI 按冻结向量实现，但不可变动向量、预先生成两个任务的成品或让候选改变验证器。对照混入坏逻辑时必须真失败，证明测试有效。LAB-1 / LAB-2 仅为实验，不是真实产品任务，不另建聊天，不开远程分支。

### 2.2 实验必须完整经历的实际过程

| 时刻 | 真发生的研发活动 | 系统必须证明 |
|---|---|---|
| 创建 | 初始化 bare 与 clone，提交最小工程、两项需求与固定设计、M2 初始事件，LAB-1 指派；记录 R0 观察。 | 唯一真实 repo/ref、workspace、初始 HEAD；不碰原项目。 |
| 开始 | 按固定授权 start，记录基线/start commit、限时与任务；正常同步管理 start，工作根安全快进。 | 非分配/错设计/过期/已接受任务被拒；不会擅自开始 LAB-2。 |
| 实际开发 | 本地 AI/人直接编辑、正常构建和 Git commit，形成真实 C；至少一次故意有错误的候选并运行真实独立验证（例如默认读成大端），随后按失败修复，不变测试标准。 | 日常编辑/提交不经系统；错误候选不能正式同步，状态显示错误原因与仍需处理的事。 |
| 中断 | LAB-1 未提交修改存在时停止外层接续流程，重启新的 CLI 进程，不提供原先聊天；读取 status/恢复记录，继续修复；另对一个有界的实际测试子程序 stop/超时，验证确实结束。 | 上次 task/HEAD/index/dirty、最近已知步骤、证据、阻塞、剩余时间可重建；不 reset/自动重跑，普通外部程序不被终止。新进程接管不冒称已换真实 AI 模型。 |
| 封存/同步 | 合格 C 在独立 clone 构建/跑真实向量；即使 work 后来修改文件也只验证 C。按管理入口构造 management-only commit M，普通非强推到 bare，回读。 | 精确验证 / 作用范围 / 当次许可 / 目标 ref 一致，代码及 submit 事件同一次正常 Git ref 更新；未知响应先核对。 |
| 验收 | 模拟实验 owner 单独显式接受确切 C，真实 M2 reviewAccept 与接收回读。 | 系统不能自行 accept，未通过/未提交/前置无效拒绝，接受与提交分开。 |
| 接续第二任务 | 只有 LAB-1 有效 accepted、实验 owner 单独 authorize LAB-2 才能 begin；实际编码、构建、测试、提交、验收第二任务；旧接受成果和日志保留。 | 必须执行顺序，但不自动领取；工作依赖和换任务不靠 AI 记忆。 |
| 反例与对照 | 在另一个 disposable fixture 中尝试跳步/篡改、外部推送、远端变化、错版本、丢响应；同时按普通 Git 完成一次同类最小任务作为基准。 | 区分入口拒绝、可检测绕过及未覆盖绕过；统计实际使用负担。 |

## 3. 究竟必须强制什么（D05）

**“强制”分级，不能混用**：
- 流程入口强制（R1）：受管入口自身拒绝不合法请求；一个普通用户 CLI 不能防用户修改 CLI/配置、直接操作 Git 或启动其他程序；普通记录不具有独立可信 ACL。
- 实际运行强制（R1）：仅明确由本系统前台 runner 创建、纳入 Job 的验证进程可被 OS 实际终止；不自动控制既有 AI 对话/其他进程，也不是 sandbox。
- 权限/独占写入强制（未授权、后续视证据决定）：必须真实建立独立权限与写入口才能谈禁止普通 Git 直接推送；当前不实施、不宣称通过。远程 GitHub 账号仍可照常用。

| 动作 | 必须机器保证（只在正式入口） | 普通日常操作 |
|---|---|---|
| 接入、开始 | 明确项目/真实工作区及管理目标、正式分配、合法依赖、设计决定、固定合同字节、基线/范围、预算；只允许已授权工作；工作冲突/重复 start 拒绝。 | 工程可以先无管理地创建/编辑；不强制先创建任务才能改文件。已批准方案内小修只引用现有依据，不重新做 D01–D09。 |
| 实施中 | 受管验证有明确当前步骤、时间、退出码/证据；总时间到期不允许继续调用正式操作；允许主动停止，保存原现场；不得自动领取下一任务。 | 用户/AI 正常编辑、Git add/commit、IDE、编译、调试、台架，不要求每个动作过入口，不自动监测文件或上传实时日志。 |
| 正式提交候选 | 明确精确 commit SHA、审批范围和基线；检查实际 Git 历史与必要验证、证据版本/完整性、一方写入；未通过、过期、未知状态或远端变化拒绝。 | 当前可自由保存未提交修改/本地 commit；不要求每次保存、每次 commit 都跑全量验证。研究项目不硬套编译、嵌入式未实测必须如实列待验证。 |
| 正式同步/接受 | 只能从已验证候选构造提交；实际回读与 M2 前缀检查；重复/丢响应可核对恢复；接受是另一个显式授权动作，不允许自动交付。 | 普通 Git push 保持现状，外部写入导致不再符合受管基线时报告事实；不能阻挡所有直接 push。 |
| 中断/接续 | 状态可重建，真实任务/run/候选区分；无授权不重启、不续时间、未知不得称成功。 | 用户继续工作/更换工具或退出系统；不需开机服务。 |

后续判断是否需要 Windows 服务：只有实验确认普通入口确实不足，且用户愿意承担权限/运维成本，再研究受保护记录或独占身份。R1 不因同用户可以绕过而升级权限；把这个事实作为结果。必须写入报告的限制：`mode=lab-protocol`，`processControl=owned-job-only`（Windows 实测前 unknown），`ledgerTamperProtected=false`，`gitWriteIdentity=unknown`，`formalSyncAuthorized=false`（生产/真实 GitHub）。在普通终端、客户端、外部 AI 不运行受管进程时进度只显示最后已知事实/未受管，不捏造百分比或监听聊天。

## 4. 最小实现方案（D02–D05）

现阶段只增加 `core/workflow/`，不修改 `core/control`、Desktop、既有 TS 管理语义、profile、R0-A 侧车。选择复用 Node 24（Windows 已有，内置 TS type stripping 可直接执行现有 M2 原件，不引入 npm 依赖/安装 UI）；轻量 `pais-lab.mjs` 仅 Node 标准库、Git CLI 与已有 M2 parser。避免重新用 C# 实现全量 M2。现有 .NET 10 用作实验产品与一个小型前台 Windows Job runner；不新增第三方包/runtime、SQLite、数据库、服务。发布方式为研发阶段原生 CLI+现有 SDK，不是用户产品部署；后续若需统一 .NET 单入口另行设计。实际 Node/.NET/Git 不具备即明确 block，不自行换方案。

模块：
- `core/workflow/pais-lab.mjs`（CLI 解析/展示）；`git.mjs`（固定本地 lab repo/ref/readback/对象检查）；`contract.mjs`（用 management.ts 审核合法状态、哈希/批准/前置和范围）；`workflow.mjs`（begin、submit、accept、resume 以及单写入与意图恢复）；`state.mjs`（本机状态/运行证据读写）。从本仓固定 TS 模块 import parser/append/replay/workValid/sameHistory，不依赖桌面依赖目录；禁止另造共享任务 schema。
- `runner/` 独立最小 net10.0-windows console：只为实验 **预先核准固定验证命令** 创建 Job/退出/超时/停止，保持 caller 同一普通身份，无提升；不通用脚本、任意用户 exe 或 AI 代理。仅原生 P/Invoke/SafeHandle，无服务/IPC/数据库。
- `lab/`：初始化模板、固定实验设计与独立向量、测试故障脚本；模板初始 Program.cs 是明确待研发的 skeleton。独立验收器/固定 profile 位于 authority（摘要校验，不宣称 ACL），另用纯 Node test/实际 Windows 脚本验证协议与负例。
- `tests/`：Node 原生 test runner，实际本地 Git/M2、Windows Job、候选内容/日期/范围/端到端实验；既有 core/control 测试仍原样运行。

### 4.1 事实源与最小数据

| 权威或观察 | 位置及语义 |
|---|---|
| 共享代码、设计、任务与验收 | 实验 `remote.git:refs/heads/main` 的 Git 对象 + 单一 M2；真实 GitHub 仍是实际项目共享存档，本次不访问其他仓库。 |
| 原始研发现场 | `work/` 本地 Git 工作树/HEAD/index/未提交/未跟踪。系统读取、显示差异，不自动修。 |
| 执行证据、同步意图 | 实验 `state/`（普通用户可访问）：`lab.json` 一次登记；`active.json` 当前 workId/approvedDesignCommit+sha/contractSha/startCommit/start at/deadline/lastStep/latestRun/candidate/expectedRemote；`runs/<runId>/result.json`、log（起止、命令argv摘要、退出、candidate/tree SHA、verifier digest、tool versions、stdout/stderr 摘要）；`intent.json`（operation/id/R/最终 M/C/receipt state）。这些不是另一套项目任务/决策权威，不覆盖 M2。 |
| 现场冲突 | 任何 M2/stored/actual Git 或恢复未知冲突明确显示并停止受管写入；不能通过改状态文件宣称通过。 |

固定 JSON schema 每个 `pais/r1-lab-*/1`，必填关键字段、未知/重复属性、非法路径/ID、非规范 SHA 拒绝；UTF-8 真实字节哈希。短写采用同目录临时文件+flush/rename（在 Windows 测试），保留上一版；不直接覆盖坏数据。单写者以 state 内原子排它锁/运行身份+时间，重复入口拒绝；崩溃残留不得盲删，需确认无活跃拥有者、无待结束 Job、核对 durable intent 与远端、经明确 recover 才可重新进入。读操作并发无需长锁；stop 只写当前 run 专属 cancel marker，不阻塞在验证/锁之后。无后台服务，无扫描全盘。日志本机，每 run ≤1 MiB，过限停止并记录，不读客户原件/凭据。R1 同用户可伪造记录，验证器/合同摘要是完整性检查，不是不可伪造签名。

### 4.2 用户可见入口（实验专用，不替换 R0 CLI）

统一 `node core/workflow/pais-lab.mjs <op> --root <lab绝对路径> [--json]`。无 root 不能扫描，路径只准已登记 lab。每个命令返回实际状态及 error code，0 代表动作成功或只读观察，业务/前置拒绝=3、参数=2、环境/存储/未知同步=4。禁止“成功”仅凭设计存在。普通研发过程只需要 begin、submit、owner accept 三类控制动作（首次 init；下一任务需要明确 authorize；状态/恢复为按需，不要求每次编辑调用）。

| op | 确定行为 |
|---|---|
| init | 用户指定空根，建立上述实验项目、固定 authority/初始 M2/remote/work、独立 ID，赋予 T1 条件授权；返回真实路径与基线。拒绝覆盖，不大范围搜寻仓库。 |
| authorize --work ID | 实验 owner 显式动作；只对预定 LAB-2、前置有效接受才在 M2 分配，不能自动分配任意任务；管理提交正常回读。模拟角色必须明确标记 test owner，不是本系统生产权限。 |
| begin --work ID | 在干净、仅落后可安全对齐的 work 及已核对 remote 上检查实际 M2 assigned + effective acceptance + approved decision/固定合同/预算；生成 M2 start 管理提交并同步/回读，安全快进 work。若 dirty/分叉保留现场并拒绝。记录 startCommit 与实际 deadline（每实验任务最长20分钟；暂停不自动延长；不足返回 blocked/expired）；一个任务一次 start，不能自己续期。 |
| status | 只读显示真实项目/ref/远端 head、本地 HEAD/dirty、工作 state/最近步骤开始/停止/证据、候选/验证、未决同步/剩余时限/可行下一步与未知。外部 AI 编辑仅 Git 观察/最后报告，不虚构执行细节。未初始化路径只提示。 |
| submit --candidate <fullSHA> | 自动进行 scope+前置/期限检查、独立验证、生成证据、构造 M2 submit 与候选相关的正式同步意图（§4.3），拒绝未验证/错版本/超时/未知/冲突。真实 Git 代码提交仍由研发者自己完成。失败保持原工作/远端不变，不自动修代码、不自动重试。 |
| stop --run ID | 只对该 lab 正在执行的验证 run 写 stop 请求并观察结果，实际 run 结束才称 stopped；没有实际仍活的受管 run 明确未受控。不终止外部工具。 |
| recover | 读取历史/actual remote/HEAD/dirty/Job 最近证据及 intent，核对并恢复可知状态（不自动执行验证、推送或启动任务）；没有未决意图且 work 安全可快进时可显式对齐；不覆盖脏/未推送；不清除未知以强行继续。 |
| accept --work ID --candidate SHA | 实验 owner 单独动作，检查远端实际有效 submitted 精确候选及受测证据，验证仍适用并 append reviewAccept，管理-only 提交、推送与回读；不得自动 accept/authorize 下一工作。 |

研发时钟：本系统 R1 实施窗口与实验项目 work 预算独立。实际开发 AI 可以继续普通编辑，即便任务预算已超，受管提交会拒绝；不声称已经硬停止外部 AI。实验恢复不重开聊天、状态不依赖 harness。重新授权另设真实 M2 事件，不自行延长；R1 只测试预定两项工作。

### 4.3 精确候选、远端同步及未知恢复

1. R = 已回读管理 start 提交（当前权威 remote main）。C = 研发者本地显式完整40位 SHA 的 commit，必须在实际 work main 的历史中且 R 为祖先；不以工作树目录的实时内容为验证输入。遍历 R..C 全部新 commit，线性父链（拒绝 merge/替换对象/额外祖先），逐 commit 检查允许路径（仅 Program.cs；禁止改变 M2/设计、构建项目、验证器、Git 配置、其他文件，即使后续 revert 也拒绝不允许历史），拒绝 symlink/submodule/LFS/特殊 mode、外部 hook/filter/凭据。记录未提交内容未被纳入。C 不满足时不改变工作区，报告修改或选择候选的原因。
2. 独立 clone `--no-local --no-checkout` 从实际本地 Git，checkout --detach C；不共享对象、index 或 worktree；验证普通 .NET build 和固定向量，运行器只允许经固定 profile 核对的实际 dotnet 路径、cwd=独立 clone/argv=固定 build 或固定测试调用。禁 shell、任意脚本，清除 GH_/GITHUB_、Git 认证覆盖及不必要的环境；不读取用户账号，不使用网络依赖。编译产物在隔离 clone；测试失败不进入同步。验收结果与 C/tree、validator hash、实际 tool versions/argv、exit code、时间、日志绑定。候选不决定测试标准；不能拿不同 SHA 的成功日志冒用。此为良性环境中的关联证明，非恶意代码 sandbox/不可伪造证据。
3. 在独立 clone 中基于 C 的真实 M2（必须等于 R、无 candidate 修改）调用 `append` append submit 事件，包含 C 的固定 local reference/version、实际证据摘要。形成 M，且 M 的唯一 parent 为 C，M 与 C 的树差仅 M2；验证 M2 sameHistory+parse replay、提交正确状态、R→M 是 fast-forward。普通研发 work 不自动改、不在用户目录把管理 commit 混入 dirty 代码。这样一个正常 Git ref 更新同时包含真实 C 和 refer C 的管理事件，无跨 Git 仓库虚假原子性。接受、开始、分配同样用管理-only commit / 正常回读。
4. 在 `state/intent.json` 原子存 id / R / C / M / payload digest 后才调用正常 `git push <明确绝对 bare path> <M>:refs/heads/main`，先 `ls-remote` 核对 R，后回读 ref 恰为 M 及 M2 对应唯一事件、证据版本。禁止 force、额外 refs、真实 GitHub、改变全局 Git/GCM/SSH/gh。实际本地 Git 环境隔离（不改用户全局，固定本地 fixture identity，禁 hook，GIT_CONFIG_NOSYSTEM/独立空 global config、固定绝对 Git，清理 Git env，GIT_NO_REPLACE_OBJECTS，非交互，短超时）；仅 local bare transport，不访问外部远端。非强推无法保证所有外部并发之间的 CAS；实测已变化的 R 拒绝、分叉 push 拒绝；回读不符=unknown/conflict，不能口头说成功。
5. 丢响应/崩溃：recover 若 actual head=M 且事件/摘要一致，记 receipt、不得重复 event；actual=R，记录尚未确认/not-applied，在明确授权及核验相同意图后允许同 operation 一次重试，不能新建 ID 盲推；若异于 R/M 或无法读取，保留冲突/unknown，阻塞，不盲重试/覆盖/重写。R1 不重构生产同步。M2 与候选的固定关系不变；若 work 仍干净且仅落后 fast-forward 到 M，否则保留原现场并显示待对齐，验收记录由 remote 真实决定。
6. **反例**：另一个普通用户 clone 可以不经系统直接写 bare remote；本次只验证这种情况下受管入口发现期望基线/日志变化并拒绝，不提供后台检测或 remote 写入独占。不得为了使测试通过安装强制 hook 或改真实权限。

### 4.4 前台验证命令的时间与停止

Windows 用普通用户 net10 console 小 runner；独占、unnamed、non-inherit Job，KILL_ON_JOB_CLOSE，禁 breakaway，使用 CreateProcessW + STARTUPINFOEX + PROC_THREAD_ATTRIBUTE_JOB_LIST + CREATE_SUSPENDED 建立时加入，校验 IsProcessInJob 后恢复，明确 native error，失败不降级为按名字 kill。只运行固定构建/测试 profile（额外一项明确标记的测试树，sleep 及父子孙用于 stop 反例）；不使用 LocalService、Token impersonation、Named Pipe、安装、后台服务或新用户。runner 启动/退出记录 PID/creation、startedUtc、单调时限、activeCount/exit/lastObserved，1秒内轮询 run-specific stop marker；单次验证命令≤120秒、整个验证≤180秒（不超过 task 剩余时间），超时或收到 stop 请求终止此 Job，须实际确认 Job active=0（2秒发起，5秒确认；未确认 blocked）。记录根退出但子存活不冒充结束，关闭最后 Job handle 清理纳入的进程；若 CLI 进程退出导致 runner 暂存，runner 仍受独立时限/stop marker，不能无限存活；runner 被终止时独立 Windows 观察确认 Job 子孙消失。未知状态不能给正式许可，不按 PID 盲杀。实际只测试本次创建的进程，不声称控制浏览器/其他 IDE/AI。日常构建完全可绕开 runner；无需连续监控。若宿主 Windows API/环境不支持则阻塞该验收，不安装替代方案。

## 5. 有界实施合同（D06）

本轮只冻结设计；旧工作取消，新的 `r1-workflow-lab-20261225` 首次仅 planned。负责人另行明确授权分配/本地接续方可开始；不可从 PROJECT_VIEW 或旧指令得到授权。正式开始前核对 main/原件字节摘要及依赖 R0/R0-A 有效接受，保留脏/未推送/ignored、未拆分的原目录；安全对齐独立候选。预检 Git、Node24、.NET10、Windows10/11 x64 支持；缺项记录，不安装额外工具/服务、不修改真实账号、不能改架构。设计方已定技术与两个任务向量；执行者只实现、验证、记录有限范围的普通细节。

依次进行：
1. 检查固定输入和真实现场；建立隔离根、模板和实验 M2 以及预检证据；不碰其他工程。
2. 实现最小工作流与 bounded runner、固定外部验证、实际版本/同步与恢复；先通过自动基础用例。
3. 真实开展 LAB-1、修错、中断、接续、验收及 LAB-2；实际反例、普通 Git 对照、Windows 本机真实进程验证。实验过程由系统入口实际约束，不接受实验记录预制/仅调用测试替身。进度和日志逐步记录。
4. 完成或不足如实固定候选与逐项证据，普通 main 代码/共享记录提交及回读；实际 M2 start/submit/block；严禁自接受或进入下一阶段。若尚未完成实验而时间已尽，留明确最近证据/剩余，不自动新开任务或续窗口。

**首次实际实施窗口上限 150 分钟，单次实验≤30分钟，每15分钟及实质步骤报告当前工作、实际完成、最近证据、剩余时间、阻塞。** 包括预检、实现、真实实验、同步/报告；完成、阻塞、到期、用户取消即停。不得另开对话/背景任务/擅自改验收为通过；用户不需要重启/管理员操作。允许改动仅 `core/workflow/**`、`project/verification/R1_WORKFLOW_LAB.md`、`project/STATUS.md`、`project/PROJECT_MANAGEMENT.json`、`project/PROJECT_VIEW.json`，禁止改 R0/R0-A、Desktop、冻结设计、其他项目、真实权限、真实 GitHub 测试仓库。临时实验 Git 工程不提交整个目录（仅初始化模板、外部验证器、脱敏结果、精确实测对象 SHA/必要 diff/命令/日志摘要；本机保留原件及可复现实验脚本，交接报告定位但不外泄私有路径）。额外 Desktop 三项未通过及 profile 冲突保留，不为测试修改真实业务状态。

## 6. 验收矩阵：实验驱动而非技术堆叠（D07）

E01–E12 必须逐一实际通过，缺失/失败必须如实 blocked。非 Windows 研究原语不能代替 Windows 本机运行；实验的真正代码编译和独立验证不可缺。每项记录固定源码候选、研发行为、执行命令/版本、实际输出/退出码、前后指纹、时间/证据引用与未覆盖范围，允许验证负例发生拒绝作为通过。

| ID | 必须观察到的事实 |
|---|---|
| E01 无损与接入 | R0 13/13、R0-A 7/7 回归；真实原 Project-AI-Sys 工作树/index/未提交/ignored/profile/真实 Git config/绑定侧车不受影响；实验 unique canonical root/local bare repo/work clone 正确识别；已有路径/错远端/重解析点拒绝。 |
| E02 设计与分配门禁 | 使用既有 M2 parser 严格核验真实有效分配、批准 hash 和 workValid 依赖；错误/截断历史、少/重复事件、错设计/版本/工作/范围/过期、LAB-2 未经接受/授权/重复 begin 均入口拒绝，Git 不变。保留原历史完整前缀；测试复制独立 M2，不把真实 v1-w08 改成 active。 |
| E03 真实 LAB-1 研发 | 真 baseline skeleton、真实增量源码、至少一个确切 commit；实际 build+独立有效向量通过；实验 owner 明确授权；普通编辑/commit 与系统无冗余审批。 |
| E04 失败整改/版本证据 | 故意大端或符号错误的实码候选实际失败，保留 log、远端不变；修复成新 C 成功，旧证据不同 SHA 不可冒用；工作区在 C 后有额外 dirty 的反例仅验证 C，原文件/index/HEAD 不受影响。 |
| E05 作用范围 | 真实超范围提交/额外文件、篡改 M2/设计/验证器、非法 ref/path、先改后 revert 的提交历史、wrong SHA、merge 反例通过拒绝；允许的 Program.cs commit 正常。 |
| E06 停止与接续 | 真 Windows 受管测试树 root+child+grandchild 超时/stop/runner 关闭后确认结束，根退出不等于全结束，外部对照程序仍在；同时真实 LAB-1/2 中断时未提交修改保持，新 CLI 无聊天上下文读取状态、继续完成；过期不得自动继续正式提交。 |
| E07 正常同步与证据对齐 | 真实 M2 start/submit；C、M、R 版本关系及差分证实，正常 push bare main 并回读正确 SHA/唯一 submit；build 失败或证据缺失不会触发推送。 |
| E08 未知与冲突 | 在另一个 disposable lab/remote 模拟传输完成但未记录响应（真实 push 后终止记录步骤），重启 recover 真回读同一 M、防重复事件，不自动重推；实测外部普通 push 可绕过、远端变更触发入口拒绝、非快进拒绝；不声称全局强制。 |
| E09 独立验收与第二任务 | 模拟实验 owner 显式 reviewAccept，仅真 submitted+C+证据；先验 LAB-2 被拒，LAB-1 接受后也不自动开始，独立 authorize 后真实 LAB-2 增量源码/回归+非法输入实际通过、同步、显式接受；历史和第一次接受候选均可查询。 |
| E10 低负担对照 | 平行普通 local repo 同一类小需求编辑、build/test、Git commit；比较真实操作数、耗时（开发/验证时间与控制开销分列），要求正式任务常用动作不超过 begin+submit+accept 三类，首次 init/单独授权及异常 recover/status 按需；不要求每次编辑/commit 调用，无管理员/服务/开机/重启、原工作可继续。目标控制开销≤60秒（不含实际构建/测试/用户等待）；若因系统造成明显阻碍或必需操作超目标则保留证据并 block。 |
| E11 状态与恢复 | status 区分 work state、run state、candidate、实际 remote/expected 和未知；读取不写业务文件；损坏本地记录/锁、异常关闭/intent 残留都不假成功、拒绝重复写、可保留现场；不经真实许可不重启，也不称外部 AI 已被停止。 |
| E12 真实交付与边界 | 完整实验研发记录包括两个真实任务、失败/修复/中断/接受，报告绑定固定候选及原件；保护 M2 完整历史和实际路径，回读 main；实际贡献/失败/风险、测量和能力级别透明，R1 未实现生产 GitHub 安全独占、外部 AI 强制、OS ACL 防篡改、完整 UI；不新派任务或进入 R2。 |

## 7. 对后续路线的修订（不授权实施）

原 R1/R2 的先后次序调整：R1 用最轻机制验证从任务到验收的纵向链路及真实价值。R2 依据 E01–E12 具体缺陷收敛真正需要的通用候选/证据与接续，允许验证类型（研究、编译、仿真、硬件）按项目批准；不要重复建设 R1 已证实可复用模块。R3 仅在用户确实需要并允许独占正式写权限时做真实 GitHub 双账号/私有仓库权限反例；不将普通管理入口称作不可绕过的正式同步。R4 用 Project-AI-Sys 自身一件真实、有限、有现存缺陷任务做端到端验证，并另行授权的其他一件工程对照用户负担。Desktop 按效果再做，不将 GUI 当能力证明。服务/SQLite/独立账户/系统重启保留为需证据的备选，不成为默认依赖。任何后续阶段需设计定案及明确授权，不自动启动。

## 8. D01–D09 设计冻结检查（D08–D09）

D01 §1–2 真实已知失误、实验任务及实际设计原语；D02 §1/4 选择最少依赖/旧组件重用；D03 §2/4 真实工作、接口/数据/顺序；D04 §4/2 版本/M2/独立记录/恢复/不改旧工程；D05 §3/4 三层强制与真实风险；D06 §5 唯一工作及前置、范围/预算；D07 §6 真实实验与对照矩阵；D08 本文件与既有设计门禁字节 SHA-256 进入 M2 新合同、现行 AGENTS/STATUS/INDEX 更新，历史冻结原件不改；D09 负责人明确委托研究并确定、同步本方案，**批准仅为设计定案，新的工作 planned，等待负责人明确实际实施授权**。结论 PASS FOR DESIGN FREEZE；设计验证不是 R1 实现验收，不代表真实 Windows、本地 AI、GitHub 安全控制已验证或已开始。若现实与设计冲突，执行者提交反例后停，由设计责任方判断；不能自行另换架构、增加依赖、弱化验收。
