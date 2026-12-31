# 统一部署与持续接续 · 第一阶段技术提审

[冻结合同](https://github.com/ch3758134-prog/Project-AI-Sys/blob/bbd6a14ae2072f31d0c1e22bd39704520cb58acd/project/design/UNIFIED_DEPLOYMENT.md) · [启动](https://github.com/ch3758134-prog/Project-AI-Sys/commit/ecb5dd631a22b99f22fd955403317b55cb266ff8) · [受测提交](https://github.com/ch3758134-prog/Project-AI-Sys/commit/a943dac852e8ecae3435c6af9e3db31007e7ae60) · [固定引导用法](https://github.com/ch3758134-prog/Project-AI-Sys/blob/a943dac852e8ecae3435c6af9e3db31007e7ae60/deploy/README.md)

本次按已经接受的只读接入能力实施。部署对象仅为接手时的程序和补充方法。既有项目的设计、分工、主引用、验收和发布权限不变。技术提审与个人电脑启用分开。

## 验收事实

| 项 | 本轮结果 | 证据和边界 |
|---|---|---|
| U01 首装 | 受控通过 | 运行清单 14 个文件及方法目录 1 份逐项对照公共提交 Git 对象。空用户状态首装、复装、不同范围、错误账号、同名仓、公仓、回读丢失与首传中断重入均覆盖。首次自检失败时零建仓。Windows CI 实际调用当前用户 DPAPI。远端创建与读写使用隔离替身。 |
| U02 接入 | 只读通过 | 使用已授权的七个项目、12 个来源或目标分支的真实 Git 原件，重建 11 个批准范围、49 处引用。逐项核验树、对象、声明和原完整配置摘要。开始与结束回读的 12 个分支头一致。未写业务仓。 |
| U03 更新 | 受控通过 | 在 11 个范围分别建立隔离工作，序号 1 的原选择在序号 2 下仍按原版恢复，撤回生效，新工作采用序号 2。序号 3 回到原程序，撤回未复活。补充方法的版本兼容与撤回使用既有组合测试。没有把普通公共提交作为发布。 |
| U04 接续 | 受控通过 | 第二个空状态目录从独立凭条恢复，无签发私钥。按产品、原 ID、原修订查回签名依据和当前原文，11/11 的选择及离线摘要一致。缺件、原文变动、伪造提示和错误信任锚均不可补选。普通机共享需独立摘要。未测试两台实体电脑。 |
| U05 故障 | 受控通过 | 测试签名错误、同号异文、倒序、断网、损坏下载、损坏已装文件、失败自检、待处理发布、写入超时、重复执行、并发、停用与升序回退。新版本未通过不替换旧槽，已知更新未完成时阻止旧方法继续使用。初始建仓结果不明或锁残留需先保留现场核查。 |
| U06 现场 | 部分验证 | 框架真实主线、业务原件、Linux 与 Windows 运行器已测。此环境无本人 Windows 现场及其 gh 授权。没有真实创建私仓、联网签发、挂接本机入口、唤醒旧对话、验证自然凭据轮换或实体换机。 |
| U07 收束 | 交接备妥 | 安装、更新、停用及恢复详见固定引导用法。私人选择串和完整摘要仅随一次交接提供。既有阶段不重开，不代负责人接受。 |

## 如何复核

[首次 Windows 失败](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52926407523)出现非规范路径拒绝。[修正环境](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52926857229)使用运行器提供的完整临时路径，保留原安全检查。随后简化按工作标识恢复，纠正缓存封装遗漏写入参数。最终 [部署验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52927288728) 的 Windows、Ubuntu 各 40/40，均无跳过。[既有框架检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52927288733) 的 scope、knowledge 成功，runtime 按范围跳过。Linux Node 24 扩展组合 49/49，包含上述 40 项，不能重复累加。

~~~sh
node --experimental-strip-types --test deploy/deployment.test.mjs core/continuity/history.test.mjs core/continuity/intake.test.mjs core/entry/entry.test.mjs core/methods/compat.test.mjs core/methods/release.test.mjs
~~~

私有范围回放只在授权环境进行。使用固定原件及受控的空白账号存储和模拟发布。另建 11 个临时 Git 目录，模拟目标头指向各自的空提交，原件仍从快照读取。逐项核对定位、原工作恢复、出现未跟踪草稿后的差异提示，索引、HEAD、配置和草稿不变。同分支多范围未选定时拒绝猜测。临时目录已移除。这组操作不代表业务树实际编译、实机接管或用户体验。

## 启用和实际效果

首机按私有交接执行，回读私仓归属、私密性、固定信任、入口发现与 verify 计数。首次真实任务确认所属工作线、现行依据、缺项和未共享草稿。后续已授权的签发由维护端执行一次，旧任务不重选，普通客户端不重装。第二台实体设备只用独立凭条 restore，核实同一原工作且无签发私钥。实际宿主能否主动触发、是否仍需重复说明，以正常工作记录为准。任一失败保留原项目研发方式。
