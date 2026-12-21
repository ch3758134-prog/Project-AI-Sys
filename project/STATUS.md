# 当前研发状态

## 当前接续（2026-12-21）

**本地 Codex 直接接手。** 先核对本机已有目录和未推送改动，再按[首次对齐](design/V1_CONVERGENCE_PLAN.md)安全获取 GitHub main。缺少副本才克隆，原目录不清理、不覆盖。直接在本机研究、改代码、测试、审查、归档及继续迭代。无需等待网页端派工或确认普通改动。

**首项实做**　在 Project-AI-Sys 自己的 Windows 桌面打开“工作”中的 W09。用隔离数据验证“复制给任意 AI”可在无绑定时直接使用，核实已绑定时普通复制仍不打开网页、不带会话 ID。沿“工程”核对远端 main、本地 HEAD、未提交差异、实际运行版本、最近受测版本。优先修复版本混淆、旧证据误用或必须手工转述的地方。遇到真实失败就保留版本、原因及后续复验。做完继续处理候选、实测、退回和再提交。

**如何检验自身**　这次接管本身就是第一例。用本仓指引找到任务，按业务结果提交代码和必要证据，推送后在独立干净副本只靠 GitHub 复原任务和下一步。复原有误就优先改本系统的入口、原件或桌面逻辑。记录真实结果，勿虚构本机已同步。此后按项目实际进展更新本节。

**当前阶段**　V1.0 方案 B，唯一 main。17 项工作，104 条事件，5 个领域，3 项主要产出。R121 保留 R119 全部 78 条事件，修正 13 项进行中工作的本地分工。工作内容、依赖、责任、验收条件不变。原八维 **22/32**（严格 21），达到 28 分再集中查看。未正式接受或发布。[研究与评分](research/system-reassessment.md) · [实施合同](design/V1_IMPLEMENTATION_PLAN.md) · [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md)

## 核实过的版本

- R121 本轮修改工作接续及管理记录。已用本仓管理代码重放 17 项工作、核实原历史及 13 项边界，管理和接续专项 38/38。以对应提交的 Windows 工作流核实完整结果。用户电脑尚未核对。[R119 资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50765832211) 120/120，未执行桌面构建。
- 最新完整成功：[R120](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b1360f229b4b7de5631dc57e613ecf5332ec8240) / [CI 50768314790](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790) 运行作业 [156664590065](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/job/156664590065)。Windows 构建、418/418 项通过、0 失败、0 跳过，实际桌面 Git 操作、依赖审计、打包和归档检查成功。未单独核对 W09 剪贴板。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17423548256) 与 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50768314790/artifacts/17422449587) 有保留期。
- 历史完整验证 [R118](https://github.com/ch3758134-prog/Project-AI-Sys/commit/124e2947fe0fc32572773f49bb0efdb103eaea4a) / [CI 50721343350](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350) runtime job [156514163620](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/job/156514163620)。Windows 构建、417/417 项通过、0 失败、0 跳过、桌面 Git 操作、依赖审计、打包及归档检查成功。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/artifacts/17405215834) 和 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/artifacts/17405070941) 为有保留期的制品。后续仅知识检查须单列。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。
