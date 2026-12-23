# 当前研发状态

## 当前接续（2026-12-23 UTC）

**当前基线与现场。** GitHub `main`、`origin/main` 和当前干净链接工作树均已核为 `68fc4b34f032656739646a65e590a6ef6b947233`。这是31af653产品候选后的证据接续提交。原工作树仍在 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1`，保留7项本地修改和92个本地独有提交，相对远端main落后12项。本轮只读Git元数据和status，没有查看或修改原树文件。实际 `repositoryView` 显示原树dirty/7项/ahead92/behind12，当前树clean/0项。

**工程结果。** W09 视图会按各个 linked worktree 报告 Git 可见变化与 upstream ahead/behind，不把其他工作树路径列作本目录修改。最初的 Windows 路径字符串比较和大小写规范化均未修复 CI，改用 `fs.realpath()` 后通过。后续隔离回归又证明 Git status 不包括 `.git/info/exclude` 中的文件，故界面明确标为 Git 可见状态。继续从构建入口追踪到 `CodeView` 与 Monaco 的静态依赖，将代码阅读器改为按需加载。入口从 4,589,402 字节、gzip 约 1.25 MB 降至 1,237,999 字节、gzip 382,520 字节；代码阅读器位于独立 3,341,851 字节块，按需加载没有删除阅读功能。

**依赖审计纠偏。** 完整审计因 [GHSA-rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp) 的 `<5.0.1` 版本范围报告 12 条 high 路径，均落到锁定 `plist@3.1.1`。该公告描述的是 `parseBinary` 的无限制递归，而上游 [5.0.0 release notes](https://github.com/TooTallNate/plist.js/releases/tag/plist%405.0.0) 记载 `parseBinary` 在5.0.0首次加入。当前安装的3.1.1入口仅导出XML `parse` / `build`，没有binary parser。已安装 Electron 打包消费者通过 `parse` / `build` 处理XML；`@electron/osx-sign@2.7.2` 明确拒绝binary Info.plist。故审计范围包含了不存在的易受攻击实现和不可达解析路径，不能解释为该锁定版本存在可达的CVE-2026-124078漏洞。生产审计为0项。升级到5.0.1不能用盲目override：上游是ES module；当前依赖消费者仍默认导入plist，packager/universal也仍声明plist 3.x范围。本轮未改锁，锁SHA-256仍为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。

**本机与远端验证。** 产品候选 `31af65373c020c275b56c5261ecb6d2bb66c0bd7` 的 Windows [runtime CI 51302428629](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51302428629) 构建及476/476全测、真实Electron工作流、依赖审查和隔离Windows归档检查全部成功。该CI烟测不仅操作Git，还实际打开精确固定源码、显示正文并加载TypeScript大纲符号。此前“CodeView路径未覆盖”的记录已纠正。Node 24.14.1 研究基准在真实118,798字节TSX上测到模块冷导入751.7 ms，首次解析149.6 ms，31次同文件解析p50 34.4 ms；它不是Electron或显示环境计时，不能据此更改产品行为。本机候选验证器同一SHA精确来源、类型检查、build及全测通过。自用workspace 24/24；project-view 5主题/377来源，shared-knowledge 194活动/128本仓固定/66范围外/0失败通过。负责人原profile与DPI未验。证据日志在本机独立目录。

**下一步判断。** 当前系统具备项目管理引用、多个工程仓库/目录、Git分支/工作树/历史差异、固定候选工作树、产出来源与验证回执等实体。负责人开放的 [Issue #3](https://github.com/ch3758134-prog/Project-AI-Sys/issues/3) 建议把集成主线、专业工作空间和实际交付版本关系给负责人看清。先沿数据与真实操作实现对照其尚未接受的建议，确认是否存在核心模型断点。只用 Project-AI-Sys 自身和隔离测试，不写入 BrakeSync 等项目仓库。CodeView源码路线已有Electron smoke验证；Node模块计时不足以证明当前实际体验需改，桌面体验继续后移。

## 核实过的版本

- **最新完整成功：[CI 51302428629](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51302428629)。** 验证提交 `31af65373c020c275b56c5261ecb6d2bb66c0bd7` 完成构建、476/476测试、真实Electron Git与固定源码阅读工作流、依赖审查及隔离Windows归档检查。
- **最新接续提交。** `68fc4b34f032656739646a65e590a6ef6b947233` 只刷新证据并经 [knowledge CI 51306673729](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51306673729) 127/127通过。runtime因改动为文档范围而跳过，不能扩展为源码或软件运行验证。
- **最新本机候选。** `31af65373c020c275b56c5261ecb6d2bb66c0bd7`，`npm run verify:candidate` 精确来源检查、环境检查、类型检查、build、476/476全测均通过。当前构建入口1.24 MB，CodeView按需加载。没有负责人原profile或DPI验收。完整日志、summary和锁文件副本保存在本机外置证据目录。
- **原工作树证据。** [`be56142` 复核记录](verification/LOCAL_RECHECK_20261223_FINAL.md#L3-L11)和当前实际 `repositoryView` 输出分别保留旧隔离运行和当前工作树状态。旧测试不能扩展为本轮原用户档案验收。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。
