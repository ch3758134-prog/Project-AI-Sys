# R1：最小本地受控执行——技术定案、实施合同与验收

现行设计决策 `design-ready-r1-local-control-20261225` ｜工作 `r1-local-control-20261225` ｜仅 Project-AI-Sys main  
接受前软件候选 R0 c7be250c10683b1016a3c2b647d347608a379fe3、R0-A 27cdcc995a173e8141ade38d1d032d217d76a0cc；正式接受提交 1096f1b418385f879744284bbe021989e3a8f4e0。原 [总体架构 §5–9](CONTROL_CORE_ARCHITECTURE.md)、[设计门禁](DESIGN_HANDOFF_GATE.md)、[正式验收](../verification/R0_R0A_ACCEPTANCE.md) 保留固定历史。**本文是 R1 唯一详细实施合同；本阶段不是整个系统交付，不启用真实项目强制模式。** 负责人明确要求设计方先完成验收、定案和 GitHub 同步，再由本地接续；不授权执行者选择另一架构。本文件及 M2 设计决定同次冻结，字节摘要由 M2 载荷记录。

## 1. 问题、交付目标与选择（D01/D02）

实际自身研发暴露：①任务曾连续十余小时、无确定进度及停止，现有提示和 M2 不具备进程约束；②旧 M2 曾被截断、丢28条历史后恢复，普通写文件不能成为权威；③原工作树存在未提交改动和旧 profile 索引冲突，必须无损；④本地 gh 缺工具造成 B08 阻塞，环境必须先查，两个真实账号已验证读身份但不是写身份；⑤ Desktop 额外测试484/487（两缺依赖、一旧 W08 active 硬编码与合法 blocked 状态冲突），测试不得绑定可变业务状态；⑥两个账号可见仓库不等于受管工程，真实绑定配置尚未建立。依据见 [阶段接受记录](../verification/R0_R0A_ACCEPTANCE.md)、[R0 实测](../verification/R0_READ_ONLY_CONTROL_20261224.md)、[R0-A 实测](../verification/R0-A_ACCOUNT_BINDING.md) 及 `core/control` 既有 .NET CLI、`desktop/src/shared/management.ts` 的实际解析器。标签/计划不是运行事实。

R1 目标：**以真实 Windows 权限和原生内核，证明从一个已批准、有界实验合同启动、查看、停止和恢复一个标准用户测试进程树，可信记录不可被普通用户覆盖。** 证明服务可停止/移除，正常研发无需经过它。R1 只在玩具进程和隔离目录验证，不包办一般工程。未达到必需项时明确 blocked，不用软件模拟替代 Windows 权限实测。

| 候选 | 裁决 |
|---|---|
| 同用户 CLI/守护进程、Git hook、Electron 窗口 | 可观察提示；同用户可改规则、终止控制器、绕过入口。不能满足 A4。否决作为受信核心。 |
| LocalSystem + 任意命令代理、全盘拦截/驱动/常驻调度 | 安装风险大、容易提升任意代码；干扰 IDE/嵌入式设备、无 Git 研究。禁止。 |
| **C#/.NET 10 Windows 按需 SCM 服务，LocalService + 专用服务 SID，受保护 SQLite，固定 Named Pipe，原生 Job Object，以已授权标准用户令牌启动预装测试程序** | 选定。已有 .NET 10 SDK，Windows 原生安全机制，只有独立 SQLite NuGet 依赖。不改既有 CLI/桌面，不依赖 AI。只做受控实例，不建立全局管制。 |
| 替代执行账号/服务、Task Scheduler、Docker/WSL/额外宿主 | 未选。不新增服务、容器、系统账户方案、驱动作为失败后的临时变通。 |

原生依据（设计方核对）：[LocalService 特权](https://learn.microsoft.com/en-us/windows/win32/services/localservice-account)、[客户端安全上下文](https://learn.microsoft.com/en-us/windows/win32/secauthz/processes-in-the-client-security-context)、[服务 SID](https://learn.microsoft.com/en-us/windows/win32/api/winsvc/ns-winsvc-service_sid_info)、[Named Pipe 访问权限](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights)、[拒绝远程管道](https://learn.microsoft.com/windows/win32/api/namedpipeapi/nf-namedpipeapi-createnamedpipew)、[Job Objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)、[创建时 Job List](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute)。LocalService 具有默认禁用的必要两项创建进程特权；能否在目标 Windows 令牌/会话及 SCM 限制下实际创建仍是本轮必验假设，若失败不得换成 LocalSystem 或扩大用户权限。

## 2. 实际边界与日常使用（D05）

| 场景 | R1 行为 |
|---|---|
| IDE、编译器、人工编辑、MCU 台架/真实刷写、手机、研究稿、日常 Git commit/push | **原样继续**。不装 hook、不重写 Git、GCM/SSH/gh、不抢锁、不扫描磁盘、不改 PATH/环境变量/防火墙/设备/网络设置。外部执行不是受管，不得宣称已阻止。 |
| R0 status/attach、R0-A account/bind | 原有命令及普通用户配置完全保留，不要求服务启动、不读取实际绑定秘密。 |
| 明确选择 R1 lab run | 先验证受保护实验授权，服务创建并管理限定实验 Job；没有合法 grant/身份/期限不运行。服务不可用时该入口失败，不阻断普通工作。 |
| 进程超时/用户 stop/服务崩溃 | 只终止该服务创建的具体 Job，不按进程名/PID 列表 粗暴终止，不停 IDE/Codex/其他程序。服务记录真实结果。 |
| 普通用户试改受信记录/策略、伪造目标/权限 | OS ACL 和服务协议拒绝；不能靠普通目录文件或假 JSON 授权。 |
| 同一个普通用户自行直接运行程序/修改自身可写文件，或者本机管理员/GitHub 所有者绕过 | 不在 R1 强制范围；Job 不是文件/网络沙箱，用户可控制自己的进程、通过外部代理启动不属于该 Job 的程序，管理员能改 ACL/服务。R2 才处理固定候选与可信证据，R3 才实验独占远端写能力。 |

不接受虚构绝对强制。R1 不执行用户/仓库提供的任意脚本、bat、PowerShell、shell、Git、编译器或 AI。只运行本阶段编译并被管理员核对哈希的固定 Fixture，故无需对用户真实源码或全部工作空间施加 ACL。运行身份不是受信服务身份，也不是 GitHub 登录身份。服务不联网、不读 gh token、无发布许可。任何查询返回 `mode=lab-controlled`、`formalSyncAuthorized=false`、`gitWriteIdentity=unknown`；外部/未纳入的运行状态未知。R2/R3 不能就本结果直接宣称可防止任意用户修改源文件或直接 push。

## 3. 实现模块与唯一技术接口（D03）

新代码仅 `core/runtime/`，不改 R0/R0-A `core/control` 源码及其 CLI；现有 R0 `Pais.Control` 无需服务。新实验 CLI 叫 `pais-r1`（发布 exe），区分未投产能力，后续统一入口另定。目录：

- `Protocol/`（net10.0）纯 DTO、严格 codec、enum/error、请求/响应，不依赖 SQLite/Windows/外部工具。
- `Host/`（net10.0-windows，win-x64 自包含）SCM Native ServiceMain/HandlerEx/SetServiceStatus、PipeGateway、GrantReader、RunLedger、JobSupervisor、Recovery；P/Invoke 原生 Win32，用 SafeHandle、明确错误与释放；不托管 Web、HTTP、通用命令。
- `Client/`（net10.0-windows，win-x64 自包含）CLI 只通过 pipe；显示状态/错误，不直接打开 SQLite、获取令牌或提升权限。
- `Fixture/`（net10.0-windows，win-x64 自包含）单一固定 exe，同一程序以受控枚举参数派生子/孙；不执行任意命令，不联网，不访问外部文件，不重复领取任务。
- `Tests/`：纯状态/协议/SQLite 测试与真实 Windows 权限、Job、崩溃/重启、安装/卸载测试；原有 M2 parser 继续在构建侧使用（Node 现有 SDK，不是服务运行依赖）。
- `lab/`：管理员显式运行的本次实例安装、grant 冻结、导出/卸载脚本和普通用户测试说明；无系统安装器驻留，无自动提升、计划任务或后台自更新。

唯一新增 NuGet 直接依赖为 Host 与其测试的 `Microsoft.Data.Sqlite 10.0.16`（[固定版本](https://www.nuget.org/packages/Microsoft.Data.Sqlite/10.0.16)，含受控 SQLitePCLRaw/native 传递依赖），不装数据库服务器；锁定 packages.lock.json，restore --locked-mode、记录 SDK/包版本及审计；若无法安全获取固定包或有已知受影响漏洞则 block 返回设计方，禁止替换技术或版本。其余仅 .NET 10 标准库及原生 Win32。自包含 publish 不要求用户额外安装 .NET runtime；R0 已有 SDK。服务/Fixture 发布到管理员所有的绝对路径，记录完整发布目录 SHA-256 清单，包含 EXE、DLL、native lib 与配置；禁止从仓库/Temp 用户可写路径运行服务。Fixture 只读可执行。

### 3.1 SCM/ACL 与用户身份

实例名 `PAIS-R1-Lab-<8 hex>`，安装者随机生成且必须不存在；手动启动（demand-start），不随开机启动、不配置自动恢复、不干预现有服务。管理员一次交互批准且见安装/移除影响清单，拒绝/无权限记录阻塞；**不得把用户原账户改为管理员或重设系统政策**。服务运行 `NT AUTHORITY\LocalService`，独立进程、`SERVICE_SID_TYPE_UNRESTRICTED`；数据与程序 ACL 仅专用服务 SID、SYSTEM、Administrators 有对应读/写权（程序及 grant 仅管理员/SYSTEM 写，服务 SID 只读执行；state 仅服务 SID 写，管理员/SYSTEM 恢复）。无普通 Users/Authenticated Users/共享 LocalService 写权限。指定 operator SID 对独立发布的 Client 与 Fixture 文件及所需祖先目录仅有读取/执行/遍历权，不能写；不给该 SID 读取 grant、Host 私有配置或 state 的权限。服务 DACL 只给指定测试 SID 必要的 query status，禁止改服务配置/启动/停止；日常工作继续非特权。实际检查服务令牌包含专用 SID、非管理员身份；SCM required privileges 限于 SeChangeNotify、SeImpersonate、SeAssignPrimaryToken、SeIncreaseQuota；只在需要时启用后二项，失败则停止。不得提升到 LocalSystem、增加系统用户权利或改变管理员组。

受信目录：`%ProgramFiles%\Project-AI-Sys\R1Lab\<instance>\`（host/fixture/hash manifest）；`%ProgramData%\Project-AI-Sys\R1Lab\<instance>\`（grant.json、state/ledger.sqlite、service logs、test report）。实例及所有祖先拒绝 reparse point，不能覆盖已有目录，不授予服务对真实工程或用户 home 写权限。测试输入/临时工作路径由普通测试用户预先创建，位于其 %TEMP%/PAIS-R1Lab/<instance> 下，受限只该测试用户和管理员。服务不以自身身份写或消费该可写目录中的可执行内容，不跟随链接；Fixture 启动固定绝对 image、受控工作目录（仅 Fixture 的只读发布子目录），任何路径/进程创建不满足严格条件则拒绝。

用户明确选择一个实际**非管理员**测试 SID 作为允许的 operator/worker，另一个不同的实际非提升 SID 作负例（优先已有测试账户或当前非提升普通账户，非允许 SID）；如需新建临时标准本地测试账户，须经用户一次明确许可、使用 Windows 官方本地账户管理及手工密码输入，禁止密码入日志/参数/仓库、不得更改现有账户，不必创建新账户若已有安全身份；只有管理员明确在测试结束清理本次新建且无数据的专用账号。允许测试用户不是 GitHub 名称。服务于管道读取完整请求后在同步线程短暂 impersonate，取真实 TokenUser、TokenElevation/组成员（管理员 SID 即使 deny-only 也拒绝），要求 SecurityImpersonation+、非提升、非系统/服务、目标 SID 与 grant 一致；DuplicateTokenEx 为 primary，RevertToSelf（失败立即终止服务，禁止带 impersonation 跨 await），降低至普通用户上下文；CreateProcessAsUserW 用该令牌，绝不以服务 token 运行任务。实际测试核对子孙 SID、完整性级别/管理员组及无法写服务账本。无主令牌/会话访问失败则明确拒绝，不调用交互桌面、不更改 window station/desktop ACL、不用密码代理、无句柄继承（不同会话也不继承），关闭所有 token/进程/线程句柄。传入精简固定环境，不继承 GH_、GITHUB_、代理、PATH、用户脚本/加载搜索路径或凭据；仅必要受信系统目录与实验 TEMP，Fixture 不需要 shell 或搜索 PATH。任何非测试账户不能通过 IPC 触发进程。

### 3.2 管道协议

`\\.\pipe\PAIS-R1-Lab-<instance>-v1`，CreateNamedPipeW，duplex byte mode、overlapped、PIPE_REJECT_REMOTE_CLIENTS，首实例 FILE_FLAG_FIRST_PIPE_INSTANCE；DACL 指定 operator SID 仅读写数据/同步等实际必要权，**不授予 FILE_CREATE_PIPE_INSTANCE（不使用 FILE_GENERIC_WRITE）**，服务 SID/SYSTEM 管理实例。禁止匿名/远程/其他 SID。client 通过 SCM QueryServiceStatusEx 的 PID 与 GetNamedPipeServerProcessId 交叉核对同一运行 SCM 实例（不接受同名假管道，建立连接后再核对；失败无请求）。无需要网络。4 个并行短请求，单连接只处理一个 frame；独立 stop/status 通道不会在 run 执行中被长期占用；限读5秒、写5秒，超长/重复字段/错误 UTF-8/未知版本/未知 op/未知字段/无合法 GUID 或超范围数字拒绝。4 bytes unsigned little-endian length（1..65536），再严格 UTF-8 JSON 一个 object；响应同帧。禁止反序列化多态类型、嵌入脚本、随意路径、任意进程 PID、body role/SID；客户端输入不是签权依据。

请求示例：`{"v":1,"requestId":"<uuid>","op":"run","workId":"r1-local-control-20261225","grantId":"<uuid>","caseId":"tree","maxSeconds":15}`。唯一 op：

| 命令 | 请求字段（除 v、requestId、op） | 行为 |
|---|---|---|
| `pais-r1 run --instance ID --grant ID --case CASE --max-seconds N --request-id UUID --json` | workId 固定、grantId、caseId、maxSeconds | 事务核准+预约（即 begin+run，无额外 begin），返回 runId、当前状态。 |
| `pais-r1 status --instance ID [--run ID] --json` | runId 可选 | 返回本 grant 所有最近/活动运行（最多32条）或具体运行，只读。 |
| `pais-r1 stop --instance ID --run ID --request-id UUID --json` | runId | 对已确认为本实例/同一授权 operator 的 run 请求停止；幂等返回真实状态。 |
| `pais-r1 recover --instance ID --json` | 无 | 查询重启后恢复/未确认状态，不清除未知、不自动续跑。 |

响应固定 `{v,requestId,ok,code,mode,runId,state,reason,caseId,createdUtc,startedUtc,elapsedMs,deadlineUtc,lastObservedUtc,activeProcessCount,rootExitCode,exitConfirmed,grantId,workId,policyVersion,gitWriteIdentity,formalSyncAuthorized}`；不适用/null，status 列表以 `runs` 包含相同 run 字段；只显示脱敏必要诊断，不返回 token/目录/原始错误/其他账号。code 枚举：OK、BAD_REQUEST、VERSION_UNSUPPORTED、DENIED、GRANT_INVALID、GRANT_EXPIRED、CONFLICT、BUSY、NOT_FOUND、LIMIT、HOST_UNAVAILABLE、LAUNCH_FAILED、STORAGE_FAULT、RECOVERY_REQUIRED。CLI 0=查询/请求被真实受理（不能被误解为 run 成功）；2=参数/协议，3=拒绝/冲突/限额/未知恢复，4=服务或存储不可用；返回的 run.state/exitConfirmed 才反映运行事实。请求 UUID 受保护 ledger 唯一，同一 SID/op/相同规范参数的重复返回既有结果，不另开 run；同 ID 不同参数拒绝。Run 受理和执行状态分开；响应丢失先用原 ID 查/重复同请求，不新建 ID 盲重试。

### 3.3 受保护授权与设计门禁

R1 真强制限定固定 lab grant 而非任意 M2 工作。当前获批准 main 的设计合同存于 M2 requirements 的 PAIS_DESIGN_CONTRACT_V1 行。执行前使用已存在 TS parseJournal/replay/append/sameHistory 与固定 Git blob 字节核对最新 main、设计决定 approved（D01–D09）、工作 assigned、R0/R0-A accepted 有效、授权未撤销、设计 SHA-256、真实仓库/ref；非完整日志、旧前缀、候选漂移、重复 ID、错哈希、缺字段、过时工作/权限都拒绝；不得凭 PROJECT_VIEW 放行。该检查在本地研发前及管理员安装时用固定受信副本（已由负责人授权，无用户任意脚本由服务执行），不是服务实时远端同步。记录候选和设计 commit，先验证当前 main 是批准对象或合法后代；如授权随后被更改，在本轮开始/安装或恢复前发现即停。R1 不声称离线服务能实时知道 GitHub 撤销；grant 到期/run 停止可强制执行，立即撤销由管理员 stop 服务。R2 再实现受信版本化完整 M2/工作门禁及撤销/epoch；R1 拒绝真实工作上载。

管理员安装批准包时创建小型冻结 `grant.json` （schema pais/r1-lab-grant/1，grantId UUID，workId 固定，designDecisionId 固定，repository fullName/ref，approvedCommit、journalSha256、contractSha256、designFiles path/hash，operatorSid，policyVersion=r1-lab/1、allowedCases 固定列表，issuedUtc/expiresUtc、maxSeconds=120、maxRuns=32、maxTotalRunSeconds=1800）。服务固定配置文件路径，严格 schema、字段唯一、路径/摘要校验、实际安装文件哈希验证，独立冻结的 grant 摘要放在仅管理员可改的 SCM 实例配置/保护安装清单，验证 grant 字节后信任。安装脚本须核对权威证据供管理员批准，**普通用户不能自行复制一个新的假授权到可写目录令其生效**。R1 服务不接受 caller 提供 grant 内容、不新增 grant/modify/workspace 注册 RPC；仅匹配固定 grant ID、唯一 work ID、实际 SID、期限、cases 和资源配额。授权摘要与每个 run 关联。R1 的正式研发合同与 lab 子运行不是同一个进程权限：实际 AI 本次还不自动运行在服务下；当前研发总预算属于外部执行合同，不伪称系统已经限制 AI 自身。

### 3.4 原子 Job、运行时事实与停止

每次 run 允许 caseId：exit0（短任务0）、exit7（短任务7）、tree（父子孙在固定时间内自然结束）、hang（树等待，超时/stop）、root-exits-first（父退出子孙仍活、必须等待整个 Job）、breakaway（尝试 CREATE_BREAKAWAY_FROM_JOB、必须拒绝或仍纳入 Job）。固定参数来自 Host enum，整数 1–120秒，Fixture 自身绝对路径，不可传入 shell/命令/环境/任意路径。case 测试只使用 sleep/短操作；最多4个活动进程、512 MiB job memory；正常任务无后台循环。每实例同一时间最多1个 active run；每秒轮询 Job accounting/active process list（上限4），保护账本写入只记录状态变化及约5秒心跳；日志每 run ≤1MiB、全部 ≤32MiB，超限停止、记录 LIMIT，不把普通用户可写的工作进展文件当可信日志。只保留系统观测、固定试验统计；Fixture 自报是非受信附加观察。

1. 短 SQLite 事务验证 grant、请求幂等、active 锁、次数/总秒配额（按请求 maxSeconds 预扣、无自动续期），先持久化 request/run starting/deadline。事务提交后才开始 OS 行为，DB 错即拒绝。创建 unnamed、non-inheritable Job，KILL_ON_JOB_CLOSE + ACTIVE_PROCESS_LIMIT + JOB_MEMORY_LIMIT，不设 BREAKAWAY_OK/SILENT_BREAKAWAY_OK，不暴露 Job 或句柄给客户端。
2. 使用 STARTUPINFOEX + PROC_THREAD_ATTRIBUTE_JOB_LIST 把 Job 在创建时与进程原子绑定，CreateProcessAsUserW + EXTENDED_STARTUPINFO_PRESENT + CREATE_SUSPENDED + CREATE_NO_WINDOW + CREATE_UNICODE_ENVIRONMENT，bInheritHandles=false；禁止 create 后再 assign 的降级（服务崩溃窗口）。核验 IsProcessInJob、创建时间、实际子 token SID/权限及所属 Job，先提交 root PID/creation time 后 ResumeThread；若已收到 stop、期限过、任何失败，终止 Job 并留真实结果。检查/失败处理时仍持有独占 Job handle，不关闭后再根据 PID 盲杀。ResumeThread 失败终止。执行期间用 Stopwatch 单调时间；从预约起 ≤请求墙钟期且 grant 到期也停止；系统时钟改变不延长既有 deadline。服务查询线程不等待任务结束；从接收有效 stop 到发起终止目标≤2秒（本机负荷受控），5秒内确认 active=0，否则 stop-unconfirmed 并禁止新 run。DB I/O 故障也内存停 Job，无法持久记录则服务错误、不得报告已验收。
3. root 退出时记录实际 exit code，但只有 Job active=0 才 finalize。stop/超时/资源限制使用 TerminateJobObject，仅本次 Job；独立 watcher 确认 active=0。首次有效终止原因固定，重复 stop 不改变结果。每次状态变化事务写 event/seq，不可修改旧事件，事务提交才返回事实。杀根进程不是完成；不得 kill by name、不得终止外部 PID。
4. 服务停止由 SCM 回调立即进入 drain，拒绝新 run，必要时终止本 Job 并确认，再 flush/close DB；若异常崩溃，最后独占 Job handle 关闭会结束纳入进程。绝不把 client 退出作为服务进程管理终止条件，用户关闭 terminal 仍可 status/stop。R1 只验证固定 fixture 的实际父子孙；外部 broker/其他机进程不是保证范围。
 
## 4. SQLite、状态机、重启与撤回（D04）

单一 Host writer；目录/SQLite 只允许服务 SID 写（管理员恢复），不通过 IPC 露出 SQL、文件或任意导出路径。数据库 schema v1、PRAGMA foreign_keys=ON、journal_mode=DELETE（小单写者避免 WAL 额外生命周期）、synchronous=FULL、busy_timeout=1000ms；每个 read/mutate 短、参数化且失败不静默覆盖，连接/事务按规范释放。服务启动 integrity_check + meta.schema+事件链核验，拒绝未知 schema、缺半套 DB、非法状态、哈希错/截断，不自动重建，不降级运行。只在管理员明确新建尚无 DB 的新实例初始化。创建后不迁移/不改真实 profile。SQLite ACID + ACL 不是防管理员篡改；本阶段仅检测意外损坏和普通用户绕过，完整 M2 远端防截断留 R2/R3。

表（TEXT UUID/UTC RFC3339；ticks/ms/exit code INTEGER）：
- meta(schema=1,instanceId,grantSha256,policyVersion)，固定不变；
- requests(requestId PK,callerSid,op,canonicalBodyHash,runId,createdUtc,resultCode)；
- runs(runId PK,grantId,workId,operatorSid,caseId,maxSeconds,reservedSeconds,createdUtc,startedUtc,deadlineUtc,state,reason,rootPid,rootCreationUtc,rootExitCode,lastObservedUtc,activeProcessCount,exitConfirmed,hostEpoch,terminalUtc)；
- events(seq INTEGER PRIMARY KEY AUTOINCREMENT,runId,requestId,atUtc,kind,fromState,toState,reason,observationJson,prevHash,hash)。事件只 insert；以 UTF-8 固定字段顺序 canonical JSON（null 保留，整数十进制，UTC统一格式），SHA256(prevHash ASCII + LF + payload UTF8)，首 prevHash 为64个0；头摘要及计数在 meta 同事务更新。当前 run 是事件投影，重启核对合法转换/每 run 最新状态及头计数/hash，发现差异不得运行。无真实项目凭据或客户内容。

状态：starting→running→stopping→terminal；starting 可直接 stopping/launch-failed；running 在自然 Job active=0 后 completed（root 0）或 failed（非0）；stopping 在 active=0 后 cancelled/timed-out/failed（按终止原因）；服务恢复时任何未终结 run 变为 interrupted（仅已确认无本 Job 进程）或 interrupted-unverified。stop-confirmed 必须 exitConfirmed=true；stop-unconfirmed/interrupted-unverified 保留未知，不假造 exitCode、禁止同实例新运行。terminal 不可重复开始；允许新的合法 case 必须使用新 ID 且无活动/未确认项且 grant 未过期。M2 阶段状态独立，服务不会写 M2。

重启：SCM 手动 service start（不自动重启任务），先完整性检查，再查原 run 经持久的 PID + creation time 和独立 Fixture PID/creation 观察（ID 冲突/访问拒绝未知，不用 PID 作为杀死依据）。若崩溃在原子 Job 创建至根 PID 事务之间，可能没有已存 PID，Job 由 OS 按 handle 关闭；**无持久证据不能假确认**，标 interrupted-unverified，禁止新 run；独立测试 harness 确认所有实验进程消失，必要时管理员在隔离实例归档/卸载，重新授权新实例；不提供普通用户 clear/recover-and-run 按钮。真实 Windows 重启测试要求用户明确同意并优先已有隔离 Windows 测试 VM；绝不自行重启生产电脑/安装 VM。无重启许可/环境阻塞相应必验项，不冒充通过。

卸载：管理员核对实例 ID、SCM binary/hash、目录 ACL 和 reparse 检查；停止并确认 Job 退出（否则保留故障状态，禁止删除），导出服务保护的脱敏 SQLite/状态/日志摘要至本次专属管理员备份目录（原始详细数据本机，仓库仅必要证据）。停服务、删除仅本次 SCM 实例，移除仅本次安装文件，数据/授权摘要归档保留且不再可运行；不删除基础路径、其他应用、真实用户侧车/工程/配置。无其他后台进程、自动启动或钩子。实际日常 Git、IDE 不中断。安装/卸载脚本应有预检/显示计划/dry-run、单独人工 UAC/确认；不能从普通客户端触发。权限不可测则阻塞。

## 5. 研发必须按此顺序执行（D06）

只授权 `r1-local-control-20261225`。固定基线为本设计批准进入 main 的 commit（或经核对的无冲突后代）；执行者 pull/对齐前保护既有脏/忽略/未推送成果，独立候选目录；不覆盖既有工作树，不新开长期分支、对话、递归任务；不使用 Computer Use。现场工具/环境先查 .NET10、64-bit Win10/11 可用 API、Node >=22（现有 TS 解析器）、NuGet 来源及锁、管理员及实际独立标准身份、空实验路径。只读了解本仓，不枚举/访问13个业务仓库；无权限/工具/安全路径按合同阻塞，不自装其他工具或改变用户既有认证。仅管理员审批的 lab 短期安装按 §3.1，其余实现/构建为普通身份。授权流程是有界工作，不把 R1 设计工作自身作为 lab 受信运行。

| 顺序 | 必须交付 |
|---|---|
| R1-1 预检、实物合同 | 安全对齐、固定设计字节及 M2 语义回放、已接受依赖、安装/测试计划。管理员授权之前可写代码和普通测试，但不得进行特权操作。 |
| R1-2 实现 | Protocol、SQLite、SCM、Job supervisor、Client、Fixture、lab 脚本、普通状态和故障样例。只按 §3–4 结构；未实现不伪造 status。 |
| R1-3 独立 Windows 实测 | 实际非管理员身份、权限拒绝、树与停机/预算/恢复、故障与日常不影响，按 §6。管理员一次确认（重启单独明确许可），无真实权限结果不能 PASS。 |
| R1-4 收束 | 准备实际候选、脱敏逐项日志及工具/环境/命令/退出码/耗时，以正常 main 提交与回读。保护原历史，不将实际用户密钥、路径、私有仓库清单、测试账号密码及原始日志写入公开库。实际提交后只追加 M2 submit/block；已提交候选等待负责人验收。 |

**总工作窗口 150 分钟**（包含预检、实现、验证、同步、报告；单次试验≤30分钟，每个实质步骤结束及每15分钟至少反馈：当前任务/进度/最近实际证据/阻塞/剩余时间)。工作时钟从实际 start 起；用户交互等待也计入，预算不自动延长；到期、不可消除阻塞、明确取消或全部完成立即停止。若预检缺项，只有能安全独立推进的既定代码/普通样本可做，不能宣称完整通过。管理员操作、人为 reboot 必须说明影响、获确认；取消后清理本次 lab 并如实记录。不得自行切换技术、扩大权限、降低验收、重新定合同、启动 R2 或旧 W/S、改真实项目/远端规则、自行 accept、发布或给自己派发后续工作。

允许 repo 路径仅 `core/runtime/**`、`project/verification/R1_LOCAL_CONTROL.md`、`project/STATUS.md`、`project/PROJECT_MANAGEMENT.json`、`project/PROJECT_VIEW.json`（实际事实与状态投影），本轮不动 Desktop 源码/测试、既有 R0/R0-A core/control、冻结设计、历史管理事件、其他治理文件。测试坏日志/错误申请使用固定提交复制到测试 temp，M2 长度/前缀/hash 对照，所有新事件通过既有 parser/append/replay，实际候选精确提交。不得直接覆盖远端全量文件、不得使用截断返回；同步前后核对最新 main、历史前缀逐项一致，未知推送先回读再决定。普通 Git 提交路径目前尚非受控、记录为普通同步。

## 6. 验收矩阵（D07）

所有 C01–C12 为 R1 必须验证（A3/A4/A8 适用部分及 A1/R0 回归）。每项固定候选、源文件和测试工具版本、实际环境/SID 类别（脱敏）、起止/退出码、目标、预期/实际、原始日志本机引用/摘要、通过/失败/阻塞/未执行；任何必须项未执行或失败就不允许 submit 全项通过、登记 blocked，不能用 mock/CI Linux/截图替代真实 Windows。C01–C03 也要普通自动回归。C09 重启不能扰动现场，无授权则按阻塞停。

| ID | 必须试验及通过条件 |
|---|---|
| C01 继承无损 | Windows 原 R0 13/13、R0-A 7/7 离线通过（不重新登录/B08），比较既有检出 HEAD/index/ref/config/ignored/未提交内容及真实旧 profile/绑定文件指纹不变；既有 status/attach 关闭/卸载服务仍工作。用固定/隔离样本而非真实其他仓库。 |
| C02 前置/历史完整 | 实际 M2 parser 核验完整主线及批准哈希、接受依赖；坏/截断/少历史、重复事件、缺设计、错误 hash、未知/已撤销/未批准、错误 repo/ref、过期/未知授权均被预检拒绝；受保护 grant 错误/过期/改变/未知 schema 实际服务拒绝，不凭 repo 可写文件放行。以实际当前 M2 + 固定隔离反例测试；不得更改 v1-w08 等实际业务状态。 |
| C03 协议/SQLite | 单元及本机测试固定帧/版本/超限/重复字段、真实 SID→允许列表、伪造 SID/未知 op/任意命令/路径拒绝；2并发 run 仅一个、重复 request 幂等、同 ID 改参数拒绝、超额/过期拒绝；断开重连状态不造假。受保护 DB 顺序/hash、数据库损坏/缺失/不一致/拒写 fail-closed（仅实例副本，禁止生产 DB 拔掉）；无进程绕过。 |
| C04 真实安装/身份 | 用户批准的手动 SCM 实例；真实 LocalService + service SID，权限清单经核对；标准账号调用，root/child/grandchild token SID 与允许测试用户、非管理员、实际不能读写保护 ledger/grant/host；不改 Git/账户全局策略。无标准用户身份或服务启动失败即不通过。 |
| C05 真 ACL/IPC 反例 | 实际另一非提升 SID 无法连接/请求；注册 grant 普通用户不能修改/删除/替换数据库、策略、安装包、服务配置、伪造管道服务/创建 pipe 实例；已允许普通用户也无直接 DB/日志写权；未知 scope、错误 workId/grantId、repo 可写伪授权、尝试执行真实 shell/仓库 hook/filter 都无法启动。拒绝访问需实际 OS 错误，不能只断言逻辑。 |
| C06 Job 与退出 | 真实 exit0/exit7/tree/root-exits-first（根退不等于树退）以及 breakaway 拒绝或仍在 Job；根/子/孙 PID+creation+token+membership 独立观测；证明创建时加入 Job、无未纳入运行窗口，active=0 才确认结束；并行外部对照进程保持运行。 |
| C07 有界/可停 | hang 含子孙，真实超时以单调墙钟≤设定期+2s发起终止，5s内所有 PID 实测消失/active0；另次用户 stop ≤2s发起、5s确认，重复 stop 幂等；关闭 CLI 后第二 CLI 状态/stop 仍可用；无后台重试/新任务，正常进度每约5秒可读。超时/stop 未确认是失败非成功。 |
| C08 服务崩溃与持久化 | 隔离实例在 run 中由管理员仅终止实际 service PID（核对身份/creation），独占 Job handle 关闭，独立观察全部实际子孙结束、外部对照不受影响；重新手动启动，事件与状态不丢，非终结标 interrupted 或 unknown 并禁止重跑，模拟 starting/resume 前持久化窗口并验证无 orphan。真实停止前清理与 DB 故障终止路径测试；未知不得伪造成功。 |
| C09 Windows 重启恢复 | 用户单独确认的隔离 Windows 或本机计划重启，实际 run 活跃，重启后服务未自启、无旧进程/无新自动运行；管理员手动 start 后检查持久化与恢复结果，ordinary worktree/hash 不变。未获许可或环境不可用明确 blocked。 |
| C10 卸载与恢复 | 真实停止实例、导出脱敏证据，SCM 实例删除、安装残留在允许范围、无后台任务/临时账号副作用（仅已授权测试账号清理），保护数据归档保留；R0 CLI 和普通 Git 在无服务状态可继续。卸载重复检查不触碰其他目录。 |
| C11 日常负担反例 | 同一隔离普通 Git 工程和外部睡眠对照进程，未装/已装闲置/active/停止或卸载四种状态执行编辑、git status/add/commit（仅本地假身份临时样本）、小测试构建对照，所有成功且无额外必需调用、不锁工程、不修改原用户 git 全局 config/真实工作树；记录每类3次耗时与服务空闲/活动资源，不把性能分数替代必要行为。空闲无自动扫描/联网，活动轮询最多1次/秒，若对照明显卡顿或有副作用阻塞。 |
| C12 可追溯交接 | 精确候选无未授权路径差异，日志逐项证据、失败/未执行、清理/残余状态和资源测量，现有 TypeScript replay 验证新事件与旧完整前缀、远端候选回读；桌面额外三个失败原样记录（不要安装 Desktop 缺依赖、不要为过旧断言改管理状态）。无测试秘密、私有工程/真实路径公开；真实 B01–B09 不重算成 R1 通过。 |

R1 结束后仍没有业务工程受管执行、正式远端写能力、候选/证据可信同步或完整 Desktop 验收；负例/失败本身是研究结果，不改验收门槛。R2–R4 均未授权，由负责人按实际 R1 判断。

## 7. 设计验收定案（D08/D09，非实现验收）

- D01 已核对阶段实证、代码现状及现场缺陷，见 §1；真实权限条件与不可跳过验收可阻塞。
- D02 选择 LocalService 专用服务 SID、.NET 10 + SQLite 10.0.16 + native Job/named pipe；替代方案否决，见 §1–3。
- D03 模块、输入输出、权限、状态与错误明确，见 §3–4。
- D04 SQLite 独立记录、原数据不迁移、恢复/卸载定义，见 §4。
- D05 真实权限边界、非全盘强制、无真实 Git 写凭据、一次管理员确认和测试身份，见 §2/3/4。
- D06 唯一 work、允许路径/非目标、150分钟预算与停止条件，见 §5。
- D07 C01–C12、实际 Windows 验收与安全阻塞，见 §6。
- D08 本文件、原门禁的固定字节 SHA-256 in M2、接受候选及现行 AGENTS/STATUS; 新合同的实际 commit 由进入 main 的提交确定，执行前回读。
- D09 负责人本轮明确委托设计方正式接受 R0/R0-A、定案、同步 main 后给出接续指令。设计检查结论 PASS FOR BOUNDED IMPLEMENTATION；**执行者仅在收到负责人本地接续指令、验证前置后 start**。本阶段设计批准不代替现实管理员/账号/重启授权、不代替真实 Windows 验证、不代表 R1 已开始或通过。任何结构/权限/依赖调整交回设计方；不允许本地 AI 自行改架构。严禁自动进入 R2。

