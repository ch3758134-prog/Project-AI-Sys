# R0-A GitHub 账号绑定实施记录

## 固定输入与开始状态

- 工作：r0a-github-account-binding-20261224
- 设计决定：design-ready-account-binding-20261224，M2 记录 D01–D09 已完成并批准。
- 冻结设计提交：a8f9ece58a935bb4e3a1e6058aeab3d6694d3351。
- project/design/GITHUB_ACCOUNT_BINDING.md Git blob SHA-256：4e457c5d524d4b42060aa77f6d9d7b5e4739619b1dfbc06411da923057c2a5ad。
- project/design/DESIGN_HANDOFF_GATE.md Git blob SHA-256：0cd06f3d587d65b1bc469910f01c91f6b7bb002a709503e97d42736d47921eda。
- 原 R0 候选：c7be250c10683b1016a3c2b647d347608a379fe3。M2 submit 事件和完整证据均已远端回读。
- R0-A 源码基线：fb7d2236ee8b42cb34330c0eca3e0abf45e0f308。
- 实际开始：2026-12-24T10:19:22Z。独立90分钟窗口，单次试验≤30分钟，至少每15分钟进度，完成、阻塞、预算或取消即停。

## 前置完整性恢复

检查远端 main 的 C2 提交 a4fd7c6d915807e69c39c6b9695fb7bfd961a58b 时，发现 M2 blob ebae827aaa7d5c80b07fe0b60bf530a65d3d5f1c 以工具截断提示开头，去掉该提示后 JSON 仅含101条历史，丢失父候选 c7be250 已有的28条记录。未在该记录上开始 R0-A。

使用保留在隔离工作树中的完整 M2 候选恢复。恢复文件有129条记录，前128条与 c7be250 的 M2 历史逐项完全一致，末条是 r0-submit-20261224-c7be250。仓库既有 TypeScript parseJournal/replay 实际解析为 R0 submitted、R0-A assigned。正常提交 fb7d2236ee8b42cb34330c0eca3e0abf45e0f308 恢复完整 M2，并已回读到相同 blob a34a6543c130a80d3213d50e7d7555903082d12e。没有丢弃任何历史事件。

## 环境预检

检查了 PATH 与常见 GitHub CLI 安装位置，未发现现有 gh.exe。未下载、安装或替换工具。按固定设计，真实 B08 只能用本机既有且获授权的 gh 身份，不能用 GitHub 连接器身份替代。离线实现与自动测试可继续，B08 目前为未完成的外部环境条件。

## 实施与验证记录

本阶段刚登记 start。代码兼容核对、实现、B01–B07、B09 尚未执行。B08 未执行，不能声称通过。
