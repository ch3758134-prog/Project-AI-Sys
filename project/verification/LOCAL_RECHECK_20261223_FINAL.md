# Project-AI-Sys d1541aa 本机完整验证（2026-12-23 UTC）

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
