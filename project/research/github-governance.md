# 成熟系统借鉴与取舍

本轮核查 GitHub、GitLab 官方文档及 Kubernetes、Beads、Gas City 公开设计资料；未部署第三方软件或运行其测试。

- [Kubernetes membership](https://github.com/kubernetes/community/blob/main/community-membership.md)、[GitHub management](https://github.com/kubernetes/community/tree/main/github-management)：成熟开源组织区分贡献、审查、批准及管理权限，使用 OWNERS 及 Prow。继承责任边界，不引入 Kubernetes 专属命令和机器人。
- [GitLab protected branches](https://docs.gitlab.com/user/project/repository/branches/protected/)、[Code Owners](https://docs.gitlab.com/user/project/codeowners/)：保护目标分支和批准条件必须协同，否则可被直接 push 绕过。采用 GitHub 对应平台机制。
- [GitHub Issues](https://docs.github.com/en/issues/tracking-your-work-with-issues)、[依赖](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies)、[Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)：原生任务和依赖、视图，优先于重复维护 Markdown 任务台账。连接器未提供 Projects/依赖关系写入接口，初版保留 Issue 链接替代。
- [Beads charter](https://github.com/gastownhall/beads/blob/main/engdocs/PROJECT_CHARTER.md)、[Gas City concepts](https://github.com/gastownhall/gascity/blob/main/engdocs/architecture/nine-concepts.md)：任务依赖与调度解耦、角色不硬编码；吸收动态工作图，不引入本地运行时。
- [GitHub Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)、[REST rules](https://docs.github.com/en/rest/repos/rules)、[独立审批](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/approving-a-pull-request-with-required-reviews)、[App 权限](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)：硬边界应由真实身份、规则及权限实现；同身份 AI 会话的逻辑分工不是平台权限隔离。
- [PR REST](https://docs.github.com/en/rest/pulls/pulls)：合并绑定预期 head SHA，避免审查后变更。连接器支持 expected_head_sha 和 ref expected_sha，纳入写入协议。

本轮设计选择：GitHub-native，Issue 权威任务、Git 权威知识、PR 权威变更审查；单基线与按需工作分支、独立授权及审批。待人类批准本 PR 并配置实际保护；不把设计写入当作强制控制已生效。