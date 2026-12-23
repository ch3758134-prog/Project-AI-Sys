# 当前研发状态

## 当前接续（2026-12-23 UTC）

**当前基线与现场。** GitHub `main`、`origin/main` 和当前干净链接工作树均已核为 `31af65373c020c275b56c5261ecb6d2bb66c0bd7`。原工作树仍在 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1`，保留7项本地修改和92个本地独有提交，相对远端main落后11项。本轮只读Git元数据和status，没有查看或修改原树文件。实际 `repositoryView` 显示原树dirty/7项/ahead92/behind11，当前树clean/0项。

**工程结果。** W09 视图会按各个 linked worktree 报告 Git 可见变化与 upstream ahead/behind，不把其他工作树路径列作本目录修改。最初的 Windows 路径字符串比较和大小写规范化均未修复 CI，改用 `fs.realpath()` 后通过。后续隔离回归又证明 Git status 不包括 `.git/info/exclude` 中的文件，故界面明确标为 Git 可见状态。继续从构建入口追踪到 `CodeView` 与 Monaco 的静态依赖，将代码阅读器改为按需加载。入口从 4,589,402 字节、gzip 约 1.25 MB 降至 1,237,999 字节、gzip 382,520 字节；代码阅读器位于独立 3,341,851 字节块，按需加载没有删除阅读功能。

**依赖审计纠偏。** 当前完整审计因 `plist <5.0.1` 范围报告 12 个 high 包路径，但它们落到锁定的 `plist@3.1.1`。实际包源码没有 `parseBinary`，实际 Electron 调用只用 XML `parse` 与 `build`。官方上游修复对应的 binary parser 在 v5 系列中出现，且 5.0.1 修复了递归引用。此次已证的代码路径不匹配该公告所述入口。v5 改成 ESM 具名导出，当前仍有默认导入的打包消费者，因此没有盲目 override 或改锁。全依赖树审计仍记录为公告范围需要权威澄清，不称 audit clean；生产依赖审计为 0 项。本次锁 SHA-256 未变。

**本机与远端验证。** 当前 main 提交 `31af65373c020c275b56c5261ecb6d2bb66c0bd7` 的 Windows [CI 51302428629](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51302428629) 构建及476/476全测、真实Electron Git工作流、依赖审查和隔离Windows归档检查全部成功。本机候选验证器对同一 SHA 使用既有依赖，精确来源检查、类型检查、build、全测均通过，`sourceVerified=true`，锁哈希不变。project-view 5主题/374来源预检与 shared-knowledge 191活动/127本仓固定/64范围外/0失败通过。真实自用 workspace 回归24/24。CI启动Electron并操作Git，未明示覆盖CodeView打开路径；负责人原profile和DPI未验。

**下一步判断。** 入口拆分已通过本机候选验证器和精确提交Windows CI。当前 CodeView 块仍为3.34 MB，脚本大纲块约3.60 MB；源码显示大纲默认开启，并在JS/TS文件阅读时动态加载TypeScript解析器。下一步测量真实工程文件触发该模块的时机与解析成本，决定是否影响阅读可用性。保持大纲默认行为，除非证据支持且有明确产品授权。不得把分块尺寸直接说成启动或体验时长改善。

## 核实过的版本

- **最新完整成功：[CI 51302428629](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51302428629)。** 验证提交 `31af65373c020c275b56c5261ecb6d2bb66c0bd7` 完成构建、476/476测试、真实Electron Git工作流及隔离Windows归档检查。
- **最新本机候选。** `31af65373c020c275b56c5261ecb6d2bb66c0bd7`，`npm run verify:candidate` 精确来源检查、环境检查、类型检查、build、476/476全测均通过。当前构建入口1.24 MB，CodeView按需加载。没有负责人原profile或DPI验收。完整日志、summary和锁文件副本保存在本机外置证据目录。
- **原工作树证据。** [`be56142` 复核记录](verification/LOCAL_RECHECK_20261223_FINAL.md#L3-L11)和当前实际 `repositoryView` 输出分别保留旧隔离运行和当前工作树状态。旧测试不能扩展为本轮原用户档案验收。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。