# 当前研发状态

D4 单机技术范围已正式接受。双仓实测与新版软件回归分别留证。实体接续、两账号自然轮换独立待证，D4 整体未验收。

仅本仓 main，不恢复旧实验，不触碰业务仓或修改生产资格，不用 Computer Use，未授权 D5。

[正式 M2](PROJECT_MANAGEMENT.json) · [分项合同](design/DESKTOP_D4_SCOPES.md) · [双仓报告](verification/DESKTOP_D4_RELAB.md) · [认证合同](design/DESKTOP_D4_AUTH.md) · [单机验收](verification/DESKTOP_D4_SINGLE.md)

- Desktop 最新完整成功：[CI 52479410769](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52479410769) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/e9ca9fdf28ebc22d032e819e50d429f84a75e9f5)。
- [双平台回归](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52479411003) · [固定验收依据](https://github.com/ch3758134-prog/Project-AI-Sys/blob/8bfc97e3919d35d2a49684b3a90b5ccea7fe4003/project/verification/DESKTOP_D4_SINGLE.md) · [分项合同原件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/6b5bd41978a656645988dacf84db3bad901cd829/project/design/DESKTOP_D4_SCOPES.md)。
- 已接受 desktop-d4-single-20261229 和 desktop-d4-auth-20261228 的单机技术范围。双私仓实测用 8ce4c871，整改版用 e9ca9fdf。未重复发送。原 D4 及两次历史实验保持 blocked。
- desktop-d4-device-20261229 为 planned。另获授权后，在第二台实体设备用本机身份核对两个既有私仓，不发起写入。
- desktop-d4-rotation-20261229 为 planned。待 A、B 分别取得真实自然轮换前后完整身份链。不强制、不空等、不启动后台任务。

## 既往版本

- Desktop 过往完整成功：[CI 52454372087](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52454372087) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/8ce4c8710e467b1a1e20f6e7a756f17354af1444)。
- [Windows 和 Linux 连续性验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52454372096) · [软件报告和复验合同](https://github.com/ch3758134-prog/Project-AI-Sys/commit/61f367af7ab84b6fd527206f43f6fdb7eb81d9d4)。
- 负责人提供的上次双账号回读成功，仅代表当时可用。按绑定维护后重新核验，不自动切号、延期、扩权或重发。

## 历史证据

- 脱敏证据 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205518732) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理分配 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52204594176) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理投影验证 [CI 52205993986](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205993986) 失败，已纠正主题和产出证据列表长度及完整 Windows CI 标识。本机 Node 24 同组知识测试 130/130 通过，后续复核已通过。
- Desktop 历史完整成功：[CI 51992664845](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51992664845) · [固定候选](https://github.com/ch3758134-prog/Project-AI-Sys/commit/afee7e1d1e1360f0701782f7450b1a1d588256d7)。历史本机 484/487 与 CI 分开记录，未迁移旧 profile。
