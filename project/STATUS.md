# 当前研发状态

**当前工作**　第一阶段[统一部署与接续](design/UNIFIED_DEPLOYMENT.md)已提交待验收。[固定引导 a943dac8](https://github.com/ch3758134-prog/Project-AI-Sys/blob/a943dac852e8ecae3435c6af9e3db31007e7ae60/deploy/README.md) · [分项证据](verification/UNIFIED_DEPLOYMENT.md) · [部署 CI 52927288728](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52927288728)。七仓只读接入、双目录恢复和升序回退已复验。个人 Windows 启用、实仓签发、实际触发与实体换机仍待现场核对。未派发后续阶段。

D5.4 两项技术范围分别正式接受，仓内交付均已登记。试用程序固定为 65ce3293。仅限内部试用，不含生产发布或业务项目验收。自然轮换、实体跨机与真实换 AI 仍待验证。

**只读接入维护**　[第三项合同](design/METHOD_ENTRY.md)已按[受测实现 3324a7c4](https://github.com/ch3758134-prog/Project-AI-Sys/commit/3324a7c4f1340dddee884929163dc86f1eba900c)和[复验报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/f8c5a2d691d2f35d1b060d7e323ffc84ef4f4ad4/project/verification/METHOD_ENTRY.md)正式接受已验证的技术范围。[接续端](../core/entry/README.md)已在框架及隔离环境复验，逐消息冷启动未达延迟目标。[正式验收 bd2cf49c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/bd2cf49c4e38b5ff8eefeee048e03028978e66ca)保留上述边界。

**接入复查**　一次性声明已按限定授权写入，8 个原位置及 22 个分支逐项回读。11 个范围均已核对。实际原件揭示分行标注仓库和版本会漏掉离线依据。[修正及回归 1fec8940](https://github.com/ch3758134-prog/Project-AI-Sys/commit/1fec894023a28958f27373773ea1eff32b4c8ca5)保留能重现判断的必要原文行。组合测试 41/41，[框架 CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52917290369)范围及知识检查通过，运行检查按范围跳过。49 处固定资料引用在隔离回放中覆盖 11 个工作范围，原回执离线恢复一致。一次下游检查两次未取得运行器，独立目录的主机回归 19/19，远端运行仍未通过。详细来源与接入配置仅保留在私人环境。

个人网页入口已配置，当前首选从 GitHub 固定提交首次安装。日常由受管入口核对私有签发，无需反复下载独立包。真实旧会话触发、本机密钥保护及凭据、实体跨设备和日常负担待现场核对。公开渠道仍为未签候选，不推定订阅已启用。没有后续阶段派工。

**框架维护**　[方法发布和兼容合同](design/METHOD_COMPATIBILITY.md)已冻结，负责人已分别接受 A01–A03 方法发布与回退、B01–B03 既有入口识别与隔离接续的技术范围。[受测实现 c59f8232](https://github.com/ch3758134-prog/Project-AI-Sys/commit/c59f82326e27f610ba11d9119ec8e499699d3f07) · [隔离复验](https://github.com/ch3758134-prog/Project-AI-Sys/blob/13a3a6afc7665b984a772fd5995d65dee416a732/project/verification/METHOD_COMPATIBILITY.md) · [调用边界](../core/methods/README.md)。原两项技术验收不含真实使用效果。

[正式管理事件](PROJECT_MANAGEMENT.json) · [日常接续](verification/DAILY_HANDOVER.md) · [试用程序验证](verification/DESKTOP_D5_4.md) · [技术合同](design/DESKTOP_D5_4.md) · [历次依据](INDEX.md#已完成工作与历史依据)

**方法维护 · 2026-12-30**　[固定方法 7055d06a](https://github.com/ch3758134-prog/Project-AI-Sys/tree/7055d06afb83f687923ca079a45d7c867cfb291c) 已收敛入口、核心协议与 11 项专业及通用方法。[已有项目采用办法](../core/INITIALIZATION.md#已有项目怎样采用改进)默认保留原引用。此项不更换试用程序，不重开已接受工作，不授权新阶段。

[Windows 知识与管理检查](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52726726064)通过 130 项，含完整历史定位。另在隔离副本复跑接续、并行及历史检查 27 项。用既有记录只读对照了独立提审、设计替代、仿真边界和不同产品线取证，未修改使用方项目。文档方法不会自动改变读取器的资料排序、兼容性诊断或提醒计数。减少重复解释和返工的实际收益留待下一次正常研发观察。

- Desktop 最新完整成功：[CI 52689192211](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52689192211) · [受测源码](https://github.com/ch3758134-prog/Project-AI-Sys/commit/65ce32933b70be55911c5f5ba5d38934c47ab239) · [双平台](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52689192133)。

- Desktop 上一轮完整成功：[CI 52673298174](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52673298174) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/0d733a879870cc0a96bc3d8224ed10937a9280a0) · [双平台](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52673298190)。

- Desktop 过往完整成功：[CI 52665211149](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52665211149) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/c1dc8b8405ab3a18502f7ea962eb74a3b3e07f45) · [双平台验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52665211160)。

## D5.4 正式验收与试用版本

负责人已分别接受两项实际验证的技术范围。两份仓内登记分别指向各自固定候选。试用统一使用 [65ce3293 全部程序](https://github.com/ch3758134-prog/Project-AI-Sys/tree/65ce32933b70be55911c5f5ba5d38934c47ab239)，后续管理提交不改变受测软件。

| 范围 | 受测提交 | 提审 | 正式接受 | 仓内交付 |
|---|---|---|---|---|
| A 历史恢复 H01–H02 | [603e19b0](https://github.com/ch3758134-prog/Project-AI-Sys/commit/603e19b017ffc52af33bf379436f95c7a5773d91) | [53269111](https://github.com/ch3758134-prog/Project-AI-Sys/commit/532691117245c14106fc1c72d474874e53c001b0) | [382e2a1c](https://github.com/ch3758134-prog/Project-AI-Sys/commit/382e2a1c07c750509025f6c4d564f065b4ebdd86) | [50e4126a](https://github.com/ch3758134-prog/Project-AI-Sys/commit/50e4126aa0065b11da822846b8f0268ba96c5ecd) |
| B 并行、接入与接续 P01–P04 | [65ce3293](https://github.com/ch3758134-prog/Project-AI-Sys/commit/65ce32933b70be55911c5f5ba5d38934c47ab239) | [ef41bfb8](https://github.com/ch3758134-prog/Project-AI-Sys/commit/ef41bfb8591d86f88ba7566d0fa5f81e078c6d7c) | [d4afad82](https://github.com/ch3758134-prog/Project-AI-Sys/commit/d4afad82a6406914cf969d8d34abbed3306aacbd) | [3396bcd6](https://github.com/ch3758134-prog/Project-AI-Sys/commit/3396bcd65189e05d298b195a2d9ee0e9f50c3800) |

Windows [运行 52689192211，第 1 次](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52689192211/attempts/1) 的[试用制品](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52689192211/artifacts/18214874231)由 GitHub 限期保存，制品外层 ZIP 的登记 SHA-256 为 `9ed820a49053da7c83d210a8b091692f3a487ef4d01f6e48c517ca1ff8ffea01`。永久依据为源码提交 `65ce32933b70be55911c5f5ba5d38934c47ab239` 和两份分项索引。未签发生产许可、发布版本或业务项目写入资格。

实地试点只跟随下一次正常工作。观察一项提审后另一项继续提交、另一个 AI 无人工补述的接手、负责人从工作台作出单项决定并回读。尚未发生的动作不计通过。证据留在原业务项目中。原有 D4 外部缺口和全量依赖审计 12 项单列。

## 历次范围及未决事项

以下“本次”“当前版本”均指对应验收当时的对象。旧许可、交付次数与阶段分工不可沿用。上方试用结论与本仓正式管理记录优先。

## D5.3 正式验收与仓内交付

本节更新提审前的状态说明。以 [M2](PROJECT_MANAGEMENT.json) 第 254–259 条及固定提交为准。负责人本轮明确接受两项，独立授权一次指引内部交付。

- 软件 Q01–Q05 已接受。[受测源码](https://github.com/ch3758134-prog/Project-AI-Sys/commit/0d733a879870cc0a96bc3d8224ed10937a9280a0)、[提审时的原报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/5e847c3ea7451f7f914d6d5d37aba98883011471/project/verification/DESKTOP_D5_3.md)、[提审验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52674676477)。本轮复测 31/31 和 96/96。Windows 527/527，源码和打包版各 135 项。开发依赖仍有 10 低、1 中、1 高风险。没有生产发布。

- 接续指引 T01–T03 仅限本次仓内交付。[指引候选](https://github.com/ch3758134-prog/Project-AI-Sys/blob/208bbc93c95ba7baf586061ae0eea449118ca5d2/project/verification/DAILY_HANDOVER.md) → [提审](https://github.com/ch3758134-prog/Project-AI-Sys/commit/bf9a8d4e0abb3dc94a122162e2a7a70ad9395b6e) → [接受](https://github.com/ch3758134-prog/Project-AI-Sys/commit/e49a723c0b375268e4eb1b9a4c098d4bec7914a5) → [交付回执](https://github.com/ch3758134-prog/Project-AI-Sys/blob/d9752262a30d86c77bbf0e87e8a05e281aef9c31/project/verification/DAILY_RECEIPT.json)。[接受验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52684843524)和[交付验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52685117042)均成功。已核对三个单父提交、文件及私有回执，未决为零。新建本机镜像副本复原同一候选和接受事件。未将此项算作第二台物理设备。

- 接受和交付由固定控制核心生成，单次宿主通过连接器传输，回读后停止。原提审许可未复用。状态页所称内部交付仅为仓库内指引登记，不含桌面安装包发布、客户发送或业务工程部署。D4 外部验证、人员体验与生产资格仍须单独核对。

## D5.2 正式验收记录

M2 第 245、246 条依负责人授权审查及接受。保留原 244 条事件及原始[提交与实测报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/0f63ef35a6443069ec593a2e1138b17db6c08bf8/project/verification/DESKTOP_D5_2.md)。程序与提交之间只有管理和报告差异，core、desktop、.github 树完全一致。三份冻结设计摘要一致，D5.1 前置有效。

- P01–P04 通过。已核对历史受测版本和空闲提示修复、材料准备、独立复算、缺证与失效保护、事前分项的决定预览。本次专项复跑 24/24。仅接受只读技术能力，独立复算不代替审查人。
- P05 通过。按原报告的五个隔离现场、25 对对照、150 项接手断言及操作负担门槛审查。未部署至业务工程，未认定用户体验、实际客户交付或实体跨设备通过。
- P06 通过。Windows 520/520，源码和打包程序均已启动。双平台各 42/42、31/31 和[证据回归](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52665211181)各 10/10。[提交管理验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52666322607) 130/130，runtime 按范围跳过。各运行不能互相替代。
- 保留限制。新增按钮全路径未实点。生产依赖审计 0，开发链 tar 高危 1 条，另有低危 10 条，未修复，构建链治理须单独处理。不得据此签发生产或发送许可。
- 当时程序的历史证据表尚未包含本次接受，显示未知时按本页受测提交和固定报告核对。禁止用最新管理提交代替程序，不为显示状态回改受测代码。

## 历史验收依据

- Desktop 过往完整成功：[CI 52507910353](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52507910353) · [受测版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/dc67558171c632a9ee2dd58bf5e6048443b814d7)。
- [固定报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/2ef0e0779635294cdc266b3e2a6fd1ab4ec20860/project/verification/DESKTOP_D5_1.md) · [双平台验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52507910553) · [冻结合同](https://github.com/ch3758134-prog/Project-AI-Sys/blob/95c0df9f7be075dd7bdf42445c0df3a3e80b937e/project/design/DESKTOP_D5_1.md)。
- 打开本机独立副本，核对首页的工作、版本和余量。需要时保存本机停点。停点不上传，预检不推送。未向业务仓库部署。

## D5.1 正式验收记录

负责人授权的技术验收，见 M2 第 238、239 条。保持前 237 条不变。依据上述冻结合同、程序与报告，以及[提交时的管理验证](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/52509696324)。

- H01–H03 通过。核对工作与证据分列、资料范围、多工作交接和错误来源。接续专项复跑 18/18。
- H04–H05 通过。依据报告的隔离 Git 实验，含三类工程、四条分支样本和最终 12 次接续。接受范围不含个人体验、生产部署或业务项目交付。
- H06 通过。Windows 514/514，源码及打包程序运行成功。双平台各 42/42 和 31/31，提交管理验证 130/130。受测程序与提交时的 core、desktop、工作流目录一致。各作业按范围运行，管理成功不替代程序验证。
- 当时版本的历史映射仅覆盖既有审查记录。新接受可显示受测源码未知，须按上方固定版本与对应运行核对。已接受范围不产生发布或同步权限。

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
