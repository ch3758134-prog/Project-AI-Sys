# 当前研发状态

D4 双私仓单机实测已完成。实体接续及完整轮换前身份链缺证，本轮复验 blocked。原 D4 与历史实验仍 blocked，认证软件保持待审。

本轮 desktop-d4-relab-20261228 已停止。实体接续和自然轮换完整证据须按新授权补齐。 [脱敏实测](verification/DESKTOP_D4_RELAB.md)核验真实身份、专仓各一次保存、撤权和独立接续，缺实体设备单列。 仅 main，保留现场，不恢复旧分配，不用 Computer Use，不开启 D5。

[正式 M2](PROJECT_MANAGEMENT.json) · [认证合同](design/DESKTOP_D4_AUTH.md) · [D4 原合同](design/DESKTOP_D4.md) · [历史实验](verification/DESKTOP_D4_PRIVATE_LAB.md) · [新专仓合同](design/DESKTOP_D4_RELAB.md) · [软件证据](verification/DESKTOP_D4_AUTH.md)

- Desktop 最新完整成功：[CI 52454372087](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52454372087) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/8ce4c8710e467b1a1e20f6e7a756f17354af1444)。
- [Windows 和 Linux 连续性验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52454372096) · [软件报告和复验合同](https://github.com/ch3758134-prog/Project-AI-Sys/commit/61f367af7ab84b6fd527206f43f6fdb7eb81d9d4)。
- 负责人提供的上次双账号回读成功，仅代表当时可用。按绑定维护后重新核验，不自动切号、延期、扩权或重发。

## 历史证据

- 脱敏证据 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205518732) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理分配 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52204594176) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理投影验证 [CI 52205993986](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205993986) 失败，已纠正主题和产出证据列表长度及完整 Windows CI 标识。本机 Node 24 同组知识测试 130/130 通过，后续复核已通过。
- Desktop 历史完整成功：[CI 51992664845](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51992664845) · [固定候选](https://github.com/ch3758134-prog/Project-AI-Sys/commit/afee7e1d1e1360f0701782f7450b1a1d588256d7)。历史本机 484/487 与 CI 分开记录，未迁移旧 profile。
