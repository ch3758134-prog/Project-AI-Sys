# 当前研发状态

## 当前接续（2026-12-23 UTC）

**当前基线与现场。** GitHub `main`、`origin/main` 和本次干净链接工作树均已核对为 `512c854c324fd29e9fb56f9f42082227eaf357d9`。原有工作树仍保持 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1`、7 项本地改动、92 个本地独有提交及相对跟踪分支落后 10 项。本轮没有从该目录读取文件内容或向其写入、切换、清理。新实现的只读工作树视图在实际本机仓库观测中准确区分了原工作树与当前干净接续树。

**工程结果。** W09 视图会按各个 linked worktree 报告 Git 可见变化与 upstream ahead/behind，不把其他工作树路径列作本目录修改。最初的 Windows 路径字符串比较和大小写规范化均未修复 CI，改用 `fs.realpath()` 后通过。后续隔离回归又证明 Git status 不包括 `.git/info/exclude` 中的文件，故界面明确标为 Git 可见状态。继续从构建入口追踪到 `CodeView` 与 Monaco 的静态依赖，将代码阅读器改为按需加载。入口从 4,589,402 字节、gzip 约 1.25 MB 降至 1,237,999 字节、gzip 382,520 字节；代码阅读器位于独立 3,341,851 字节块，按需加载没有删除阅读功能。

**依赖审计纠偏。** 当前完整审计因 `plist <5.0.1` 范围报告 12 个 high 包路径，但它们落到锁定的 `plist@3.1.1`。实际包源码没有 `parseBinary`，实际 Electron 调用只用 XML `parse` 与 `build`。官方上游修复对应的 binary parser 在 v5 系列中出现，且 5.0.1 修复了递归引用。此次已证的代码路径不匹配该公告所述入口。v5 改成 ESM 具名导出，当前仍有默认导入的打包消费者，因此没有盲目 override 或改锁。全依赖树审计仍记录为公告范围需要权威澄清，不称 audit clean；生产依赖审计为 0 项。本次锁 SHA-256 未变。

**本机与远端验证。** 父提交 512c854 的 Windows [CI 51286519577](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51286519577) 完成构建、476/476 测试、Electron Git 工作流及隔离归档检查。当前代码分块改动的 `npm run build`、类型检查及完整 `npm test` 均成功，476/476，0失败、取消或跳过；项目自身 `workspace.test.ts` 24/24。构建实际验证入口由 4.59 MB降至1.24 MB，独立代码阅读块仍在。完整测试最初有一项失败，发现 STATUS 与 PROJECT_VIEW 的最新 CI 首读陈旧；修正后整套复跑通过。共享知识预检报告 189 项活动引用、126 项本仓固定引用核验、63 项范围外来源、0 失败。日志保存在本机证据目录。当前代码分块修订尚无对应 Windows CI，也没有本机启动窗口或 CodeView 操作路径的目视验证。

**下一步判断。** 首启大块不是被忽略的提示，而是 Monaco 由工程文件和原文阅读模块静态带入初始入口。按需拆分在产物大小与完整自动测试中已成立，但 Windows CI 还未覆盖当前改动，也未实际打开代码阅读路线。先推送并回读精确 main 提交，等待完整 Windows CI。随后从现有非 Computer Use 自动运行路径核对 Electron 加载和实际 CodeView 触发范围，只在实际测试缺口会改变可信度时补足。桌面视觉、负责人原 profile、DPI和接受仍按原门槛，不从 bundle 体积推断体验提升。

## 核实过的版本

- **最新完整成功：[CI 51286519577](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51286519577)。** 验证提交 `512c854c324fd29e9fb56f9f42082227eaf357d9` 完成构建、476/476 测试、真实 Electron Git 工作流和隔离 Windows 归档检查。
- **最新本机验证工作区。** 基于父提交 `512c854c324fd29e9fb56f9f42082227eaf357d9`。本轮类型检查及 `npm run build` 通过，完整 `npm test` 476/476，真实自身项目 `workspace.test.ts` 24/24。当前修订尚未取得对应 Windows CI，也未实际启动 Electron 或核对 CodeView 操作路径。原始日志保存在本机独立验证证据目录。
- **原工作树证据。** [`be56142` 复核记录](verification/LOCAL_RECHECK_20261223_FINAL.md#L3-L11)和当前实际 `repositoryView` 输出分别保留旧隔离运行和当前工作树状态。旧测试不能扩展为本轮原用户档案验收。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。