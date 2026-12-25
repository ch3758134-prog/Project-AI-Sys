# R0 与 R0-A 阶段正式接受记录

负责人明确要求设计方核对证据、正式验收并同步 GitHub。审查固定 main `87fc3346f5090eb9456b8f4b346bd892a29e3eb7`；两候选均为该提交祖先。此为远端证据审查与负责人接受代理登记，不是重新运行用户 Windows 环境。

| 工作 | 版本及证据 | 验收结论 |
|---|---|---|
| R0 | [固定候选及报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/c7be250c10683b1016a3c2b647d347608a379fe3/project/verification/R0_READ_ONLY_CONTROL_20261224.md) | 接受 A1/A2 初始只读部分。13/13 CLI、79/79 相关 TS、Windows 自包含发布与真实旧 profile/工程只读指纹对照有记录。 |
| R0-A | [固定候选及报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/27cdcc995a173e8141ade38d1d032d217d76a0cc/project/verification/R0-A_ACCOUNT_BINDING.md) | 接受 B01–B09。B08 双账号真实 GET /user、repo/ref、私有仓库、独立工作区/默认切换通过；13/13 原 CLI 与 7/7 新绑定回归。 |

M2 正式接受事件：`r0-accept-20261225-c7be250`、`r0a-accept-20261225-27cdcc9`，以原有 reviewAccept 命令从 submitted 进入 accepted；不修改前133条事件、原候选、冻结合同或历史状态。

**未决与范围边界**：

- 原 profile 的登记索引与检出不一致，保留警告，不迁移或修复生产配置。
- R0-A 只在隔离侧车验证，实际用户配置未登记/改写。仓库可见列表不是已接管项目列表，不批量接入。
- 管理日志过去发生工具截断及28条历史缺失，已恢复；不能据此宣称防篡改。
- Desktop 额外全量测试 484/487；两项缺少 react/typescript，一项 management-store.test.ts 固定断言 v1-w08 active，而 2026-12-24 暂缓事件将其合法变为 blocked。此为测试依赖真实动态状态的缺点，不是本阶段必需验收项。不得为通过测试修改真实工作状态；后续用固定/隔离样本。未复跑完整 Desktop，未接受 Desktop。
- 未证明账户实际 Git push 身份、受保护执行、正式写入权限或 R2–R4。当前用户正常 Git、编辑、构建、调试不变。接受不等于发布，不自动启动下一工作。

审查时间（UTC）：2026-12-25T03:49:01.963Z。
