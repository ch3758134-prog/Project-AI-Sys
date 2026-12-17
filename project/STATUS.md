# 当前研发状态

## 当前接续摘要（2026-12-17 UTC）
唯一 main，R98专业来源冲突与身份一致性；17项正式工作、74原管理事件、5领域3产出不改身份。原八维自评 **22/32**（严格知识21），28分以上目标未达，不请求验收、发布或让本地Codex写源码。

**确切最新完整验证**
- 最新完整成功：[R95固定提交](https://github.com/ch3758134-prog/Project-AI-Sys/commit/dd3af44f5c5be407a892301dffe4ed3dd0f1db21) / [CI 50001022953](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50001022953)：**402/402测试通过，0失败/跳过、双依赖审计0**，Windows源码与独立打包程序实际启动、旧项目安全读取、专业原件核验及旧缓存在线恢复全部成功。
- 实际日志 PAIS_REAL_ASSET_BLOB_EVIDENCE 与 PAIS_REAL_LEGACY_REVERIFY_EVIDENCE 两次重复成功：真实固定Git字节→可信缓存→测试移除Git证明成为旧缓存→离线仍可阅读→在线重核旧正文→再次脱网以可信身份读取，原文未改。外部只读工程8领域、8工作、4产出、176来源固定接续，其他仓库未写入。
- R92 [CI 49999283323](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/49999283323) 400/400完整成功；R93首次知识专项50000266450 **118/119失败**（当前STATUS与自动接续消费者期望的最新CI合同不一致），恢复原格式后 [CI 50000806365](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50000806365) **119/119通过**。R94中间CI被R95同类验证取消，不算通过/失败。R96知识更新需另行核验，不继承R95的Windows结论。

**现行认识与差距**
- 源码证明远端专业文件与其固定Git blob一致，新旧离线缓存身份分别处理；可从阅读器主动恢复有真实字节依据的旧数据，不删原用户历史文件。
- 原用户注册记录/资料及DPI现场、实际多身份权限往返、独立AI跨会话冷启动、专业成果实际净成本仍缺充分证据。独立Windows CI、隔离客户端及只读外部工程不能冒充上述结果。
- 后续按W01–W12与原S0–S4合同选择完整专业问题，继续系统认知、实际生产、协作与证据联动，不因轮次、单测数或维护摘要而提高评分。

- R97源码新候选：文档与比较版本加载改为在渲染时核对对象身份，避免不同文档/提交切换瞬间错误展示上一份原件或据其摘录；保留旧缓存重核失败时原文可读。增加身份切换回归，独立Windows CI尚未核验。

- R98新候选：存在真实本地Git原件与旧缓存不一致时，继续允许带警告阅读历史原文，不生成确切研究引文；用户主动远端复核若证实旧缓存仍属该固定提交，则恢复可信状态并保留本地冲突提示。当前/比较版本的异步错误也按身份隔离。新增回归，尚待独立CI。

**入口**
[系统再研究第86节](research/system-reassessment.md#86-第95轮实际windows原件旧缓存在线恢复验收) · [管理记录](PROJECT_MANAGEMENT.json) · [当前认识](PROJECT_VIEW.json) · [C4验收条件](verification/C4_CONVERGENCE_ACCEPTANCE.md) · [全量历史](https://github.com/ch3758134-prog/Project-AI-Sys/blob/592067e7da83bd8e54970d7e19b780658fd63642/project/PROJECT_VIEW.json)。
