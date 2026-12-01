# 开源参考及初步取舍

调查日期：2026-11-30。本轮核对公开仓库说明、相关文档及能力结构，未全面审计源码或运行测试。框架正文为独立撰写，没有直接引入第三方脚本或原文文件。未来复制代码或文本时需另行核查具体版本许可、署名和依赖。

| 来源 | 吸收的设计机制 | 本项目取舍 |
|---|---|---|
| [Agent Skills](https://github.com/agentskills/agentskills) | Skill 元数据与按需展开 | 以目录显式发现，网页端主动读取 |
| [Memory Bank](https://github.com/dapi/memory-bank) | 长期工程知识、治理与领域分离 | 简化分类和入口，不要求固定全套目录 |
| [agentic-dev-skills](https://github.com/one-aalam/agentic-dev-skills) | 接管现有项目、设计知识与决策沉淀 | 作为共同研发能力，不依赖特定客户端 |
| [OpenSpec concepts](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) | 当前规范与变更记录分离 | 初版仅定义知识状态及合并规则，不安装 CLI |
| [arc42](https://github.com/arc42/arc42-template) | 架构描述的多视角完整性 | 依据项目需求选用，不强制所有章节 |
| [Harness Engineering](https://openai.com/index/harness-engineering/) | 仓库作为知识中心、短入口与详细知识链接 | 无本地运行环境时使用显式 GitHub 读取 |
| [Superpowers](https://github.com/obra/superpowers) | 设计研究、系统调试、验证 | 不照搬强制流程或代理运行要求 |
| [Addy Osmani agent-skills](https://github.com/addyosmani/agent-skills) | 按生命周期组织专业能力 | 初版以精简通用 Skill 覆盖任务类型 |
| [Embedded Agent Skills](https://github.com/brunofbloq/embedded-agent-skills) | 架构、实现、验证的嵌入式专业视角 | 独立专业入口，具体工具链按项目调查 |
| [WPF Samples](https://github.com/microsoft/WPF-Samples) | 桌面平台实例参考 | 不限定桌面技术栈 |

待进一步研究：专业移动端框架、桌面及嵌入式深度专业 Skill、真实项目接管失败模式、自动化校验工具及版本维护。

