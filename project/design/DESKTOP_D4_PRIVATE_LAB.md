# D4 双账号私仓实测与本地接续合同

这是 [D4](DESKTOP_D4.md) 的一次补充验证，设计按 [设计门禁](DESIGN_HANDOFF_GATE.md) 冻结。只下发一项工作 `desktop-d4-private-20261227`。本文件不赋予执行权，须同时收到负责人给本地执行端的接续指令。私有身份和目标由该指令给出，不发布到公共仓库。

## D01 入口与验收对象

管理库 ch3758134-prog/Project-AI-Sys，唯一主线 main。前置管理版本 d766880c41d1ef3097b9b5654b18ceef0f9aa16d，受测源码 afee7e1d1e1360f0701782f7450b1a1d588256d7。核对 [既有证据](../verification/DESKTOP_D4.md)、D3 接受仍有效、原 D4 为 blocked、补充工作有批准设计且尚未执行。核对交接指定的设计提交是远端 main 祖先、设计各文件 Git 原始字节 SHA-256 与 M2 一致，受测 core、desktop、依赖锁、验证入口与原受测版本一致。若实现已变，禁止沿用旧证据。严禁从历史任务中恢复旧时钟或把 blocked 当 accepted。

范围只补 Q02、Q03、Q05–Q08、Q10 的外部证据。沿用 Q01–Q10 标准。设计方已按 D01–D09 定案，本地执行方可写临时自动化、测试数据和证据，不设计新授权机制，不修改产品。公共管理库的报告同步与实验仓的产品实写是两条独立路径。

## D02 固定路线与设备

1. 仅在可信本机使用现有 Git、Node 24 和 GitHub CLI。使用新建的独立目录，受测工具由固定公共源码提供，不从实验仓执行脚本。已有工程或管理副本即使干净也不重置、不清理、不换分支。可在隔离目录对管理库作完整 clone。禁用 Computer Use、全局配置变更、分支迁移、常驻任务和任何额外费用。
2. 接续指令须给出 A、B 两个个人账号的 login、数字 ID、各自唯一新仓名、允许的协作者试验和时限。先查 Git、Node、gh 的实际参数支持、交互终端、可写的本机独立目录、双账号、管理库证据写权限和受控环境。没有第二台已授权设备仍完成全部单机项目。不得寻找未授权主机、建立远程通道或复制登录。
3. 支持的唯一实写入口为真实本机交互终端内运行固定受测版本的 `node core/continuity/managed-cli.mjs`。先在该环境确认 stdin 和 stdout 均为 TTY。可用临时串行脚本在同一终端以继承标准流方式调用 CLI，解析结果用状态回读，不以管道捕获实写输出。禁止伪造终端、禁用保护、直接调用内部发送函数或用 API 代写实验提交。若仅有后台执行器，生成可复核的本机一次性运行命令，在任何建仓或授权前报告阻塞。不得把账号令牌带入这条命令。
4. 先在独立的受测管理库副本根目录跑 `node --test core/continuity/d4.test.mjs` 和 `node core/continuity/managed-cli.mjs exercise`，检查 14 项及误推拦截、保留草稿、同版接续、临时清理；再做真实专仓。离线不能替代在线。

## D03 身份与接口

固定 github.com。先用 `gh auth status --hostname github.com --no-refresh --json hosts` 在内存中逐项查两个 login 的 state，不能只看退出码。对每个账号用 `gh auth token --hostname github.com --user <login> --no-refresh` 的子进程私有管道读入内存，只给对应的 `gh api --hostname github.com` 子进程设置 GH_TOKEN。每次变更前用同一凭据 GET user 对比 login 与数字 ID。不要把凭据打印、落盘、插入命令行、透传到第三方、Git 配置或日志。清除继承的 GH_TOKEN、GITHUB_TOKEN、GH_HOST、GH_CONFIG_DIR、Git 重定向、跟踪和调试变量。除 L02 明示的一次切换及恢复外，不得用 gh auth switch 改活动账号，不自动登录或扩权。受测 CLI 自己按绑定账号读取 gh，不能给它传入凭据。记录起始与最终活动账号一致；用相反账号先后做独立控制请求，验证绑定不跟随调用顺序。另列真实活动账号切换是否实测，不能用请求顺序冒充切号。

## D04 管理状态与本机原件

只用正式 `project/PROJECT_MANAGEMENT.json` 和 `desktop/src/shared/management.ts` 的 parseJournal、append、replay。已批准的补充工作由本地显式指令授权后，按实际版本和时间追加 assign（start=false）及 start，先同步管理库 main、回读再做外部变更。原 D4 保留 blocked，旧分配“外部只读”不改。本次另有独立边界，仅对两个专仓和管理库报告生效。禁止自行重复分配、重开已完成工作。正式启动前若有不可消除的前提缺口且可写管理库，可从 assigned 直接 block。

控制目录为当前用户 `.project-ai-sys/d4`。只增加与新专仓数字 ID、绝对根目录绑定的登记。若已有登记，先验证 schema、路径、链接、原件摘要，独占写、保留安全备份并原子合并，写前复核原摘要，禁止替换未知结构和已有 qualification。登记仅限本机，不写入工作树。每个外部动作前持久化操作号、账号别名、目标、版本、阶段和截止，完成后记录结果。若写结果不明，先停写，按操作号与实际远端核对，不能重建同名仓、盲重试或刷新许可。重启不重置额度。原始回执及逐项证据仅留本机私有目录。

## D05 建仓、初始化与权限

- 两个主目标均须为本人账号下的全新同名预定私仓。先同时核对两个账号及各自名下仓库，任何同名、重定向、身份冲突、权限不明都不接管，不加后缀、不删除。404 不能证明有权接管。只接受本次创建返回的 201 与后续 GET 一致的全新数字 ID。结果不明保留现场。不接管旧仓。严格串行。
- 各自凭据下执行一次 `gh api --hostname github.com --method POST user/repos --input -`，JSON 输入仅为 name、private=true、auto_init=false、has_wiki=false、has_projects=false、has_issues=false。核对 owner.id、full_name、id、private、空引用和管理权限。无模板、无导入、无 fork。确认无工作流、部署、收费和未知自动执行影响。如需关闭 Actions，仅限这两个本次新建仓，先核对 ID，再用仓库级 PUT actions/permissions 设置 enabled=false 并回读。不得动组织或其他仓库设置。
- 空仓没有 main，受管保存不能创建分支。**每仓仅允许一次基线初始化和一次 D4 保存**。初始化只含下节四个文件，父提交为空。固定全新独立 Git 工作目录、仅 origin、HTTPS 标准 URL、UTF-8 LF，临时 Git 身份仅用于当前命令。使用同账号、无凭据缓存、禁重定向、禁隐式标签和递归的 Git，认证仅进程级作用域限定到该 URL。先核对服务端空引用，初始化专用 pre-push 要求唯一 main、旧值全零、新值为基线 R，仅一次非强制推送 `R:refs/heads/main`。不绕过任何现有钩子。初始化后用仓主 gh API 及独立 git ls-remote 核对 main=R、默认分支 main、无其他分支、标签或限制。再在另一个全新完整副本启用 D4。初始化绝不计作受管成功。
- 只有接续指令明示允许时，才在 A 新仓临时邀请本人 B 账号。个人仓协作者可能拥有写权限，试验中 B 对 A 仅读。先证实 B 原无授权、无邀请。用 A 的 PUT repos/{A仓}/collaborators/{B}，核对本次新邀请、仓 ID、邀请人和受邀人 ID，再由 B 的 PATCH user/repository_invitations/{id} 接受。同仓双身份读回后立即撤销这一次新增的协作关系，并以 A 查协作者、B 读取私仓失败、B 访问自身仓仍正常交叉核对。仅清理本次确证的邀请或授权，异常中断也优先清理，不碰既有权限。权限不足、撤销未知则单列阻塞，不替代成模拟成功。

## D06 可直接执行的实验规格

每仓基线四文件，不能包含任何真实业务资料、密钥、日志或工作流。禁止复制管理库账本。以下以 A、B 表示接续指令给出的实际账号及仓名。

|文件|确定内容|
|---|---|
|project/PAIS_D4_PRIVATE_LAB.json|schema 为 pais/private-lab/1，dedicated 为 true，repo 为 owner/name，repoId 为新仓数字 ID 的十进制字符串，ref 为 refs/heads/main|
|DESIGN.md|固定正文说明该专仓只验证校准读数的文本转换、主线回读和独立接续，仅改 src/，不得用于交付。写明本次负责人授权、零费用、一次发送、截止和各验收条件|
|project/PROJECT_MANAGEMENT.json|按下段创建该仓独立有效 M2，唯一规范路径|
|src/reading.json|基线采用 {"unit":"mV","values":[250,1000,1750]}，结尾 LF|

实验账本精确复用受测 `core/continuity/d4-lab.mjs` 的 fixture 中 **建账部分** 和 `desktop/src/shared/management.ts` 的 append；不得调用会直接向实验仓推送的自制替代发送器。按真实临时工程填写 projectId、name、source.repo 和 source.ref=main。顺序为 define、goal、lifecycle active、decision、resolve approved、work、assign start=true。设计决定先于工作，前置为空。工作 ID 用 reading-a 或 reading-b，要求字段末尾另起一行 PAIS_DESIGN_CONTRACT_V1: 加单行 JSON。以 fixture 的实际结构固定 github.com、完整新仓名、refs/heads/main、对齐的 workId / goalId / designDecisionId、explicit-authorization、structural、D01–D09、有序的 allowedPaths=["src/**"]、DESIGN.md 原件 SHA-256。预算最长 90 分钟，产品许可截止不晚于实验工作和本轮总截止。授权来源必须注明本次负责人给定的实验授权，不能把授权写成结果接受。由脚本生成，序列化后重新 parseJournal 和 replay，必要时离线先验证工作资格。

登记文件 `~/.project-ai-sys/d4/approved.json` 使用 schema=pais/managed-targets/1、targets 数组。每个发送副本只登记一条，以下字段全部给出，每个目标单独生成且不得复用凭据。

- root 是接收基线的完整独立副本规范路径，product 为 meter-a 或 meter-b。repo 为实际 owner/name，url 为 https://github.com/ 加 repo 加 .git，ref 为 refs/heads/main。account 含 login、id、ownerId、repoId，后三项均为核验过的十进制字符串。
- base=R，work 等于该仓工作 ID，paths=["src/"]，until 为实际 UTC ISO 截止，actor="private-experiment"，dedicated、private、direct、effectsApproved 均为 true，feeCeiling=0，limit=1，effects 明写零费用、无工作流、无部署、一次主线更新并单独回读。不得填写任何生产 qualification。未核实影响时不登记。
- 接管前另留一份独立的旧基线观察副本，优先放在已授权第二台设备。接收端只做只读核验，允许独立 git clone 新目录取得 C 和核对原件，禁止把发送端本机登记、控制目录、令牌、写许可、工作区或 .git 目录复制过去。

## D07 验收顺序与证据矩阵

以下 CLI 动作均指 `node core/continuity/managed-cli.mjs <动作> <发送副本绝对路径> [提交] [接续父目录]`。先完成两个仓的 L01，再做双号核对。L03–L08 按 A 后 B 串行完成，禁止循环运行。操作前核对该仓的许可、目标、剩余次数、截止和现场。

|编号|操作与成功条件|
|---|---|
|L01 身份|两账号分别核验 /user、仓主、仓库、私有性、权限和唯一 main，交叉确认无权私仓不可读。错号、重名、非空仓、旧许可、无权限、缺条件必须停写。每仓获准一次初始化，记录 R。|
|L02 双号|完成 D05 同仓读、另一账号自身仓读及撤权。用 A→B→A 的隔离 gh 请求核验实际身份不串号。验证默认账号与绑定账号不同时仍按绑定发送。按下述受限切号规则实测，不得用仅查询两个用户代替。|
|L03 接管|基线 R 与本地 HEAD、API、Git 一致。无用户钩子、无旧状态。inspect，再 enable 指定 R，核对 protected 及正确登录名。实验登记在 inspect 可能显示 not-qualified 或 authorized=false，该字段用于生产页面；不得据此伪造生产资格，必须独立满足 experimentAllowed。|
|L04 研发|A 在 src/reading.json 中将数据转换为 V 和 [0.25,1,1.75]；B 独立变更为 µV 和 [250000,1000000,1750000]。解析、验证可逆换算和数组顺序，再用常规 git add 与 commit 创建单父提交 C。单独留一个未跟踪的 draft.txt。无额外业务提交。|
|L05 防漏|真实远端误推演练必须使用 git push --dry-run，明确唯一 C 和 main，启用原钩子，核验 Protected copy 提示并独立读远端仍为 R。dry-run 也必须用该仓主绑定凭据、精确目标并禁用凭据回退。不得为演示对 GitHub 裸推实写。原生非 dry-run 拦截、竞争、删除、断线、重复、停机故障由本机隔离套件覆盖。不能用真实私仓强推、删除或制造不明重复发送。|
|L06 发送|一次 save 指定 C，检查 confirmed、角色及绑定、remaining=1、未交付，独立 gh api 读取 git/ref/heads/main 并 git ls-remote 精确回读，H=C，C 的父提交为 R。检查另一仓和控制原件不变。不得用 Git push 或连接器替代 save。若 pending 仅 reconcile；unchanged、unknown、conflict、included 或超时一律保留证据并停止该目标，禁止补发、退还额度或假定成功。|
|L07 接续|在发送端执行 receive 指定 C 和所有登记副本以外的接续父目录，检查实际分配的新目录 HEAD、完整历史、R→C、文件、账本、设计摘要及独立换算；草稿不出现、无原写许可。第二台已授权实体设备另用本机同账号独立认证从远端取新副本，重复核对，原副本和未发文件不动。没有第二台则标明单机双副本通过、实体项未测并按阻塞收束。|
|L08 停止|记录 setup、commit、保存、回读、接续耗时和额外动作，分别列网络与本机。核对 used=1。stop 后不再发送，无未决才 detach，并验证原工具钩子移除、用户原件一致。仅撤下本次新增实验登记，保留账本、回执、原始证据及私仓，不切换默认账号。任何未决保留原登记和副本。|
|L09 收束|按 D08 同步并回读。全部所需实测完成才可提交待验收。结果不确定、关键实测缺失、未完成撤权、不同设备或真实切号条件不具备，分别列明并 block。不得将部分成功记作完整通过。|

L02 切号只在负责人随接续指令明示允许、初始活动身份恰为 A 或 B、确认无并发 gh 使用并能独占该短窗口时执行。初始若为 A，在 L03 已绑定 A 后执行一次 `gh auth switch --hostname github.com --user <B>`，重新独立核对默认身份为 B，再按 A 绑定完成 L04–L06，反之在 B 轮对调。此为一次性外部测试刺激，产品不得自行切号。以 try/finally 限定窗口并在 L06 后立即恢复原账号，核验恢复后再做 L07；若异常同样优先恢复。切号前若有环境覆盖、无法独占、旧账号异常，跳过切号并注明缺口。若检测到他人主动切号，禁止覆盖其操作。只在授权内切换与恢复，不增删登录、不更改 Git 配置。

本地原件含 UTC、操作 ID、许可摘要、两个用户及目标 ID、private、transport=github、ref、before、after、readBack、received、实际接续设备范围、限额、权限前后、版本和检查结论。不保存任何凭据或完整响应体。证据包仅本地私存，输出公开脱敏摘要及证据清单摘要。只在本机报告私仓地址和本机路径。

## D08 远端管理与停止状态

- 公共库只写 AGENTS.md、project/STATUS.md、project/INDEX.md、project/PROJECT_MANAGEMENT.json、project/PROJECT_VIEW.json 及新增 project/verification/DESKTOP_D4_PRIVATE_LAB.md。不得公开实验仓地址、第二账号、身份 ID、机器名、私人路径、私仓提交号或权限响应。不得提交临时执行脚本、登记、日志或凭据。禁止公开库保存个人环境备份。
- 管理库用 A 固定身份，现有获准通道在干净独立副本直接同步 main。已有受管保护或分支要求不允许时停，不禁钩子、不强推、不用另一路绕过、不建分支。按真实父版本核对远端，发现漂移停下比较。每次变更后核对远端精确 SHA 和文件。写入不明只读回，不自动重复。
- 顺序为启动记录、脱敏实测报告、最终状态。报告先独立提交取得固定版本 E。完整通过再将补充工作 submit，version=E，reference 指向公共管理库 commit/E，由负责人后续验收。若原 D4 的全部缺口均解决，仅按本次接续授权对原 D4 连续追加管理 resume 和 submit 引用同一 E，注明受测源码和补充任务。旧执行窗口不重启、不再运行代码。否则保持原工作 blocked，补充工作也 block，附已完成项、未决和恢复条件。不完整时不得伪造结果、取消或代负责人 accept。
- 更新五个入口，保留历史和真实受测源码依据，回放无活动工作、D3 接受有效、D5 不存在。跟踪相应 GitHub Actions，核对实际运行项和跳过项。若管理库本身不可写，保留本机未同步说明，不能报告已同步。失败不得无限重跑。

## D09 授权与硬停点

本轮仅为负责人授权设计方定案的 D4 补测。批准设计不等于启动、验收或生产许可。收到指定本地指令才可开展，限两个全新实验仓，建仓各 1 次、初始化各 1 次、受管发送各 1 次、仅指定双号之间单次临时协作并撤回、明示获准时一次受控切号及恢复。无授权目标不得碰。全过程限 90 分钟，单实验最多 15 分钟，预留最后 10 分钟清理和同步；每 5 分钟以内及关键节点报告已完成、正在做、下一步、耗时及阻塞。无新证据不循环。失败时先保全现场、收回本次临时授权、完成剩余独立安全核对后收束。禁止自行延长、启用生产、开展 D5 或安排后台续跑。

参考 [GitHub CLI 身份状态](https://cli.github.com/manual/gh_auth_status)、[指定账号凭据](https://cli.github.com/manual/gh_auth_token)、[gh api](https://cli.github.com/manual/gh_api)、[创建个人仓](https://docs.github.com/en/rest/repos/repos#create-a-repository-for-the-authenticated-user)、[协作者](https://docs.github.com/en/rest/collaborators/collaborators)、[邀请](https://docs.github.com/en/rest/collaborators/invitations)。
