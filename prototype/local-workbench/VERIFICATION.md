# 0.1 试用候选验证记录

- Python 3.13.5：app.py 语法检查通过；JavaScript 通过 Node.js 22 语法检查。
- 4 个自动化测试方法通过：坏配置拒绝，真实 Git HEAD/dirty/领先落后/未知/仓库不匹配及文件和 index SHA-256 不变，缓存/断网/429，人工回执持久化。
- 真实本机 HTTP：无令牌读取、错误 Origin 写入均返回 403。
- Chromium DOM 运行测试通过：启动、任务筛选、固定版本文档本地阅读、真实 Git 状态、回执保存、项目配置；无浏览器 JavaScript 错误。使用测试传输层连接本机实际 HTTP，远程 API 数据均为明确的隔离替身。
- 直接 Chromium localhost 导航被容器管理员策略拒绝（ERR_BLOCKED_BY_ADMINISTRATOR）；容器外部 DNS 解析 api.github.com 失败。未验证 Windows、真实在线 API、GitHub CLI 认证、真实编译、硬件或其他 ChatGPT 会话。
- 本软件无源码更新、编译、GitHub 写入、云部署或本地 AI 调用功能，不将上述验证当作研发闭环整体通过。
