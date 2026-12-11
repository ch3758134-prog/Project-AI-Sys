# 网页端运行环境调查与研究计划

用户八项选择见 ../requirements/BASELINE.md。当前实现是候选协议，不是运行时。

## 参考机制与差异
- [ChatGPT Projects](https://help.openai.com/en/articles/10169521-projects-in-chatgpt)：项目指令、聊天和文件记忆有助于恢复认知；不是 Git 权限/锁或任务状态库，不能假定逐字回读所有聊天。一次性引导仍必需。
- [Gas City dispatch](https://github.com/gastownhall/gascity/blob/main/engdocs/architecture/dispatch.md)、[life of a bead](https://github.com/gastownhall/gascity/blob/main/engdocs/architecture/life-of-a-bead.md)：任务与会话分离、路由、claim、成果持久化；其运行时可唤醒会话，本项目网页模式无该保证。先采用独占预分配池，事务共享池为待研究能力。
- [Agents SDK sessions](https://openai.github.io/openai-agents-python/sessions/)、[handoffs](https://openai.github.io/openai-agents-python/handoffs/)：持久化会话与精简上下文；SDK 可直接管理运行时，网页模式采用事件检查点和人工启动继任。
- [GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)：多视图投影，原生任务/PR 关联；不重复建状态数据库。
- [GitHub App permission](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)、[Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)：独立身份、实际权限和分支条件是强控制基础。共享身份的逻辑角色不可替代真实权限。

## 系统研究与验收工作图
阶段 A（当前候选）：用户需求基线、组织/调度、会话恢复、知识传播、资源、人机执行、透明度。阶段 B：共同决策实际权限与基线架构；验证网页调用、GitHub 身份和工具覆盖。阶段 C：在获准测试项目实际开展并行工作包、会话替换、受控集成和实测回执，记录缺陷；通过后再扩大专业能力和跨项目应用。
可并行研究：S01 全局项目模型、S02 人机决策、S03 组织、S04 调度/认领、S05 会话恢复、S06 知识、S07 GitHub 权限、S08 本地环境、S09 验收收敛、S10 多项目、S11 可靠性。S12 实际验证依赖相关协议及权限方案。此表为研究范围与依赖，不是另建任务台账；需要分工时总管理按目标创建 Issue。不要在尚未选定控制架构前部署服务或生成大量无用任务。
