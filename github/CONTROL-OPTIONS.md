# GitHub 硬控制与日常自主合并的架构取舍（待人共同决策）

## 需求与矛盾
R01/R02/R03/R07：重要设计先讨论，重大变更和发布需人确认；普通变更由总管理 AI 受控合并，支持自主领取，必要时可建轻量服务。现有连接器以共享账号操作，PR #2 作者为仓库拥有者 ch3758134-prog。不同会话不能成为独立平台审批者。当前主线无保护。文档协议不能阻止越权，也不能实现原子任务认领。

## 备选
A：维持严格 main Ruleset（独立真实审批），当前共享账号下可能连人类本人也不能批准自己名下的 PR；需另一个真实、具备权限的审查者或独立写入身份。所有普通 PR 若缺平台审批均受阻，不能满足低人工负担；安全性强于纯协议。现有 main-ruleset.json 是这个候选，尚未启用。
B：批准后引入受控集成基线：日常候选经 PR 与管理 AI 审查进入工作集成基线（不伪造独立 GitHub approval），正式 main/发布另有独立人类批准与强保护。需要人认可双基线语义、分支策略、权限和真实审批身份；仅靠共享账号仍无法硬限制日常分支与 Issue 授权。当前不创建此分支，不将未批准设计当正式规范。
C：轻量授权/调度代理：使用真实独立 GitHub App 身份、最小权限与服务端任务事务。通过受限接口提交 claim、renew/revoke、checkpoint、propose-change、merge-request；校验 repo、任务、真实调用主体、epoch/revision、路径、基线、PR head、决策风险和批准；原子 claim、幂等操作、审计及冲突恢复。只有撤除可绕过代理的直接写入权限、保护正式基线且隔离人类批准身份，才构成硬边界。可信检查必须由指定来源发布，不让任意 AI 伪造。重大合并需独立人类确认，不以机器冒充审批。服务不需要接管 LLM 对话或持有用户密码；密钥只在受控服务端。需要先证明普通 ChatGPT 网页端可安全调用所建接口、真实身份可区分，不能假定任意会话具备自定义工具。涉及成本、部署和安全边界须另行共同决策。

## 初步推荐与过渡
优先评估 C 的最小可行性，因为它同时回应自主认领、日常合并和强控制。B 是降低日常人工负担的过渡候选；A 保留为严格基线。用户已授权按具体项目研究基线策略；重大基线改变仍先讨论。须确定独立身份/工具接入后才配置平台。当前只允许工作包范围内候选提交，正式 main 不自动写入。保留现有 PR 和工作分支，不擅自启用保护、创建集成分支、配置服务、改变权限或合并。
普通变更可在获准风险范围内由总管理组织独立技术审查并接受，但实际 merge 必须满足已部署的平台条件；无合法路径则阻塞，不削弱保护。重大技术设计、架构、业务及授权体系必须先共同研究，明确同意后才成为实施基线；正式发布另行明确版本与授权。
参考：GitHub [Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)、[App permissions](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)、[installation identity](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation)。

用户允许云端服务并希望最终有完整专用管理网页；候选架构及技术验证见 [CLOUD-CONTROL](../architecture/CLOUD-CONTROL.md)。

