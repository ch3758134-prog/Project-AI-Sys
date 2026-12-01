# V0.2 验证记录

- Python 编译检查、Node JS 语法检查通过。
- `python test_owner.py` 12 个测试执行通过，其中 4 个旧版测试在继承类中重复运行；覆盖真实临时 Git 读取、目录创建、多工程关联、错误仓库拒绝、回执匹配、缓存离线、HTTP Host/Origin/token、反馈明确确认及 gh 请求形状。GitHub API 与评论 POST 使用替身，未向真实远端写入测试内容。
- `python test_owner_browser.py` Chromium DOM 测试通过：项目总览、组织、任务、成果阅读、知识、项目目录创建、本地笔记。浏览器通过测试传输层访问真实本机 HTTP 服务；未验证 Windows 浏览器直接导航。生产代码不包含测试传输层。
- 旧版已通过用户 Windows 读取远端的证据不能代替新版现场验收。
