# Project-AI-Sys：GitHub 账号绑定设计与 R0-A 有限实施合同

日期：2026-12-24  
性质：现行正式实施合同；负责人已授权设计方确定本方案并同步，R0-A 仅在原 R0 实际完成并提交后条件放行；本次不启动或实现 R0-A。  
现有架构：ch3758134-prog/Project-AI-Sys，控制核心设计已在 80773a32f1e586ae339120090e4dea3dfc6b68d8 记录。核对时 main 为 bf3e7c8ac3b2ba808ff3cbdc7036ce87c1002e01（已真实开始 R0）。R0-A 为原 R0 后的独立补充工作。覆盖原先“R0 完成后等待再次授权再做任何工作”的停止规则，仅增加明确授权的 R0-A 条件接续；原 R0 内容、时间预算和验收不变，R1–R4 仍未授权。

## 1. 裁决

**系统必须认清实际 GitHub 认证主体，支持本机一次登记、多项目复用、多账号明确选择；不能通过仓库名、Git 提交作者、默认 gh 会话或某个 AI 的连接账号推定实际身份。**

不是建设一套独立网页登录系统，也不追求首版支持所有凭据类型。选择 GitHub CLI 已有认证作为首版唯一“已验证 GitHub 用户账号”提供器，普通 Git/SSH/GCM 工作方式不改变。保留日后不同身份提供器的接口，但本次不实现其他提供器，不要求额外插件或在线服务。C#/.NET 原生能力使用已有 R0 代码基础，新增最小普通用户级配置，不新增运行时、数据库和服务。

三个边界：

- **账号识别**：某次 API 读取实际以哪个 GitHub 用户身份完成。
- **本机绑定**：用户明确选择哪个账号用于哪个真实远端和受管 ref；它是配置意图，不能视为可信权限证明。
- **实际写入身份/权限控制**：只有未来 R3 在相应凭据与权限边界下实测才能成立。R0-A 不做写入操作，API 身份识别绝不能冒充普通 Git push 的身份或强制流程。

## 2. 审查依据

以下源码固定于已验证软件基线 727386e5227a05b0b86d78c1bb2e86f724fea918，并复核当前 R0 开始记录。

| 现有代码 | 真实能力及取舍 |
|---|---|
| [management-store.ts 22–23](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/management-store.ts#L22-L23) | 获取当前 gh 主机的默认认证；没有指定 user，不是按项目绑定。旧实现续用但不是新核心的身份权威。|
| [management-store.ts 120–124](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/management-store.ts#L120-L124) | 对未决操作已能读取 /user 并检查登录名。保留其“重试需原身份”语义；新核心用稳定 account ID，而不是可变 login 字符串。|
| [github-read.ts](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/github-read.ts) / [github-transport.ts](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/github-transport.ts) | 可只读访问固定 GitHub 资源、区分不可见及请求失败、禁止向原件域发送认证、禁止重定向；值得继承这些限制与测试。匿名尝试不能当成已绑定账号读取。|
| [repository-actions.ts](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/repository-actions.ts#L117-L124) | 普通 Git push 固定目标和非强推，但使用本机 Git 凭据路径；API 认证账号未必等于实际 Git 凭据身份。|
| [profile.ts](https://github.com/ch3758134-prog/Project-AI-Sys/blob/727386e5227a05b0b86d78c1bb2e86f724fea918/desktop/src/main/profile.ts) / R0 workspace | 保留历史 profile、项目和工作区身份，新增绑定为侧车记录，禁止覆盖、迁移或复制历史项目台账。|

官方依据：

- [GitHub CLI auth token](https://cli.github.com/manual/gh_auth_token)：显式 host、user；禁止使用无 user 的默认取证；支持 `--no-refresh` 的版本避免自动旋转过期凭据。
- [GitHub CLI auth status](https://cli.github.com/manual/gh_auth_status)：账户状态发现须判断返回字段，而不是依赖 JSON 模式退出码。禁止 show-token。
- [GitHub CLI 环境变量](https://cli.github.com/manual/gh_help_environment)：环境 token 优先于已保存认证，不能隐式继承。
- [GitHub REST 用户](https://docs.github.com/en/rest/users/users#get-the-authenticated-user)、[REST 仓库](https://docs.github.com/en/rest/repos/repos#get-a-repository)；[Git remote](https://git-scm.com/docs/git-remote) 的 get-url 包含 URL 重写，并可列出所有 fetch/push 目标。
- [GitHub 凭据管理](https://docs.github.com/en/get-started/git-basics/caching-your-github-credentials-in-git)：Git 可以使用与 gh API 不同的认证方式。现有用户认证是否安全存储取决于 gh/GCM 实际配置，新核心不自行持久化 token 或改变该配置。

## 3. 身份模型（冻结）

| 实体 | 唯一键与必要字段 | 作用 |
|---|---|---|
| AccountBinding | host（首版仅 github.com）、accountId（GitHub GET /user 的正整数 ID，序列化为十进制字符串）、login（展示及 gh 提供器定位）、provider=gh、verifiedAt | 一个本地已确认账号，login 可变，ID 为判定依据。|
| DefaultAccount | 同一 host 下可选 accountId | 仅首次绑定时的推荐项；未得到明确用户选择不得自动写入或用于项目正式操作。|
| RepositoryIdentity | host、repoId（GET /repos/... 的正整数 ID 字符串）、ownerId、fullName | ID 是远端身份，不因大小写显示、仓库重名或路径变换等被误认。账号可以是 collaborator，而非仓库 owner。|
| WorkspaceBinding | 复用 R0 workspace 身份及 canonical root/common dir（只存本机）；remoteName、repoId、expectedOwnerId、selectedRef（完整 refs/heads/...）、accountId | 一次明确的本机绑定，一份 workspace 对正式 repo/ref/账号的确定关系；每个 worktree 区分工作空间。|
| Observation | status、checkedAt、observedAccountId/login、repoId/ownerId/ref、readAccess、reportedPushHint、gitWriteIdentity=unknown、errorCode | 每次只读核验产生的观察，不赋权，不在项目 Git 里保存个人缓存。|

约束：
1. 同一 host + accountId 只一条账号登记；login 不作为关联外键。新账号和已有账号不能仅凭名称相同合并。
2. 同一 workspace 只保留一个正式绑定；可有多个 workspace 绑定相同 repo/ref，不要求复制项目状态。远端 repo/ref 与账号均明确；remote name 可换但要求重新绑定预览及确认。项目可关联多个仓库，既有项目关系不被新绑定取代。
3. 同一 repo 可由多个合法 collaborator 身份使用，但各 workspace 的选择必须明确。不要强制 repo owner=操作者，或把已有 Git 提交作者/浏览器账号/AI 连接当成操作者。
4. accountId/repoId/ownerId/ref 改变、目标地址不一致或凭据无法验证，一律不能产生“已核验”结论。即便仓库同名也不自动重新指向新 ID。GitHub 改名、迁移、重定向先报告，由用户确认新的绑定；login 更新可在重新确认同一 accountId 后显式刷新，不自动切换。
5. 真实绑定是本机个人配置，远端共享项目仍由既有 M1/M2 和固定 Git 原件描述，不将个人账号列表、机器路径、credential/provider 输出提交公共仓库。

## 4. 本机存储和操作边界

在普通用户的 `%LOCALAPPDATA%\Project-AI-Sys\core\bindings.v1.json` 保存最小绑定侧车文件（固定 schema `pais/github-binding/1`）。可在测试中注入独立根目录，生产路径不由仓库内规则重定向。不更改现有 Electron profile，也不引入新的 SQLite。结构如下（字段为数据契约，不含真实凭据）：

```json
{
  "schema": "pais/github-binding/1",
  "accounts": [
    {
      "host": "github.com",
      "accountId": "123",
      "login": "example-user",
      "provider": "gh",
      "verifiedAt": "2026-12-24T00:00:00Z"
    }
  ],
  "defaults": { "github.com": "123" },
  "workspaces": [
    {
      "workspaceId": "R0-existing-workspace-id",
      "canonicalRoot": "<local-only canonical path>",
      "gitCommonDir": "<local-only canonical path>",
      "remoteName": "origin",
      "host": "github.com",
      "repoId": "456",
      "ownerId": "789",
      "fullName": "example-org/example-repo",
      "selectedRef": "refs/heads/main",
      "accountId": "123",
      "boundAt": "2026-12-24T00:00:00Z"
    }
  ]
}
```

如实际 R0 无持久 workspace ID，复用 R0 的规范化路径与 Git common dir 规则，绑定时创建本地 UUID 并保存同一记录，而非新建第二份项目台账。已知 canonical path 改变或 Git common dir 不匹配时重新确认，不盲目重连。所有查询都是只读，文件不存在正常显示未绑定，不自行创建文件；显式 bind/unbind 才写。

写入采用同目录临时文件、锁定本侧车单写者、解析验证并原子替换原件，首次创建不覆盖已有文件；保留前一版本元数据备份和恢复方法，不能持久保存凭据或者认证响应。路径检查拒绝逃逸或非预期重解析点，损坏、未知 schema、重复 ID、孤立引用、高并发冲突拒绝覆盖，提示保留/恢复。解绑不撤销 GitHub OAuth，不登出，不动系统账号、原工程或远端。账号仍被 workspace 引用时拒绝直接删除，先由使用者明确解除/重新绑定。

此配置位于同一 Windows 用户控制下，并不是防篡改账本。R1/R3 之后如需强制，另由已批准的受信服务保存正式登记及授权，不把本侧车当作独立 ACL 边界。

## 5. 身份核验技术路线

### 5.1 账号提供器（仅 gh）

使用 R0 的 C# .NET 项目布局，新增小型 `GitHubAccountProvider` 与同层接口（不重做 R0 CLI）；`GitHubIdentityClient` 使用标准 HttpClient；绑定存储与 CLI 分离。以经确认的 gh.exe 绝对路径启动，无 shell，不运行仓库脚本；缺 gh、版本不支持需要的参数、登录失效、服务不可达，报告明确状态。不得下载/自动安装其他工具、启动 UI 或打开认证会话。

账号发现：在显式调用账号列表时运行版本支持的 `gh auth status --hostname github.com --json hosts --no-refresh`。只取已解析的账号名称、主机、当前选择及状态等许可字段，禁止 --show-token，禁止将原始 stdout/stderr 回显或归档。发现≠验证；对明确选中的一个账号，按所选 login 请求 `gh auth token --hostname github.com --user <login> --no-refresh`，仅在子进程私有 stdout 捕获到内存，无 shell、短生命周期；不得放入命令参数、工作日志、异常、普通子进程环境、Git 配置或任何文件，也不输出返回 token。若不支持 --no-refresh，拒绝降级为可能自动旋转凭据的调用；报告兼容阻塞。若已登录但凭据失效，提示用户自行完成官方登录/刷新，系统不自动调用 switch/logout/login/setup-git 或改变 Git 认证设置。

每个 gh 子进程屏蔽 GH_TOKEN、GITHUB_TOKEN、GH_ENTERPRISE_TOKEN、GITHUB_ENTERPRISE_TOKEN、GH_HOST、GH_REPO 及其他可覆盖认证目标的变量，禁交互提示；使用普通用户的标准 gh 配置，不从仓库/任务继承自定义 GH_CONFIG_DIR。若用户实际仅在自定义 gh profile、GCM 或 SSH 下配置账号，显示“当前提供器不可用，普通 Git 仍可用”；不读取 GCM/SSH 私钥、不要求用户导出 token、不偷换认证。应用自身完全不保存 token。在 R0-A 不是特权服务，不能保证同用户调试进程不能读内存；后续身份隔离另行验证。

### 5.2 实际 API 核验

- 只向 `https://api.github.com` 固定域名发送 Bearer；HTTPS/TLS 正常验证，禁止重定向、禁 URL 用户名或密码、禁代理配置由仓库输入，HTTP 超时和响应体大小有界，日志只记录稳定错误码及脱敏信息。使用已确认版本 API headers（现有 2022-11-28），GET-only。
- 第一次请求 GET /user，验证返回 id、login、账号类型；根据登记期或已绑定期与预期 ID 比较。选择未登记 login 时须与所选 login（不区分大小写）一致。已绑定后即使获取到其他用户的可用 token，也拒绝身份核验；相同 ID、login 改变提示显式刷新。
- 第二次请求 GET /repos/{owner}/{repo}，路径字段严格编码；验证 id、owner.id、full_name，与选定 remote 及已有绑定一致。管理员、拥有者、协作者均可成为绑定主体，只能按实际 API 结果展示读权限、`permissions.push` 可见提示（true/false/unknown）。API metadata 读权限不保证私有 Contents 权限，后者用实际必要的 ref GET 成功证明。
- 第三次 GET /repos/{owner}/{repo}/git/ref/heads/{branch}，分支名先用 Git ref 语义验证再按路径编码，检查返回完整 ref 与实际选择一致并提取 SHA。404、401、403、限流、网络错误明确区分，404 在私有仓库中可能由于无权或不存在。初次 workspace 绑定只在上述三次验证全成功后落盘（单独 account bind 只核验第一项 /user）；失败不写、不自动切账号/退回匿名，不创建分支、仓库或更改权限。
- 同一次核验最多三项必要 API 请求，显式列表检查是单独操作。HTTP 单次约 10 秒、完整账号/仓库核验尝试最多 45 秒，超过返回 unknown/blocked；不无限重试或后台刷新。最近核验结果不是实时权限。每次 bind/status --verify 重新取证；断网显示上次确认和当前未知。普通只读 status 不要求在线，每次新正式同步未来需独立即时核验。

不传用户日志或 token 给任何 AI。未来写入适配器也不能只因为该 API 检测了 push=true 就发出正式写入许可。

### 5.3 从 Git 工程识别目标

复用 R0 的只读 Git 检查，使用含 URL 重写的 `git remote get-url --all <remote>` 和 `git remote get-url --push --all <remote>`，不调用 fetch/push、git credential fill、ssh -T、认证 helper，不改变 config/index/ref/profile。一般只支持普通 https://github.com/owner/repo[.git]、规范 ssh://git@github.com/owner/repo[.git]、git@github.com:owner/repo[.git] 的目标解析；SSH 别名、自定义主机/端口、嵌凭据 URL、多目标、fetch 与 push 指向不同仓库、重定向目标一律报告身份无法确认或冲突。如配置存在密码或 URL 查询、片段等，脱敏，不保存原字符串。

repo/ref 解析成功只证明 Git 目标映射，不证明 Git 的认证是哪一账号。R0-A 输出 `gitWriteIdentity: unknown`，`formalSyncAuthorized: false`：普通 Git 可以照常执行，API 身份无论是否与绑定相同，都不能宣称实际 push 已受控。没有远端/branch 的本地工程或无法访问私有仓库仍可无损观察，不应被迫登录、创建 repo 或中止编辑；只是不具备已验证远端绑定。

## 6. CLI 和日常使用路径

保留 R0 CLI 现有命令行为；下面几个命令为 R0-A 明确接口，`--json` 输出使用同一稳定字段，不输出原 token 或含密码的远端地址。

| 命令 | 约束 |
|---|---|
| `pais account list [--json]` | 显示 gh 发现账号与已登记账号；网络/gh 失效照常返回状态；默认选中只展示，不写不切换。|
| `pais account bind --login <login> [--default] [--json]` | 用户显式指定账号，GET /user 核验后写入元数据；若 --default，则明确设推荐值。没有 --default 不自动更改默认项。|
| `pais attach <path> [--json]` | 原 R0 只读预览，显示远端候选、已绑定身份/ID、默认推荐和冲突，仍不落盘。账号相关网络核验只在显式 verify 或 bind 调用。|
| `pais bind <path> --account-id <id> --remote <name> --ref <branch> [--json]` | 显式绑定 workspace 和已登记账号；必须重新验证三项 API 和 fetch/push 目标；完全同一绑定可幂等返回；不同账号/repo/ref 等必须使用显式 --replace 重新核验，不静默覆盖。|
| `pais status <path> [--verify] [--json]` | 无 --verify 只读本地状态并显示上次核验；带 --verify 即时核对绑定身份与仓库/ref，只读并返回本次观察，不偷偷写缓存。|
| `pais unbind <path> [--json]` | 显式移除该 workspace 的绑定，保留账号登记、工程/数据/历史。|
| `pais account unbind --id <id> [--json]` | 无 workspace 引用时才移除本机 metadata；如默认则清除默认引用，不清除 gh 认证或 Git。|

如已有 R0 parser 的参数形态略有不同，保持其既有兼容接口并使新增行为、字段和选项一致，不能改写整个 CLI。新命令固定 exit status：0=该操作成功（attach/status 的本地观察成功可包含未绑定/unknown）；2=输入/明确确认欠缺；3=身份或远端绑定核验失败/权限不足/冲突；4=工具/服务不可用或数据损坏。显式 --verify 未成功验明账号和 repo/ref 返回 3 或 4；不能返回“已核验”。

用户日常研发不要求每次命令都调用系统。初次选择以后正常 Git 编辑/提交无额外手续；只在新增绑定、确需换账号/仓库及状态异常时介入。另一台电脑在本机核对一次账号并绑定，不需要复制其他机器的秘密。

## 7. 状态和机器输出

统一状态：

| 状态 | 条件 | 处理 |
|---|---|---|
| local-only | 无有效 GitHub remote | 普通观察；不自动创建远端。|
| unbound | 有远端但用户未确认账号和绑定 | 提供候选/默认推荐，不假定认证。|
| bound-unverified | 已有元数据但尚未在线核验本次状态 | 可显示记录时间，不宣称实时。|
| verified-read | accountId/repoId/ownerId/ref 都核验通过 | API 读取身份成立；普通 Git 写身份仍 unknown。|
| account-mismatch | 实际 ID 不符或选定登录无法取得 | 不退回默认；保持原绑定。|
| remote-mismatch | Fetch/push 目标、repo ID、owner ID、ref 或 worktree 不符 | 保留原绑定，提示显式 --replace；不改 remote。|
| auth-unavailable / access-unknown | gh 缺失/断网/凭据过期/404等 | 继续本地观察，拒绝核验或新绑定。|
| storage-invalid | 侧车解析、引用、锁或路径错误 | 保留数据，不覆盖。|

```json
{
  "schema": "pais/github-observation/1",
  "status": "verified-read",
  "account": {"host":"github.com","id":"123","login":"example-user"},
  "repository": {"id":"456","ownerId":"789","fullName":"example-org/example-repo"},
  "ref":"refs/heads/main",
  "access":"ref-readable",
  "reportedPushHint":"true",
  "gitWriteIdentity":"unknown",
  "formalSyncAuthorized":false,
  "checkedAt":"2026-12-24T00:00:00Z",
  "errorCode":null
}
```

`reportedPushHint` 的值严格限定为 true/false/unknown 字符串枚举（示例为 true）；不将它用于正式写许可。各状态下未知字段 null 或明确 unknown，不能赋造假值。人读与 JSON 同源。

## 8. 验收矩阵（该阶段真正完成的条件）

| 编号 | 试验 | 通过条件 |
|---|---|---|
| B01 | 无 Git、本地旧工程、未配置 remote、未绑定 | attach/status 仍有效；不创建配置、目录、仓库、不改变原工程。|
| B02 | 两个不同账号样本、切换默认、相同登录名不同数字 ID、login 改名、合法 collaborator | 选择通过同一 token 的 /user 返回和 ID 而非 Git 作者/owner 核验；默认不能替换已绑定账号；同账号不同仓库能够工作。|
| B03 | GH_TOKEN/GITHUB_TOKEN/GH_HOST/GH_REPO/GH_CONFIG_DIR 等注入，伪 gh 输出，gh 缺失、缺 no-refresh、登录断网或失效 | 无自动 Switch、logout、login、refresh 或默认回落，不打印秘密；未知明确。|
| B04 | HTTPS、SSH 规范 URL、恶意 URL、不同 fetch/push、多路径重写、repo 重建后同名不同 ID、ref 变化、组织协作仓 | 目标规范及 ID/ref 对齐；含凭据输出脱敏；错误拒绝正常绑定且保护原工程。|
| B05 | /user 错误、GET repo 权限、分支不存在/404、403/限流、超时、HTTP redirect、JSON 错误 | 不向任意域转发 token，不误判无仓或写权限；查询有界，无背景重试。|
| B06 | 绑定、重复绑定、换默认、显式换账号、解绑、重开进程、并发、损坏存储、被重解析点引导 | 元数据持久与原子处理，备份可恢复，普通工程/历史和认证配置不变；不读写 legacy profile。|
| B07 | 普通 Git 的 user.name 假冒、SSH/GCM 与 gh 账号不一致；API permissions.push=true | 只证明 API 读取身份；gitWriteIdentity=unknown、formalSyncAuthorized=false，不能发正式写许可。|
| B08 | 真实 Windows 上使用现有已授权 gh 登录，针对 Project-AI-Sys 的实际工程或获准隔离副本做真实账号 GET /user、repo/ref 读取与本机绑定/解绑 | 实际数据显示对应账户 ID、repo/ref；无 secret 输出、原工作树不变。可用第二账号时验证真实跨账号；不足用独立样本验证分支逻辑并注明第二实测未完成。没有可用 gh 或授权则记录阻塞，不能凭模拟通过 B08。|
| B09 | CLI 重跑、状态重复、Git 状态指纹/现有 R0 核心回归 | 不改变 HEAD、index、refs、config、未跟踪/ignore 内容，保留测试命令、版本、退出码，不能用历史 489 测试冒充新增实现测试。|

B01–B07 及 B09 的自动/本地样本必须通过；B08 至少一个获准真实账号及真实仓库/ref 的实际认证和读权限验证成功。真实第二账号非强制登陆条件，但多账号逻辑必须测试，未做实测明确列为缺项。没有把 R3 权限收回、凭据独占和 GitHub 正式 push 验证挪来这里。

## 9. 分阶段位置及本次工作合同

R0 已有独立授权并开始。本设计**不改变、打断或延长原 R0**。负责人明确要求原 R0 完成后直接按设计实施，因此预先给 R0-A 条件授权，无需再请求一次启动授权。唯一触发条件：R0 按原 §9.1 的全部必需 A1/A2 初始只读检查和真实 Windows CLI 对照完成，实际成果在 main 上正常提交并回读，M2 已真实 submit（不能仅凭自报、旧 CI 或时限届满）。这只是研发接续，不是负责人接受 R0，也不等于 R0-A 已通过。R0 阻塞、部分完成、取消、任何必需项失败或当前预算结束未达到条件时一律停，R0-A 不开始。满足条件后先核对最新 M2 与本合同固定字节/版本，安全对齐，再提交真实 R0-A start，开始独立窗口。R0-A 的实施范围固定如下：

- 只在 R0 的 core C#/.NET 实现范围内添加 GitHubAccountProvider、GitHubIdentityClient、BindingStore 与 CLI 适配/测试；提供可运行 CLI 及简洁使用说明。无新增第三方库、未授权插件、服务、SQLite、UI 或正式 sync 权限实现；既有 TS 代码和 legacy profile 不修改。
- 实施本方案第3–7节确定行为，第8节逐项验收。可解决普通代码适配、错误修正、测试实现；不得更换技术路线、身份数据模型/认证提供器、写权限边界或自定 R1 内容。发现现场与设计冲突，提供具体反例和最小影响，停止冲突部分，回传给设计责任方决策。
- 先进行必要的 R0 基线兼容核对，在独立安全工作树中完成；用固定批准的 R0-A 设计，正常 main 快进提交候选及脱敏证据，远端回读。结束状态为 submitted 待验收或 blocked，不能自行接受或发布。
- 初始独立工作窗口沿用90分钟总预算、单次试验≤30分钟、至少15分钟进度；完成、关键阻塞、预算到达或人工取消皆停，原 R0 时间不得自动续。绝不自动进 R1。
- R0-A 已由负责人条件授权，正式设计检查记录与工作分配见 M2。尚未开始或执行。达到本阶段完成或阻塞/时间到达即收束，提交待验收后停止；R1 必须由负责人单独授权。
- R1 真实本机身份/服务隔离才接收最小 account/binding 模型；R2 实际证据需绑定 account/repo/ref/策略; R3 受信凭据必须与实际写入口一致，并经现实权限验证，可能采用受限 GitHub 写入主体，但具体账户授权方式必须由架构方结合真实能力独立决定；R4 用真实多工程和用户切换需求验证体验。

本仓公开，具体个人账户、其他仓库、私人环境数据不在公共合同中固定；本机用户按照第 6 节显式选择账号并核验。服务器连接身份不能证明本机认证身份。

## 10. 设计验收与实施授权依据

现行 [设计验收与下发协议](DESIGN_HANDOFF_GATE.md) 给出 D01–D09 检查、审批/委派语义、固定设计指纹、按范围执行与停机、后续受管系统的真实控制机制。R0-A 以本文件和该协议的固定字节 SHA-256 为设计输入，需与 M2 已批准决定/分配匹配。R0-A 不新增设计系统运行时实现；仅按已定方案实现账号绑定，R1/R2 控制入口逐步落实自动拦截，仍不得扩大 R0-A 实施范围。普通可逆实现细节无需反复请示；若设计与真实 R0 实现不兼容、权限/工具无法满足，提供反例，停止冲突部分，不另造架构或依赖。

**本文件不授予 R1–R4、本地权限变更、真实远端写身份试验、其他项目接入或桌面改版的授权。** 负责人明确要求本轮由设计方完成这些设计并同步，当前本次为规则/文档/管理事件变更；真实 R0-A 代码和独立验收证据尚待执行。
