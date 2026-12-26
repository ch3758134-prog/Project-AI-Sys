# D3 本机跟踪与保存预检 · 技术验收

2026-12-26。依据负责人本次明确授权，按[冻结合同](../design/DESKTOP_D3.md) P01–P08 正式接受 D3 技术范围。M2 事件为 desktop-d3-20261226-accept-tech。D1 和 D2 前置验收继续有效。D4 只作方案研究，未批准实施、安装钩子或开通写入。

## 固定证据

- [受测程序 4d7fe81f](https://github.com/ch3758134-prog/Project-AI-Sys/commit/4d7fe81f48b48eb893ec90439f41df2837f615b6) 的 [Windows 第一次运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51975668250/attempts/1) 505/505，跳过 0。核对证据包，源码程序和解压程序分别完成 129 项检查，异常为零。[跨平台连续性回归](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51975668261/attempts/1) 对应同一候选，Windows 和 Linux 各 31/31。
- 第 198 条正式事件随 [2716b4be](https://github.com/ch3758134-prog/Project-AI-Sys/commit/2716b4be60e8bf37f8db9bae17bf805c980ffad5) 提交。[资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51976570230/attempts/1) 130/130，程序验证按路径跳过。保留[原报告、摘要和已知问题](https://github.com/ch3758134-prog/Project-AI-Sys/blob/2716b4be60e8bf37f8db9bae17bf805c980ffad5/project/verification/DESKTOP_D3.md)。本次复核既有证据，不计作新一轮程序测试。

|合同|判定依据|
|---|---|
|P01、P05|自身实际变更按提交重放。受保护文件、未授权、过期、越界、中途加入后删除的风险与不完整历史均有提示。历史检测表达式仍可能提示，普通保存权限不由检查结果推出。|
|P02、P03|同一路径先暂存再改、新文件、直接提交、干净但领先、显式跟踪和恢复、损坏记录与副本隔离通过。读取不改原件。|
|P04|缓存与联机观察区分。身份或引用变化、断网、未决回执与冲突均未给出写许可。账号部分为受控响应测试。|
|P06|本系统和两个只读试点三轮共 45 个隔离副本。最终轮 86 次成功预检比对原件，各场景额外中位数小于 2 秒。小样本中单次仍达 3.66 秒。|
|P07、P08|核对上述固定运行、报告、管理材料和事件链。受测程序版本与管理提交分列。|

验收限于本机个人停点、提交差异和只读保存预检。不含公司原机、真实本地双账号与私仓写入、两台设备真实接续、真人体验、生产交付、旧工作台及外部客户端强制控制。未部署到业务仓，未批准任何业务写入。D3 的预检结果不能用作发送许可。
