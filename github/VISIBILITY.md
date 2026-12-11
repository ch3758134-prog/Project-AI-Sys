# 项目可视化与透明度（候选）

用户无需逐个打开 AI 对话。权威来源保持唯一：GitHub Issue 工作包、PR 变更、受控 Git 正式知识/决策、报告证据。Projects 用作可选投影视图，不重复维护状态。项目入口提供可直接打开的任务、PR、系统知识、研究、决定、验证、状态入口及当前阶段目标。

建议 GitHub Projects 配置：总体路线图（阶段/目标/依赖）、工作看板（状态）、任务表（责任 Worker、优先级、阻塞/待人、相关 PR）、研究和决策视图（类型、状态、证据链接）、风险与验证视图。原生字段可用则同步，不另设同义字段。现有网页连接器未确认 Projects 创建/字段写入接口，管理员可在 UI 建立；在此之前用 GitHub Issues/PR 页面、索引链接及总管理即时生成的全局快照。不得宣称看板已建立。
总管理每次汇报基于最新可读状态，标注观测时间、基线、尚未同步的工作、任务状态与真正工程差距，显示待人决策、实验、未验证和下一批可开展任务。不能以旧快照当实时状态；即使没有会话运行，用户仍能查看已持久化的信息。公开框架只存通用方法，不展示其他私有项目细节。
参考：[GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)。

用户已确认最终需要独立专用工作台；产品信息架构见 [WORKBENCH](../product/WORKBENCH.md)。GitHub Projects 仍是可选投影，不另建同义状态库。

本地工作台后续应读取当前任务授权登记的 Worker 回执，区分管理状态和最新专项自报状态、有效代次、实际成果链接、待共同决定及未同步。见 [专业协作](../orchestration/COLLABORATION.md)。V0.1 未实现此视图。
