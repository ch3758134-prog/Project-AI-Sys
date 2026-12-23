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

## 6. Counter wraparound

2026-12-21｜独立专业消费者研究，适用嵌入式时间服务与受约束循环序号；不是具体 ECU、Bootloader 或 CAN/UDS 协议的批准设计。依据本次固定主线 [FIRMWARE §2](https://github.com/ch3758134-prog/Project-AI-Sys/blob/446fa855fcd5839a5cc82e22a2758321514c58b4/skills/embedded-engineering/FIRMWARE.md)，原先只要求支持回绕、限制比较范围，缺少可执行边界和反例。本轮没有读取任何客户资料或修改其他项目。

**原件核对。** [RFC 1982（1996-08）§3.1–3.2、§4](https://www.rfc-editor.org/rfc/rfc1982.html) 是 DNS 序号算术标准：增量上限为半范围减一，半范围间隔的两值不可比较；整个环不提供全局传递排序。[SEI CERT INT30-C 固定原件](https://github.com/cmu-sei/secure-coding-standards/blob/73a0dc3ae8f18ae2154b4b853ac15813b083b8a0/content/4.sei-cert-c-coding-standard/03.rules/12.integers-int/2.int30-c.md)（blob 4f38e642e6f377a1f5f2588124110e98763ff42d）说明窄整数提升以及必要且明确标注的模运算例外。这两份原件由本轮直接读取。不是项目客户协议，也不是 MISRA 合规证明。

**需求和推导。** 对自由运行 8 位计数器，已知起点、没有复位/停钟或改变模数、真实年龄 0–255 tick 时，模差精确等于年龄，超时阈值可取 1–255 tick，不需要误用半范围限制。实际轮询必须在超时已到且计数未整周之前观察或锁存超时；如果允许超过整周，需额外的周期计数或独立时基。序号排序则不同：`d=(a-b) mod 256`，d=0 相同，1–127 前进，128 歧义，129–255 落后。排序的全局传递性不成立（100 比 0 新、200 比 100 新，但 200 按环比较比 0 旧）。对安全防回滚，不得凭循环序号排序替代经批准的持久化单调版本、安全计数器或认证策略。

**实测与可复现方法。** 本轮在独立 Linux 临时目录用 GCC 14.2.0 (Debian 14.2.0-19)，命令 `cc -std=c11 -O2 -Wall -Wextra -Werror -fsanitize=undefined check.c -o check && ./check`。以下为实际执行的源码（末尾换行；SHA-256 2a3eacc97154c77ab8d65b638ff2d88053b4333fdf0ebbac5228a431eb5bcea9）：

```c
#include <stdint.h>
#include <stdio.h>
#include <assert.h>
#include <limits.h>
static int elapsed8(uint8_t now, uint8_t start, uint8_t duration) { return (uint8_t)(now-start) >= duration; }
static int newer8(uint8_t a, uint8_t b) { uint8_t d=(uint8_t)(a-b); return d==0?0:d==128?2:d<128?1:-1; }
static int oracle(unsigned a,unsigned b) { if(a==b)return 0; if(a>b){unsigned d=a-b;return d==128?2:d<128?1:-1;} unsigned d=b-a;return d==128?2:d>128?1:-1; }
int main(void){unsigned long comparisons=0,elapsed=0; for(unsigned a=0;a<256;a++)for(unsigned b=0;b<256;b++){assert(newer8((uint8_t)a,(uint8_t)b)==oracle(a,b));comparisons++;} for(unsigned start=0;start<256;start++)for(unsigned age=0;age<256;age++)for(unsigned t=1;t<256;t++){uint8_t now=(uint8_t)(start+age);assert(elapsed8(now,(uint8_t)start,(uint8_t)t)==(age>=t));elapsed++;} uint8_t start=250, now=5, duration=10; printf("INT_MAX=%d now-start=%d corrected=%u raw_timeout=%d corrected_timeout=%d\n",INT_MAX,now-start,(unsigned)(uint8_t)(now-start),now-start>=duration,elapsed8(now,start,duration)); assert(!((now-start)>=duration));assert(elapsed8(now,start,duration));assert(newer8(0,128)==2&&newer8(128,0)==2);assert(newer8(0,255)==1);assert(newer8(100,0)==1&&newer8(200,100)==1&&newer8(200,0)==-1);assert(!elapsed8(250,250,10));printf("same observed counter at real age=0 and 256: %d (cannot distinguish full wrap)\n",elapsed8(250,250,10));printf("comparison=%lu elapsed=%lu\n",comparisons,elapsed);}
```

原始标准输出（命令退出码 0；无 UBSan 报错）：

```text
INT_MAX=2147483647 now-start=-245 corrected=11 raw_timeout=0 corrected_timeout=1
same observed counter at real age=0 and 256: 0 (cannot distinguish full wrap)
comparison=65536 elapsed=16711680
```

**接续与边界。** 65536 个有序输入对与按原件公式独立写出的比较 oracle 一致；16711680 个起点/年龄/阈值组合符合有限窗口内的普通经过量 oracle。相同计数在真实年龄 0 和 256 时不可区分是观测反例，不是实际硬件运行。以上是 Host 纯逻辑验证而非目标板、编译器、运行时或汽车安全验收。下一位实施者应先从实际产品手册/协议确认计数位宽、频率、复位/溢出和采样约束，再复用对应规则及向量；若不满足前提，应设计另外的时间/序号方案。本次把可执行的简明约束回填既有 FIRMWARE 参考入口，未改变授权、正式管理记录或任何项目固定引用。未执行另一模型的独立 A/B 消费、Windows Desktop UI 或实际 MCU 验证；原八维仍 22/32（严格 21），不因 Host 穷举数量加分。

## 7. SysTick reload consumer

2026-12-21｜W06/W08 专业知识实际接续；本轮从固定 main [38850db8](https://github.com/ch3758134-prog/Project-AI-Sys/commit/38850db8cb9d5473aabd1323fb49b6be3229106b) 读取 AGENTS、STATUS、INDEX、W01–W12 实施计划、正式管理记录（104 项）、embedded-engineering SKILL → FIRMWARE §2.1 → 本文 §6。已有 §6 的位宽模差只在真实模数与方向匹配时适用；选择公开器件手册检验知识在不同计数器上的迁移。此次为同一任务系列的重新取证及新实验，不是独立模型盲测或另一真实授权主体。

**对象和原件。** Microchip SmartFusion 2 Microcontroller Subsystem，Cortex-M3 reference material 在线文档 en-US-1：[§2.7.3](https://onlinedocs.microchip.com/oxy/GUID-199548F4-607C-436B-80C7-E4F280C1CAD2-en-US-1/GUID-F4316B9F-F9A2-4154-8334-A04813E6EB97.html)、[§2.7.3.2.1](https://onlinedocs.microchip.com/oxy/GUID-199548F4-607C-436B-80C7-E4F280C1CAD2-en-US-1/GUID-661A0C23-E5DA-4798-AE25-22AF0C456632.html)、[§2.7.3.3](https://onlinedocs.microchip.com/oxy/GUID-199548F4-607C-436B-80C7-E4F280C1CAD2-en-US-1/GUID-66E71B09-5F38-483E-835A-59C9DA65A71B.html) 已实际回读；24 位递减、零后下一拍重装、周期 LOAD+1、调试暂停及写 VAL 清标志。另以 [SAM C21 SysTick configuration](https://developerhelp.microchip.com/xwiki/bin/view/products/mcu-mpu/32bit-mcu/sam/samc21-mcu-overview/processor-overview/systick/configuration/) 的公开说明交叉核对 COUNTFLAG 的读清与到零条件；其具体时钟选择不外推。另读取 [SAM3X8ERT DS60001614B (2020) §11.22，pp.138–140](https://ww1.microchip.com/downloads/en/DeviceDoc/SAM3X8ERT_Datasheet_DS60001614B.pdf#page=139) 的索引文本，PDF 页面截图请求失败，未获得原 PDF 图像；SmartFusion 2 §2.7.3.1 直接打开也遇到维护页面。上述 HTML 是带版本路径的公开原件，不是已归档的本地 PDF 或不可变内容哈希；实际产品选择仍须核对目标手册、勘误和配置。

**任务及推导。** 给定已进入稳定循环的 SysTick、固定 1<=LOAD<=0xffffff、两次 VAL 均在 0..LOAD、真实经过量小于 LOAD+1 个计数时钟，求经过 tick；不求未知硬件的真实时间。以 P=LOAD+1，递减序列 start,start-1,...,0,LOAD,...；若 start>=now 则差为 start-now，否则为 start+P-now。最大中间值低于 2^25，uint32_t 足够。LOAD=99、start=2、now=98 的正确结果为4；套用寄存器 24 位掩码却为16777120。LOAD=0 不在循环合同中。COUNTFLAG 是粘滞事件标志而非溢出累计器；没有读清时，100 与200 tick 后相同 VAL 与 flag，不能区分。停钟、写 VAL、改变 LOAD、并发读清、跨周期及初始装载另行处理。轮询超时必须在阈值已到且年龄未达 P 时观察或锁存；无此前提需独立可靠时基或经目标验证的累计策略。

**实际 Host 验证。** GCC 14.2.0 (Debian 14.2.0-19)，Linux 临时目录，`cc -std=c11 -O2 -Wall -Wextra -Werror -fsanitize=undefined check.c -o check && ./check`。参考 oracle 逐 tick 模拟寄存器重装，不复用差值公式；穷举 LOAD=1..128 的所有 start/age，另测最大 LOAD、零边界与多周期不可辨识。源码（末尾换行，SHA-256 cbb3e9d008807aed6626a8e54960ba04266b12b3d4ac01584356a33d9da4e1dd）：

```c
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
static uint32_t elapsed(uint32_t start,uint32_t now,uint32_t load){assert(load>=1 && load<=UINT32_C(0xffffff) && start<=load && now<=load);return start>=now?start-now:start+(load+1u)-now;}
static uint32_t tick(uint32_t val,uint32_t load){return val==0?load:val-1u;}
int main(void){unsigned long cases=0;for(uint32_t load=1;load<=128;load++){for(uint32_t start=0;start<=load;start++){uint32_t now=start;for(uint32_t age=0;age<=load;age++){assert(elapsed(start,now,load)==age);now=tick(now,load);cases++;}assert(now==start);}}assert(elapsed(2,98,99)==4);assert(((2u-98u)&UINT32_C(0xffffff))!=4);assert(elapsed(2,UINT32_C(0xfffffe),UINT32_C(0xffffff))==4);assert(elapsed(0,99,99)==1);assert(elapsed(99,0,99)==99);uint32_t v=2;unsigned flag=0;for(unsigned t=0;t<100;t++){if(v==1)flag=1;v=tick(v,99);}assert(v==2&&flag==1);for(unsigned t=0;t<100;t++){if(v==1)flag=1;v=tick(v,99);}assert(v==2&&flag==1);printf("cases=%lu elapsed(2,98,99)=%u wrong_mask=%u; same VAL and COUNTFLAG after 100 and 200 ticks\\n",cases,elapsed(2,98,99),(2u-98u)&UINT32_C(0xffffff));}
```

实测退出码0，无 UBSan 报错，原始标准输出：

```text
cases=723904 elapsed(2,98,99)=4 wrong_mask=16777120; same VAL and COUNTFLAG after 100 and 200 ticks
```

**成果和差距。** 已实际沿 Skill 的有效链接消费旧结论，再从厂商原件识别递减与非二次幂周期反例，形成新代码判断和可复核证据，回填既有 FIRMWARE 入口；不是目标 MCU/真实寄存器实测，也未运行 Windows Desktop 阅读器或独立模型 A/B。最新基线 CI [50799218478](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50799218478) 检查时 runtime 构建、全测、真实桌面工作流、审计及打包步骤成功但作业整体仍进行中；未预支结论。原八维保留22/32（严格21），未改正式记录、授权或发布，不以穷举数量增加评分。

## 8. Bipolar ADC serial consumer

2026-12-21｜W06/W08 专业知识复用研究。基线 [d4b9ddb4](https://github.com/ch3758134-prog/Project-AI-Sys/commit/d4b9ddb4711477393b0c859fb05226f242f7d79d)；本轮重新读取 AGENTS、STATUS、INDEX、W01–W12 实施合同、104 条管理记录、嵌入式 Skill 及 FIRMWARE、本文 §6–7。此前计数回绕研究强调位宽、编码和实际语义；这里将该方法用于另一类真实硬件的串行采样。只使用公开资料，不读取客户私有工程或更改其他项目。

**原件。** ADI 官方 [LTC1854/LTC1855/LTC1856 数据手册（产品页日期 2014-12-09）](https://www.analog.com/media/en/technical-documentation/data-sheets/185456fa.pdf)，文件标识 185456fa，24 页。本轮实际查看 PDF 印刷页 15–19 的页面图像及正文；p15 双极性传递曲线和校准，p16–17 串行输出格式和时序，p18–19 通道配置与转换归属。p2–3 的规格文本区分 MUX 输入 ±10 V 与直接 ADC 输入 ±2.048 V；本例仅适用于标准 MUX 路径、标称基准及理想传递。原 PDF URL 与页码可回查，本轮没有下载字节归档或验证其哈希。

**任务与推导。** LTC1854 是 12 位双极性 ADC，不是因为 SPI 读了 16 位就变成 16 位。按手册的 16 时钟传输模式，12 位补码在高位，末四位为零。假设接收端已按 SDO 顺序构造正确的 uint16_t word（不假定 DMA 内存字节序），先取 u=word>>4，再按 u>=2048 时减 4096 转为有符号码 k。k 范围 -2048..2047；标准 MUX 的标称 ±10 V 理想步长为 20/4096 V，电压码中心 V=k*20/4096。0x8000→-2048→-10 V；0xFFF0→-1→约 -4.883 mV；0x0010→1→约 +4.883 mV；0x7FF0→2047→9.9951171875 V。误把 0xFFF0 高12位当无符号时会得到约 +19.995 V。若已经由驱动完成右对齐/符号扩展或 CAN 再量化，则不能重复移位或直接套这个系数。理想量化步长不是实测精度；基准、前端增益、偏移、噪声、饱和与传感器标定另验。若 V=g*k+h 且 P=A*V+B，则合并得到 P=(A*g)*k+(A*h+B)，与其他独立采集通道的实际编码不可混用。

**采样归属反例。** p18 时序表明同一次串行交换发送下一次转换配置，同时读出上一次转换结果。已完成通道0的转换时，发送通道1配置的交换返回通道0，不能标成通道1。下一交换才返回完成的通道1转换。首个未确认有效的结果应舍弃或标无效；睡眠/唤醒、BUSY、CONVST、RD、采集时序和故障恢复应按目标驱动及手册验证。这里是根据原件的时序推导，不是已执行的 SPI 或采样板实验。

**实际 Host 实验。** Linux 临时目录，GCC 14.2.0 (Debian 14.2.0-19)。运行 `cc -std=c11 -O2 -Wall -Wextra -Werror -fsanitize=undefined check.c -o check && ./check`。以下源码（末尾换行；SHA-256 c187a0583ccd8932521baef942dd60fc25435828afc69e493227e9aa7a2617a6）：
 
```c
#include <stdint.h>
#include <assert.h>
#include <stdio.h>
static int32_t decode(uint16_t word){uint32_t u=(uint32_t)word>>4;return u>=2048u?(int32_t)u-4096:(int32_t)u;}
int main(void){unsigned n=0; for(int32_t k=-2048;k<=2047;k++){uint16_t w=(uint16_t)((uint32_t)(k<0?k+4096:k)*16u);assert(decode(w)==k);assert((w&15u)==0);n++;}assert(decode(0x8000)==-2048);assert(decode(0xfff0)==-1);assert(decode(0x7ff0)==2047);assert(decode(0x0010)==1);assert(decode(0x0000)==0);printf("codes=%u; FFF0=%ld; 8000=%ld; 7FF0=%ld; 0010=%ld\n",n,(long)decode(0xfff0),(long)decode(0x8000),(long)decode(0x7ff0),(long)decode(0x0010));printf("LSB=%.9f V; +FS code center=%.9f V; unsigned FFF0 wrong=%.9f V\n",20.0/4096.0,2047.0*20.0/4096.0,4095.0*20.0/4096.0);}
```

原始 stdout，退出码 0、无 UBSan 报错：

```text
codes=4096; FFF0=-1; 8000=-2048; 7FF0=2047; 0010=1
LSB=0.004882812 V; +FS code center=9.995117188 V; unsigned FFF0 wrong=19.995117188 V
```

所有 4096 个合法码由有符号整数的编码映射构造，再与解码比较；这验证位运算与符号算术，不证明真实 ADC 传递精度、通道时序或采集卡映射。示例 decode 的前置条件是已按约定取得合法的 16 位传输字，未提供通用坏帧检测。可进一步用非零填充位作为该模式下的异常线索，而不能仅凭零填充证明数据有效。

**接续与证据边界。** 已实际由 INDEX → Skill → FIRMWARE → 固定知识及公开 PDF 形成新结论；回填同一 FIRMWARE 入口供未来消费者查阅。不需要新增管理台账。当前 main 的 CI [50809824307](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50809824307) 查询时 runtime 仍在运行；另回读 [50799218478 runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50799218478/job/156768877116) 显示429/429、0失败/跳过，依赖审计退出码0，不等于本轮验证。STATUS 内本地隔离 Windows 运行由另一执行者记录，本轮未接触其本机或用户原 profile。此次是同一任务系列重新取证并新做 Host 实验，不是独立模型盲测或独立真实身份；未实测 Desktop 原件读取、目标 MCU、实车或跨任务时间成本。原八维历史22/32（严格21）不提分，不变更正式管理事件、授权、发布或其他项目的固定引用。

## 9. Intel HEX address consumer

2026-12-21｜W06/W08 专业原件消费。本次固定 [main be390794](https://github.com/ch3758134-prog/Project-AI-Sys/commit/be390794b10bcdec5a613ade913db2939f5b51e6)，重新读取 AGENTS、STATUS、INDEX、W01–W12 实施合同、104 条正式管理记录、embedded-engineering SKILL → FIRMWARE §5，以及本文 §6–8。已知计数器回绕规则不能迁移为烧录地址回绕许可；已有 §5 仅概述地址扩展和范围。本轮选用真实公开文件格式规范与已安装的通用转换器检验该风险，不读取客户资料、不操作硬件或其他项目。

**原件与推导。** [Intel Hexadecimal Object File Format Specification, Revision A, 1988-01-06](https://www.mikrocontroller.net/attachment/17545/intelhex.pdf)，Intel 原文的公开第三方镜像（11 页）；实际阅读正文及第6、7、9页图像。交叉核对 [TASKING Arm Documentation v8.0r1, Intel Hex Record Format](https://www.tasking.com/documentation/arm/reference/objfmt_hex.html)（2025版权标识）；该工具链文档的输出以线性记录为主，02/03 标为不使用，不能推定其它工具链同样。原 PDF 未归档或校验字节哈希。04 类型给出高16位，数据字节地址为 (upper*65536+offset+i) mod 2^32；02 类型给出段地址，数据字节地址为 upper*16+((offset+i) mod 65536)。05 是执行入口元数据，不是数据记录，也不证明目标跳转有效。各行长度和8位记录校验和合法并不约束实际写入区域，也不提供真实性。

**实验任务。** 使用 3 个仅含两字节无业务含义数据的合法校验和文件，比较规范逐字节地址与真实 GNU objcopy 2.44 的 Intel HEX → Motorola S-record 输出。另测普通连续 APP 分区的一种保守导入约束：拒绝格式允许但目标不应接受的段内/4GiB 回绕；允许未超出32位空间的正常64KiB线性跨界，然后独立核对整个半开区间。不是规定所有 HEX 阅读器都必须采用此产品策略；如目标允许非连续映射，应有已批准的明确映射和专门验证。不得因为工具成功返回而省略目标验证。

**实际 Host 复现。** Linux 临时目录，Python 3.13.5、GNU Binutils for Debian 2.44；执行 `python check.py`（源码末尾换行，SHA-256 44fcdaf6dcd4bc3c8743e4bf9be1053af8bdb6cfdc1d12114756172af945607c）。无 Flash 或实际 ECU 操作。

```python
from pathlib import Path
from subprocess import run
cases = [
 ('linear',':020000040001F9', [0x1ffff,0x20000], 'S20601FFFF1234B4',True),
 ('segment',':020000021234B6',[0x2233f,0x12340], 'S20602233F12344F',False),
 ('wrap',':02000004FFFFFC',[0xffffffff,0], 'S307FFFFFFFF1234B6',False),
]
for name,ext,expected,srec,accept in cases:
    lines=[ext,':02FFFF001234BA',':00000001FF']
    records=[bytes.fromhex(x[1:]) for x in lines]
    assert all(len(r)==r[0]+5 and sum(r)%256==0 for r in records)
    r,d,_=records
    upper=int.from_bytes(r[4:6],'big'); offset=int.from_bytes(d[1:3],'big'); n=d[0]
    if r[3]==4:
        base=upper<<16
        addresses=[(base+offset+i)%2**32 for i in range(n)]
        allowed=base+offset+n<=2**32
    else:
        assert r[3]==2
        base=upper<<4
        addresses=[base+(offset+i)%2**16 for i in range(n)]
        allowed=offset+n<=2**16
    assert addresses==expected and allowed==accept
    Path(name+'.hex').write_text('\n'.join(lines)+'\n')
    run(['objcopy','-I','ihex','-O','srec',name+'.hex',name+'.srec'],check=True)
    assert srec in Path(name+'.srec').read_text().splitlines()
    print(name, ','.join(f'{a:08X}' for a in addresses), 'no-wrap-policy='+str(allowed), srec)
# Ordinary half-open APP range: validate complete span, not first byte.
def inside(start,n,lo,hi):
    return n>0 and lo<=start<hi and n<=hi-start
assert inside(0x1ffff,2,0x10000,0x20001)
assert not inside(0x1ffff,2,0x10000,0x20000)
assert not inside(0xffffffff,2,0xffff0000,2**32)
assert inside(0xffffffff,1,0xffff0000,2**32)
print('range boundaries: 4/4')
```

原始输出，退出码 0：

```text
linear 0001FFFF,00020000 no-wrap-policy=True S20601FFFF1234B4
segment 0002233F,00012340 no-wrap-policy=False S20602233F12344F
wrap FFFFFFFF,00000000 no-wrap-policy=False S307FFFFFFFF1234B6
range boundaries: 4/4
```

**反例判断。** 普通线性跨界输出连续两字节，符合规范。段内回绕时规范第二字节应在 0x12340，但 objcopy 输出一条从 0x2233F 开始的连续数据记录，第二字节按连续解释在 0x22340；4GiB 回绕亦输出一条从 0xFFFFFFFF 开始的连续记录，不显式表达地址0的第二字节。两者转换均成功退出。观察仅限该工具版本和样本，不断言所有下游 S-record 阅读器行为，也不是目标实测。另实际转换含 `:0400000500000001F6` 的样本，随后 `:020010001234A8` 的数据仍以 04 设定的 0x10000 为基址，输出 S2060100101234A2 与终止入口 S804000001FA；05 不改变数据基址。复用时必须先确认项目允许的文件变体、是否接受重复相同字节、冲突覆盖、缺口及擦除区域；检查整个解码后的地址集合及实际 Flash 扇区再决定能否进入设备操作。本实验只验证选定边界，不是完整解析器（未测试坏字符、EOF 后数据、混合变体、重叠等），不直接移植到客户工程。

**接续证据与限制。** 本轮确实沿 Git 固定版本回读专业入口，依据公开规范得出新反例并执行真实第三方工具；更新 FIRMWARE §5.1 和本文以便复用。没有另一模型盲测或本轮 Windows Desktop 阅读操作。已独立回读 [CI 50809824307 runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50809824307/job/156804915279)，430/430、0失败/跳过及真实远端固定原件工作流；[50816381664](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50816381664) 为知识检查成功、runtime 跳过；本轮基线 [50820699617](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50820699617) 查时 runtime 构建、全测、桌面 Git 流程、依赖审计步骤成功，整体尚运行。另一个执行者的 STATUS 记录 23/32（严格22）及本机隔离运行，本轮不冒认为自己的独立证据，也不因本专业实验数量提分。原用户环境、另一模型独立研发、真实身份往返及成本质量对照仍缺；正式管理、授权、发布和其他项目不变。


## 10. Sparse image digest consumer

2026-12-21｜W06/W08 专业原件复用；固定 main [0bfcb107](https://github.com/ch3758134-prog/Project-AI-Sys/commit/0bfcb1079bd4bf0fa0aabce5808fc0ce0b30b945)。独立回读 AGENTS、STATUS、INDEX、W01–W12 实施合同、C4 当前约束、104 条管理记录（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、embedded-engineering SKILL → FIRMWARE §5.1 → 本文 §9。上轮地址回绕研究仍未解决不同表示之间哈希的对象身份。本轮采用公开规范和真实转换工具，验证稀疏固件的基址、填充与摘要合同；不使用客户工程、密钥或设备。

**原件。** 实际回读 [GNU Binutils 2.44 objcopy](https://sourceware.org/binutils/docs-2.44/binutils/objcopy.html) 的 binary、gap-fill、pad-to 说明，分别确认最低复制段 LMA 作为 BIN 起点、段间填充、末段扩展。[RFC 9124（2022-01，Informational）§3.10](https://www.rfc-editor.org/rfc/rfc9124.html#section-3.10)、[§3.13](https://www.rfc-editor.org/rfc/rfc9124.html#section-3.13)、[§4.3.6](https://www.rfc-editor.org/rfc/rfc9124.html#section-4.3.6)、[§4.3.15](https://www.rfc-editor.org/rfc/rfc9124.html#section-4.3.15) 分别提供存储位置、摘要、位置认证、固定区域完整覆盖的设计参考。固定版本 HTML 原件实际阅读，未归档外部字节或哈希；不将 IoT 的信息模型冒充汽车客户合同。

**对象与实际问题。** 生成两个合法 Intel HEX，数据分别位于 0x10010/0x10014 与 0x20010/0x20014（每个首段两字节、尾段一字节，间隔两个字节）。两者均以最低数据地址为起点导出，默认 BIN 完全相同，不是 SHA-256 碰撞，而是输入相同且已丢地址。对第一个样本改变段间填充值或填充末尾会改变摘要；pad-to 只扩展末段，不补齐分区基址 0x10000 到首段 0x10010 的16字节。另模拟 24 字节固定分区，短摘要不覆盖未写尾部的陈旧字节；全区摘要可检测该差异。这里只用假定擦除值 FF 的字节模型，不假定目标设备擦除语义，也不是实际验签绕过。

**Host 实际实验。** Linux 临时目录、GNU objcopy (GNU Binutils for Debian) 2.44、Python 3.13.5。运行 python check.py，源码末尾换行，SHA-256 1207a87ff7d686b94a78d781f54a45047400dfda47b0e26dec497f76549958a6：

~~~python
from pathlib import Path
from subprocess import run
from hashlib import sha256

def rec(addr,typ,data):
    b=bytes([len(data)])+addr.to_bytes(2,'big')+bytes([typ])+data
    return ':'+(b+bytes([-sum(b)%256])).hex().upper()

def make(name,upper,blocks):
    lines=[rec(0,4,upper.to_bytes(2,'big'))]
    lines += [rec(addr,0,data) for addr,data in blocks]
    lines += [rec(0,1,b'')]
    Path(name+'.hex').write_text('\n'.join(lines)+'\n')

def convert(name,mode,*opts):
    out=Path(name+'-'+mode+'.bin')
    run(['objcopy','-I','ihex','-O','binary',*opts,name+'.hex',str(out)],check=True)
    return out.read_bytes()

blocks=[(0x10,b'\x12\x34'),(0x14,b'\x56')]
make('a',1,blocks); make('b',2,blocks)
a=convert('a','zero'); b=convert('b','zero')
ff=convert('a','ff','--gap-fill','0xff')
padded=convert('a','pad','--gap-fill','0xff','--pad-to','0x10018')
assert a==b==bytes.fromhex('1234000056')
assert ff==bytes.fromhex('1234ffff56')
assert padded==bytes.fromhex('1234ffff56ffffff')
for name,data in [('a',a),('b',b),('ff',ff),('pad',padded)]:
    print(name,len(data),data.hex(),sha256(data).hexdigest())
# A 24-byte modeled partition with leading erased space; bytes beyond
# the short payload may contain stale data if not actually erased.
full=b'\xff'*16+padded
stale=full[:-1]+b'\x00'
assert len(full)==24 and full[16:21]==ff
assert sha256(full[16:21]).digest()==sha256(stale[16:21]).digest()
assert sha256(full).digest()!=sha256(stale).digest()
print('full',len(full),sha256(full).hexdigest())
print('stale',len(stale),sha256(stale).hexdigest())
~~~

实际 stdout，退出码0：

~~~text
a 5 1234000056 35c3858ba78e163553695a05a05047381b15d76994385f08dd536f3eb27a7bd4
b 5 1234000056 35c3858ba78e163553695a05a05047381b15d76994385f08dd536f3eb27a7bd4
ff 5 1234ffff56 82eeca0caaed9fa78bded2f2f8d58fe9fc49337ff7c672bb4d48fb99d43c6e08
pad 8 1234ffff56ffffff eaab34cfafd55c13eba558dc60bffaf530c60183d7df5c0ad4541343c5435a55
full 24 779ab19edbd68e3ed8f5fa6747fa2658931f350a6accf47f0bd02bb08948a919
stale 24 98fd2925289b02655a9c25d3dc70cfe814c29e9d6e823e4c22e9c839061d25bb
~~~

**接续合同。** 签名对象必须明确地址映射、长度、空洞、尾部、排序及最终验证字节流；固定地址由受信配置约束或由认证元数据绑定，签名仅证明约定输入的真实性，并不自动证明最终安装位置正确。将签名工具输出、传输字节、Boot 实际 SHA 输入和必要的 Flash 读回逐项对照。流式哈希若只见传输字节，不自动覆盖跳过、擦除失败或额外区域；实际产品必须先核对既有要求与许可，不擅自改变任何签名范围、验签时机或擦除操作。建议未来消费者重跑上述样本并明确拒绝或处理各类映射差异，再用真实产品的已批准测试向量验证，不把本例的假定分区写入实际 ECU。

**系统证据及局限。** 独立回读 [基线 Windows CI 50832293949 原始 runtime 日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50832293949/job/156882527964)，432/432、0失败/跳过，完整构建、真实 Desktop Git 流程、审计、归档检查成功；[前序知识 CI 50822264912](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50822264912) 成功、runtime skipped。基线另一执行者的 W06/W08 多原件反证检索修复与本次专业成果互补，未运行本轮 Desktop 阅读/引用操作，也未进行另一模型盲测、目标板验证或真实多主体身份往返。此为同一任务系列重新取证并完成真实工具实验，非完全盲测。原八维沿用仓库23/32（严格22）且本轮不新增评分。正式管理、权限、发布及其他项目不变。

## 11. ELF load and run address consumer

2026-12-21｜W06/W08 专业成果接续。固定 main [5e31fd82](https://github.com/ch3758134-prog/Project-AI-Sys/commit/5e31fd826063aeafd6f28c11763beaae0192a8c0)，重新回读 AGENTS、STATUS、INDEX、W01–W12 实施合同、C4、正式管理记录（104条，blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、embedded-engineering SKILL、FIRMWARE §5.2 与本文 §10。上轮的 BIN 基址与摘要约束不能单独回答 ELF 内 RAM 初始化数据为何属于 Flash 镜像、BSS 为什么不属于同类加载内容。本轮不接触真实产品源码、密钥或硬件；以真实 GNU 工具生成可检验的独立专业反例。

**原件。** 独立回读 [GNU ld 2.44 §3.6.8.2 Output Section LMA](https://sourceware.org/binutils/docs-2.44/ld/Output-Section-LMA.html) 关于 AT/AT>、ROM 到 RAM 初始化复制与 BSS 清零的说明；[GNU objcopy 2.44](https://sourceware.org/binutils/docs-2.44/binutils/objcopy.html) 关于 binary、最低复制段加载地址及 only-section；另读 [ELF gABI Program Loading §7.1–7.2](https://gabi.xinuos.com/elf/08-pheader.html) 对 PT_LOAD、p_filesz、p_memsz 和 p_paddr 的定义（gABI 网页非固定版本）。外部 HTML 实际读取，未归档原始字节或哈希。区分 GNU 链接器的特定 LMA 约定与 ELF 通用物理地址字段；不假定任意 ELF 都可按 p_paddr 烧录。

**Host 实验。** Linux x86-64，GNU Binutils for Debian 2.44（ld、objcopy），Python 3.13.5。在空临时目录创建下列两个文件（LF，均含末尾换行；汇编内容仅为数据测试载体，不运行此 ELF）。

sample.s（151 bytes，SHA-256 b8c405c86725e00c2b6e67539723183113d5459557684e7555f5873f0ea5c604）：

~~~asm
.section .text,"ax",@progbits
.global _start
_start:
.byte 0x12,0x34
.section .data,"aw",@progbits
.byte 0x56,0x78
.section .bss,"aw",@nobits
.space 8
~~~

layout.ld（139 bytes，SHA-256 6914f0ecd162743d8fad463b3dfe1d6e87e828bf58f865ccda12d92fa5d94d6e）：

~~~ld
ENTRY(_start)
SECTIONS {
  .text 0x10000 : { *(.text) }
  .data 0x20000 : AT(0x10010) { *(.data) }
  .bss 0x20002 (NOLOAD) : { *(.bss) }
}
~~~

实际成功的命令：

~~~sh
as -o sample.o sample.s
ld -T layout.ld -Map=sample.map -o sample.elf sample.o
objdump -h sample.elf
readelf -lW sample.elf
objcopy -O ihex sample.elf sample.hex
objcopy -O binary --gap-fill 0xff sample.elf sample.bin
objcopy -O binary -j .text sample.elf text.bin
objcopy -O binary --gap-fill 0xff -j .text -j .data sample.elf selected.bin
~~~

实际 objdump/readelf 输出的关键字段（地址为十六进制）：

| 节 | Size | VMA | LMA | flags |
|---|---:|---:|---:|---|
| .text | 2 | 10000 | 10000 | CONTENTS, ALLOC, LOAD, READONLY, CODE |
| .data | 2 | 20000 | 10010 | CONTENTS, ALLOC, LOAD, DATA |
| .bss | 8 | 20002 | 10012 | ALLOC |

第二个 PT_LOAD：VirtAddr=0x20000、PhysAddr=0x10010、FileSiz=2、MemSiz=0xA、包含 .data 与 .bss。第一个 PT_LOAD 的 FileSiz 与 MemSiz 均为2。实际生成 HEX：

~~~text
:020000021000EC
:020000001234B8
:02001000567820
:0400000310000000E9
:00000001FF
~~~

实际运行下列断言（逐条 HEX 记录检查校验和及长度，再恢复样本地址；不是通用 HEX 解析器）：

~~~python
from pathlib import Path
from hashlib import sha256
full=Path('sample.bin').read_bytes()
text=Path('text.bin').read_bytes()
selected=Path('selected.bin').read_bytes()
assert full==selected==bytes.fromhex('1234')+b'\xff'*14+bytes.fromhex('5678')
assert text==bytes.fromhex('1234')
m={};base=0
for line in Path('sample.hex').read_text().splitlines():
    b=bytes.fromhex(line[1:]);assert sum(b)%256==0 and len(b)==b[0]+5
    a=int.from_bytes(b[1:3],'big');t=b[3];p=b[4:-1]
    if t==2:base=int.from_bytes(p,'big')<<4
    elif t==4:base=int.from_bytes(p,'big')<<16
    elif t==0:
        for i,v in enumerate(p):m[base+a+i]=v
assert m=={0x10000:0x12,0x10001:0x34,0x10010:0x56,0x10011:0x78}
for n in ['sample.s','layout.ld','sample.bin','text.bin','selected.bin']:
    b=Path(n).read_bytes();print(n,len(b),sha256(b).hexdigest(),b.hex() if n.endswith('.bin') else '')
print('HEX',m)
~~~

实际 stdout 的二进制及地址检查，退出码0：

~~~text
sample.bin 18 b26121c819fde80d05cb7897adc99f1c4523a46fc2bb72042b0c39d81ebcf5d3 1234ffffffffffffffffffffffffffff5678
text.bin 2 3a103a4e5729ad68c02a678ae39accfbc0ae208096437401b7ceab63cca0622f 1234
selected.bin 18 b26121c819fde80d05cb7897adc99f1c4523a46fc2bb72042b0c39d81ebcf5d3 1234ffffffffffffffffffffffffffff5678
HEX {65536: 18, 65537: 52, 65552: 86, 65553: 120}
~~~

首轮工具实验已生成 ELF/HEX/BIN，但展示命令 xxd 不存在，shell 返回127；第二轮在新临时目录使用 Python 展示、校验及断言，全部实际成功。未将首轮失败冒充成功。

**结论与反例。** 按 .data 的 VMA 0x20000 判断会把实际 Flash 加载数据错认为 RAM 区域数据；实际 HEX 将其写到 LMA 0x10010。第二 PT_LOAD 的内存长度为10字节，实际文件内容只有2字节，BSS 的8字节并未进入烧录 HEX/BIN。仅选 .text 的转换也成功退出，但漏掉两个初始化数据字节；其短 BIN 摘要不能作为完整加载镜像摘要。实际产品必须核对 MAP、ELF、最终 HEX 的地址集合、签名选段与启动复制/清零路径；目标分区、工具的 p_paddr/LMA 解释、NOLOAD 的其他用法及实际目标 ABI 均不得由此 Host 样例推定。未验证真实 MCU 启动或任何产品的签名实现。

**系统接续与限制。** 本轮通过固定 Git 原件从 Skill 定位 §10，再把此前地址化摘要知识用于新 ELF 工具实验，并更新 FIRMWARE §5.3 指向本原件；不是另一个模型的独立盲测，也未执行 Desktop UI 搜索、引用或用户真实环境。独立回读 [本轮基线 Windows runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50844348719/job/156924698190)，433/433，0失败、0跳过，构建、实际 Desktop Git 工作流、审计及归档各步骤成功；[50833996636](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50833996636) 仅知识检查成功，runtime skipped。当前仓库自评23/32（严格22）；本轮不增加评分、不将同系列专业验证或他人的本机操作计为另一模型、用户或真实身份的实测。原用户资料、独立模型跨任务成本质量对照、实际多身份协作及本轮 Desktop 消费者验证仍缺。正式管理、授权、发布和其他项目不变。

## 12. CRC streaming consumer

2026-12-21｜W06/W08 专业知识复用。固定 main [93131044](https://github.com/ch3758134-prog/Project-AI-Sys/commit/93131044d4621c384ee0478177e382a7eba0ff42)，读取 AGENTS、STATUS、INDEX、W01–W12 实施合同、C4 当前约束、正式管理记录（104 条，blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、embedded-engineering SKILL、FIRMWARE 与本文 §10–11。此前已区分烧录镜像字节流与摘要对象，本次解决分块 CRC 的状态表示及接口语义；不访问产品私有资料、密钥或设备。

**公开原件与判断。** [AUTOSAR CP R23-11 Specification of CRC Routines，文档16，2023-11-23](https://www.autosar.org/fileadmin/standards/R23-11/CP/AUTOSAR_CP_SWS_CRCLibrary.pdf#page=29)，§8.3 SWS_Crc_00014/00041、Example 8.3（印刷页31）、§8.3.3.1（页36），正文及页29、31、36图像均实际读取。首次计算与继续计算的区别在于恢复内部状态，调用方传前次公开返回值而非再次反射/异或。规范样例 01..08 一次计算及两次计算结果相同。[RFC 1952 §2.1、§8](https://www.rfc-editor.org/rfc/rfc1952.html) 提供另一公开接口和 gzip 字节序参考；[CRC RevEng catalogue](https://reveng.sourceforge.io/crc-catalogue/all.htm#crc.cat.crc-32-mpeg-2) 用于交叉核对 MPEG-2 参数（非原始正式 MPEG 标准）。公开规范固定版本链接可复查，未保存其原始字节与哈希；不复制受限规范正文，不宣称合规。

**真实 Host 实验。** Linux 隔离临时目录，Python 3.13.5、zlib 1.3.1；手写逐位运算与独立库比较。下列 check.py 使用 LF、末尾换行，SHA-256 2aff43ff5735f99081400cde6c8824e079aa1cb9397ea3663dd60c89d3d35be5；实际运行 python check.py，退出码0。

~~~python
import zlib, gzip, sys
M=0xffffffff

def raw(data, state, reflected):
    for b in data:
        state ^= b if reflected else b << 24
        for _ in range(8):
            if reflected:
                state = (state >> 1) ^ (0xedb88320 if state & 1 else 0)
            else:
                state = ((state << 1) & M) ^ (0x04c11db7 if state & 0x80000000 else 0)
    return state

def public(data, previous=0, first=False):
    return raw(data, M if first else previous ^ M, True) ^ M

v=bytes(range(1,9)); a,b=v[:4],v[4:]
p=public(a,first=True)
assert p==0xb63cfbcd and public(b,p)==0x3fca88c5==zlib.crc32(v)
wrong=raw(b,p,True)^M
reset=public(b,p,first=True)
assert wrong!=zlib.crc32(v) and reset!=zlib.crc32(v)
print(f'prefix={p:08X} raw={p^M:08X} final={public(b,p):08X} wrong_raw={wrong:08X} reset={reset:08X}')
check=b'123456789'
assert public(check,first=True)==0xcbf43926 and raw(check,M,False)==0x0376e6e7
print(f'check ISO={public(check,first=True):08X} MPEG2={raw(check,M,False):08X}')
n=0
for data in (v,check,bytes(range(256)),b'\x00\xff\x80\x01'):
    for i in range(1,len(data)):
        assert public(data[i:],public(data[:i],first=True))==zlib.crc32(data)
        n+=1
print('nonempty split comparisons',n)
trailer=gzip.compress(v,mtime=0)[-8:]
assert trailer==bytes.fromhex('c588ca3f08000000')
print('gzip trailer',trailer.hex())
print('Python',sys.version.split()[0],'zlib',zlib.ZLIB_RUNTIME_VERSION)
~~~

实际 stdout：

~~~text
prefix=B63CFBCD raw=49C30432 final=3FCA88C5 wrong_raw=E171A826 reset=538D4D69
check ISO=CBF43926 MPEG2=0376E6E7
nonempty split comparisons 273
gzip trailer c588ca3f08000000
Python 3.13.5 zlib 1.3.1
~~~

**反例与接续。** 公开返回值 B63CFBCD 不能直接作为本例右移实现的内部寄存器初值；需恢复为 49C30432，若使用左移反射输入实现则对应位反转后的 4C20C392。错误地继续 raw 或每块重新初始化均产生与规范样例不同的值。两种 CRC 共用生成多项式但反射与最终异或不同；gzip 实际输出的 CRC 字段字节序也独立于算法反射。未来工程消费者先核对协议参数、字节覆盖、API 的首次/继续语义、实际硬件输入宽度及字节顺序，再以同一原始字节流逐块与独立参考、目标实现比较。不建议把本例代码直接移植到产品；它只实现两种特定模式，不是完整 CRC 库、AUTOSAR 实现或目标硬件证明。

**系统验证与限制。** 独立回读 [Windows CI 50856290411 runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50856290411/job/156966307930)，确切 93131044，435/435、0失败/跳过；完整构建、真实 Desktop Git 工作流、审计和归档检查步骤成功；[前序知识 CI 50846096606](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50846096606) 知识检查成功、runtime skipped。本轮独立读取固定 Skill 与公开原件、运行真实独立库比较；未执行 Desktop 专业引用操作、另一模型盲测、真实用户 profile、多身份协作或目标 MCU CRC 外设验证。另一执行者隔离 UI 证据不计作本轮实测。原八维沿用仓库23/32（严格22），不按用例数量提高评分，不改变正式管理、授权、发布或其他项目。

**2026-12-21 固定原件消费者复跑及实际入口缺口（W02/W06/W07）。** 本轮从 [409ebc04 固定原件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/409ebc04f8a45c50af834afaa7db523f460fca3a/project/research/embedded-capability-review.md) 与同版本 FIRMWARE §5.4 恢复任务，独立阅读 [AUTOSAR R23-11 页29](https://www.autosar.org/fileadmin/standards/R23-11/CP/AUTOSAR_CP_SWS_CRCLibrary.pdf#page=29) 与[页31](https://www.autosar.org/fileadmin/standards/R23-11/CP/AUTOSAR_CP_SWS_CRCLibrary.pdf#page=31) 的正文及页图，再按上述 LF 源码重建 check.py。实际 SHA-256 为 2aff43ff5735f99081400cde6c8824e079aa1cb9397ea3663dd60c89d3d35be5，与原件完全相同；Linux/Python 3.13.5/zlib 1.3.1 实际退出0，全部五行输出与原件一致（含273组分块、wrong_raw=E171A826、reset=538D4D69 反例）。不是另一模型、不同工具链或目标MCU实测。外部规范未归档原始字节。初次附带 grep 的匹配命令返回1，随后单独复跑 Python 明确退出0；不混淆二者。实际回读 [旧投影固定研究](https://github.com/ch3758134-prog/Project-AI-Sys/blob/65ecae32c5087b0fe0381090ce8cb10983431c40/project/research/embedded-capability-review.md) 止于§6，而现行研究到§12，原 knowledge 领域首两项均为CI，结构没有该专业方法及研究路径。实际 project-picture.ts 的 pictureContext 精简版仅展开每领域及主要产出的首两项，因此原精简接续未直接提供这两份最新专业原件；并不意味着通过INDEX或全量浏览无法找到。保留旧ID及历史原件，将已经共享的409ebc04原件列为知识领域优先依据并关联真实专业产出，在既有结构加入入口。实际数据检查核对新旧顺序、两固定路径及真实章节；现有 workspace.test.ts 对所有首两项真实引用进入 general context 及共享Git可达性有回归，修订投影后的完整消费者运行仍待CI；本轮不冒称真实Desktop操作。基线 [409ebc04 Windows runtime原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50913120402/job/157162964413) 已独立回读：439/439，0失败/跳过，构建、实际Desktop Git流程、依赖审计及归档步骤成功，knowledge作业跳过；此为基线而非修订后候选。现行八维23/32（严22）不加分，104条正式管理、授权、发布及其他项目不变；原用户profile、真实授权主体、另一模型及跨任务时间成本对照仍缺。

## 13. ADC to CAN affine consumer

2026-12-22 UTC｜W06/W08。固定基线 [4db0b48](https://github.com/ch3758134-prog/Project-AI-Sys/commit/4db0b4827ad449f5f70bca86661eb0308140291f)。本轮从现行入口、W01–W12 合同及 §8 原件接续，不读取私有项目。重新查看 ADI [185456fa](https://www.analog.com/media/en/technical-documentation/data-sheets/185456fa.pdf) 印刷页15–18图像：标准 MUX 双极性补码、LTC1854 有效12位及末4位为零、转换与读出归属。另核对 [cantools Signal 位编号说明](https://cantools.readthedocs.io/en/stable/_modules/cantools/database/can/signal.html) 与 [FuelTech DBC 字段解释](https://manuals.fueltech.net/en/can-guide/05-dbc-files/)。未归档外部原件字节，未安装或实际运行 cantools。

**实际问题。** 如何从 ADC 码和传感器线性函数推到 CAN DBC，而不混淆 ADC 传输容器与应用发送整数？令 k 是已经正确解码的 ADC 码，P=f*k+b；若 CAN 发送整数 r=a*k+c，a≠0，且此映射不截断/溢出/饱和，则 P=(f/a)*r+(b-f*c/a)。若发送原补码位型却声明 unsigned，则 r=k（k≥0），r=k+4096（k<0），无法使用单一仿射映射覆盖完整双极性域（除非 f=0）。负值段与正值段在无符号码序中不连续。只测正值无法发现该错误。

**示例条件（非实际客户参数）。** 假定传感器0.5..4.5 V 对应0..6 bar，即 P=1.5*V-0.75，标准MUX标称V=k*20/4096。于是 f=0.00732421875 bar/count，b=-0.75 bar。示例CAN帧仅2字节（第0字节在前），五种替代定义不得同时重叠使用：

| CAN 发送表示 | Motorola 起始位/长度 | Intel 起始位/长度 | 符号 | Factor | Offset |
|---|---|---|---|---:|---:|
| 左对齐12位取字段 | 7/12 | 4/12 | signed | 0.00732421875 | -0.75 |
| 左对齐按整个16位读 | 7/16 | 0/16 | signed | 0.000457763671875 | -0.75 |
| 右对齐取12位字段 | 3/12 | 0/12 | signed | 0.00732421875 | -0.75 |
| 右对齐并符号扩展至16位 | 7/16 | 0/16 | signed | 0.00732421875 | -0.75 |
| 偏移二进制 k+2048 | 3/12 | 0/12 | unsigned | 0.00732421875 | -15.75 |

DBC 的 signed 以字段位宽确定补码，起始位语义取决于端序。这里模拟字节打包，不假定 SPI、CPU 内存和 CAN 字节序相同。超出示例传感器实际有效区间的计算值只是数学反例，不是有效物理压力。实际应用须核对发送代码/帧、标定、有效性和独立链路。

**实际 Host 实验。** Python 3.13.5，以标准库 struct 生成实际字节，再用独立逐位字段提取和 Fraction 精确有理数比较；全部4096个 ADC 码、5种字段表示、2种端序。以下 check.py（末尾 LF），SHA-256 0e7a42d3021342c4180c5006ac5d6e4c3313202a1a423b3074d44597dd7c8b68：

```python
from fractions import Fraction as Q
from struct import pack, unpack

# Illustrative 0.5..4.5 V -> 0..6 bar, not a product calibration.
g = Q(3, 2) * Q(20, 4096)
b = Q(-3, 4)

def raw(data, start, n, little, signed):
    bits = []
    for _ in range(n):
        bits.append((data[start // 8] >> (start % 8)) & 1)
        start = start + 1 if little else (start + 15 if start % 8 == 0 else start - 1)
    u = sum(bit << i for i, bit in enumerate(bits if little else bits[::-1]))
    return u - (1 << n) if signed and u & (1 << (n-1)) else u

cases = 0
for k in range(-2048, 2048):
    for little, prefix in [(False, '>'), (True, '<')]:
        left = pack(prefix+'h', k*16)
        right = pack(prefix+'h', k)
        biased = pack(prefix+'H', k+2048)
        expect = g*k+b
        assert unpack(prefix+'h', left)[0] == k*16
        for data, start, width, sign, f, o in [
            (left, 4 if little else 7, 12, True, g, b),
            (left, 0 if little else 7, 16, True, g/16, b),
            (right, 0 if little else 3, 12, True, g, b),
            (right, 0 if little else 7, 16, True, g, b),
            (biased, 0 if little else 3, 12, False, g, b-2048*g),
        ]:
            assert raw(data,start,width,little,sign)*f+o == expect
            cases += 1
# Unsigned interpretation of the same two's-complement field cannot be repaired by a single affine map.
for u in [0,1,2047,2048,4095]:
    k = u if u < 2048 else u-4096
    print(f'u={u:4} k={k:5} good={float(g*k+b):+.9f} wrong={float(g*u+b):+.9f}')
assert g*4095+b != -g+b
print(f'cases={cases}; factor={float(g):.14f}; left16={float(g/16):.15f}; biased_offset={float(b-2048*g)}')
```

实际 stdout（退出0）：

```text
u=   0 k=    0 good=-0.750000000 wrong=-0.750000000
u=   1 k=    1 good=-0.742675781 wrong=-0.742675781
u=2047 k= 2047 good=+14.242675781 wrong=+14.242675781
u=2048 k=-2048 good=-15.750000000 wrong=+14.250000000
u=4095 k=   -1 good=-0.757324219 wrong=+29.242675781
cases=40960; factor=0.00732421875000; left16=0.000457763671875; biased_offset=-15.75
```

**可执行接续。** 查实际发送端整数的生成表达式、量程及报文位图；用最少零码、负一码、最大正码、最小负码及实际传感器有效端点对照；若发送端已二次缩放或量化，则从其定义重算 DBC，不从 ADC 位宽倒推。现有专业原件 §8 给出 ADC 解析，新增此处补齐 CAN 表示变化；已回填 FIRMWARE §2.2。尚未获得实际 DBC 工具、目标代码、硬件、Desktop 界面操作或其他模型独立盲测，不能声称实际项目已校准。另一执行者的本机结果不计入本轮实测。独立检查 [当前 runtime CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50933843616) 已完成成功、知识按范围跳过；[此前知识 CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50932068849/job/157226762075) 原日志124/124、49本仓库固定原件、28外部来源未读取；不得合并成同版本全验证。原八维23/32（严22）不提分，不改正式事件。

## 14. ADC 二次量化、有效域与 CAN 整数合同（2026-12-22 UTC）

<a id="14-adc-can-quantization-consumer"></a>

**独立接续问题。** 从 [固定 §13 原件](https://github.com/ch3758134-prog/Project-AI-Sys/blob/4e00e22c04ee825090ae8279e911b6b0f8f845c9/project/research/embedded-capability-review.md#13-adc-to-can-affine-consumer) 的示例 P=15k/2048-0.75 bar（k 为12位补码解析后的 ADC 码）出发，回答发送端不再转发 ADC 原码，而是把压力量化为 0.01 bar/码的 unsigned CAN 字段时，如何确定 DBC、误差和无效值。此为公开/假设工程示例，不使用客户资料。独立回读 [CERT C INT02](https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/recommendations/integers-int/int02-c/)、[INT31](https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/integers-int/int31-c/) 和 [INT30](https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/integers-int/int30-c/) 的整数提升、窄化和无符号模运算说明，以及 [cantools Signal](https://cantools.readthedocs.io/en/stable/_modules/cantools/database/can/signal.html) 的 start/length/signed/byte_order 定义。后者仅阅读文档，环境未安装 cantools，未声称用其实际解码。

**方法与实际合同。** 理想 centibar=(375k-38400)/512；先以有足够范围的有符号整数求分子 n，按未量化的实际有效域 0<=n<=600*512 判断。示例选择非负半入 nearest，即 (n+256)/512；超域使用 0xFFFF（仅示例保留码，实际协议须确认，不自行选择或饱和）。发送 big-endian unsigned16，帧从 byte0 开始则 DBC Start=7、Length=16、Factor=0.01、Offset=0；无效码必须由消费者单独解释，不展示为655.35 bar。相同公式换整数运算顺序会在跨零处改变结果：n/512 与 (375*k)/512-75 有102个码不相等；k=102 的理想值为负，却可截断为0，故不能在取整后才检查有效域。k=922 理想值大于6 bar，截断为600，亦不能据此判有效。k=0 未检查便转 uint16_t 得65461，错误物理解释654.61 bar。量化后多个 k 对应同一 r，不能再用 affine DBC 恢复丢失的 ADC 信息；理想压力与接收物理量的量化误差上界0.005 bar，仅限该 rounding 和域，不含 ADC/模拟/校准误差。

**独立实际实验。** 本轮 Linux x64 GCC 14.2.0、Python 3.13.5；实际 C 发送端输出字节十六进制，独立 Python Fraction 和 int.from_bytes 验证。初次编译条件表达式在 -Wconversion -Werror 下被整数提升警告拒绝，改为先置 UINT16_MAX，再在有效分支显式转换。未关闭任何警告。以下 quant.c / check.py 均末尾 LF，SHA-256 分别为 975cc37b77e71e43e1d9179ba16c3587d047dc7ba13783ff99ec50f4e341826e、3610c70882dd2a3a43fe6e91edbc5c361632b5f2711a5a3ca8d3ae212f8c90e4。

```c
#include <stdint.h>
#include <stdio.h>
#include <inttypes.h>

int main(void) {
    for (int32_t k = -2048; k <= 2047; ++k) {
        int32_t n = 375*k - 38400; /* ideal centibar = n/512 */
        int32_t trunc = n/512;
        int32_t reordered = (375*k)/512 - 75;
        uint16_t unchecked = (uint16_t)trunc;
        int valid = n >= 0 && n <= 600*512;
        uint16_t q = UINT16_MAX;
        if (valid) q = (uint16_t)((n+256)/512);
        unsigned hi = (unsigned)(q >> 8), lo = (unsigned)(q & 255u);
        printf("%" PRId32 ",%" PRId32 ",%" PRId32 ",%u,%d,%02x%02x\n",
               k,trunc,reordered,(unsigned)unchecked,valid,hi,lo);
    }
    return 0;
}
```

```python
from fractions import Fraction as Q
from pathlib import Path

valid_count = reordered_count = 0
errors = []
seen = {}
for line in Path('rows.csv').read_text().splitlines():
    ks,ts,rs,us,vs,hexbytes = line.split(',')
    k,t,r,u,v = map(int,(ks,ts,rs,us,vs))
    p = (Q(15,2048)*k-Q(3,4))*100
    assert t == int(p) and r == int(p+75)-75 and u == t % 65536
    reordered_count += (t != r)
    assert v == (0 <= p <= 600)
    raw = int.from_bytes(bytes.fromhex(hexbytes),'big')
    if v:
        valid_count += 1
        assert raw == (p+Q(1,2))//1
        errors.append(abs(Q(raw)-p))
        seen.setdefault(raw,[]).append(k)
    else:
        assert raw == 65535
    if k in (0,102,103,104,105,921,922):
        print(f'k={k:4} ideal_cbar={float(p):11.6f} trunc={t:5} reordered={r:5} unchecked={u:5} valid={v} frame={hexbytes}')
assert valid_count == 819 and len(seen) == 601
assert max(errors) <= Q(1,2)
print(f'valid={valid_count} invalid={4096-valid_count} distinct={len(seen)} reordered_diff={reordered_count} max_error_bar={float(max(errors)/100):.9f}')
print('first_collision=',next((raw,ks) for raw,ks in seen.items() if len(ks)>1))
```

```sh
gcc -std=c11 -O2 -Wall -Wextra -Wconversion -Werror -fsanitize=undefined quant.c -o quant
./quant > rows.csv
python check.py
```

实际输出（编译、运行及检查退出0；rows.csv SHA-256 22a7725ce3fe069037964822eca29149c1733e5c9ddecc9681ad923ca69a74de）：

```text
k=   0 ideal_cbar= -75.000000 trunc=  -75 reordered=  -75 unchecked=65461 valid=0 frame=ffff
k= 102 ideal_cbar=  -0.292969 trunc=    0 reordered=   -1 unchecked=    0 valid=0 frame=ffff
k= 103 ideal_cbar=   0.439453 trunc=    0 reordered=    0 unchecked=    0 valid=1 frame=0000
k= 104 ideal_cbar=   1.171875 trunc=    1 reordered=    1 unchecked=    1 valid=1 frame=0001
k= 105 ideal_cbar=   1.904297 trunc=    1 reordered=    1 unchecked=    1 valid=1 frame=0002
k= 921 ideal_cbar= 599.560547 trunc=  599 reordered=  599 unchecked=  599 valid=1 frame=0258
k= 922 ideal_cbar= 600.292969 trunc=  600 reordered=  600 unchecked=  600 valid=0 frame=ffff
valid=819 invalid=3277 distinct=601 reordered_diff=102 max_error_bar=0.005000000
first_collision= (3, [106, 107])
```

**接续与边界。** 对实际发送代码先核对舍入、表达式顺序、中间类型、有效域、保留码和消费者行为，然后从实际 r 推导 DBC，测试端点外侧及原码碰撞；不能套用本示例的保留码或校准。独立读取实际 main a060ca5ba8d1546f3713e1a9d4ca78004b9c6b12、AGENTS/STATUS/INDEX/W01–W12/C4、正式104条记录（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）和 pictureContext 消费源码，确认精简接续优先使用领域与成果前两项证据。独立回读 [4db0b48 Windows 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50933843616/job/157232798122) 441/441、0失败/跳过、实际桌面工作流和归档成功；[63bb641 知识日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50935292399/job/157237683198)124/124，runtime跳过；[当前 runtime](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50943748266) 核对时运行中，未冒充成功。未运行目标 MCU、真实 DBC 软件、用户 Desktop、另一模型盲接续或多身份协作；未归档外部网页原始字节。同一对话含历史线索，属于固定原件再消费而非无历史盲测。八维23/32（严格22）不增加评分，不改正式事件。


## 15. DBC 生成代码消费：位域正确不等于有效性（2026-12-22 UTC）

<a id="15-dbc-generated-consumer"></a>

**问题与实际原件。** 接续 §13–14 的原码/物理量域区别，但本轮不再构造新的压力协议。独立通过连接器读 [cantools 固定版本 01101903b2035e7139a9ab6275d8cda15a5eec6d](https://github.com/cantools/cantools/commit/01101903b2035e7139a9ab6275d8cda15a5eec6d) 的 [原 DBC](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/dbc/motohawk.dbc)（blob 5f64d164c439c96b2fb81750b43f172700768eb9）、[生成的 C 原件](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.c)（90394c657454c768c80ea897eddfedb4dec7aa28）、[头文件](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.h)（927192aa8435f90396980f7ac6282441417ee993），以及 [公开 API 说明](https://cantools.readthedocs.io/en/stable/)。这是公开 MotoHawk 示例，而非任何客户数据；C 原件 MIT，Erik Moqvist。生成文件标注生成器版本 0.1.dev1932+g1a0bc71ff，不把当前 Python 包版本当作该产物的生成版本。

原消息 ID 496 (0x1f0)、8字节，Temperature 为 Motorola 起始位0、12位 signed、0.01/250；AverageRadius 为 Motorola 起始位6、6位 unsigned、0.1/0，声明物理范围0–5 m；Enable 为起始位7的枚举位。本次不将 Enable 声明的 [0|0] 当作独立验证过的范围策略。原生成函数分开提供 pack/unpack、encode/decode、is_in_range、is_in_phys_range；检查其真实实现而非推定函数自动调用其他检查。

**实际实验。** GCC 14.2.0，Linux host，C11，-Wall -Wextra -Werror -O2 -fsanitize=undefined。容器未安装 cantools/canmatrix/bitstruct，pip 无可用发行包，raw.githubusercontent.com DNS 失败；因此未安装或运行 Python DBC 解析器、未重新生成 C，也未编译整套上游原件。通过连接器取得 C 正文，选取实际 pack/unpack、六个移位辅助函数、cantools_unsigned_from_double 及 AverageRadius 的四个转换/范围函数，保留函数体，在本地单文件 harness 中提供同类型 struct/头文件。probe.c SHA-256 bb93e22857e7b58565dff0ab46eb8e26fa619f637adad9b820ed625ca31c7502。此为真实上游生成逻辑的摘录执行，不声称上游整仓库或生成器运行成功。

独立 DBC Motorola 位遍历：从0开始，位序0→15…8→23…21，共12位；逐位组合，再按12位补码恢复 signed。将所有4096个温度原码与64个半径位型组合（Enable固定1），与实际 C pack/unpack 对照；另外直接传入超宽原码64、物理超界及十进制网格值，检查独立范围函数，并验证7字节 unpack 被拒绝。实际退出0，UBSan无诊断。

实际输出：

~~~text
valid wire bit-pattern comparisons=262144
wire 63: ff ff e0, decode=6.30, range=0
raw 64 packed: 81 ff e0, decoded raw=0
p=-0.01 physical_valid=0 encoded=0 raw_valid=1 decoded=0.00
p=5.01 physical_valid=0 encoded=50 raw_valid=1 decoded=5.00
p=0.30 physical_valid=1 encoded=2 raw_valid=1 decoded=0.20
p=0.60 physical_valid=1 encoded=5 raw_valid=1 decoded=0.50
p=5.00 physical_valid=1 encoded=50 raw_valid=1 decoded=5.00
~~~

以下为实验的独立 harness 主体。复验时将固定原件 motohawk.c 与 motohawk.h 下载同目录，可直接替换本轮摘录部分以运行整个上游 C 文件；该整文件编译路径本轮未执行。命令：gcc -std=c11 -Wall -Wextra -Werror -O2 -fsanitize=undefined motohawk.c check.c -o probe && ./probe 。

~~~c
#include "motohawk.h"
#include <stdio.h>
#include <assert.h>
int main(void) {
    uint8_t b[8];
    struct motohawk_example_message_t src={.enable=1,.average_radius=0,.temperature=-1}, dst={0};
    unsigned count=0;
    for(int k=-2048;k<=2047;k++) for(unsigned r=0;r<64;r++) {
        src.temperature=(int16_t)k;src.average_radius=(uint8_t)r;
        assert(motohawk_example_message_pack(b,&src,sizeof b)==8);
        unsigned raw=0; int bit=0;
        for(int n=0;n<12;n++){raw=(raw<<1)|((b[bit/8]>>(bit%8))&1u);bit=bit%8==0?bit+15:bit-1;}
        assert((int)raw-((raw&2048u)?4096:0)==k);
        assert(motohawk_example_message_unpack(&dst,b,sizeof b)==0);
        assert(dst.temperature==k && dst.average_radius==r && dst.enable==1);
        assert(motohawk_example_message_average_radius_is_in_range(dst.average_radius)==(r<=50)); count++;
    }
    printf("valid wire bit-pattern comparisons=%u\n",count);
    src.temperature=-1;src.average_radius=63;
    assert(motohawk_example_message_pack(b,&src,8)==8);
    assert(motohawk_example_message_unpack(&dst,b,8)==0);
    printf("wire 63: %02x %02x %02x, decode=%.2f, range=%d\n",b[0],b[1],b[2],motohawk_example_message_average_radius_decode(dst.average_radius),motohawk_example_message_average_radius_is_in_range(dst.average_radius));
    assert(!motohawk_example_message_average_radius_is_in_range(dst.average_radius));
    src.average_radius=64;
    assert(motohawk_example_message_pack(b,&src,8)==8);
    assert(motohawk_example_message_unpack(&dst,b,8)==0 && dst.average_radius==0);
    printf("raw 64 packed: %02x %02x %02x, decoded raw=%u\n",b[0],b[1],b[2],(unsigned)dst.average_radius);
    const double vals[]={-0.01,5.01,0.3,0.6,5.0};
    for(size_t i=0;i<sizeof vals/sizeof vals[0];i++) {double p=vals[i];uint8_t q=motohawk_example_message_average_radius_encode(p);printf("p=%.2f physical_valid=%d encoded=%u raw_valid=%d decoded=%.2f\n",p,motohawk_example_message_average_radius_is_in_phys_range(p),(unsigned)q,motohawk_example_message_average_radius_is_in_range(q),motohawk_example_message_average_radius_decode(q));}
    assert(motohawk_example_message_unpack(&dst,b,7)==-EINVAL);
    return 0;
}
~~~

**结论与反例。** 262144是位型覆盖而非物理有效样本数。声明的6位物理范围只容许0..50，63在位宽内、pack/unpack成功却得到6.3；64超位宽，被打包掩码变成0；超界物理输入 -0.01/5.01 量化后都通过原码范围检查；0.3/0.6 在本机二进制浮点除法加截断实际少1码。由此形成四层检查：帧/位宽、物理域量化前、原码域/保留码、应用有效性/时效。按实际协议规定舍入，不擅改上游生成器或把此例推为所有工具的行为。浮点非有限输入另需按实际语言和生成器合同处理，本次没有执行其边界。

**实际接续与证据限制。** 本轮在含历史线索的新消费窗口读取 main 536d88f63b4920f37a9b047039f3b1cc02bb48bc 的 AGENTS/STATUS/INDEX、W01–W12/C4、专业原件和正式104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc），独立回读 [a4dff7a 知识CI日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50944971178/job/157270207204) 124/124、runtime跳过及 [a060ca5 runtime日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50943748266/job/157266115659) 实际桌面Git工作流及打包成功。本轮发现 [536d88f Windows CI](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/50953493371/job/157298529275) 442/443，优先通过真实隔离Git实验复现全局 autocrlf 导致重定向 fixture 误判，并先 [提交修复](https://github.com/ch3758134-prog/Project-AI-Sys/commit/3dc6469a462706bc3afb835e09f1b696cb2433f2)，待确切Windows CI。专业研究不替代CI复验。不使用真实用户 Desktop、目标 MCU、其他模型盲测或真实第二授权主体；无独立跨任务质量成本对照。外部原件仅固定 Git blob 回读，未在容器归档完整原件字节。原八维23/32（严格22）不加分，不改正式记录。

## 16. DBC 浮点转换保护与实际编译选项（2026-12-22 UTC）

**实际接续。** 从固定 [§15 生成代码反例](https://github.com/ch3758134-prog/Project-AI-Sys/blob/37b099241a33861b61bcb3903624c2079c9e8c9d/project/research/embedded-capability-review.md#15-dbc-generated-consumer) 恢复，针对尚未执行的非有限输入边界，独立查阅 [CERT FLP04-C](https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/recommendations/floating-point-flp/flp04-c/) 和 [FLP34-C](https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/floating-point-flp/flp34-c/)。不使用客户协议或目标项目。本轮验证的是新写的最小消费者保护函数，并非上游生成器整文件或客户实现。示例延续0..5 m、0.1 m/码、向零截断；不擅自改舍入合同。

Linux GCC 14.2.0 实际实验：以下 probe.c（LF、末尾换行）SHA-256 339e7c57d346ecb97ed8d02f1be2eecdeea3b401aee7aa1cadf19223e95dce06。

~~~c
#include <math.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
/* Example 0..5 m, 0.1 m/count, truncation, not a product contract. */
static bool encode(double p, uint8_t *out) {
    if (!isfinite(p) || p < 0.0 || p > 5.0) return false;
    double q = p / 0.1;
    if (!isfinite(q) || q < 0.0 || q > 50.0) return false;
    *out = (uint8_t)q;
    return true;
}
int main(int argc, char **argv) {
    for (int i=1;i<argc;i++) {
        double p=strtod(argv[i],NULL); uint8_t out=99;
        bool ok=encode(p,&out);
        printf("%s ok=%d raw=%u\n",argv[i],(int)ok,(unsigned)out);
    }
}
~~~

~~~sh
gcc -std=c11 -O2 -Wall -Wextra -Wconversion -Werror -fsanitize=undefined,float-cast-overflow probe.c -o normal
./normal nan inf -inf -0.01 0 0.3 5 5.01
gcc -std=c11 -O2 -ffast-math -Wall -Wextra -Wconversion -Werror -fsanitize=undefined,float-cast-overflow probe.c -o fast
./fast nan inf -inf -0.01 0 0.3 5 5.01
~~~

实际普通优化输出：nan、inf、-inf、-0.01、5.01 均 ok=0 raw=99（原输出不变），0/0.3/5 分别 ok=1 raw=0/2/50。fast-math 输出：nan ok=1 raw=0；0.3 ok=1 raw=3；其余同普通优化。两次编译与运行实际退出0，未见 sanitizer 诊断。后者不是可靠的NaN处理或可移植结果，而是编译选项改变消费者假设的反例；不能凭 sanitizer 无报告认定转换合法。0.3 的结果变化也不意味着 fast-math 修复了量化策略。

**专业复用动作。** 对实际构建命令审查有限值假设与舍入选项，在物理域和转换中间值检查后才做整数窄化；失败不更新旧输出且由调用方明确传播无效状态，不能把旧输出本身当新有效样本。若允许任意输入（含NaN/Inf），禁止在依赖有限值假设的编译模式中未经验证地依靠 isfinite；对确切编译器、优化参数、最终目标函数及真实边界重新验证。示例仅检查已知小范围，不是任意64位整数转换的通用保护。目标MCU、实际生成器、另一模型盲接续未实测。外部网页未归档原始字节。

**实际系统消费者。** 本轮独立读取 main 8cda4b2b9db11d7faca65ac1a419cf349f857d6b、AGENTS/STATUS/INDEX、正式104条管理（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）、实际 pictureContext 和 C4 现场反证。当前知识领域及专业产出均以同一个泛化 main commit 占首读槽位，实际固定研究原件处于第三位；精简材料只传两个来源。将已共享的§15研究及固件方法放在首两位，保留历史来源ID；实际消费者在输出截断时新增每项依据未展开数及回读提示，增加真实自身数据回归，非模拟用户桌面。独立 CI 50953493371 已确认 runtime 测试失败、桌面及归档未运行；后续 main 已有修正，当前8cda4b2的 CI 50961484480 核对时 runtime 运行中；前序50943748266完整 runtime成功，均不替代本次候选。原八维23/32（严格22）不增加；不修改正式事件、发布、其他仓库或用户资料。


## 17. DBC grid contract（2026-12-22 UTC）

<a id="17-dbc-grid-contract"></a>

**专业接续与新问题。** 从§15–16实际方法恢复：位型正确、物理域检查、编译选项分别验证。新增检验：即使物理输入恰位于声明的十进制网格、且生成范围函数判定有效，转换是否保持原始格点？离散开关又是否具有相同的连续范围合同？本轮独立取 [cantools 固定原 DBC](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/dbc/motohawk.dbc)（blob 5f64d164c439c96b2fb81750b43f172700768eb9）、[完整 C](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.c)、[完整头文件](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.h)。两份生成代码通过连接器取得，容器网络不可达，转录后以实际 git hash-object 核对均与固定 blob 完全一致（C 90394c657454c768c80ea897eddfedb4dec7aa28，H 927192aa8435f90396980f7ac6282441417ee993）。头文件转录曾少两个注释空行，以原件哈希修正后才编译。不再使用函数摘录或替代头文件；DBC 通过连接器读取，未在容器独立归档字节。参考 [GCC 优化合同](https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html)。公开测试样例非客户协议。

**假设与实际结果。** 温度 229.52..270.47 K、原码 -2048..2047，半径 0..5 m、原码 0..50。把精确十进制格点通过 strtod 转成 double，调用实际生成的物理范围检查和编码；所有输入通过物理域检查，但 Linux GCC 14.2.0 两种优化得到不同的回环结果。以厘开尔文 t、分米 r 为明确的示例上游整数单位，整数映射 t-25000、r 是原 DBC 的精确格点关系；仅当接口原本有这一合同才可用，不能假定所有上游采样或实数输入均为格点。枚举依据原 DBC 0/1 两个命名值，而不是其 [0|0] 声明推断只能关；实验仅将0和1定为示例应用允许值。完整生成 C 编译、全格点打包与解包、独立线字节期望及越界拒绝：

| 实测 | -O2 | -O2 -ffast-math |
|---|---:|---:|
| 温度格点编码不一致（4096） | 1968 | 1926 |
| 半径格点编码不一致（51） | 16 | 0 |
| 整数输入映射与真实生成 pack/unpack 及独立字节比较（每组） | 417792/417792 | 417792/417792 |
| 6组超界输入拒绝且输出不变 | 6/6 | 6/6 |

实际 Enable 的 is_in_phys_range 对 -1、0、0.5、1、2、NaN 均返回 true；前五个输入实际 encode 分别0、0、0、1、1。NaN 不调用 encode，避免故意执行未定义转换。饱和/截断可能把非法开关状态变成正常状态，不等于验证。两次编译与运行均退出0，未报告 sanitizer 异常；不是目标板、生成器重新运行或实车安全验证。

**可复现的完整消费者。** 取上述两个固定生成原件，核对 blob 后在同一目录保存以下 check.c（LF，末尾换行；SHA-256 31216515b6133287c74e9722cf10e8ecbf3eb4bffdb4a4a3fe3473ed4da7c933）：

~~~c
#include "motohawk.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
/* Exact grid input contract: centikelvin and decimetres, not arbitrary double. */
static bool encode_grid(int t, int r, int e, struct motohawk_example_message_t *out) {
    if (t<22952 || t>27047 || r<0 || r>50 || (e!=0 && e!=1)) return false;
    *out=(struct motohawk_example_message_t){.temperature=(int16_t)(t-25000),.average_radius=(uint8_t)r,.enable=(uint8_t)e};
    return true;
}
static double decimal(int n, int scale) {
    char buf[32]; snprintf(buf,sizeof buf,"%d.%0*d",n/scale,scale==100?2:1,n%scale);
    return strtod(buf,NULL);
}
int main(void) {
    unsigned tm=0,rm=0,wire=0; int first_t=0,first_r=0;
    for(int t=22952;t<=27047;t++) {
        double d=decimal(t,100);assert(motohawk_example_message_temperature_is_in_phys_range(d));
        if(motohawk_example_message_temperature_encode(d)!=t-25000){if(!tm)first_t=t;tm++;}
    }
    for(int r=0;r<=50;r++) {
        double d=decimal(r,10);assert(motohawk_example_message_average_radius_is_in_phys_range(d));
        if(motohawk_example_message_average_radius_encode(d)!=r){if(!rm)first_r=r;rm++;}
    }
    for(int t=22952;t<=27047;t++) for(int r=0;r<=50;r++) for(int e=0;e<=1;e++) {
        struct motohawk_example_message_t src={0}, dst={0}; uint8_t b[8];
        assert(encode_grid(t,r,e,&src));assert(motohawk_example_message_pack(b,&src,sizeof b)==8);
        unsigned u=(unsigned)(t-25000)&4095u;
        assert(b[0]==((unsigned)e*128u+(unsigned)r*2u+(u>>11)) && b[1]==((u>>3)&255u) && b[2]==((u&7u)<<5));
        for(int i=3;i<8;i++)assert(b[i]==0);
        assert(motohawk_example_message_unpack(&dst,b,sizeof b)==0);
        assert(dst.temperature==t-25000 && dst.average_radius==r && dst.enable==e); wire++;
    }
    struct motohawk_example_message_t s={.temperature=7,.average_radius=8,.enable=1};
    assert(!encode_grid(22951,0,0,&s)&&!encode_grid(27048,0,0,&s)&&!encode_grid(25000,-1,0,&s)&&!encode_grid(25000,51,0,&s)&&!encode_grid(25000,0,2,&s)&&!encode_grid(25000,0,-1,&s));
    assert(s.temperature==7 && s.average_radius==8 && s.enable==1);
    printf("temp_mismatch=%u first_centikelvin=%d radius_mismatch=%u first_decimetre=%d grid_wire=%u invalid_grid=6\n",tm,first_t,rm,first_r,wire);
    const double es[]={-1,0,0.5,1,2,NAN};
    for(unsigned i=0;i<sizeof es/sizeof es[0];i++) {
        printf("enable_input=%g generated_phys_valid=%d",es[i],motohawk_example_message_enable_is_in_phys_range(es[i]));
        if(i<5)printf(" encoded=%u",(unsigned)motohawk_example_message_enable_encode(es[i]));
        puts("");
    }
}
~~~

~~~sh
for flags in '-O2' '-O2 -ffast-math'; do
  gcc -std=c11 $flags -Wall -Wextra -Werror -fsanitize=undefined,float-cast-overflow motohawk.c check.c -o probe && ./probe || exit
done
~~~

**适用边界与交付动作。** 对目标 DBC 查明输入数据生产者的单位、格点/舍入合同及枚举有效集合；若真实输入是任意实数，必须按业务确认舍入，不擅自转定点。先校验输入，失败不更新输出，同时传播无效；若原本为定点数据，证明整数映射不会溢出，再直接使用原码，且用实际生成代码的 pack/unpack 核验。不要把此次全格点计数当作独立任务质量或软件安全证明。将方法接入实际 embedded-engineering/FIRMWARE.md，供后续专业工作加载。

## 18. CAN receive envelope contract（2026-12-22 UTC）

<a id="18-can-receive-envelope"></a>

**独立专业消费。** 从 main 60a23bd 的 §17 现行入口继续：已有发送端格点/枚举合同并不证明接收端接受了正确帧。本次只研究 CAN 接收边界，未接触客户协议、设备或其他项目。重读 [固定 DBC](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/dbc/motohawk.dbc) 与 [完整生成 C](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.c)、[完整 H](https://github.com/cantools/cantools/blob/01101903b2035e7139a9ab6275d8cda15a5eec6d/tests/files/c_source/motohawk.h)。连接器返回的 DBC 为 CRLF，blob 5f64d164c439c96b2fb81750b43f172700768eb9，声明标准 ID 496、8字节、半径原码0..50。生成 C/H 转录后实际 git hash-object 分别为 90394c657454c768c80ea897eddfedb4dec7aa28 / 927192aa8435f90396980f7ac6282441417ee993，与固定来源完全一致；首次头文件转录遗漏注释空行，修正后才采信最终实验。DBC 未在容器核对原始字节。[Linux SocketCAN 官方接口文档 v6.3](https://www.kernel.org/doc/html/v6.3/networking/can.html) 区分实际 socket 读取的 CAN_MTU/CANFD_MTU、有效载荷 len 与数据数组容量；CAN ID 含 EFF/RTR/ERR 标志。实际本机 /usr/include/linux/can.h SHA-256 2ae17ebc471fc795351f0d101ef7b72d5b361de3c4739a965c464b34e0342cec。

**合同及反例。** 生成 unpack 的 size 是输入缓冲区大小下限（size<8 时返回 -EINVAL），不核对 CAN ID、格式、帧类型或半径物理域；这是调用方边界，不是声称上游生成器违反合同。示例应用自行规定经典 CAN 标准数据帧、ID 0x1F0、实际载荷长度恰为8、信号范围有效。实际 GCC 14.2.0 Linux 编译完整 C/H 并用本机 Linux CAN ABI 结构体构造十种输入（非真实 socket 或总线采集）。传 sizeof f.data（64）时十种均成功；传实际 len 后仍接受错误 ID、扩展同 ID、RTR、错误帧、FD同长度/超长及非法半径。经接收合同校验只接受合法帧，拒绝其余9项且保留旧输出；所有检查实际运行通过。保留旧数值不代表新样本有效，调用方应保存失败状态且不更新最后有效时间；本实验未实现或验证时效、线程同步或设备策略。

~~~c
#include <assert.h>
#include <stdio.h>
#include <linux/can.h>
#include "motohawk.h"
/* Application policy for this example only: Classical CAN, exact 8 data bytes,
 * standard ID and a valid signal set. Socket read count is separate from payload len. */
static bool accept(const struct canfd_frame *f, size_t received,
                   struct motohawk_example_message_t *out) {
    struct motohawk_example_message_t tmp;
    if (received != CAN_MTU || f->can_id != MOTOHAWK_EXAMPLE_MESSAGE_FRAME_ID ||
        f->len != MOTOHAWK_EXAMPLE_MESSAGE_LENGTH) return false;
    if (motohawk_example_message_unpack(&tmp, f->data, f->len) != 0 ||
        !motohawk_example_message_average_radius_is_in_range(tmp.average_radius) ||
        !motohawk_example_message_temperature_is_in_range(tmp.temperature) ||
        !motohawk_example_message_enable_is_in_range(tmp.enable)) return false;
    *out = tmp;
    return true;
}
static bool equal(struct motohawk_example_message_t a, struct motohawk_example_message_t b) {
    return a.enable==b.enable && a.average_radius==b.average_radius && a.temperature==b.temperature;
}
int main(void) {
    struct motohawk_example_message_t old={.enable=0,.average_radius=1,.temperature=2};
    struct canfd_frame good={.can_id=MOTOHAWK_EXAMPLE_MESSAGE_FRAME_ID,.len=8,.data={0x94}};
    unsigned accepted=0,rejected=0;
    for (unsigned i=0;i<10;i++) {
        struct canfd_frame f=good;
        size_t n=CAN_MTU;
        const char *names[]={"valid","short payload","zero payload","wrong ID","extended same ID","RTR","error","FD same length","FD longer","invalid radius"};
        switch(i){case 1:f.len=2;break;case 2:f.len=0;break;case 3:f.can_id++;break;
        case 4:f.can_id|=CAN_EFF_FLAG;break;case 5:f.can_id|=CAN_RTR_FLAG;break;
        case 6:f.can_id|=CAN_ERR_FLAG;break;case 7:n=CANFD_MTU;break;
        case 8:n=CANFD_MTU;f.len=12;break;case 9:f.data[0]=0xfe;break;default:break;}
        struct motohawk_example_message_t naive=old,out=old,bylen=old;
        int a=motohawk_example_message_unpack(&naive,f.data,sizeof f.data);
        int b=motohawk_example_message_unpack(&bylen,f.data,f.len);
        bool ok=accept(&f,n,&out);
        assert(a==0 && ok==(i==0));
        if(ok){assert(out.enable==1&&out.average_radius==10&&out.temperature==0);accepted++;}
        else{assert(equal(out,old));rejected++;}
        printf("%s: capacity=%d actual_len=%d checked=%d radius=%u\n",names[i],a,b,ok,(unsigned)naive.average_radius);
    }
    printf("accepted=%u rejected=%u unchanged_on_failure=%u\n",accepted,rejected,rejected);
}
~~~

保存为 rx-check.c（LF、末尾换行，SHA-256 d4edb09042470484cd1d68d1f257d6bdc4efbd51dfbc818eba2a96ebbe77cad5），与两份固定生成原件同目录运行：

~~~sh
gcc -std=c11 -O2 -Wall -Wextra -Werror -fsanitize=undefined,float-cast-overflow motohawk.c rx-check.c -o rx-check && ./rx-check
~~~

实测退出0，无 sanitizer 报告：

~~~text
valid: capacity=0 actual_len=0 checked=1 radius=10
short payload: capacity=0 actual_len=-22 checked=0 radius=10
zero payload: capacity=0 actual_len=-22 checked=0 radius=10
wrong ID: capacity=0 actual_len=0 checked=0 radius=10
extended same ID: capacity=0 actual_len=0 checked=0 radius=10
RTR: capacity=0 actual_len=0 checked=0 radius=10
error: capacity=0 actual_len=0 checked=0 radius=10
FD same length: capacity=0 actual_len=0 checked=0 radius=10
FD longer: capacity=0 actual_len=0 checked=0 radius=10
invalid radius: capacity=0 actual_len=0 checked=0 radius=63
accepted=1 rejected=9 unchanged_on_failure=9
~~~

**可复用方法。** CAN 工具/ECU 接收适配必须保存实际帧类型、标准/扩展、通道、ID、实际载荷长度、有效数据与接收时间；FD DLC 与字节长度转换依真实驱动 API。不能把数组容量或 socket 结构尺寸当数据长度，不能仅按掩码后的数值 ID 匹配信号。先按目标协议核验帧身份及长度，再解码到临时值、核验范围和保留值，最后发布有效样本；未知数据、失败与陈旧值另行表达。经典 CAN 的原始 DLC 9..15 可与8字节有效载荷并存，是否额外限制原始 DLC 由真实协议决定。本例不要求无用位为零（DBC 没有给出该应用约束），不把示例严格长度策略推广到所有兼容或 FD 协议。未运行实际 CAN socket、总线、目标 MCU、Windows 设备驱动或另一模型盲测。独立回读 main 60a23bd 知识CI 50999483805 原日志125/125（runtime跳过）、6fb876a runtime 50990500742 原日志453/453、W09两次实际剪贴板检查与归档成功；非本次候选验证。实际 WorkspaceView 调用 portablePictureContext，领域及主要产出均仅展开前两项证据，因此后续首读入口应指向本节及方法，而非仅追加研究历史。原八维23/32（严格22）不变。

## 19. CAN receive freshness and multiplex consumer（2026-12-22 UTC）

<a id="19-can-receive-freshness"></a>

**独立原件消费。** 从 main ddc60d812e5ca98b5b03098cf4410884246317ae 的 §18 接续，实际回读 Linux v6.12 固定 commit [adc2186](https://github.com/torvalds/linux/commit/adc218676eef25575469234709c2d87185ca223a) 的 [CAN 接口合同 830–876](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/Documentation/networking/can.rst#L830-L876)、[定时合同 922–939](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/Documentation/networking/can.rst#L922-L939)（连接器报告 blob 62519d38c58badee6809a22e4e3ec7ec63d02f1a）及 [实际 BCM 比较/接收路径 540–615](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/can/bcm.c#L540-L615)、[673–742](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/can/bcm.c#L673-L742)（连接器报告 blob 217049fa496e9db80bf0ffaf97d66ac731042ee6）。正文为固定 ref 回读，未在本机独立核对全部字节。真实代码先检查 ID/帧型，然后取消接收超时；单/多路复用内容比较可能无变化通知；即使多路复用不命中任何配置掩码，仍到 rx_starttimer（自动定时启用时）。因此 RX_CHANGED 不代表每次采样，RX_TIMEOUT 未发生不代表某一复用信号一直收到；RX_ANNOUNCE_RESUME 处理实际超时后恢复而不是目标复用信号独立恢复。RX_FILTER_ID 模式、throttle 和其他配置不能套用本例的内容变化合同。

**专业问题与适用合同。** 三条时间线要分开：报文身份匹配的到达、变化通知、通过该信号适用性/解码检查的最后有效样本。假定同一 ID/type，单一目标复用 A，100ms 有效窗口（age>=100 即陈旧），同值重复有效样本也必须更新时间；其他复用 B 不是目标样本，不应让 A 变新，也不一定是报文错误。最后有效数值可供诊断但其时效、当前错误及输出失效策略须分别表达。只有取得实际到达时间并转换为统一时钟域才可算 age；不能以 UI 刷新或出队时间重标旧样本。核对 [Linux clock_gettime 合同](https://www.man7.org/linux/man-pages/man3/clock_gettime.3.html)：MONOTONIC 不随墙钟跳变但不计挂起，BOOTTIME 计入挂起；实际产品是否包含挂起、重连/回放时间域与计数回绕由项目合同决定。时间戳在未来或跨域不能用普通减法默认为新鲜。

**本轮 Host 实验（不是内核实际运行）。** GCC 14.2.0 Linux x86_64，确定性输入时间序列，实际执行以下独立模型。运行环境没有 CAN socket 支持（AF_CAN 的 RAW 与 BCM 创建均 errno 97），未做 vcan 或真实总线实验；模型只验证从上述代码路径推出的应用契约，不能替代目标驱动。保存 fresh.c（LF、末尾换行，SHA-256 c6678f4e119f46a84f3249429b4d6a15c99b53ff946c6381739609fb33209851）：

~~~c
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
/* Deterministic contract model, NOT Linux BCM code or a device driver.
 * One CAN ID/type, 100 ms timeout, one target multiplex value A,
 * content filter, no throttling, no RX_ANNOUNCE_RESUME. */
typedef struct { bool seen; uint64_t at; } Stamp;
static bool fresh(Stamp s, uint64_t now) {
    return s.seen && now >= s.at && now - s.at < 100;
}
static Stamp bus, changed, valid;
static unsigned old_value, notifications;
static void receive(uint64_t t, bool target, unsigned value) {
    bus = (Stamp){true,t};
    if (!target) return; /* Other mux; not a target sample. */
    if (!changed.seen || old_value != value) {
        changed = (Stamp){true,t};
        old_value = value;
        notifications++;
    }
    valid = (Stamp){true,t};
}
static void check(uint64_t t, bool b, bool c, bool v) {
    assert(fresh(bus,t)==b && fresh(changed,t)==c && fresh(valid,t)==v);
    printf("t=%llu bus=%d change=%d valid=%d notifications=%u\n",
           (unsigned long long)t,b,c,v,notifications);
}
int main(void) {
    check(0,false,false,false);
    receive(0,true,7); receive(40,true,7); receive(80,true,7);
    receive(120,true,7); check(130,true,false,true);
    receive(160,false,9); receive(200,false,9); receive(240,false,9);
    check(250,true,false,false);
    receive(280,true,7); check(281,true,false,true);
    check(379,true,false,true); check(380,false,false,false);
    assert(!fresh((Stamp){true,500},499)); /* future timestamp */
    assert(!fresh((Stamp){true,400},500)); /* queued old sample */
    assert(fresh((Stamp){true,400},499));
    puts("future/queued/boundary checks passed");
}
~~~

运行 `gcc -std=c11 -O2 -Wall -Wextra -Wconversion -Werror -fsanitize=undefined fresh.c -o fresh && ./fresh`，退出0，未报告 sanitizer 错误，输出：

~~~text
t=0 bus=0 change=0 valid=0 notifications=0
t=130 bus=1 change=0 valid=1 notifications=1
t=250 bus=1 change=0 valid=0 notifications=1
t=281 bus=1 change=0 valid=1 notifications=1
t=379 bus=1 change=0 valid=1 notifications=1
t=380 bus=0 change=0 valid=0 notifications=1
future/queued/boundary checks passed
~~~

t=130：仅以变化通知更新时效会误报有效的恒定样本陈旧；t=250：仅以 ID/type 到达更新时效会把缺失的 A 样本误报为新鲜；t=281：A 同值恢复，只有真实样本消费能立即识别；t=380 到达边界失效。实际需求若规定其他阈值/状态恢复/错误传播，应重新验证。不能把本例 100ms 当 ECU/客户实际要求。并发原子发布、接收积压、硬件时钟换算和真实总线另验。

本轮独立复核 main ddc60d812e5ca98b5b03098cf4410884246317ae [Windows runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101/job/157559194375)：456/456、0失败/跳过，两次 W09 实际剪贴板检查及运行/归档上传成功；knowledge 按范围跳过。原正式管理104项 blob ab7b616e96294264e82e061647ce4299ab9ca8dc 不改。原八维23/32（严格22）不增加。实际便携消费者只展开领域/产出首两项引用，接续应显式定位本节及固件方法；本轮不是另一模型盲测或原用户环境验收。


## 20. Receive queue timestamp and metadata contract（2026-12-22 UTC）

<a id="20-receive-queue-timestamp"></a>

**独立接续与新问题。** 从共享 main 13fefed4064f5400880f9ce4a175662144076e9e 的 §19 继续。上一研究使用确定性模型区分报文到达、变化与目标样本时效；本次检验真实内核接收队列是否能使出队时刻误判旧报文，以及时间戳辅助数据丢失和时钟域混用。参考 [Linux kernel timestamping 文档](https://kernel.org/doc/html/v5.14/networking/timestamping.html#so-timestampns-also-so-timestampns-old-and-so-timestampns-new)（系统时间未必单调，recvmsg 辅助数据；32位旧接口2038边界）。不读取客户协议；本容器 AF_CAN 创建失败（errno 97），故改用实际 IPv4 UDP loopback 验证通用 Linux 接收队列与辅助数据，绝非 CAN 总线/驱动验证。

**实际实验。** GCC 14.2.0，真实本机套接字，SO_TIMESTAMPNS；先发 A/B，暂停250 ms，再发 C/D，随后连续 recvmsg。示例100 ms年龄阈值不是产品参数。D 有意提供零长度辅助数据缓冲区。以下 rx-clock.c（LF、末尾换行）的容器实际 SHA-256 为 2de5666ed30cf29470d243df30e376c4f4e365e833560ae61204606c20875f66。只用于当前64位 Linux ABI、断言开启的单线程实验；不是生产驱动。

~~~c
#define _GNU_SOURCE
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <sys/socket.h>
#include <netinet/in.h>
static int64_t ns(struct timespec t){return (int64_t)t.tv_sec*1000000000LL+t.tv_nsec;}
static int64_t now(clockid_t id){struct timespec t;assert(clock_gettime(id,&t)==0);return ns(t);}
int main(void){
    int rx=socket(AF_INET,SOCK_DGRAM,0),tx=socket(AF_INET,SOCK_DGRAM,0),on=1;
    assert(rx>=0&&tx>=0);
    assert(setsockopt(rx,SOL_SOCKET,SO_TIMESTAMPNS,&on,sizeof on)==0);
    struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
    socklen_t alen=sizeof a;
    assert(bind(rx,(struct sockaddr*)&a,sizeof a)==0);
    assert(getsockname(rx,(struct sockaddr*)&a,&alen)==0);
    for(char c='A';c<='D';c++){
        assert(sendto(tx,&c,1,0,(struct sockaddr*)&a,alen)==1);
        if(c=='B'){struct timespec wait={.tv_nsec=250000000};assert(nanosleep(&wait,0)==0);}
    }
    for(int i=0;i<4;i++){
        char b=0;struct iovec io={.iov_base=&b,.iov_len=1};
        union{struct cmsghdr align;unsigned char buf[CMSG_SPACE(sizeof(struct timespec))];} control;
        struct msghdr m={.msg_iov=&io,.msg_iovlen=1,.msg_control=control.buf,.msg_controllen=i==3?0:sizeof control.buf};
        assert(recvmsg(rx,&m,0)==1&&b=='A'+i);
        int64_t wall=now(CLOCK_REALTIME),mono=now(CLOCK_MONOTONIC),stamp=0;int found=0;
        for(struct cmsghdr *c=CMSG_FIRSTHDR(&m);c;c=CMSG_NXTHDR(&m,c)){
            if(c->cmsg_level==SOL_SOCKET&&c->cmsg_type==SCM_TIMESTAMPNS&&c->cmsg_len>=CMSG_LEN(sizeof(struct timespec))){
                struct timespec t;memcpy(&t,CMSG_DATA(c),sizeof t);stamp=ns(t);found=1;
            }
        }
        int usable=found&&!(m.msg_flags&(MSG_CTRUNC|MSG_TRUNC));
        int64_t age=usable?wall-stamp:-1;
        int fresh=usable&&age>=0&&age<=100000000;
        printf("%c timestamp=%d control_truncated=%d queue_age_ms=%.3f arrival_fresh=%d dequeue_fresh=1 mixed_clock_negative=%d\n",b,found,!!(m.msg_flags&MSG_CTRUNC),(double)age/1000000.0,fresh,usable&&mono-stamp<0);
        if(i<2)assert(usable&&!fresh&&age>=100000000);
        if(i==2)assert(usable);
        if(i==3)assert(!usable&&(m.msg_flags&MSG_CTRUNC));
    }
    close(tx);close(rx);
}
~~~

~~~sh
gcc -std=c11 -O2 -Wall -Wextra -Werror -fsanitize=undefined rx-clock.c -o probe
for i in 1 2 3; do ./probe || exit; done
~~~

三次实际运行均退出0，未见 sanitizer 诊断。A/B 六条内核接收年龄250.167–250.435 ms，全部过期；C 三条0.094–0.253 ms，均通过示例年龄阈值；D 三条 MSG_CTRUNC=1、无时间戳，全部不可确定年龄。用出队时刻当接收时刻的对照将12/12判新鲜（该对照按定义年龄为0，不是另外一套驱动）；实际辅助时间戳判3条新鲜、6条过期、3条未知。有效时间戳的9条混用 MONOTONIC 与 REALTIME 直接相减均为负数。负数只反映本机不同纪元，不能普遍以负数作为时钟域检测。未改变系统时钟，未测试休眠或硬件时间戳。

**可执行工程方法。** 接收层携带实际 timestamp、clock domain、来源（设备/驱动/接收/出队）、质量与有效性，并与帧身份/载荷、复用信号归属一同传到解码和波形判定。控制数据缺失、MSG_CTRUNC/MSG_TRUNC、未知时钟域或不可核验的时间变换不允许静默以 now 替代真实接收时间；保留数据与年龄未知状态，独立标记采集完整性。实时阈值须由具体协议决定；计算年龄使用同一可靠时钟域，若驱动使用 REALTIME 或设备计数器，明确转换、误差、回绕和时钟跳变处理并实测；本实验 REALTIME 差值仅在未观察到时钟变化的短窗口使用，不证明它可作单调超时。回放时间、波形相对零点、日志墙钟和实时有效性分别建模；队列积压及接收溢出另验。不能从 UDP 结果推断 Windows CAN 驱动的时间戳起点/精度。后续专业执行者应结合目标设备 API 和既有 §18/19 合同，复现积压、缺元数据、重新连接和回放用例。

**证据边界。** 本轮实际复用公共专业方法并新增真实内核实验；非第二模型盲测、真实 CAN、客户工具或目标 MCU 验证。不改其他业务仓库、正式管理或发布。评分维持23/32（严格22）。

## 21. Receive queue loss accounting and waveform completeness（2026-12-22 UTC）

<a id="21-receive-loss-accounting"></a>

**专业问题与固定依据。** 从共享 main 7c18d240afa9537d7f49660452ecd22227167ac4 的 §20 独立回读接续：实际接收时刻正确仍不能证明采集完整。读取 [socket(7) SO_RXQ_OVFL 合同](https://www.man7.org/linux/man-pages/man7/socket.7.html) 及 Linux v6.12 固定提交的 [sock_skb_set_dropcount](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/include/net/sock.h#L2564-L2569)（blob f29c14448938753799953be3b6231d2cc3d6ab02）、[sock_recv_drops](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/socket.c#L1010-L1016)（blob 042451f01c6520b85496213e6b3d8d2116ab2533）。原件由连接器固定 ref 回读，未独立哈希全文。计数是每 socket 累计丢包数的 skb 快照，而非出队时实时计数；零快照不发该 cmsg。即使旧队列中的数据仍可读，也可能已有后续丢失。此处研究通用 Linux socket API，不读取客户协议或声称真实 CAN 验证。

**实际可复现实验。** Linux 6.18.64、Python 3.13.5，/usr/include/asm-generic/socket.h 实际核实 SO_RXQ_OVFL=40。每轮新建真实 IPv4 UDP loopback socket、请求接收缓冲4096字节（实际8192）、连续发送100个带序号数据报后才排空；再发2个探针，重复一轮。以下 rx_loss_probe.py 为实际执行脚本（LF、末尾换行，SHA-256 89f1e0349ccb3743b64b35faec27d5297e10c2b82e854bd19957234f723eec3a）。脚本中的严格断言是此次隔离 Linux 环境实验合同，不保证其他内核或负载得到相同队列容量。

~~~python
import socket, struct, platform
OPT = 40  # Linux SO_RXQ_OVFL, verified from local ABI header
print('kernel', platform.release(), 'python', platform.python_version())
for trial in range(3):
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as rx, socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as tx:
        rx.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
        rx.setsockopt(socket.SOL_SOCKET, OPT, 1)
        rx.bind(('127.0.0.1', 0))
        rx.setblocking(False)
        def send(n):
            assert tx.sendto(struct.pack('=I', n), rx.getsockname()) == 4
        def recv():
            b, a, flags, _ = rx.recvmsg(4, 128)
            assert not flags & (socket.MSG_TRUNC | socket.MSG_CTRUNC)
            counts = [struct.unpack('=I', d)[0] for l,t,d in a if (l,t)==(socket.SOL_SOCKET,OPT)]
            return struct.unpack('=I',b)[0], counts[0] if counts else None
        def drain():
            got=[]
            while True:
                try: got.append(recv())
                except BlockingIOError: return got
        prev=0
        for base in (0, 102):
            for n in range(base,base+100): send(n)
            got=drain()
            missing=100-len(got)
            assert 0 < missing < 100
            assert [n for n,c in got]==list(range(base,base+len(got)))
            assert all(c==(prev if prev else None) for n,c in got)
            send(base+100); send(base+101)
            a,b=recv(),recv()
            assert a==(base+100,prev+missing) and b==(base+101,prev+missing)
            print('trial',trial+1,'base',base,'buffer',rx.getsockopt(socket.SOL_SOCKET,socket.SO_RCVBUF),'received',len(got),'missing',missing,'old_snapshot',got[0][1],'new_snapshots',a[1],b[1],'delta',a[1]-prev,'repeat_delta',b[1]-a[1])
            prev=a[1]
~~~

三次运行均退出0，每次两批观察一致：

| 每轮批次 | 发送 | 排空实收 | 序号证明缺失 | 旧队列计数 | 两个新探针计数 | 正确增量 |
|---|---:|---:|---:|---|---|---|
| 1 | 100 | 9 | 91 | 无 cmsg | 91,91 | 91,0 |
| 2 | 100 | 9 | 91 | 91 | 182,182 | 91,0 |

例如第一轮真实输出：
~~~text
kernel 6.18.64 python 3.13.5
trial 1 base 0 buffer 8192 received 9 missing 91 old_snapshot None new_snapshots 91 91 delta 91 repeat_delta 0
trial 1 base 102 buffer 8192 received 9 missing 91 old_snapshot 91 new_snapshots 182 182 delta 91 repeat_delta 0
~~~
后两轮除 trial 号外相同。若直接累计每条辅助计数，会重复计算历史损失；若旧帧无计数即断言无损，又会漏报全部91个后续丢包。只有收到携带新快照的后续帧才观察到该变化；不保证最后一次损失一定有后续帧可报告。序号是本实验独立对照，不假设 CAN/客户协议含连续序号。

**工程应用。** 采集完整性独立于单帧有效性、信号时效及界面实时性。每个接收端点保留独立生命周期、累计快照、增量及证据质量；计数按 uint32 模差仅在同一生命周期、顺序可靠且未跨整周期的条件下使用；重连/重置、乱序、控制数据截断、计数来源不明或超过可判定范围时报告未知，不以零填补。cmsg 为零快照可能缺席，缺席不代表出队时没有损失。不能仅凭累计数定位缺失帧的 ID、值或精确时刻；socket 统计也不是总线上所有丢失的证明。实际驱动、硬件FIFO、应用队列和持久化各层单独查清可观测损失。波形显示可保留实际样本和缺口，判定不得静默用插值补齐并认定真实测试通过；如何标记不完整、重测或允许容差须依产品测试合同。未运行真实 CAN、目标MCU、Windows CAN 驱动或完整波形 UI；未实测计数回绕/重连、时钟跳变或跨层损失。

**接续边界。** 本轮实际回读 7c18d24 的知识 CI [原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51044258982/job/157600062709) 126/126、runtime 跳过；ddc60d8 [完整 runtime 原日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101/job/157559194375) 456/456、W09 两次剪贴板验证成功。原用户环境、真实授权主体、独立模型盲测仍无证据，八维23/32（严格22）不变。


## 22. Bounded receive observation and inconclusive evidence（2026-12-22 UTC）

<a id="22-bounded-receive-observation"></a>

**真实接续问题。** 从固定共享 main 04ccf7797179909de5b7a0578455c7b380e8b9fe 的 §21 和 [本机跨环境报告](https://github.com/ch3758134-prog/Project-AI-Sys/blob/04ccf7797179909de5b7a0578455c7b380e8b9fe/project/STATUS.md) 接续。原脚本立即排空在 WSL 报告收到0，等待10 ms的诊断副本每批收到8；原隔离 Linux 每批9。该报告不是本轮实测。本轮核对 [Linux socket(7)](https://www.man7.org/linux/man-pages/man7/socket.7.html) 与 [Python socket 非阻塞合同](https://docs.python.org/3/library/socket.html#notes-on-socket-timeouts)。一次 EAGAIN 只说明该时刻不能取数据，不是生产结束、队列已完成交付或丢包的证明。固定延时和有限 quiet window 都无法保证生产环境完成；必须有独立序号、后续探针或产品定义的完整性证据，并把证据不足表示为未知。本节保留 §21 的固定实验，另作可移植性诊断，不用新结果覆盖旧数量。

**本轮实际脚本** rx_loss_window.py（LF、末尾换行，SHA-256 0a7a25df3cad60d70e18d7e670fa44d90bb009700f458f8bbb044335c42d63b2），Linux 6.18.64、Python 3.13.5，ABI头文件核实 OPT=40。执行 python rx_loss_window.py；只用标准库、真实本地 UDP socket。250 ms 总预算、20 ms 静默窗口是实验条件，不是产品时间参数。以事件门控延迟发送作为独立 EAGAIN 反例（不是重现 WSL 内核调度），以故意不发送第二探针作为缺证据回归；完整批次仅在唯一序号、旧快照和两个新探针一致时确认损失。

~~~python
import platform, select, socket, struct, threading, time
OPT = 40  # Linux SO_RXQ_OVFL, verified in local ABI header

def open_pair():
    rx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    tx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    rx.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
    rx.setsockopt(socket.SOL_SOCKET, OPT, 1)
    rx.bind(('127.0.0.1', 0)); rx.setblocking(False)
    return rx, tx

def send(rx, tx, n):
    assert tx.sendto(struct.pack('=I', n), rx.getsockname()) == 4

def recv(rx):
    b, a, flags, _ = rx.recvmsg(4, 128)
    assert len(b) == 4 and not flags & (socket.MSG_TRUNC | socket.MSG_CTRUNC)
    counts = [struct.unpack('=I', d)[0] for l,t,d in a if (l,t)==(socket.SOL_SOCKET,OPT)]
    assert len(counts) <= 1
    return struct.unpack('=I',b)[0], counts[0] if counts else None

def receive_window(rx, budget=0.25, quiet=0.02):
    # Wait for first frame, then bounded quiet interval. Not proof of completion.
    hard = time.monotonic() + budget
    until = hard; got = []
    while True:
        left = min(until, hard) - time.monotonic()
        if left <= 0 or not select.select([rx], [], [], left)[0]:
            return got
        try: got.append(recv(rx))
        except BlockingIOError: continue
        until = time.monotonic() + quiet

def check_batch(rx, tx, base, prev, omit_last_probe=False):
    for n in range(base, base+100): send(rx, tx, n)
    got = receive_window(rx)
    for n in ((base+100,) if omit_last_probe else (base+100, base+101)):
        send(rx, tx, n)
    probes = receive_window(rx)
    ids = [n for n,c in got]
    missing = 100-len(ids)
    if not (0 < missing < 100 and len(set(ids)) == len(ids)
            and all(base <= n < base+100 for n in ids)
            and all(c == (prev if prev else None) for n,c in got)
            and len(probes) == 2 and [n for n,c in probes] == [base+100,base+101]
            and all(c == prev+missing for n,c in probes)):
        return None  # inconclusive: timeout, late delivery or different queue semantics
    return missing, probes[0][1], probes[1][1]

print('kernel', platform.release(), 'python', platform.python_version())
for trial in range(3):
    rx, tx = open_pair()
    with rx, tx:
        release = threading.Event()
        def producer():
            assert release.wait(1)
            send(rx, tx, 700)
        t = threading.Thread(target=producer); t.start()
        try: recv(rx); raise AssertionError('unexpected early frame')
        except BlockingIOError: pass
        release.set(); t.join(1); assert not t.is_alive()
        got = receive_window(rx)
        assert got == [(700,None)]
        print('trial',trial+1,'early=empty later=1')
    rx, tx = open_pair()
    with rx, tx:
        a = check_batch(rx, tx, 0, 0)
        assert a is not None, 'inconclusive first batch'
        b = check_batch(rx, tx, 102, a[1])
        assert b is not None, 'inconclusive second batch'
        print('batch1',a,'batch2',b,'repeat_deltas',a[2]-a[1],b[2]-b[1])
    rx, tx = open_pair()
    with rx, tx:
        assert check_batch(rx, tx, 0, 0, omit_last_probe=True) is None
        print('missing_probe=unknown')
~~~

实际三轮均退出0，输出模式一致：

~~~text
kernel 6.18.64 python 3.13.5
trial 1 early=empty later=1
batch1 (91, 91, 91) batch2 (91, 182, 182) repeat_deltas 0 0
missing_probe=unknown
~~~

后两轮仅 trial 编号不同。三次空读之后均收到受门控的真实数据，六批观测损失与累计快照相符，六个重复快照增量为0，三次缺探针均返回 None（证据不足），没有误填为零或预定丢包数。试验检查的是有意构造的两批小型本地 UDP，不假设所有生产数据都含序号或探针；没有溢出或调度/收发不符合实验合同也会不确定而非通过。未在 WSL 或其他内核运行本脚本；有限观测窗口不能证实无延迟或无损，亦未验证 Windows CAN、真实总线、目标 MCU、UI 或跨层损失。

**实际复用方式。** 设备接收、上位机波形采集及结束判定须区分暂时无数据、观测窗口超时、经独立证据确认的损失与生产端实际结束。没有完成合同不能以一次空读或固定 sleep 作为测试完成；不能将窗口中未取得的数据直接记为永久丢失。保留原始序号、生命周期、时间域、累计快照及未决状态；只有真实协议可提供结束确认时才使用该确认，避免向客户总线擅自发送探针。若没有独立证据，报告未知并按实际测试要求决定是否重测。原八维23/32（严格22）不增。

## 23. ISO-TP STmin unit contract and conflicting primary sources（2026-12-22 UTC）

<a id="23-isotp-stmin-unit-contract"></a>

**独立专业消费问题。** 从本轮固定 main efa4e32f58a0688457aac4fc206021dfff7653f5 的 FIRMWARE §5（诊断需区分传输及服务）接续，选择真实 Linux ISO-TP 接口而非客户协议。独立通过 GitHub 连接器回读 Linux v6.12 固定提交 adc218676eef25575469234709c2d87185ca223a 的 [接口文档第288–309行](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/Documentation/networking/iso15765-2.rst#L288-L309)（blob 0e9d960741783b3d26f8bbb974111acd03be428b）、[UAPI头文件第58–66行](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/include/uapi/linux/can/isotp.h#L58-L66)（blob bd990917f7c430a189ae02e50b9a537d76733cb1）、[发送实际纳秒计算](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/can/isotp.c#L396-L405)、[接收实际纳秒比较](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/can/isotp.c#L557-L566) 及 [setsockopt复制路径](https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/net/can/isotp.c#L1421-L1435)（同一源码 blob 16046931542a57cbf1e35c5d0c402db00cff1bd2）。这些上游blob由连接器报告，未对全文重新哈希。

**原件矛盾及裁定。** 同一版本文档称 CAN_ISOTP_TX_STMIN / CAN_ISOTP_RX_STMIN 的 u32 参数为微秒；UAPI与实际 ktime_add_ns / ktime_to_ns 证明该实现使用纳秒，setsockopt直接复制u32。2026-12-08上游公开[补丁说明](https://lists.openwall.net/netdev/2026/12/08/617)也明确纠正文档单位；本轮网页分别读取的 [6.15 文档](https://docs.kernel.org/6.15/networking/iso15765-2.html) 与 [next 文档](https://docs.kernel.org/next/networking/iso15765-2.html) 展示旧/新单位差别；不据此断言某一发行版已合入该补丁。线上 FC STmin 字节是另一个合同（0x00–0x7F为0–127 ms，0xF1–0xF9为100–900 us），不是这个纳秒整数。强制选项还需对应 FORCE_TXSTMIN / FORCE_RXSTMIN 标志；正常FC协商不能用测试覆盖选项擅自替代。v6.12正常FC发送间隔计算含 frame_txtime，不等同于实测总线间隔；本研究不扩展到CF广播实现或客户配置。

**实际可复现 Host 实验。** Linux 6.18.64 / GCC 14.2.0，实际本地 /usr/include/linux/can/isotp.h 核实两选项同样标注纳秒。以下 stmin_contract.c（LF、末尾换行，SHA-256 04df5ebf2df24e9e91347166a5c2136cceb570a9ad2f26c441eee398a0fc7bce）执行 gcc -std=c11 -Wall -Wextra -Werror -O2 -fsanitize=undefined stmin_contract.c -o stmin_contract && ./stmin_contract；独立算术反例，不复制内核协议实现。

~~~c
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <inttypes.h>
#include <errno.h>
#include <sys/socket.h>
#include <unistd.h>
#include <linux/can.h>
#include <linux/can/isotp.h>

/* Host-side conversion only; not a transport stack. */
static bool us_to_ns(uint64_t us, uint32_t *ns) {
    if (us > UINT32_MAX / UINT64_C(1000)) return false;
    *ns = (uint32_t)(us * UINT64_C(1000));
    return true;
}
static bool gap_allowed(uint64_t gap_ns, uint32_t force_ns) {
    return gap_ns >= force_ns;
}
int main(void) {
    uint32_t ns = 99;
    assert(us_to_ns(500, &ns) && ns == 500000);
    printf("500 us: mistaken=%u ns correct=%" PRIu32 " ns\n", 500u, ns);
    printf("100 us gap: mistaken=%d correct=%d\n", gap_allowed(100000, 500), gap_allowed(100000, ns));
    assert(gap_allowed(100000, 500) && !gap_allowed(100000, ns));
    assert(!gap_allowed(499999, ns) && gap_allowed(500000, ns));
    assert(us_to_ns(4294967, &ns) && ns == UINT32_C(4294967000));
    assert(!us_to_ns(4294968, &ns) && ns == UINT32_C(4294967000));
    assert(!us_to_ns(UINT64_MAX, &ns) && ns == UINT32_C(4294967000));
    printf("largest whole us=4294967; 4294968 and UINT64_MAX rejected\n");
    printf("TX option=%d RX option=%d flags TX=0x%x RX=0x%x\n", CAN_ISOTP_TX_STMIN, CAN_ISOTP_RX_STMIN, CAN_ISOTP_FORCE_TXSTMIN, CAN_ISOTP_FORCE_RXSTMIN);
    int fd = socket(PF_CAN, SOCK_DGRAM, CAN_ISOTP);
    if (fd < 0) printf("CAN_ISOTP socket unavailable: errno=%d\n", errno);
    else { puts("CAN_ISOTP socket created; no binding or transmission"); close(fd); }
    return 0;
}
~~~

实际退出0，无 sanitizer 诊断：

~~~text
500 us: mistaken=500 ns correct=500000 ns
100 us gap: mistaken=1 correct=0
largest whole us=4294967; 4294968 and UINT64_MAX rejected
TX option=3 RX option=4 flags TX=0x80 RX=0x100
CAN_ISOTP socket unavailable: errno=97
~~~

对于假设500 us的测试阈值，照旧文档直接传500会小1000倍，100 us间隔被错误接受；正确值500000 ns。499999 ns低于正确阈值而500000 ns等于阈值，断言分别拒绝/接受。u32纳秒参数若由整数微秒转换，最大4294967 us；4294968 us及UINT64_MAX先拒绝，保留既有输出，不发生窄化回绕。此为实际Host换算/比较测试，不是内核调度、FC报文时序或设备实测。创建CAN_ISOTP socket实测errno97，不绑定、不发帧；未验证任何真实客户参数、Windows驱动或目标MCU。

**可执行复用。** 诊断工具配置明确区分物理时间单位、线上编码、驱动原生单位、是否启用覆盖、适用方向及接口版本；对有矛盾的手册、头文件、实现优先固定实际目标实现并寻找上游更正，保留冲突及证据，不把新文档直接移植给旧驱动。检查换算前范围、目标u32边界、等于阈值与低于阈值；覆盖选项仅用于明确授权的测试合同，正常诊断遵循实际FC/协议。不从Linux结论推断其他平台或客户要求。本轮已回读 main efa4e32f58a0688457aac4fc206021dfff7653f5 的 [知识CI原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51055855052/job/157639520427) 126/126、runtime跳过及前序 [完整Windows原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51032271101/job/157559194375) 456/456、两种归档上传；未运行最新Desktop。独立原件消费不等同于独立模型盲接续、真实第二主体或用户现场。原评分23/32（严格22）不变。

## 24. Cross-environment receive snapshots and ISO-TP socket boundary（2026-12-22 UTC）

**复查范围。** 从固定 main 6d153534bfe5bf97c3978597f3c56be481ab31ee 取得 §22 Python 原件（SHA-256 `0a7a25df3cad60d70e18d7e670fa44d90bb009700f458f8bbb044335c42d63b2`）与 §23 C 原件（SHA-256 `04df5ebf2df24e9e91347166a5c2136cceb570a9ad2f26c441eee398a0fc7bce`），在 WSL 6.18.33.2、Python 3.14.4、GCC 14.2.0 分别执行。固定 §22 原脚本在第一批断言失败，不能将上游 Linux 6.18.64 的一次成功直接当作跨环境可复现。

**实际反例及根因。** 保留原脚本，只在本地诊断副本打印接收结果并把“预期数据不足”改为继续下一轮。三轮受门控的空读均在后续收到数据。第一批在三个运行中分别收到34、22、41帧，`SO_RXQ_OVFL` 快照在同一批内分别出现 `None→12→27→54→66`、仅 `None`、`None→24→37→50→55→59`；两个独立尾部探针都报告与缺失数相同的最终计数。第二轮有运行观察到从上批78递增至112，最终探针为112。失败原因是原谓词要求批内每个 cmsg 都等于进入该批前的 `prev`，而实际快照可在批内逐步递增；相邻包也可能无 cmsg 或带旧值。计数证据与固定规范吻合，过严的断言导致“不确定”被误报成实验失败。

**最小判据修正。** 保留完整脚本其余逻辑、两个后续探针、缺探针必须返回未知及所有 ID/最终快照检查。将批内 cmsg 检查从“必须等于旧基线”改成“若存在则处于旧基线与本批独立测得最终值之间，且按接收顺序不下降”：

~~~python
snapshots = [c for _, c in got if c is not None]
...
and all(prev <= c <= prev + missing for c in snapshots)
and all(a <= b for a, b in zip(snapshots, snapshots[1:]))
~~~

原件不变，修正规则在独立诊断副本 `rx_loss_window_v2.py` 中实跑，SHA-256 `13516c7c02a124f16cb49d9d61f184f94682a39ed9fe5cd7cef7384d3d3d85ca`。三轮均通过有界反例并保留缺探针为未知：`trial 1 batch1 (59,59,59) batch2 (35,94,94)`、`trial 2 batch1 (68,68,68) batch2 (53,121,121)`、`trial 3 batch1 (38,38,38) batch2 (38,76,76)`，重复快照增量均为0。数量随 WSL 调度显著变化，不能固化为产品常量。完整固定源、诊断源和日志在本机证据目录；未将同一执行者复现称为独立实验主体。

**ISO-TP Host 边界。** §23 固定 C 原件在该 WSL 环境以 `gcc -std=c11 -Wall -Wextra -Werror -O2 -fsanitize=undefined` 编译，算术、阈值与 u32 边界断言全通过，无 sanitizer 诊断。`socket(PF_CAN, SOCK_DGRAM, CAN_ISOTP)` 此处成功创建，程序未绑定接口、未设置客户参数、未发送帧。与上游 Linux 6.18.64 环境的 errno 97 不同，只能说明本 WSL Host 能创建该 socket；不表示存在 CAN 接口、总线、驱动时序或设备验证。

**适用范围与评分。** 批内快照随丢包变化时不应要求所有帧携带同一基线值。若快照回退、越出由最终探针确认的范围、探针缺失、ID 不完整或实际协议没有安全的独立结束合同，仍报告未知。该条件只适用于构造的本地 UDP 诊断；禁止向客户 CAN 总线擅发探针。真实 CAN、目标 MCU、波形 UI、负责人 profile/DPI、独立接续与第二授权主体均未验证。原八维23/32（严格知识22/32）不变。

### §24 独立再消费：批内缺元数据与完成证据（2026-12-22 UTC）

固定 main `94f613cb135b9f8e3e6c161a770de614a0825d4d`，实际回读当前 Skill、本节、§22 固定实验及 W06/W08/W12 合同。旧 Skill 把“缺 cmsg”与“缺探针”一概称为未知，但 §22 和 §24 的实际谓词不是如此。根据 [Linux socket(7)](https://www.man7.org/linux/man-pages/man7/socket.7.html)，SO_RXQ_OVFL 是 socket 生命周期累计丢包的附属快照，不是每帧损失。批内 cmsg 缺失本身不提供零丢包证据；在有独立序号和两个尾部探针的受控实验中，仍可能确认整批损失。这里不改变实际生产协议或扩大验证适用性。

**本轮真实 socket 复跑。** 从 §22 Markdown 代码块逐字提取 LF 版，SHA-256 实际为 `0a7a25df3cad60d70e18d7e670fa44d90bb009700f458f8bbb044335c42d63b2`，与原件记录一致。以本节最小谓词修正重建第二份脚本（在 `missing = 100-len(ids)` 后增加 `snapshots = [c for _, c in got if c is not None]`，将原 `all(c == (prev if prev else None) for n,c in got)` 换为本节两项 all 条件，其余原脚本不变）；本轮重建文件 SHA-256 为 `542a03ab4a0f93eae7a458a26ec7eda453177c970d0ea2e58251ee6ee5ba9506`。该字节身份不同于前序 WSL 诊断副本，不能声称取得或复跑了其本机原件。Linux 6.18.64 / Python 3.13.5 上，两份脚本分别实际运行三轮，均退出0；每轮输出 early=empty later=1、batch1 (91,91,91)、batch2 (91,182,182)、repeat_deltas 0 0、missing_probe=unknown。本环境没有重现 WSL 批内递增的真实调度反例。

**独立判据反例。** 对两份脚本实际 `check_batch` 仅替换 `send` 和 `receive_window` 为注入函数（不是 socket 实测）：base=0、prev=0，正常序号为0至9，两个尾部探针为 (100,90)、(101,90)。逐项检查返回值：

| 批内/尾部输入 | §22原谓词 | §24重建谓词 |
|---|---|---|
| 批内10个 cmsg 均 None，正常探针 | (90,90,90) | (90,90,90) |
| 批内 [None,0,3,None,3,20,None,30,70,90]，正常探针 | None | (90,90,90) |
| 上行末值改60（回退） | None | None |
| 上行末值改91（越界） | None | None |
| 全部 None，第二探针缺失 | None | None |
| 全部 None，第二探针累计值91 | None | None |
| 批内10个重复ID 0，正常探针 | None | None |

复现注入方式：只执行脚本 `print('kernel'` 之前的函数定义；每次令 `send=lambda *args:None`，`it=iter([frames,probes])`，`receive_window=lambda *args:next(it)`，调用 `check_batch(None,None,0,0)`。不要把该注入序列说成 WSL 或 CAN 实测。已修正现行固件 Skill，明确可省略的批内快照与必要的独立结束证据不是同一种条件；缺探针、矛盾、回退或越界仍未知，禁止擅自向客户总线发探针。

**实际接续断点（待综合认识维护者处理）。** 本轮读取固定 PROJECT_VIEW（blob `191973f6dba3401e8a368e94a8ab47a053117afd`）。knowledge 已陈述 WSL 批内递增修正，但其 evidence 和 embedded-engineering-evidence.sources 前两项仍是 b7e1e048d572709a270ec2661b712cbc33db65ca 的 Skill / 研究（blob 分别 `8552e531d63b1e4b82bdd4b92e796b876bf8aae3` / `7de56409fbd1977ca3ac26c86a874b2584583dba`，均没有§24）。实际 portablePictureContext 与简明 pictureContext 只展开这两项；本轮逐项读取证实短接续所给的固定原件无法恢复该新判断。既有测试只核对首读原件与已登记 basis（同为 b7e1e04）一致，因此在旧依据内部仍可通过；并不是新判断已被原件支持。§24 和新投影最初同在 [a25a9f8](https://github.com/ch3758134-prog/Project-AI-Sys/commit/a25a9f84bc8239ebc0828ecb09d647658e36d9f4) 写入。实际 [旧依据至 a25a9f8 的比较](https://github.com/ch3758134-prog/Project-AI-Sys/compare/b7e1e048d572709a270ec2661b712cbc33db65ca...a25a9f84bc8239ebc0828ecb09d647658e36d9f4) 有8个提交、19个变更路径，包含生产代码；不可为消除提示或使测试通过而直接重设全局 basis。建议按正式认识合同先复核这些实际变化及后续主线差异，再以已共享的本次修订固定原件同步调整专业领域、产出首读顺序和相符的实际认识依据，保留全部历史 source ID，并用真实 W09 剪贴板与专业消费者回归确认新原件到达。此次不擅改其他执行者维护的整体投影或 STATUS；旧首读缺口仍在，不能宣称接续已修复。

**本轮版本证据。** [94f613c 完整 Windows 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51121115122/job/157866836482) 独立回读 465/465、0失败/0跳过，构建、两次 W09 剪贴板和隔离 Windows archive 成功；前序 [39b7a90 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51109724561/job/157826745593) 464/464。正式管理104条，blob ab7b616e96294264e82e061647ce4299ab9ca8dc。本轮容器直接 git 访问 GitHub DNS 失败，以连接器固定对象回读；未执行完整 Desktop 或其他模型盲接续，也未在原用户环境、真实 CAN/WSL 或第二真实授权主体复验。原八维23/32（严格22）不增加，不代表 C4 接受或正式发布。

## 25. RSA signature wire-length contract（2026-12-22 UTC）

**独立专业消费。** 固定 main `e41f8d0a42acfe7279d39bab1d18b0194e48e87d`，回读 W06/W08/W12、固件 Skill §5 及已有 §10 稀疏镜像验签边界。此次仅研究公开协议和合成 Host 输入，不接触客户密钥、固件或其他项目。固定公开规范 [RFC 8017 §8.2.2](https://datatracker.ietf.org/doc/html/rfc8017#section-8.2.2)、[§5.2.2](https://datatracker.ietf.org/doc/html/rfc8017#section-5.2.2) 与 [§9.2](https://datatracker.ietf.org/doc/html/rfc8017#section-9.2)：RSASSA-PKCS1-v1_5 验签先检查签名长度等于模数的字节长度 k，再检查整数代表值在合法范围，最后核对完整编码消息。RSA-2048 的 k=256；前导零是签名字节串的一部分，不是可忽略的传输填充。不得将数学整数相等视为线协议输入相等，也不应仅比较解码后的摘要。镜像范围、验签时机及失败策略仍取实际批准需求。

**实际实验。** Linux / Python 3.13.5 / cryptography 46.0.4 / OpenSSL backend 3.5.5，使用两把临时生成的 RSA-2048 测试密钥，分别搜索合成消息至实际签名以零字节开头（索引382、79），各执行以下七项真实库验证：正常256字节通过，去首零255字节、额外首零257字节、消息改变、签名位翻转、256字节整数代表值等于 n、空签名均拒绝（14/14符合预期）。两种长度异常与正常签名转换成整数后相等，证明必须独立保留实际字节长度；不是现有客户 Bootloader 漏洞证据。仅公开第二轮测试公钥、签名和消息，未保留或共享私钥。

**固定向量及复跑方法。** 以下公开合成向量不需要重新生成密钥，不得用作产品信任根。运行需 cryptography；没有设备操作。

~~~python
import base64, hashlib
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.exceptions import InvalidSignature
pub = serialization.load_der_public_key(base64.b64decode(
    "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyncFV9Q5JyDYdrkaLph5wzGQA8jiD8uR4JAcZ7rUNvQzyYQaDxRLbJq2pSsXV+/Jq9Dm/FnuM+c+iApRmRNIeCJFzv8asZ+uWPK63221xyAG0TegO8R6OFBfPl4icERM1iV58ASrjTHAcqf+a8aOemC4jXbvJchklzxtcDVbSVDUQqhF3w7UBBjpPPVc5cz8+8BxEVFoB3p0UllfIxhhDfpD4oVPrtqKV2Dvl9F0xnTX+iOVEZUM89MnwLymb+Wv1A3kpQEZjKUMWatSLLV3z7DuCYVVLZ/+gftHrpjoGx6E2o13Kz+6t7+Rv3NEBy1T86sghfmY4V0zVSsUlRc+QwIDAQAB"))
sig = base64.b64decode(
    "AB3ZEYQ21S01ViTzMiz7cLSmSmiXCQPE/HneSOjPFU6jplqUR5pIXJxyENHBknGt/gqZN+kv+08l6D5uPV15zaXQtbtfoh1zTaL40RC977bQ/3TxZLOZVANtqk4J/8/IHCCR0j5uCiIjFe/Ie/mvgE0ayB5MZbWo8M7LxlN6me1sfeIwzjRCFQy+9tBFNG+8v3S9FHIg4jhGMpBsH+VEgBViJrId/kUYTOw8qPFG9it+zg2h2jCcl+9t88pDSaBPIf9qbnCs2pwvjSYJ23mn6Ob5dvQYYRvPPg1mpL7nnaEhccNw3eNRIUWSWkilipkVzgLMQHhhx/sFRymwcxap1Q==")
msg = b"PAIS public synthetic image 79"
assert hashlib.sha256(msg).hexdigest() == "cab9d1a5eabf5eb15c53a2aad59adb9b18d1b5ec2f9cf59d7d9a67e87dc52980"
assert hashlib.sha256(sig).hexdigest() == "f91b5b8680c2b8ee0e77f8e1c0397ac57317eb294618cbe93828468b1eea3920"
n = pub.public_numbers().n
k = (n.bit_length()+7)//8
assert k == 256 and len(sig) == k and sig[0] == 0
assert int.from_bytes(sig) == int.from_bytes(sig[1:]) == int.from_bytes(b'\0'+sig)
cases = [(sig,msg,True),(sig[1:],msg,False),(b'\0'+sig,msg,False),
         (sig,msg+b'!',False),(sig[:-1]+bytes([sig[-1]^1]),msg,False),
         (n.to_bytes(k,'big'),msg,False),(b'',msg,False)]
for s,m,expected in cases:
    try:
        pub.verify(s,m,padding.PKCS1v15(),hashes.SHA256())
        result = True
    except InvalidSignature:
        result = False
    assert result == expected
    print(len(s), result)
~~~

**消费与限制。** 当前投影的专业首读固定于 87e93bd（含§24，不含本节）；不为新增实验擅自重置全局认识 basis。e41f8d0 的 portablePictureContext 已将实际比较及关联变化路径带入便携接续；下一次同步应提示固件 Skill 和研究原件的变化，从当前固定版本按需读本节，而非把旧版本解释为最新。实际独立回读 87e93bd...e41f8d0 为7个提交、9个净变化路径；[a8f1ed95 完整 Windows 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51186665277/job/158095007120) 473/473、0失败/跳过、两次 W09 剪贴板与归档成功；e41f8d0 的 runtime 在核对时已通过构建、全测、实际桌面 Git，归档仍运行。正式104事件原件 ab7b616e 不动。当前研究不是目标 MCU、实际签名工具或另一独立模型的验收；原八维23/32（严格22/32）不变。

## 26. RSA message versus prehashed digest API contract（2026-12-23 UTC）

**独立消费和问题。** 固定 main [a829e406](https://github.com/ch3758134-prog/Project-AI-Sys/commit/a829e4068eff8e69a72392a940766518a90bf777)，回读 AGENTS、STATUS、INDEX、W01–W12、C4、实际管理104条（blob ab7b616e96294264e82e061647ce4299ab9ca8dc）及 §10/§25 与 FIRMWARE §5.2/5.5。完整Git树376项、未截断。选择签名工具与内存受限固件常见的接口边界：先流式计算 SHA-256 再调用验签库时，32字节摘要不是原始消息，不能交给会再次计算 SHA-256 的接口。摘要长度相同也不能替代算法身份或签名编码检查。参考实际阅读的 [RFC 8017 §8.2.2](https://datatracker.ietf.org/doc/html/rfc8017#section-8.2.2)、[§9.2](https://datatracker.ietf.org/doc/html/rfc8017#section-9.2) 及 [cryptography 46.0.4 RSA verify](https://cryptography.io/en/46.0.4/hazmat/primitives/asymmetric/rsa/#cryptography.hazmat.primitives.asymmetric.rsa.RSAPublicKey.verify)（原始消息与 Prehashed 入口）。不将 Host API 名称推定为实际 MCU 库的接口。

**固定原件复跑。** 从当前 §25 回读公钥、签名及合成消息，实际核对签名、消息 SHA-256 与该节记录一致，无私钥、未生成新密钥。Linux 6.18.64、Python 3.13.5、cryptography 46.0.4、OpenSSL backend 3.5.5。原七项验证逐项重跑，正常通过、其余六项拒绝（7/7）。在同一变量 pub、sig、msg 上追加以下代码（不修改原向量；本次合并运行脚本 SHA-256 90460da7ca040c64ce3671bbd980ff4c69e7a4bd414b737e683a301fb6cc77dd，含新增 utils import 和下列追加段）。实际退出码0：

~~~python
from cryptography.hazmat.primitives.asymmetric import utils
digest=hashlib.sha256(msg).digest()
for step in (1,2,7,64):
    h=hashlib.sha256()
    for pos in range(0,len(msg),step): h.update(msg[pos:pos+step])
    assert h.digest()==digest
    pub.verify(sig,h.digest(),padding.PKCS1v15(),utils.Prehashed(hashes.SHA256()))
    print('stream',step,'valid')
for label,data,alg,expected in [
    ('raw',msg,hashes.SHA256(),'valid'),
    ('prehashed',digest,utils.Prehashed(hashes.SHA256()),'valid'),
    ('double-hash',digest,hashes.SHA256(),'invalid'),
    ('raw-as-digest',msg,utils.Prehashed(hashes.SHA256()),'length'),
    ('hex-digest',digest.hex().encode(),utils.Prehashed(hashes.SHA256()),'length'),
    ('wrong-algorithm-same-length',digest,utils.Prehashed(hashes.SHA3_256()),'invalid'),
    ('wrong-digest',hashlib.sha256(msg+b'!').digest(),utils.Prehashed(hashes.SHA256()),'invalid'),
]:
    try:
        pub.verify(sig,data,padding.PKCS1v15(),alg)
        result='valid'
    except InvalidSignature: result='invalid'
    except ValueError: result='length'
    assert result==expected,(label,result,expected)
    print(label,result)
~~~

实际追加 stdout：

~~~text
stream 1 valid
stream 2 valid
stream 7 valid
stream 64 valid
raw valid
prehashed valid
double-hash invalid
raw-as-digest length
hex-digest length
wrong-algorithm-same-length invalid
wrong-digest invalid
~~~

**可复用工程合同。** 在签名工具、Boot SHA 计算、验签函数边界明确输入是原始字节流还是已完成的二进制摘要；同一镜像不同分块必须与单次哈希相同，且两种正确接口的验签结果一致。SHA-256 摘要为32字节而非64字节十六进制文本，已摘要入口仍必须使用正确算法标识及完整签名验证；不要以验签失败后自动换算法、自动重新哈希或忽略长度作为兼容策略。按实际批准的镜像范围、库及验签时机实现。本例不证明任何实际产品错误。

**实际接续核对。** 当前 PROJECT_VIEW blob 16665014171967c12c162d39dc12ed23671f1788 的 basis 仍为87e93bd；实际 PROJECT_STRUCTURE 的 knowledge 关联 v1-w02、v1-w06、s2-assets。阅读 a829e406 的 project-picture.ts 两类接续消费者与 changedEvidenceTargets，再用实际 [固定比较](https://github.com/ch3758134-prog/Project-AI-Sys/compare/87e93bd1162e2d86b4bcf1bfd0e811de38ad8f86...a829e4068eff8e69a72392a940766518a90bf777)（10提交、11净变化路径）及真实投影的数据级重算，不是 Desktop 执行：整项目前三个终点依次为 system-reassessment、FIRMWARE、embedded-capability-review；W06 范围前三个为 FIRMWARE、embedded-capability-review、STATUS。实际固定回读两个专业终点（blob a5d4a4512fd852c97701f3cbe391286a4c9da9ab / 8a45e079fa07777e6f0742f69233ff334471b8fb）含§25，而旧首读原件（82c4643ae69b30c7e7ebdfcdbe55b79d9b20f384 / d9e607ca5a6c944a7f7e292d8709afcad0f0638d）没有。依该新定位路径得到向量并实际验证了新增接口反例，证明专业原件可复用；并非本轮真实剪贴板输出或另一模型盲测。不得因比较提示而擅自变更整个认识 basis，后续应从新固定 HEAD 实际回读本节。

**独立CI及边界。** [e41f8d0 Windows 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51196127666/job/158127463765) 473/473、0失败/跳过、两次W09及归档成功；[9bd2c17 knowledge 原始日志](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51197754253/job/158132856993) 126/126、runtime跳过。af3797c runtime 已取消；[a829e406 runtime](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51207212224/job/158164751821) 核对时已通过构建、全测、实际桌面 Git 工作流及审计，归档进行中。本轮容器直接 GitHub DNS 仍失败，固定资料通过连接器获得；未运行完整新版 Desktop、实际 MCU/CAN、真实第二授权主体或另一模型盲接续。保持原八维23/32（严格22/32），不视为正式接受。正式104事件与其他项目未修改。

