# Project-AI-Sys d1541aa、b9094de 与 f8ec4d2 本机完整验证（2026-12-23 UTC）

## 本轮后续实测（2026-12-23 UTC）

本机检出HEAD为 be56142aae0a5d4f83c20b91afa0c6a074ad50d1。仅修改 desktop/src/main/github-read.ts 和 desktop/tests/github-read.test.ts。npm run build 成功，npm test 为475/475通过，失败、取消、跳过均为0。package-lock未改，SHA-256为9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0。本机完整命令输出位于 main-be56142-ui-self-repair-20261223/github-cli-guidance-build-test.log。

以逐文件SHA-256匹配的94文件隔离副本运行实际Desktop。Project-AI-Sys原项目ID不变，旧索引docs/INDEX.md经界面改为project/INDEX.md。同步后管理记录available、104条、快照错误0项，已有工作区项目ID保留。在同一隔离副本添加本地检出工程关联，项目仍关联ch3758134-prog/Project-AI-Sys。正常关闭并再次启动后，工程选择、仓库和源码路径恢复，文件树正常显示。

本机 npm run launch 尝试失败，Electron包因缺少本地二进制触发下载，随后报告fetch failed与Electron failed to install correctly。未安装或升级依赖。使用机器已有Electron 45.6.1可执行文件和相同数据参数启动当前desktop app-path，窗口正常启动并完成关联持久化复核。过程日志、实际截图、profile校验及工作区数据均保存在上述本机证据目录。

BrakeSync是私有仓库且management分支存在。本机没有GitHub CLI。只读UI复测确认无凭据时的404提示增加了可执行的gh auth status建议。有可用凭据时仍保留原权限诊断。未登录新账号、未改变代理或证书、未写入BrakeSync仓库。

原始用户profile保持未启动和未修改。工程关联结果只存在隔离副本。正式M2事件记录没有新增事件。评分仍为23/32，严格知识口径22/32。完整候选CI、独立身份、负责人实际环境和跨任务比较仍待验证。
## 候选与执行

SSH/fetch确认远端 main 为 `bd7e9eb535c1d76cf59cff22da10aa39a655bafe`。本机现有 main 安全合入该提交，完整候选 SHA 为 `d1541aa79ef66c73f6d712e50e7afedd5b02c570`。候选树相对远端只有既存嵌入式研究文件末尾一个空行差异，桌面源码没有业务差异。没有重克隆、reset、clean、重置配置或覆盖本地有效历史。

以本机候选完整 SHA 执行 `npm run verify:candidate -- d1541aa79ef66c73f6d712e50e7afedd5b02c570`。Windows x64、Node v24.14.1，环境检查、npm检查、构建前置、完整构建和完整测试全部通过。全量测试474/474通过，失败、取消、跳过均为0。`sourceVerified=true`，`passed=true`。package-lock SHA-256 为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。没有安装或升级依赖。

完整 `verification.log`、`summary.json`、package-lock副本、关键预检输出和证据清单均保存在本机独立证据目录。验证日志SHA-256为 `de9d5bb78e7dfc5c7ff3b0c779486bfbe68c3d909ba0a20df37f408a2d6ba7c4`，summary SHA-256为 `bf30d8c2bfb58437abb765a40cc2d592650c76b61d041f486ae2587b56d521f8`。没有将用户profile正文或机器路径上传到仓库。

## Desktop 实际启动与隔离数据

Electron包版本45.6.1，但当前工作树的node_modules没有本地Electron可执行文件。`npm run launch` 的自动下载遇到 `TypeError: fetch failed`。没有安装依赖。随后复用机器已有的Electron 45.6.1直接加载8bc8e85构建产物并传入隔离用户目录。窗口标题指向隔离副本，主进程与窗口句柄仍存活。d1541aa与8bc8e85的desktop目录无源码变化。本次d1541aa受控验证重新生成了同源码构建产物，但没有重启原窗口，因此不把窗口进程标成d1541aa直接启动。

隔离数据副本来自固定原始用户目录。复制清单94个文件、11,546,473字节，逐项SHA-256匹配。原始目录后续复核仍和副本初始清单94/94匹配，没有被候选改写。副本保留BrakeSync和Project-AI-Sys登记，不是空白profile。

## 自身项目入口与知识复核

隔离副本中的Project-AI-Sys仍登记 `main` 和旧入口 `docs/INDEX.md`，缓存状态记录为旧SHA `3bfc58ad33246f087662a3b0f54217c7e7f00e09`，历史错误是 `docs/INDEX.md` 和 `docs/STATUS.md` HTTP 404。当前入口位于 `project/INDEX.md` 和 `project/STATUS.md`。项目设置中已有经候选文件完整核对、用户确认、HEAD复查及正式记录验证的入口修正流程，可保留原项目ID与本地历史。当前窗口未实际点击入口修正、完成同步或重启，所以这些体验仍待实测。

当前PROJECT_VIEW以已共享a21524f为basis。更新专业首读后，project-view/workspace专项回归35/35通过，项目视图schema检查通过。最终共享知识预检针对远端main bd7e9eb返回159项活动引用、102项本仓固定对象检查通过、57项其他来源不在该检查范围、失败0项。此检查不替代外部来源核验或独立消费者实测。

BrakeSync启动时管理HEAD请求返回HTTP 404，日志明确未取得固定HEAD、没有继续读后续原件并保留旧缓存。无法由该响应区分仓库、分支或权限原因。本轮未修改BrakeSync仓库、代理或证书设置。

## 接受边界

八维评分仍为23/32，严格知识口径22/32。没有另一执行者盲接续、真实第二授权主体或负责人原profile/DPI证据，未到28/32，不宣布C4通过或正式发布。下一步在隔离副本中实际完成自身项目入口修正、刷新、重启与工程及对话关联检查，并分别诊断BrakeSync 404。


## 合并后最终候选 b9094de

远端main已安全快进至bdf8ef76dced808f127d959fce21294c557c8569。本地保留原有历史并执行普通合并，没有reset或clean，最终精确HEAD为b9094de367487a25eacb4dff94d1379f661c66c1。随后对该完整SHA执行 `npm run verify:candidate -- b9094de367487a25eacb4dff94d1379f661c66c1`。summary确认Windows x64、Node v24.14.1，Environment、npm version、Build prerequisites、Full build和Full tests全部退出0，sourceVerified=true、passed=true。全量测试474/474，0失败、0取消、0跳过。锁SHA仍为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。

最终证据副本位于本机独立目录。verification.log SHA-256为 `0f07a73b3487c61b9442f14dda117b357796dfb342532d8ad75506cd760d0117`，summary.json SHA-256为 `6493534a3dfdd3220d9239e7ddce68ee03a870b813e410996c30aec8f7484830`，package-lock.json SHA-256与锁SHA一致。验证器控制台日志另行保存，SHA-256为 `64ef76f69c6ec71cec67d4cbff24426dc7a3c19ebecc40ee7701615e2f51e4fe`。

将PROJECT_VIEW basis指向已共享的bdf8ef7后，第一次自项目接续回归为34/35。失败来自bdf8尚未进入本地候选的Git历史，工作区固定对象检查因此拒绝把它当共享历史。正常合并origin/main后，没有放宽断言。同一专项重新得到35/35，project-view schema通过。共享知识预检报告164项活动引用，107项本仓固定来源已核、57项外部来源不在该检查范围内，失败0。投影覆盖5个topic、347个source、1个action和4个output。完整专项日志与共享来源输出单独留在本机证据目录。

没有业务源码差异、依赖更新或实际项目仓库写入。实际窗口仍由8bc8e85构建并使用隔离用户资料副本，窗口数据路径保持不变。窗口实际入口修正、同步与重启没有操作。BrakeSync的404根因未确定。原始用户资料、负责人DPI、真实第二授权主体及独立盲接续未用本轮隔离测试替代。八维评分仍23/32，严格22/32，未达到28分门槛。

## 最终受控候选 f8ec4d2

在b9094de记录修订后，精确提交 `f8ec4d2d588a195d1abb8a80f60c0239bbceeb1a` 通过 `npm run verify:candidate -- f8ec4d2d588a195d1abb8a80f60c0239bbceeb1a`。验证summary显示Windows x64、Node v24.14.1，环境检查、npm、构建前置、完整构建和完整测试全部通过，474/474，失败、取消、跳过均为0，sourceVerified=true、passed=true。依赖锁未变，SHA-256仍为 `9836d99a35e40ff18c7bfe209a7879011a2bc1cde59e9916ba39eadffc53e6d0`。

此候选的独立日志目录保留verification.log、summary.json、package-lock.json和完整控制台记录。verification.log SHA-256为 `9fc919eb82f9f3df011128920601a346087d1e3fcde26e7a565ade059221986b`，summary.json SHA-256为 `6a45777436c3b82feb15b84a8bf0ab40e316cc9fa75d4757d130643835862bb1`，锁文件SHA-256与上述锁摘要一致。

本机知识基线检查遇到的34/35失败在正常合入ea6bfea后恢复为35/35，规则保持不变。项目视图schema与共享来源预检均通过，169项活动引用、112项本仓固定来源通过、57项外部来源范围外、0失败。该证据仍不替代范围外来源检查。

实际Electron窗口为8bc8e85，隔离数据副本来源与94/94校验见前文。入口修复UI及持久化未实际操作，BrakeSync 404根因未定。评分23/32、严格知识22/32，未达到28分集中验收门槛。没有业务源码或依赖改动。
