# 本地接续命令

## R4 · 先只读查看

在本系统可信副本根目录执行。REPO 换成要查看的本地工程目录。默认无须账号、配置文件或 Hook。

```sh
node core/continuity/pais.mjs preview REPO
node core/continuity/pais.mjs preview REPO --json
node core/continuity/pais.mjs preview REPO --source refs/heads/management docs/PROJECT_MANAGEMENT.json --work example
```

只读本机，不会 clone、fetch、安装或注册。显示 HEAD、未提交差异、管理文件、工作状态和建议。跟踪引用是缓存。其他设备未上传内容、实时远端、环境和当前验证仍待核实。只读查看不发许可，未知不等于没有要求。

默认探测 project/、docs/、docs/project-management/current/。明确指定的分支或文件缺失时不会切回默认位置。多来源或历史不兼容时保留原记录。worktree、浅克隆、无 Git、自定义配置等情形可能只显示有限信息。不要为了使用工具重置现场或改配置。

程序入口 preview.mjs 的 observe 接收独立只读客户端提供的固定版本。files 按检查的相对路径提供 Buffer，确认不存在的路径传 null，读取失败不能伪作 null。runs 需包含 repo、ref、oid、workflow、run、attempt、status 和 conclusion。仅使用精确目标和作业尝试展示工作流状态。调用方负责核实来源及版本，程序不会执行项目脚本。

## R3 受管操作及 R4 限制

无 M2 仅靠 entry 的例外限于显式批准的本地 bare 实验。GitHub 受管写需规范位置的有效结构合同。其他位置可观察，不放宽正式复核。管理文件变动或未知时暂停受管操作，普通本地编辑照常。

当前交付是可运行的 CLI 和隔离实验，未在用户工程中安装。只依赖 Node 24 和 Git。GitHub 指定身份保存另需已登录且支持按用户名取令牌的 gh。使用独立可信副本中的入口。普通编辑、编译、commit 不要求调用工具。一个产品沿用一条批准的研发主线。

## 快速复验

在管理系统仓库根目录运行。第一条只创建临时工程，执行真实 Git、Hook 和双副本实验。第二条在完整 main 克隆中另行只读核对 GitHub，无需登录。外部命令失败请保留输出和运行版本。不把软件模拟当作真实账号写入、实板或负责人接受。

```sh
node --test --test-reporter=spec core/continuity/lab.test.mjs core/continuity/intake.test.mjs
node core/continuity/public-read.mjs
```

## 第一次接入

以下路径是操作示例。目标必须是普通完整独立克隆，已有 origin 和分支。先选对项目、账号、完整 ref、工作条目和到期时间。建议用只读副本熟悉流程。将以下示例存放在目标工程之外，保存前按实际条件修改。接入会在目标 .git/pais-r3 下创建本地文件，不在项目源码目录建新管理台账。

```json
{
  "schema": "pais/continuity/1",
  "transport": "public",
  "repo": "ch3758134-prog/Project-AI-Sys",
  "url": "https://github.com/ch3758134-prog/Project-AI-Sys.git",
  "ref": "refs/heads/main",
  "account": null,
  "product": "management",
  "work": "r2-closure-20261226",
  "mode": "observe",
  "entry": "project/STATUS.md",
  "paths": ["project/STATUS.md"],
  "until": "2026-12-26T00:00:00.000Z",
  "temporary": false
}
```

- public 只有 observe，示例期限已过仍允许观察。github 使用 HTTPS、精确仓库名和 account 对象，字段 login、id、ownerId、repoId 均为字符串，数值 ID 为十进制，从已有绑定及 GitHub 核对取得，不要填令牌。选择固定账号读取 /user 和仓库并限定本次 Git 进程，不切换 gh 或写全局配置。私有真实写入须先取得该项目授权并验证现场。lab 只用于显式批准的本地 bare 实验，url 是其规范化绝对路径，account 为 null。
- develop 是限时授权范围。paths 使用精确文件名或末尾带 / 的目录，逐提交检查。不能给本地人员追加比结构性 M2 更大的范围或时间。若有 M2，受管工作须是 active 且具备有效前置、明确授权合同、批准决定、固定设计和预算。begin 仅本机准入，不替 M2 执行 start。无 M2 的本地 bare 实验需要明确的已有接续文件，不能用其代签接受。产品、工作和分支由批准资料选定，不从最新提交或用户名推断。
- 每个副本需单独绑定。工作变更时先处理未决状态，卸载本工具 Hook，detach 保存本地历史后再绑定。跳转产品前先核对现场。共享工作树、浅克隆、符号链接目标、替代对象库、额外配置、SSH 和多个 push 目标首版保守拒绝。优先准备干净的独立副本，不自动改写老工程。

## 日常路径

以 REPO 表示目标根目录，PROFILE 表示外部配置文件。Windows 路径带空格时加引号。

```sh
node core/continuity/pais.mjs bind REPO PROFILE
node core/continuity/pais.mjs resume REPO
node core/continuity/pais.mjs status REPO
```

status 不联网。resume 在线读取所选分支和必要对象，不自动合并、切分支或覆盖文件。先看 remote.oid、changes、comparison、origin、next、remote.management、verification 和 pending。remote.entry 是原接续文件路径和摘要，按该提交读取文件及授权。远端代码已取到不代表工具链可用。其他设备没有上传的内容始终未知。手工 Git 推送或第三方更新需重新 resume。首次观察没有已知回执时先核对差异，缺上下文不能自动继续。

获准研发且完成上述核对后，以下两条分别是本机开始和保存。中间照常编辑、测试和提交，提交说明或既有接续文件记录进度、已知缺项和下一动作。save 不会替你 add 或生成日常源码提交。

```sh
node core/continuity/pais.mjs begin REPO observed
node core/continuity/pais.mjs save REPO observed HEAD
```

observed 指上次已读回的版本，HEAD 在入口解析一次，两者也可直接给出完整提交。若远端已经推进，拒绝替换期望值。已提交版本为保存单位，未提交部分还在原设备。保存前检查最多 32 个线性提交，每个最多 200 个变化文件，普通 UTF-8 文本单件不超过 2 MiB。检查冲突、路径、常见密钥和 whitespace。二进制、子模块、LFS 指针、工作流、设计、M2 文件等需要专门处理。敏感规则不保证识别所有秘密。需另查工程自身的必需构建、测试和已有 Actions 触发成本，不自动调度测试或购买额度。

## 异常和可选操作

所有操作的前缀是 node core/continuity/pais.mjs，命令后紧接 REPO，再接参数。输出为 JSON。参数错误退出 2，拒绝或待核对退出 3，正常退出 0。退出成功仍须区分保存、验证、提案与接受。

|命令|行为|
|---|---|
|install / uninstall|显式安装、卸载当前副本的 pre-push。已有自定义 Hook 不覆盖。Hook 内只做快检。实验仓允许通过本地校验的普通 push。GitHub 无法凭普通 Git 推断账号，安装后需使用受管 save。已有其他 Hook 不兼容时先停止，不要删除用户配置。|
|reconcile|写回执未知时先执行。confirmed 表示精确到达，included 表示已包含但对方又推进。unchanged 或 conflict 保持未决。任何情况均不自动重推。|
|abandon REPO 意图ID|已人工确认原请求结束、核实旧值或冲突后关闭未决意图，不撤回远端，不标成功。再显式重做。|
|unlock REPO 锁ID|异常退出后查看 status.writer，确认同机原 PID 已不存在才可显式恢复锁。PID 不明不抢占。恢复后先 reconcile。|
|halt REPO paused 或 cancelled 或 completed|停止后续受管工作。不会终止外部 AI、已发出的传输或操作系统进程。保留读回能力。|
|detach REPO 工作ID|需要无未决写入、已卸载本工具 Hook。按 ID 匹配后将侧车保留为 .git 下的本地归档。|
|handoff REPO new 文件…|仅 temporary=true 的隔离 lab 实验允许。选定普通文件在临时索引形成独立快照，后续以先前交接 SHA 替换 new。同一工作一个短期位置，未选文件不自动传，原索引和主线不动。不支持删除快照文件或自动清理。|
|inspectHandoff|另一副本取回短期对象。核对 oid，先用 git show 查看所选文件，再在隔离副本恢复修复并重新验证。不要将半成品整段并入主线。|

## 验证和交付

```sh
node core/continuity/pais.mjs verify REPO COPY DIR PIN ACTOR SHA
node core/continuity/pais.mjs submit REPO COPY DIR PIN ACTOR SHA
```

使用 [R2 协议](../../project/verification/R2_CLOSURE.md) 的独立验证副本 COPY、外部原件目录 DIR、当前可信摘要 PIN、执行者、候选完整提交。两个目录均需规范绝对路径。真实工作过期禁止复用历史授权。必须匹配远端 M2 字节、核验目标和候选树。只支持 R2 已覆盖的 main 合同。verify 的成功回执只供观察，不能跳过 submit 的重验。submit 只针对当前已保存且工作仍有效的候选生成固定 M2 提案，交由现有管理流程追加、回读和负责人决定。没有自动接受、发布和生产写许可。

前一项接受可用对应工作 ID 在独立观察副本查询。返回 source-record-only 只证明管理记录中的有效源码引用，不能确认安装包、实板、所有外部更新的来源或负责人真实身份。客户端未运行 Hook、直接 API 更新等只能在下一次比对时发现可见差异。


## D3 · 本机跟踪与保存预检

打开已有独立副本，点“记录停点”，可选择工作或资料、填写下一步并保存到本机。跟踪信息只在应用数据目录，按副本、仓库与分支区分。停点不备份文件，不代表原任务已开工。暂停跟踪、移除最近入口、解除跟踪各自独立。备注不进入交接摘要。不要输入凭据。

在原 IDE 修改或提交后点“刷新现场”或“保存预检”。后者会重新读取现场，默认对比该分支本机缓存。展开“与 GitHub 实时核对”可按明确账号只读核实当前分支目标，不会 fetch、合并或上传。检查结果对应当时的版本，现场变化后需重查。若未提交的同一路径同时在暂存区和工作目录修改，余量只计一个路径。风险提示包含中间提交，即使最后已撤销也需复核。识别规则有限，不证明没有敏感信息。

同一核心的离线入口为 Node 24 下的下列命令，无需绑定或 Hook。第二个参数可选，须用项目真实工作 ID。省略时不会将普通提交自动归属某项工作。

```sh
node core/continuity/preview-save.mjs REPO
node core/continuity/preview-save.mjs REPO WORK_ID
```

JSON 的 plan.base 是比较基线，plan.head 是本机候选。退出码 0 表示所检查范围未提示问题，2 为用法错误，3 表示有问题或范围未查全，4 为现场不可读。任何结果均不授予写入许可。无基线、远端对象未在本机、历史分叉、非规范记录、合同过期均需单独核对。D3 不调用上述 R3 的写操作。

## D4 受管进度保存（技术候选，真实私仓尚未放行）

参见[本轮合同](../../project/design/DESKTOP_D4.md)。在只读接手页进入「受管同步」，可运行隔离演练。命令行等价入口为 Node 24 执行 `node core/continuity/managed-cli.mjs exercise`。另可用 `node --test core/continuity/d4.test.mjs` 和 `node core/continuity/d4-burden.mjs` 重现故障试验与交替计时，不需要令牌。不得用现有业务工程作为实验目标。

受信安装的 CLI 接受 `动作 独立副本 [核对过的完整提交] [新副本父目录]`。inspect 只读。enable 仅在基线完全对齐时安装该副本保护。日常编辑与 commit 无附加步骤。save 只保存已核对的已提交进度。桌面使用页面展示的版本，交互 CLI 可在调用时取当前版本。禁止把交互入口当作无人值守任务授权。停止用 stop，resume 重核授权。receive 要求指定所选副本的当前提交与另一个父目录，独立读取远端并新建副本，不转移凭据或写许可。detach 保留本机回执。已有不兼容钩子或配置时不修改原件。

pending 仅允许核对，reconcile 不发送。只有在原副本停止、原计划过期、已核对远端未变且负责人查明未送达时，才可执行 closeUnsent 并以原意图 ID 代替提交参数，再核对一次并记录未确认关闭。不会退还发送次数。若远端分叉、状态不明或原副本丢失，保留证据人工处理。unlock 只处理确认进程已退出的锁。

登记仅由安装负责人维护在用户目录下 .project-ai-sys/d4/approved.json，禁止从仓库或渲染页导入。schema 为 pais/managed-targets/1。qualification 为负责人独立核验的专仓回执声明，包含两个不同私有实验仓、两位指定用户的前后版本、回读及接续记录，没有内置样本或默认通过值。它依赖可信本机管理，不防故意篡改。targets 每项要求绝对 root、product、repo、url、ref、private、account（login、id、ownerId、repoId，数字以字符串表示）、work、base、paths、until、limit、actor（日常交互为 interactive）、direct、effects 和 effectsApproved。仅 github.com 标准 HTTPS 与既有 main。要求本机 gh 支持指定用户和禁刷新。范围或工作流有变即重新核准。授权到期、缺少专仓实证或设置不明时不得实写。尚未交付、接受或启用 D5。


### 专仓验证与非交互发送

正式资格生效前，独立实验只允许安装负责人显式登记的 private-experiment。必须另核对费用和外部集成，明确 dedicated、private、effectsApproved、direct 均为 true，feeCeiling 为 0，limit 为 1，paths 仅含 src/，且满足同样的身份、权限、时限、活动工作与独立批准设计要求。基线必须无 .github/workflows 文件且已具备 project/PAIS_D4_PRIVATE_LAB.json。后者要求 schema 为 pais/private-lab/1、dedicated 为 true、repo、repoId 和 ref 与本机登记完全一致。单靠仓内文件不能获得授权。只能用交互终端开启、发送和另取副本。禁止在现有业务项目添加此标记。本次没有登记或发送真实专仓。

两个专仓各自从基线 enable，独立完成有意义的 src/ 变更并正常提交，核对 HEAD，保存一次，独立回读，另一副本 receive。记录授权用户数字 ID、仓库数字 ID、ref、before、after、readBack、received、操作 ID、时间、最终状态。仅由负责人审阅真实 GitHub 原始凭据以外的证据后登记资格。失败或不确定按上述核对，不做循环发送。

默认拒绝批处理写入。仅已通过真实验证且另有 actor 为 automation、actions 仅含 save 的明确工作许可，才允许非交互 save。必须指定确切提交，不能批量开启、恢复、解锁或解除保护。授权额度以许可为单位，发出前消耗，重启不重置。交互终端依赖可信本机使用环境，无法鉴别人和伪终端，也不尝试阻止故意绕过。
