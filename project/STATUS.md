# 当前研发状态

## 当前接续（2026-12-23 UTC）

**先做本项目自己的真实研发。** 本地 Codex 安全对齐最新 main 后，按[自主迭代方案第 1 节](design/V1_CONVERGENCE_PLAN.md)接手。先用当前工作目录核实远端、HEAD、未提交与未推送成果、实际运行和最后受测版本，未知项保持未知。对照[生效决定](PROJECT_MANAGEMENT.json) `self-research-first-20261223`、[项目认识](PROJECT_VIEW.json)与原始验证结果，先选一件最影响实际交付的工作，说明备选为何后移、什么证据会改变选择，随即动手。桌面体验后移，不使用 Computer Use，不另开聊天或分支。

**首轮 W09 对齐样本（已核）。** GitHub `main` 与干净本地工作树均为 `260e666569616d1a6b38fc665942efb32949f54e`，工作树清洁。另一个原工作树有 92 个本地独有提交及 7 项修改，仍完整保留，未从那里写入或发布。最新 Actions `51260940390` 的 `scope`、`knowledge` 通过，`runtime` 跳过。按版本、状态与受测范围对照，未见入口把已完成结果误作当前 runtime 通过，也未发现要求重复隔离重启的活动动作。此证据只表示本执行者从仓库恢复成功，不证明另一执行者或真实用户的耗时改善。

**首选工作与备选。** 选取已有[嵌入式 §26](research/embedded-capability-review.md#26-rsa-message-versus-prehashed-digest-api-contract2026-12-23-utc)，并复核 §25 与[嵌入式方法](../skills/embedded-engineering/FIRMWARE.md) §5.5–5.6。RFC 8017 要求签名字节长度符合 RSA 模数的字节长度，`cryptography` 固定版本文档分别展示消息与 `Prehashed` 摘要入口。可复用判断是按协议选定原消息或二进制摘要入口，并保留摘要算法身份、完整签名验证与批准的镜像范围。当前本仓产品源码搜索未找到相应 RSA 实现，故不把 Host 结果称作产品缺陷。最强备选是排查产品运行代码，但本轮没有新 runtime 失败或受测代码变化；可推翻该取舍的证据是当前源码复现、最新 runtime 故障或真实批准的 RSA 固件接口。

**发现与工程结果。** 当前[嵌入式方法](../skills/embedded-engineering/FIRMWARE.md)已含 §5.5–5.6，然而 `PROJECT_VIEW.json` 的知识认识及嵌入式产出摘要仍停在 §24，也没有把新专业原件列在当前证据前。这会让后续工作看不到已完成的签名长度与预摘要接口结论。本轮已把现行专业原件和来源身份接入主题、产出和接续摘要，保留其 Host/真实目标适用边界；没有修改正式管理记录、算法合同或其他项目数据。

**验证及首次失败。** 项目认识校验先发现 knowledge 主题证据数超过 100 上限；移除主题中的两个被较新原件取代的活动引用，完整历史仍留在共享来源及产出列表，未放宽 schema。第一轮完整测试为 474/475，实际便携消费者拒绝了含行号片段的新首读链接。改回消费者既有的固定文件路径后，专项断言进一步发现 §24 结论在摘要改写时被丢弃。恢复 §§21–24 原判断并追加 §25–26 后，目标集成测试 1/1，通过 `--project-view`（5 topics/368 sources）与 `--shared-knowledge`（185 active、125 checked、0 failures）；完整 `npm test` 475/475、0失败/跳过。只改项目认识与 Markdown，未改源码、依赖或锁文件，故未重新构建；这也不是 Windows 启动证据。完整本机日志已在本机证据目录保存。

**下一项真实验证。** 不再重复 W09、RSA 反例或原用户档案重启。回读本批共享结果后，从仍未接受的产品工作与当前源码/CI 中选择一个不同的实际闭环问题，先核对相关权威原件是否能支持正确选题，再完成可复现调查与必要改进。若没有根因，不为代码变更制造工作。桌面体验继续后移，不使用 Computer Use。

## 核实过的版本

- **最新完整成功：[CI 51250474738](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51250474738) Windows runtime。** `c067a02bf1fd246b0dcd19c8e6208cdf83211cd5`，[实际作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51250474738/job/158308479772) 475/475、0失败/跳过，构建、真实桌面 Git 工作流与归档成功。仅对应这个提交。
- **知识检查**　`e2fc06111774efed4ef8d88db998f15f4eab03b8` [实际作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51251927397/job/158313277068) 127/127 通过，该作业没有运行完整 Windows 测试。接手时核对后续提交及对应作业，不从旧证据推断当前版本。
- **当前 HEAD 的范围**　`260e666569616d1a6b38fc665942efb32949f54e` [Actions](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51260940390) 的 scope 与 knowledge 检查通过，runtime 明确跳过。不得据此声称当前 HEAD 已完成 Windows 构建或完整运行测试。
- **本机当前认识更新**　在 260e666 代码基线上仅改 PROJECT_VIEW、STATUS 和本研究。项目认识 schema 与 shared knowledge 预检通过；完整 `npm test` 475/475，0失败、0跳过。未做 build/runtime，不能扩大为当前 Windows 软件通过。
- **本机工作树**　[be56142 的原始复核记录](verification/LOCAL_RECHECK_20261223_FINAL.md#L3-L11)记录带本地变化的构建与 475/475。常规启动下载失败，改用已有 Electron 45.6.1。94 文件隔离副本完成旧索引修正、当时 104 条管理记录刷新、工程关联与重启恢复。保留这次实测，不将其扩大为原用户档案、最新提交或负责人验收。新增策略决定不改变当时快照。
- **本次调整**　按负责人确认的方案更新接手顺序、专业生产和自评方式，纠正旧主题、成果及建议相互冲突的问题。效果待下一次真实使用核验。原工作包和接受条件保持不变。[此前状态与完整历史](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e2fc06111774efed4ef8d88db998f15f4eab03b8/project/STATUS.md)按需回看。

## 未取得的证据

八维 23/32，严格知识口径 22/32。独立盲接续、第二真实授权主体、原用户档案和实际 DPI、跨任务质量成本对照仍缺证据。28 分和相应独立证据用于集中查看，未宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 和[研究首节](research/system-reassessment.md)。
