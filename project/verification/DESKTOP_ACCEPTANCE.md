# D1 与 D2 桌面只读技术验收

2026-12-26。负责人明确授权正式验收。按同一工作 desktop-read-20261226 的[原合同](../design/DESKTOP_READ.md)和[整改补充合同](../design/DESKTOP_DAILY.md)，接受只读接入与日常交接的技术范围。正式事件 desktop-read-20261226-accept-tech。R4 前置接受保持有效。

## 验收对象

- 受测源码为 [b2c97e74](https://github.com/ch3758134-prog/Project-AI-Sys/commit/b2c97e74e87eb3cac7869d7976ceec958318f284)。[Windows 运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51964037831) 的 runtime 成功，499/499，跳过 0。真实程序和解压后的打包程序均启动。归档标识、校验值和首次失败处理见[整改报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/e0631b3174cf1ec9857fad2d4ecb0eac4fd79d47/project/verification/DESKTOP_DAILY.md)。
- 第 191 条事件登记于 [e0631b31](https://github.com/ch3758134-prog/Project-AI-Sys/commit/e0631b3174cf1ec9857fad2d4ecb0eac4fd79d47)。[资料检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51964910537) 的 knowledge 成功，130/130，跳过 0。该次 runtime 按范围跳过，软件依据仍为上项。
- [跨平台验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51963543709) 对应 45f664bf，Windows 和 Linux 各 31/31。仅作同一读取核心的补充证据。前次交付及退回原因见[历史材料](DESKTOP_READ.md)。

## 判定

|合同|接受的结果|
|---|---|
|T01、T05、U1|自身交付重放区分分支当前提交、待验收候选、历史接受与工作流尝试。受阻记录单列，登记状态不能证明进程在运行。|
|T02、U2|独立 Git 工程、变更与冲突、缓存差异、分支或来源改变、固定原件和异常降级已核对。|
|T03、T04、U4|只读页桥接隔离、显式记住、移除、取消、失败恢复和身份核对逻辑已验证。|
|T07、U3|两个指定业务项目按固定远端快照只读试点，覆盖并行工作、独立产品线、资料交接、无结构记录与分支真实推进。|
|T06、T08、U5|构建、全量测试、真实窗口、打包回归和主线证据回读成立。模拟、快照与实机证据分别记载。|

验收不覆盖原公司电脑、真实私有账号本地登录与写入、双设备现场、真人用时、旧可编辑工作台、生产接管、发布或全局防绕过。未向业务工程部署。现有只读默认值保留。后续只授权研究设计，不登记新实施任务，不启用钩子或写入。
