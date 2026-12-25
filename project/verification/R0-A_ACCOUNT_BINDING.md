# R0-A GitHub 账号绑定实施记录

## 固定输入与开始状态

- 工作：r0a-github-account-binding-20261224
- 设计决定：design-ready-account-binding-20261224，M2 记录 D01–D09 已完成并批准。
- 冻结设计提交：a8f9ece58a935bb4e3a1e6058aeab3d6694d3351。
- project/design/GITHUB_ACCOUNT_BINDING.md Git blob SHA-256：4e457c5d524d4b42060aa77f6d9d7b5e4739619b1dfbc06411da923057c2a5ad。
- project/design/DESIGN_HANDOFF_GATE.md Git blob SHA-256：0cd06f3d587d65b1bc469910f01c91f6b7bb002a709503e97d42736d47921eda。
- 原 R0 候选：c7be250c10683b1016a3c2b647d347608a379fe3。M2 submit 事件和完整证据均已远端回读。
- R0-A 源码基线：fb7d2236ee8b42cb34330c0eca3e0abf45e0f308。
- 实际开始：2026-12-24T10:19:22Z。独立90分钟窗口，单次试验≤30分钟，至少每15分钟进度，完成、阻塞、预算或取消即停。

## 前置完整性恢复

检查远端 main 的 C2 提交 a4fd7c6d915807e69c39c6b9695fb7bfd961a58b 时，发现 M2 blob ebae827aaa7d5c80b07fe0b60bf530a65d3d5f1c 以工具截断提示开头，去掉该提示后 JSON 仅含101条历史，丢失父候选 c7be250 已有的28条记录。未在该记录上开始 R0-A。

使用保留在隔离工作树中的完整 M2 候选恢复。恢复文件有129条记录，前128条与 c7be250 的 M2 历史逐项完全一致，末条是 r0-submit-20261224-c7be250。仓库既有 TypeScript parseJournal/replay 实际解析为 R0 submitted、R0-A assigned。正常提交 fb7d2236ee8b42cb34330c0eca3e0abf45e0f308 恢复完整 M2，并已回读到相同 blob a34a6543c130a80d3213d50e7d7555903082d12e。没有丢弃任何历史事件。

## 环境预检

检查了 PATH 与常见 GitHub CLI 安装位置，未发现现有 gh.exe。未下载、安装或替换工具。按固定设计，真实 B08 只能用本机既有且获授权的 gh 身份，不能用 GitHub 连接器身份替代。离线实现与自动测试可继续，B08 目前为未完成的外部环境条件。

## 实施与验证记录

### 实施范围

- 在既有 `core/control` .NET 10 CLI 中增加账号发现/绑定、账号默认项、工作区目标绑定、只读核验、解绑和 JSON 结果。既有 `status` / `attach` 现在只读观察侧车状态，只有显式 `status --verify` 才访问 GitHub API。
- 元数据仅写 `%LOCALAPPDATA%/Project-AI-Sys/core/bindings.v1.json`。缺失文件读取不创建目录；写入使用同目录临时文件、排他锁、乐观指纹、原文件备份和原子替换。读写会拒绝路径 reparse point、未知字段、损坏数据、重复工作区身份和越界文档。
- Git 目标读取限于本地 `git` 的只读子命令，核对工作树/common-dir、fetch 与 push URL、GitHub 主机及 branch ref，不执行 fetch/push，也不改 Git 配置。
- GitHub CLI 调用用参数数组执行，固定 `github.com` 和 `--no-refresh`，清除继承的 `GH_*` / `GITHUB_*` 后只放回受控提示变量，不把 token 放进参数或输出。API 固定为 `https://api.github.com` GET，关闭重定向，单请求最多10秒、请求体最多1 MiB，整体操作最多45秒。
- `gitWriteIdentity` 始终为 `unknown`，`formalSyncAuthorized` 始终为 `false`。没有添加依赖、服务、SQLite、UI、profile 迁移或真实同步权限。

### 本机验证

- Release 编译命令：`dotnet build core/control/tests/Pais.Control.Tests.csproj -c Release`。最终构建成功，0 警告、0 错误。完整成功输出如下。一次修正期间构建曾因测试文件中异常处理块括号位置报4个编译错误，修正后再次构建通过。

```text
正在确定要还原的项目…
所有项目均是最新的，无法还原。
D:\08_DevCache\Project-AI-Sys Desktop main-88aee5f\core\control\bin\Release\net10.0\Pais.Control.dll
D:\08_DevCache\Project-AI-Sys Desktop main-88aee5f\core\control\tests\bin\Release\net10.0\Pais.Control.Tests.dll
已成功生成。
    0 个警告
    0 个错误
已用时间 00:00:03.37
```

- 全套命令：`dotnet run --project core/control/tests/Pais.Control.Tests.csproj -c Release --no-build`。既有 Windows CLI 样本 `13/13` 通过，新增 R0-A 本机组 `7/7` 通过，失败0。一次测试断言错误和一次 junction fixture 命令行构造错误都已修正后重跑。最终完整输出如下。

```text
PASS B01 missing sidecar is read-only
PASS B03 gh command scrubs overrides and disables refresh
PASS B05 API uses fixed HTTPS GET, rejects redirects and bounds bodies
PASS B04 Git target validates fetch and push remotes without writes
PASS B06 sidecar backup, stale-write conflict, concurrency and reparse rejection
PASS B02 B06 B07 account binding and Git write boundary
PASS B01 B09 repeated local observation leaves old projects untouched
R0-A offline binding checks: 7 passed, 0 failed
R0 Windows CLI sample checks: 13 passed, 0 failed
PASS clean repository and confirmed missing M2
PASS dirty, staged, unstaged, untracked and ignored sample
PASS unborn branch
PASS divergent local and cached remote-tracking refs
PASS linked worktree identity
PASS existing management journal required-field observation
PASS invalid management event shape is surfaced
PASS corrupt management data
PASS read failure and access denial remain distinct
PASS plain directory without Git is identified without a marker
PASS missing path and file path are distinct
PASS explicit profile preview selects only the matching registered project
PASS legacy profile-root registry and retained files are read without migration
```
- B01：缺少侧车的重复读取不创建目录或文件，既有 CLI 13 项覆盖干净仓库、无 Git 目录、legacy profile 与未改动指纹。
- B02：隔离样例覆盖不同数字账号 ID、同名不同 ID、同 ID 登录名变更和默认账户保持。
- B03：测试 `gh` 命令的 `--no-refresh`、覆盖环境清除、token 不进参数、认证命令失败隔离及缺失可执行文件行为。现场检查输出如下。

```text
Get-Command gh.exe: not found
where.exe gh.exe exit: 1
INFO: Could not find files for the given pattern(s).
C:\Program Files\GitHub CLI\gh.exe: False
C:\Users\ming\AppData\Local\Programs\GitHub CLI\gh.exe: False
C:\Users\ming\AppData\Local\Microsoft\WinGet\Links\gh.exe: False
C:\Users\ming\AppData\Local\Programs\scoop\shims\gh.exe: False
```
- B04：覆盖 HTTPS、标准 SSH URI、SCP URL、fetch/push 不同目标、多远端目标、嵌入凭证、非法 ref，且核对 Git HEAD/status/config/ref 指纹保持一致。
- B05：使用可控 HTTP handler 核对固定 HTTPS/GET/API 版本和 bearer header，覆盖 redirect、超大正文、rate limit、404、坏 JSON 与请求超时。没有用测试 handler 声称真实 GitHub API 成功。
- B06：覆盖首次写入、二次备份校验、陈旧写冲突、并发写唯一成功、未知字段损坏数据保留及 Windows junction/reparse 拒绝。
- B07：核对 `gitWriteIdentity=unknown`、`formalSyncAuthorized=false`，执行账户及工作区解绑后 Git 仓库指纹不变。
- B08：**阻塞，未执行真实账号核验**。`gh.exe` 不在 PATH、常见 Program Files、LocalAppData GitHub CLI、WinGet Links 或 Scoop shim 位置。固定合同禁止安装替代工具，GitHub 连接器身份不能代替本机身份。真实 `/user`、仓库和 ref 只能在既有授权 `gh` 可用后验证。
- B09：重复只读观察保持无绑定目录、项目样本内容及 Git 指纹不变。

本地代码与证据尚未声称 R0-A 全项完成。R0-A 因 B08 外部环境阻塞而登记 `block` 并停止。真实登录、GitHub 仓库/ref 读取、真实账户隔离、Electron/UI 体验及正式同步授权都未验证。没有进入 R1。

M2 block 事件：`r0a-block-20261224-b08`。TypeScript `parseJournal` / `append` / `replay` 实际回读为 R0 `submitted`、R0-A `blocked`，不伪造 R0 接受或 R0-A 完成。

## B08 重新授权后的真实双账号验收（2026-12-25）

此前 `r0a-block-20261224-b08` 保留为真实历史。负责人本次授权继续固定 R0-A 后，追加 M2 `resume` 事件 `r0a-resume-20261225-b08-authenticated`。用户本人在 GitHub 官方设备页完成两个账号的 gh 登录。检查使用 GitHub CLI 2.108.0，`gh auth status --hostname github.com --json hosts --no-refresh` 显示两个账号认证成功且 B 为活动账号。测试没有调用 `--show-token`、`gh auth setup-git` 或 Git credential helper 配置。

- 用户指定账号 B 自有的一个私有仓库作为 B08 第二目标。通过只读仓库详情确认目标为 private、其默认分支可读。没有读取其源码，也没有向任一仓库写入。
- 测试使用生产 `GitHubAccountProvider`、`GitHubIdentityClient`、`GitTargetReader`、`GitHubBindingService` 和 `BindingStore`，为 `BindingStore` 注入独立临时根目录。Project-AI-Sys 使用现有真实检出工作树与 `origin/main`；第二仓库仅建立临时 Git remote 元数据 fixture，没有 clone、fetch、commit、push 或修改其他工程文件。
- 两个账号分别通过 `/user` 识别，再对不同仓库和 ref 执行仓库及 ref GET。Project-AI-Sys 与用户指定私有仓库均返回 `verified-read`。绑定时 accountId 不同并分别保存。
- 先绑定 Project-AI-Sys 至 A，再绑定私有仓库至 B。把应用默认账号改为 B 后，Project-AI-Sys 绑定仍指向 A，两个 workspace 各自再次得到 `verified-read`。验证时 gh 活动账号为 B，A 的 workspace 仍通过显式 `--user` 取回 A 身份。
- 两个 observation 均为 `gitWriteIdentity=unknown` 和 `formalSyncAuthorized=false`。没有验证或宣称普通 Git push 身份。
- 绑定侧车只存在于临时测试根目录。测试前后真实 `%LOCALAPPDATA%\Project-AI-Sys\core\bindings.v1.json` 均不存在，用户数据和项目注册表未修改。全局及仓库 Git 配置 SHA-256 与登录前相同。
- 实测日志、临时绑定侧车和含私有元数据的详细 JSON 保存在用户本机 Temp，不进入公开仓库。脱敏实测摘要为 `LIVE_B08=passed`，账号 A 项目 `verified-read`，账号 B 私有仓库 `verified-read`，默认切换后 A 绑定保留，退出码 0。
- 重新运行 `dotnet run --project core/control/tests/Pais.Control.Tests.csproj -c Release --no-restore`，绑定回归 7/7、原 Windows CLI 13/13 通过，退出码 0。

本次额外运行全量 Desktop `npm test`，共 487 项，484 通过、3 失败、0 取消、0 跳过。两项分别因 `tests/markdown-render.test.ts` 缺少 `react` 与 `tests/script-outline.test.ts` 缺少 `typescript`。另一项 `tests/management-store.test.ts:168` 断言 `v1-w08` 为 active，而 main 基线 M2 的实际回放状态为 blocked。该 `v1-w08` 状态在本次修改前已存在。没有安装依赖，没有修改源码或该工作状态。此套件失败作为额外观察保留，不替代冻结 B01–B09 验收结果。

本次 B08 达到冻结合同要求的真实身份、仓库/ref 只读访问和独立绑定验证。R0-A 仅可提交待负责人验收，不自动接受、不发布、不进入 R1。
