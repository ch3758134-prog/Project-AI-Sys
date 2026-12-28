# 当前研发状态

D4 私仓补测因本机双账号身份核验均返回 HTTP 401 而阻塞。离线 14/14 和隔离演练通过，真实私仓未创建或写入。未进入 D5。

[D4 本次补测证据](verification/DESKTOP_D4_PRIVATE_LAB.md) · [D4 本地专仓合同](design/DESKTOP_D4_PRIVATE_LAB.md) · [D4 合同](design/DESKTOP_D4.md) · [前置验收](verification/DESKTOP_D3_ACCEPTANCE.md) · [原 D4 证据](verification/DESKTOP_D4.md)

- [正式 M2](PROJECT_MANAGEMENT.json) 记录真实状态。补测已分配，前置身份核验失败后直接 blocked。原 D4 仍 blocked，D3 接受有效。
- 需负责人手动恢复现有双账号的有效授权，并提供已授权实体设备的独立接续条件；未验证真实私仓权限、受管发送和跨设备接续。
- 本次未修改产品源码、业务仓、凭据配置或生产许可。
- 脱敏证据 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205518732) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理分配 [验证作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52204594176) 的 scope、knowledge 通过，runtime 按变更范围跳过。
- 管理投影验证 [CI 52205993986](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52205993986) 失败，已纠正主题和产出证据列表长度及完整 Windows CI 标识。本机 Node 24 同组知识测试 130/130 通过，等待远端复核。
- Desktop 最新完整成功：[CI 51992664845](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51992664845) · [固定候选](https://github.com/ch3758134-prog/Project-AI-Sys/commit/afee7e1d1e1360f0701782f7450b1a1d588256d7)。历史本机 484/487 与 CI 分开记录，未迁移旧 profile。
