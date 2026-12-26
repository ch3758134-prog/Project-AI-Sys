# R4 正式技术验收

2026-12-26。依据负责人明确授权，工作 r4-intake-20261226 由 submitted 转为 accepted。正式事件 r4-intake-20261226-accept。仅限[冻结合同](../design/R4_INTAKE.md)的技术交付，详见[逐项证据与原始对照数据](R4_INTAKE.md)。

|核对项|结论|
|---|---|
|[受测源码](https://github.com/ch3758134-prog/Project-AI-Sys/commit/034026be02a4e64948a8f4e5880680d2cd7f8e55)|034026be02a4e64948a8f4e5880680d2cd7f8e55，树 6b91a3fadc3dae8a37ca654035842f8ec2a0306c。|
|[双端实验](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51945608751)|复核作业原日志。Windows、Linux 各 31 项通过，每端五组普通和受管对照。R2 复核指向同一候选，替换原件被拒，正式写许可为 false。|
|[提交验收](https://github.com/ch3758134-prog/Project-AI-Sys/commit/bb4f9f63ffc6732add56ab1ae57c37718d8bc00c)|父提交为固定候选，前 175 条事件一致。第 176 条指向固定候选。R3 接受仍有效，原记录保留，仅追加第 177 条。|
|[候选主流程](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51945608776) 与 [提交后主流程](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51946147299)|均成功，桌面运行不在本轮验证范围。|

接受 Q01–Q08 已验证的来源识别、防止误准入、只读预览、无损降级、自身研发与恢复。Q09 接受自动化对照的事实。Q10 接受指定外部工程的远端只读试点。没有将本地 bare 传输、连接器提交或运行器进程内耗时解释为用户现场体验。

未验收真人负担 A9、现场 IDE、两台实际设备接续、双账号生产写入、正式发布、批量接管或桌面部署。试点身份及业务原件不进入公开仓库。此次不新增工作、不安装组件、不授予下一阶段研发权限。
