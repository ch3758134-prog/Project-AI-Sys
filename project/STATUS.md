# 当前研发状态

## 当前接续（2026-12-24 UTC）

**基线与保护现场。** 安全工作树 `D:\08_DevCache\Project-AI-Sys Desktop main-e2fc061` 已快进至唯一 `main` 的 `cc6663264c8787b2c9205bd16f923c4d1470bbdc`；本轮再次 fetch 并核对远端 `main` 与本机 HEAD 完全一致，当前工作树干净。原工作树 `main-ed85a8b` 仍保留在 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1` 及7项本地修改，没有覆盖、暂存或合并。

**实际工程结果。** `cc666326` 修复私有固定版本资料读取失败诊断：一次远程读取最多请求一次 GitHub CLI 凭据；404 且无凭据时明确提示私有仓库可能因未登录不可见，并保留“有凭据但仍被拒绝”的原诊断。新增回归分别验证两种现场。精确候选 [Windows runtime CI 51494954674](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51494954674) 完成受控锁安装、类型检查、构建、487/487 全测、真实 Electron/Git 工作流 smoke、双依赖审计与隔离 Windows 归档构建及检查。它缩短了私有资料失败后的排查路径，不证明负责人原 profile 或产品体验已接受。

**认识入口复验。** 回写候选后，本机 self-project consumer tests 暴露两项真实约束：最新 runtime CI 必须排在验证与 Desktop 输出的首读来源；知识主题前两项必须保留当前方法与研究原件，且各证据数组不得超过100项。按消费者顺序调整后，ProjectView schema 与 workspace专项37/37通过；224条活跃证据中141条本仓固定原件、83条外部观察、未核对0。此结果验证可消费的连续性材料，不代表另一个执行者独立接续。

**版本比较的边界。** UI 只展示 GitHub 上两个固定提交的代码差异，不推导构建、测试或负责人接受。自身项目固定旧 C4 候选 `21bf89d62aa204289c3ed2415696f9c90a4c901a`；当前主线源码候选现为精确 SHA `cc6663264c8787b2c9205bd16f923c4d1470bbdc`。CI 通过证明该确切 SHA 的技术路径，不证明负责人已经接受产品。

**PROJECT_VIEW 候选绑定复验。** 更新 7b45584 文档验证依据时，本机 workspace 回归拒绝将文档提交 SHA `7b45584` 放进产品源码 basis，因为 Desktop 候选的精确 runtime 来源仍是 `5c0f2ec`。恢复 main 产品 basis 与固定比较 head 到 `5c0f2ec` 后，project-view/workspace 专项重新通过 37/37；此处不把文档验证 SHA 当成新产品构建。

**安全复核。** `desktop/package-lock.json` SHA-256 为 `df1c8123b87b20d956b497245c1ddfaa8e49d245d4d6c605d6c4892dc6215a22`；固定 `plist@3.1.1` 和 osx-sign 子树的 `plist@5.2.2`。本机对同一锁执行 `npm audit --package-lock-only --include=dev --json` 与 `npm audit --package-lock-only --omit=dev --json` 均退出 0、漏洞总数 0；5c0f Windows CI 的实际解析审计也均为 0。上一轮 af282 CI 记录的 11 条 high 是该次运行时审计服务数据；保留原结果，不当作现在的审计状态。当前 GitHub 公告将 GHSA-rwwr-mcmf-whxp 范围标为 `>=5.0.0 <5.0.1`，另一 plist CVE 的修复发行版为 5.1.2，当前两个锁定版本均不在这两个范围内。`@electron/universal` 对 plist 5 的适配 PR #251 仍 open；npm 当前 latest universal 3.0.6、packager 20.3.1 仍声明 plist `^3.1.0`。不做 override 或升级这两项。

**知识与流程核对。** 重新按 GitHub 当前 GHSA 版本范围、plist 上游发行说明和精确锁版本复核后，修正了上一轮“当前仍有 11 条 high”的判断。项目管理记录经实际 `replay` 为 106 项，W01–W12 仍由 `PAIS-MGR` 执行，但没有正式 submit 或 accept 事件；未创建或伪造接受记录。Windows 候选应用路径的 case-only ignored file 反例现在有本机 Windows 与精确候选 CI 证据，通用 pull/merge 和负责人原资料仍待各自验收。

**下一项判断。** 已关闭已知 ignored-file candidate-apply 风险的具体 Windows反例。继续沿现有工作提交、实际验证和负责人接受的数据流查找另一个会改变交付的实际缺口；只有真正产生授权的提交与接受事件时才写正式历史，不以现有 CI smoke 代替负责人接受。
## 核实过的版本

- **最新完整成功：[CI 51494954674](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51494954674)。** 精确验证 `cc6663264c8787b2c9205bd16f923c4d1470bbdc`；Windows 2025 受控锁安装、typecheck/build、487/487全测、Electron Git/项目/知识阅读/工作流 smoke、双依赖审计及隔离 Windows 归档检查全部通过。实际结果见该运行的 runtime job 和上传证据。
- **最新知识专项：[CI 51490726949](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51490726949)。** 文档提交 `7a525bc4d30f7e51d6bc1e88a418ff302f642a3f` 的 scope 成功，knowledge 130/130、失败0、跳过0；runtime 按文档范围跳过。这是项目认识与历史来源验证，不替代候选 5c0f2ec 的完整 Windows CI。
- **本机专项结果。** Windows `core.test.ts` 22/22，包括新增 case-only ignored alias：预览和应用拒绝、原文件内容和 HEAD 不变。当前认识投影 schema 通过，project-view/workspace 37/37，含精确候选、首读顺序、固定来源覆盖与真实历史入口检查。safe worktree 的 `node_modules` 仍指向保留旧 worktree，不把它用于隔离构建证明；全量构建依据来自精确 SHA 的 GitHub Windows CI。
- **安全审计。** 当前本机与 5c0f CI 对相同锁做的全树及生产审计均为0。af282 旧 CI 的11条 high 仍作为历史原日志；不再代表当前公告范围或锁版本。
- **知识消费纠偏。** 4b0c5ef首次文档接续知识CI失败于2/128。72ed3a8恢复最新完整Windows CI首读和固定完整研究前序后，knowledge CI 51336309298成功。86ff7c3的全量runtime CI随后验证候选提交和运行证据首读断言。
- **本地范围。** 独立 `main-ed85a8b` 仍保留 `be56142` 及7项修改，没有覆盖或合并。安全工作树现与远端精确对齐到 `cc666326`；其 runtime 证据来自 Windows CI，不把 junction 到旧工作树的本机依赖目录当作隔离构建依据。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。
