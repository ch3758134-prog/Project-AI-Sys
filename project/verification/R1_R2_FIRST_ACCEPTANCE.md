# R1 与 R2 首项正式验收 · 2026-12-26

按负责人明确指令代录两项接受。回读 main 的 154 条事件和两个固定提交，分别追加 reviewAccept，保留历史和前置接受。下列范围相互独立。

- [R1](R1_WORKFLOW_LAB.md) · 78a8e70f7d21152f05578f84a057c046773f483b。按后定的 E01–E12，接受独立真实开发实验。核对 [Windows 作业](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51926812847/job/160546575198) 成功、编译失败与错误解码反例、修复、无效帧、停止及同步回执恢复。R0 13/13、R0-A 离线 7/7、R1 13/13 无跳过。工件 17903962524 注册摘要与策略一致，未重新哈希下载包。普通 push 仍能发生，实验只保证受管路径。
- [R2 首项](R2_EVIDENCE.md) · cd2bf220a6065c7e2c29caa0653aca37f0266ab4。复跑 node --test core/evidence/check.test.mjs，V01–V04 全过。CLI 用实际 M2、R1 固定策略和证据核对成功，formalSyncAuthorized=false。接受离线一致性检查，独立信任和通用候选仍需后续实现。

不覆盖公司电脑未推送现场、真实设备、Desktop 全量、操作系统身份隔离或生产写入。未授权 R3。
