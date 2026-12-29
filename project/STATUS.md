# 当前研发状态

D5.1 日常接手已提交，等待负责人验收。受测程序、提交材料及历史接受分别核对。 D4 单机技术已接受，整体未接受。实体接续和两账号自然轮换仍仅计划。无生产写许可，不进入 D5.2。

[正式 M2](PROJECT_MANAGEMENT.json) · [D5.1 合同](design/DESKTOP_D5_1.md) · [D5.1 报告](verification/DESKTOP_D5_1.md) · [D4 分项](design/DESKTOP_D4_SCOPES.md)

- Desktop 最新完整成功：[CI 52507910353](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52507910353) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/dc67558171c632a9ee2dd58bf5e6048443b814d7)。
- [固定报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/2ef0e0779635294cdc266b3e2a6fd1ab4ec20860/project/verification/DESKTOP_D5_1.md) · [双平台验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52507910553) · [冻结合同](https://github.com/ch3758134-prog/Project-AI-Sys/blob/95c0df9f7be075dd7bdf42445c0df3a3e80b937e/project/design/DESKTOP_D5_1.md)。
- 打开本机独立副本，核对首页的工作、版本和余量。需要时保存本机停点。停点不上传，预检不推送。未向业务仓库部署。

## 过往单机证据与外部补证

- Desktop 过往完整成功：[CI 52479410769](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52479410769) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/e9ca9fdf28ebc22d032e819e50d429f84a75e9f5)。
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
