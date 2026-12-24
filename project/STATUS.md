# 当前研发状态

## 当前接续（2026-12-24 UTC）

**基线与保护现场。** 安全工作树 `D:\08_DevCache\Project-AI-Sys Desktop main-e2fc061` 先从远端 `af282821` 快进到完整测试的产品候选 `5c0f2ecfb4214e377ea6af90b2ada0d46c52ce0e`，随后两次文档证据提交 `7b4558487dcada706064478d414e9629a94130fc` 和 `7a525bc4d30f7e51d6bc1e88a418ff302f642a3f` 以非强制快进写入唯一 `main`；各次回读的 GitHub 文件 blob 与本机提交树一致。原工作树 `main-ed85a8b` 保持在 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1`，7 项修改仍在，未写入或合并。

**实际工程结果。** 固定产出比较仍绑定上一 C4 提交和当前精确源码。针对已知 Windows 数据保护风险，`5c0f2ec` 增加大小写别名忽略文件测试；候选预览及应用都会在写入前重新检查，新文件命中本地别名时拒绝应用。Windows 本机 `core.test.ts` 22/22，精确候选 [runtime CI 51483647915](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51483647915) 完成类型检查、构建、486/486 全测、Electron Git/项目/阅读/工作流程 smoke、双审计和隔离 Windows 归档构建及检查。

**版本比较的边界。** UI 只展示 GitHub 上两个固定提交的代码差异，不推导构建、测试或负责人接受。自身项目记录保留上一 C4 固定候选 `21bf89d62aa204289c3ed2415696f9c90a4c901a` 与当前源码 `5c0f2ecfb4214e377ea6af90b2ada0d46c52ce0e`。CI 通过证明该确切 SHA 的技术路径，不证明负责人已经接受产品。

**PROJECT_VIEW 候选绑定复验。** 更新 7b45584 文档验证依据时，本机 workspace 回归拒绝将文档提交 SHA `7b45584` 放进产品源码 basis，因为 Desktop 候选的精确 runtime 来源仍是 `5c0f2ec`。恢复 main 产品 basis 与固定比较 head 到 `5c0f2ec` 后，project-view/workspace 专项重新通过 37/37；此处不把文档验证 SHA 当成新产品构建。

**安全复核。** `desktop/package-lock.json` SHA-256 为 `df1c8123b87b20d956b497245c1ddfaa8e49d245d4d6c605d6c4892dc6215a22`；固定 `plist@3.1.1` 和 osx-sign 子树的 `plist@5.2.2`。本机对同一锁执行 `npm audit --package-lock-only --include=dev --json` 与 `npm audit --package-lock-only --omit=dev --json` 均退出 0、漏洞总数 0；5c0f Windows CI 的实际解析审计也均为 0。上一轮 af282 CI 记录的 11 条 high 是该次运行时审计服务数据；保留原结果，不当作现在的审计状态。当前 GitHub 公告将 GHSA-rwwr-mcmf-whxp 范围标为 `>=5.0.0 <5.0.1`，另一 plist CVE 的修复发行版为 5.1.2，当前两个锁定版本均不在这两个范围内。`@electron/universal` 对 plist 5 的适配 PR #251 仍 open；npm 当前 latest universal 3.0.6、packager 20.3.1 仍声明 plist `^3.1.0`。不做 override 或升级这两项。

**知识与流程核对。** 重新按 GitHub 当前 GHSA 版本范围、plist 上游发行说明和精确锁版本复核后，修正了上一轮“当前仍有 11 条 high”的判断。项目管理记录经实际 `replay` 为 106 项，W01–W12 仍由 `PAIS-MGR` 执行，但没有正式 submit 或 accept 事件；未创建或伪造接受记录。Windows 候选应用路径的 case-only ignored file 反例现在有本机 Windows 与精确候选 CI 证据，通用 pull/merge 和负责人原资料仍待各自验收。

**下一项判断。** 已关闭已知 ignored-file candidate-apply 风险的具体 Windows反例。继续沿现有工作提交、实际验证和负责人接受的数据流查找另一个会改变交付的实际缺口；只有真正产生授权的提交与接受事件时才写正式历史，不以现有 CI smoke 代替负责人接受。
## 核实过的版本

- **最新完整成功：[CI 51483647915](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51483647915)。** 精确验证 `5c0f2ecfb4214e377ea6af90b2ada0d46c52ce0e`，受控锁安装、typecheck/build、486/486 全测、真实 Electron 流程、依赖审计和隔离 Windows 归档全部通过，审计全树/生产均为0。
- **最新知识专项：[CI 51490726949](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51490726949)。** 文档提交 `7a525bc4d30f7e51d6bc1e88a418ff302f642a3f` 的 scope 成功，knowledge 130/130、失败0、跳过0；runtime 按文档范围跳过。这是项目认识与历史来源验证，不替代候选 5c0f2ec 的完整 Windows CI。
- **本机专项结果。** Windows `core.test.ts` 22/22，包括新增 case-only ignored alias：预览和应用拒绝、原文件内容和 HEAD 不变。safe worktree 的 `node_modules` 仍指向保留旧 worktree，不把它用于隔离构建证明；全量依据来自精确 SHA 的 GitHub Windows CI。
- **安全审计。** 当前本机与 5c0f CI 对相同锁做的全树及生产审计均为0。af282 旧 CI 的11条 high 仍作为历史原日志；不再代表当前公告范围或锁版本。
- **知识消费纠偏。** 4b0c5ef首次文档接续知识CI失败于2/128。72ed3a8恢复最新完整Windows CI首读和固定完整研究前序后，knowledge CI 51336309298成功。86ff7c3的全量runtime CI随后验证候选提交和运行证据首读断言。
- **旧工作树保护。** 独立 `main-ed85a8b` 仍保留 `be56142` 及7项修改，没有覆盖或合并。产品源码受测版本仍为 `5c0f2ec`；其后的 `7a525bc` 是文档证据提交，已回读并通过知识专项。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。
