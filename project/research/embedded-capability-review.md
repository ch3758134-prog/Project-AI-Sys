# 嵌入式专业研发能力复审：外部能力、项目规范与本地执行

2026-12-01｜研究候选，不是已批准的架构变更。针对用户要求继续总体架构复审与成熟工具整合研究。仅保存本轮研究，不改变现行核心协议、Skills、工作台或 BrakeSync。

## 1. 实际问题及证据
- 项目当前固定框架 436900b4c9d016d571db5948020096f4554d8537 的 embedded-engineering/SKILL.md 以工程方法概述为主，缺少具体 C 模块、代码反例、工具调用与可重复评估。框架候选 1489aa9e8c0dadfc3e008dcbaac41bac3e9eb25b 尚未替代该项目固定引用。
- BrakeSync [专业成果记录](https://github.com/ch3758134-prog/sync_Brake/blob/eb0449ba10973653e3cf06223c599f765822f3e6/evidence/BS-FW/BS-FW-01/status.json) sequence 5，Keil 示例与 SDK 调查已保存，实际目标新工程未创建或编译。用户强调取必要厂商资源、自主代码组织、使用 Skill。报告没提 Skill 不等于没有加载；实际研发成果能否体现该能力才是评价依据。
- 已读取 [项目质量规范原文](https://github.com/ch3758134-prog/sync_Brake/blob/5cb9ab1cbfeb6a6144335a63b14610720b9a0778/baselines/2026-11-14_SW_STD_V1.0/BS-SW-STD-001_V1.0_批准原文.md)、同目录 APPROVAL.md 及当前 [DESIGN](https://github.com/ch3758134-prog/sync_Brake/blob/management/docs/DESIGN.md)。质量要求有效，包括 C11、适用 MISRA C:2025、状态所有权、接口契约、并发、受限资源、证据与独立审查。旧管理步骤不再继承。旧原文中的固定目录、YCT 生成路径和当前自主 Keil 组织要求有需项目管理者处理的差异，不能以新通用 Skill 静默替换。无需再从零制定全部规范。

## 2. 外部研究及选择
| 来源 | 已观察的实际内容 | 取舍 |
|---|---|---|
| https://github.com/brunofbloq/embedded-agent-skills | 已通过 GitHub 读取 main 的 embedded-architect、embedded-developer、embedded-qa 三份 SKILL.md；按影响选架构完整评审/局部变更/快速路径；开发侧核对真实目标、接口、并发及故障；QA 区分 Host/模拟/目标板 | 优先用于研发方法与证据设计；不默认逐模块请示，不强制额外 Agent；平台参考及脚本另审 |
| https://github.com/rovinax/embedded-skills/blob/master/skills/embedded-cstyle/SKILL.md | 实际读取命名、作用域、类型、宏、头文件、内存及并发规则 | 提炼可检验规则；不绝对禁止 int、size_t 等语义适当类型；不把 volatile 示例当同步证明；互斥锁不能随意在 ISR 调用 |
| https://github.com/rovinax/embedded-skills/blob/master/skills/embedded-architecture/SKILL.md | 实际读取固定目录、依赖与接口设计 | 保留业务与芯片依赖分离、模块职责和无环依赖；不强制九类目录/每个外设函数指针接口 |
| https://github.com/AmethystLuna/embedded-workbench | README 列出 Keil、C、状态机、中断/NVM、调试技能及深度参考 | 候选技术资源，未审全量 Skill/脚本，不直接安装 |
| https://github.com/iharhl/embedded-agent-skills | README 列出审查、重构、简化、内存优化方法及显式调用限制 | 候选独立审查方法，不假定自动触发 |
| https://github.com/Tansuo2021/ADtoKeil | README 列出原理图、固件、Keil/串口工具；flash/debug 部分仍需额外后端 | 候选本地执行能力；须审源码/权限/许可后再测试，不自动烧录 |
| https://barrgroup.com/embedded-systems/books/embedded-c-coding-standard/module-rules/source-files | BARR-C 源文件章节顺序、自身头文件匹配 | 可参考形成统一文件组织与代码审查；与项目 C11 等要求协调，不宣称采用全部标准 |
| https://misra.org.uk/misra-c/ ; https://misra.org.uk/compliance/ | 正式版本与合规要求 | 保留适用规则、合法文本、工具覆盖、偏离及审查；不复制受限正文或宣称合规 |
| https://arm-software.github.io/CMSIS_6/latest/Core/startup_c_pg.html | CMSIS 设备启动模板与 SystemInit | 厂商特有 ECC/向量/链接必须按实际目标验证，不凭通用模板替换 |
| https://www.keil.com/support/man/docs/uv4/uv4_commandline.asp | UV4 的构建、重建、目标、日志参数及返回码 | 可直接复用本地真实编译；区分 0 无告警、1 仅告警、2 错误、3 致命及其他返回码；不调用烧录/调试命令 |
| https://github.com/ThrowTheSwitch/Unity ; https://github.com/throwtheswitch/ceedling | C 单元测试与测试构建 | 按需求选择，先最小可运行测试；不把模拟替身当真实板级证据 |
| https://clang.llvm.org/extra/clang-tidy/ | 静态分析与编译数据库 | 可辅助常见缺陷审查；需真实宏、包含路径、编译选项，不能替代目标编译或完整 MISRA 工具 |
| https://agentskills.io/specification ; https://developers.openai.com/blog/eval-skills | Skill 标准格式与显式/隐式/负样本触发测试 | 区分能力内容、工具适配、工程结果验证；网页按固定 ref 主动读取，Codex 按实际原生发现机制加载 |

以上仅作研究参考。尚未安装或执行外部脚本；未核对所有上游具体提交、许可证条款、全部引用文件和实际工具兼容性，采纳前补齐。不开源公开性等同于任意再分发权利。

## 3. 推荐能力组织（待共同决定）
- 项目 AGENTS.md 与现行项目工程规范承载持续适用的约束，避免它们只有在 Skill 恰好触发时才生效。常设规范保持短、可查，具体项目技术事实不进入通用 Skill。
- 按实际任务调用独立的 architecture / firmware-development / verification 能力；先复用现有 embedded-engineering 作为导航，不预先强制拆成很多 Skill。可优先试用经过审查的成熟外部正文与必要参考，再对确有缺口的部分补充自己的可执行规则、正反例和工具。
- 代码基本规范区分硬约束、项目约定、推荐模式。对外接口写明状态、类型/单位、调用上下文、失败/超时及所有权；内部实现私有，main/Runtime 不承载业务，独立算法及 SDK 边界按真实依赖推导。代码格式优先工具化，工程质量不只靠格式。
- 通用架构不选唯一目录模板；MCU/SDK 启动、链接、驱动从真实依赖出发；厂商资料按版本和许可保留，不重排无关第三方资源。
- 本地工具是确定性操作的执行者。Git/GitHub Desktop 管版本；Codex 按项目授权读写/运行；Keil 保留实际工程入口和构建。网页 AI 研究与设计、审查、组织，不假定能直接读本地盘。现有 V0.2 工作台保留为试验，不以新界面作为当前前置条件。

## 4. 用真实任务验证能力，而非文件长度
固定同一输入、模型配置及执行条件，保留独立输出；对照 A（当前 Skill）、B（经审查外部方法 + 项目有效规范），必要时再加入 C（自有最小补充）。评分不代替实测；不伪造尚未执行的试验。
- 任务 1：同一真实 Demo/SDK，识别必要启动、ECC、链接、IRQ、厂商依赖；区分历史编译与当前证据。
- 任务 2：依据真实 Keil/MCU/SDK，候选工程组织和最小目标构建；验证源文件齐备、相对路径、编译器选项、MAP/产物及实际返回码。实施须由项目授权；未获得权限则只评审方案。
- 任务 3：一项低风险非功率 GPIO 或通用通信模块的接口/实现/审查。验证模块所有权、实际 SDK API、故障与并发、无无效包装和重复全局；使用目标板前必须符合安全授权。
- 任务 4：相同真实错误输入，检查诊断是否从源码与日志追溯原因，是否避免无关重构，是否说明所需真实试验。
- 任务 5：正常研究触发、明确要求调用 Skill、仅修改无关文档的负例；检查实际加载与应用证据，不要求用户每次手动指定 Skill。
- 评价：事实正确性、构建成功/告警、缺陷、模块职责和可读性、可重复测试、用户返工/搬运次数、工具/上下文成本。硬件安全与事实准确性为不可被其他分数抵消的约束。

## 5. 下一项建议
先评审外部三类 Skill 的实际引用及许可、形成最小能力组合和项目规范接入方式；选择真实项目的第一项非功率工程任务对照验证。暂缓全领域 Skill 批量自研、云端调度、本地管理平台扩张。现阶段不修改 BrakeSync 授权、现行设计、代码或工作台。尚无 A/B 运行、Keil 新工程构建、真实硬件及 Windows 工具整合结果。
