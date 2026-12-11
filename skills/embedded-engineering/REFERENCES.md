# 嵌入式研发方法参考

本次公开资料调查：参考 [embedded-agent-skills](https://github.com/brunofbloq/embedded-agent-skills) 的专业角色化、[Quantum Leaps QP/C](https://github.com/QuantumLeaps/qpc) 的事件与状态机架构、[Modern Embedded Systems Programming](https://github.com/QuantumLeaps/modern-embedded-programming-course) 的目标板实验组织。未移植代码、未运行第三方框架、未宣称适用于任意目标；不强制选用 QP/C 或 RTOS。具体 MCU 与 SDK 必须调查厂商官方资料、实际版本和许可。

专业研究应区分通用方法与具体工程证据：参考项目不能代替本项目硬件、接口、实时约束和实测结果。必要时对真实 SDK/示例做源代码级核验，比较其调用、资源、时序和限制，遵守授权与许可。

## 2026-12-06 专业能力整合复审
沿用 [先前研究](../../project/research/embedded-capability-review.md)，本次复核以下公开入口，按用途取舍：
- [embedded-agent-skills](https://github.com/brunofbloq/embedded-agent-skills)：架构/实现/验证按实际影响组合；保留同一入口，不强制三个独立 Agent。
- [embedded-workbench](https://github.com/AmethystLuna/embedded-workbench)：源码事实核查、状态机、Keil、故障定位方法；不照搬其完整门禁流程。
- [automotive-embedded-skills](https://github.com/Washabii14/agent-skills/blob/main/skills/automotive-embedded-skills/SKILL.md)：汽车 C/C++、诊断及安全规则检索；该公开 Skill 的标准版本与实际项目可能不同，逐条核对适用性，不宣称合规。
- [ADtoKeil](https://github.com/Tansuo2021/ADtoKeil)：结构化网表、原理图与目标工程衔接思路。读取真实硬件资料优先，未安装工具。
- [embeddedskills](https://github.com/zhinkgit/embeddedskills)：本地编译、探针、串口和 CAN 的命令适配候选；作者 README 中 CAN 仍待测试，且 Windows 探针驱动切换可能影响现有工具。未证实 TASKING/C166/ChipON 兼容，禁止默认替换现行工具链。
- [Embedded-AI-Harness](https://github.com/SensorsIot/Embedded-AI-Harness)：参考 ESP32/树莓派真实测试台闭环；不移植其运行环境、不引入常驻服务。

本轮新增 SYSTEM_DESIGN、FIRMWARE、VERIFICATION 三份原创实践参考，保留已有 Skill 入口并按任务路由。资料核查主要基于公开 README/技能入口及上一轮已记录的研究；未完成全部上游文件、固定版本、许可证和脚本审计，未复制或安装第三方代码。新参考为候选，未完成模型 A/B、目标工具链与硬件实测。不得自动升级其他项目的固定框架引用。
