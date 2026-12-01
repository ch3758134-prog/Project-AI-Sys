# 平台保护启用与验证

本目录是可部署治理配置，不代表已生效。当前 Project-AI-Sys main 未保护、rulesets 空；连接器读取 branch protection 返回 403，未提供规则集写入、仓库设置或权限变更接口。只能由独立管理员在 GitHub 设置中启用。不能用其他账号绕过权限。

## 启用顺序
1. 确认人类管理员与 AI 写入者是不同 GitHub 安全主体；AI 仅获必要仓库 Contents / Issues / Pull requests 权限，不授予 Administration 或绕过规则权限。核对谁实际创建 PR、谁有权独立批准。若当前 AI 使用人类同一身份，先调整连接或增加独立真实审批人；禁止借另一个账号自动批准。
2. Settings → Rules → Rulesets → New ruleset → Import a ruleset（如界面支持），使用 [main-ruleset.json](rulesets/main-ruleset.json)；也可按同一配置手工建立。检查目标为 refs/heads/main（其他项目改成其实际基线），Active，bypass 为空，禁止删除和非快进，必须 PR、至少一名真实独立批准者、最新 push 另人批准、过期审批撤销、解决审查对话。配置保留 merge/squash/rebase 由项目选择。
3. 可选：在基线存在有效 CODEOWNERS 且所有者与作者分离后，再启用 code owner required；保护 .github/CODEOWNERS 及治理目录。不要在身份尚未确认时设置一个可能导致无人可审批的 owner。若项目需要 CI，先验证可信检查名称、来源及成功运行，再要求检查。不要启用不可满足的门禁。
4. 在隔离测试仓库或专门保护的测试分支验证：直接 push、force、delete 被拒；无批准 PR 不可合并；新提交导致旧批准失效；真正独立审批后允许符合条件的 PR。不要为了测试删除或改写正式 main。
5. 回读 ruleset/保护状态，记录配置、真实身份、测试结果与生效时间。每次重要变更前检查实际平台约束，保护缺失或未知就停止基线写入并报告。只有测试通过才称硬控制已部署。
6. 按需保护正式 release tag，单独审核发布权限；本初版不启用发布或 CI，也不限制用户既有产品仓库。

本 JSON 依据 GitHub REST ruleset 参数编写，尚未在 GitHub 导入验证；不同 UI/版本可能需要手工设置。即使 main 受保护，共享身份仍不具备会话级隔离，必须配合任务分配及独立凭证/代理。

当前严格 ruleset 是待选择的候选 A；用户希望普通变更由管理 AI 受控合并，不能无条件启用造成全部任务无法合并的策略。先与人确定 [控制选项](CONTROL-OPTIONS.md)、独立真实身份与审批路径，再实施保护。

