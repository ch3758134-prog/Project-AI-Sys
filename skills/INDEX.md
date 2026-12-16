# 能力发现目录

框架实际版本以项目声明的不可变 commit 为准。以下 Skill 是可读取的文本能力，不依赖客户端原生安装。每项正文位于同名目录。先根据任务匹配描述，再加载正文及必要参考；未命中不必加载。跨仓库读取时沿用项目声明的框架 ref。

| Skill | 激活条件 |
|---|---|
| [project-context](project-context/SKILL.md) | 新项目、接手、继续任务、认知缺失或重大矛盾 |
| [system-research](system-research/SKILL.md) | 技术研究、根因调查、替代方案、已有系统认识修正 |
| [system-design](system-design/SKILL.md) | 产品、架构、详细设计、系统行为或系统性重构 |
| [engineering-decision](engineering-decision/SKILL.md) | 技术取舍、共同决策、重大变更、授权不确定 |
| [delivery-engineering](delivery-engineering/SKILL.md) | 开发、重构、调试、集成、Git、版本发布 |
| [quality-review](quality-review/SKILL.md) | 独立审查、测试、质量评估、交付判定 |
| [knowledge-management](knowledge-management/SKILL.md) | 留档、设计变更、交接、知识矛盾及文档维护 |
| [project-progression](project-progression/SKILL.md) | 规划、持续推进、优先级、阻塞、目标收敛 |
| [embedded-engineering](embedded-engineering/SKILL.md) | MCU、固件、硬件接口、实时、Boot、汽车电子 |
| [desktop-engineering](desktop-engineering/SKILL.md) | 桌面软件、工业上位机、设备交互 |
| [mobile-engineering](mobile-engineering/SKILL.md) | Android/iOS、移动交互、手机端应用 |

## 组合示例
- 新会话接管：project-context + project-progression；按目标追加专业能力。
- 整体重构：project-context + system-research + system-design + engineering-decision + delivery-engineering + quality-review + knowledge-management。
- 现场故障：system-research + 相关领域 + delivery-engineering + quality-review；有新有效认知则更新知识。
- 新产品：project-context + system-design + engineering-decision + 对应领域；不要求所有工作一次完成。
- 长期研究：project-context + system-research + knowledge-management + project-progression；没有软件时跳过软件专属流程。

新增 Skill 必须有清楚的适用条件、实际方法和输出标准；使用 name 与 description frontmatter，避免同名能力和含混依赖。框架核心规则高于具体方法；项目事实由项目决定。
- 持续专业研发与多会话成果交换：[协作协议](../orchestration/COLLABORATION.md)。嵌入式专业方法含目标工程、运行模型、驱动和实测证据的具体工作方法。
