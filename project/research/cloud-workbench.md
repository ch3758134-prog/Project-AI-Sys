# 云端接入及成熟管理产品调查

调查基于官方文档与公开项目，未部署或运行参考产品。
- [OpenProject GitHub integration](https://www.openproject.org/docs/system-admin-guide/integrations/github-integration/) 与 [开源仓库](https://github.com/opf/openproject)：项目工作包与 PR、部署和检查关联；借鉴从总体到工作包的导航，不复制另一个任务系统。
- [Plane](https://plane.so/open-source) 与 [GitHub integration](https://plane.so/marketplace/github)：多视图、周期、知识页、GitHub 工作项联动；借鉴项目工作台，不把 PR merged 自动等同任务完成。
- [GitHub Projects API](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-api-to-manage-projects)：可查询/更新原生项目视图，现有聊天连接器未提供完整 Projects 写入能力，专用后端可按实际授权评估。
- [GitHub App installation tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)：独立安装身份、按仓库及权限缩小令牌；不能直接证明 ChatGPT 会话身份。
- [OpenAI Plugins](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)、[Sites 托管插件](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)、[外部自定义 MCP](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)：官方说明 Sites 托管插件可由个人计划创建，外部完整 MCP 有计划/工作区条件。优先研究 Sites 路径，确认实际账户、认证、写动作、存储、GitHub API；不要求用户提前购买套餐。
- [Cloudflare Durable Objects SQLite](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)：强一致事务存储可用于原子 claim；外部 fetch 不属于本地数据库事务，须幂等和对账。作为外部部署备选，不锁定云供应商。

当前结论：专用网页与控制服务有价值，但实际接入和身份验证先于生产部署；先建立只读工作台与接口契约，避免在架构尚未确认时开发不可用的权限系统。

