# 当前研发状态

## 当前接续（2026-12-21）

**下一项直接实施**　让使用者在本地桌面打开 Project-AI-Sys 的 W09，能看懂本次工作、版本和证据，直接复制给任意 AI。无绑定时也能继续，已绑定时只在主动选择后打开原对话。先核对已有代码和真实操作，再处理缺口。详细顺序见 [自主迭代与本地桌面方案](design/V1_CONVERGENCE_PLAN.md) 首节。完成后继续处理候选、实测、退回和再提交。

**当前阶段**　V1.0 方案 B，唯一 main。17 项正式工作，78 条管理事件，5 个领域，3 项主要产出。原八维 **22/32**（严格 21），28 分后集中查看。尚未正式接受或发布。不要从 13 项进行中的记录估算完成率。当前研究与评分见 [系统再研究](research/system-reassessment.md)，原关口见 [实施合同](design/V1_IMPLEMENTATION_PLAN.md) 与 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md)。

**本次调整**　R119 处理接手规则、研发计划与管理资料，桌面可执行程序仍以 R118 证据为准。R116 已允许本项目维护者按合同在网页或本地 Harness 研发。W09 已按原管理协议追加校正并恢复同一分配，早期“网页负责源码”的固定描述由上述决定更新。单独委派本地 Codex 做验证时仍仅限原范围。切换模型不转移授权。默认只在当前对话工作，GitHub 保留共享资产，桌面负责本机资料和实际操作。

## 核实过的版本

- 最新完整成功：[R118](https://github.com/ch3758134-prog/Project-AI-Sys/commit/124e2947fe0fc32572773f49bb0efdb103eaea4a) / [CI 50721343350](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350) runtime job [156514163620](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/job/156514163620)。Windows 构建、417/417 项通过、0 失败、0 跳过、桌面 Git 操作、依赖审计、打包及归档检查成功。[运行证据](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/artifacts/17405215834) 和 [Windows 候选包](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50721343350/artifacts/17405070941) 为有保留期的制品。后续仅知识检查须单列。
- R117 引入了旧 ChatGPT 链接兼容和本地会话引用，[CI 50720099206](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50720099206) 417/417。本地会话需要手工恢复。实际使用的 DeepSeek、独立生产、完整交接和净成本尚未测量。
- R116 [CI 50717104727](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50717104727) 知识检查 119/120，遗漏 R115 证据，运行验证跳过。R118 的验证结果已核实，部分领域仍显示 R117 待核，本次同步更正。[原状态、R103–R117 的失败及修正](https://github.com/ch3758134-prog/Project-AI-Sys/blob/124e2947fe0fc32572773f49bb0efdb103eaea4a/project/STATUS.md) 可按需回查。

## 未取得的证据

用户原登记与资料副本、实际缩放和独立使用，两名真实授权主体的正常与返工往返，另一模型不看旧聊天完成专业工作，以及跨任务时间、成本和质量对照。能在隔离 Windows 或当前环境完成的先做，只把需要本机和本人参与的操作集中提出。遇到限制先推进不依赖它的工作。当前 HEAD、最后完整通过的版本、实际本机运行版本和正式交付各自核对。
