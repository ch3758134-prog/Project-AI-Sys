# 当前研发状态

## 当前接续（2026-12-23 UTC）

**基线与保护现场。** 本轮起点时 SSH 和 GitHub 回读 main 均为 `421a6c01e317c2768ae171965cdb7c6b7599ba9c`。安全工作树位于 `D:\08_DevCache\Project-AI-Sys Desktop main-e2fc061`，起点 HEAD 与远端一致。原工作树 `main-ed85a8b` 仍停在 `be56142aae0a5d4f83c20b91afa0c6a074ad50d1` 并保留 7 项修改，未触碰。没有创建分支，也没有把原工作树改动带入本次提交。

**实际工程结果。** `2b85269` 增加主要产出绑定两个同仓、不同且固定的提交来源，并生成精确 GitHub 差异地址。端点只可选自该产出已登记来源，移除端点会一并移除关系。ProjectPicture 和产出维护页使用同一共享模型，保存路径有原子更新及精确读回。`421a6c0` 修正了 Electron 验证脚本，当前精确 SHA 的 Windows runtime CI 51360497997 通过构建、485/485 测试、Electron 总览与详情比较入口、Git 操作路径及隔离 Windows 归档检查。

**版本比较的边界。** UI 只展示 GitHub 上两个固定提交的代码差异，不推导构建、测试或负责人接受。自身项目记录保留上一 C4 固定候选 `21bf89d62aa204289c3ed2415696f9c90a4c901a` 与当前源码 `421a6c01e317c2768ae171965cdb7c6b7599ba9c`。CI 通过证明特定 SHA 的技术路径，不证明负责人已经接受产品。

**安全复核。** 421a 精确 CI 的完整 `npm audit` 将 12 个开发依赖包标为 high，均来自同一项 [GHSA-rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp)，影响 plist `<5.0.1` 的二进制解析器。`npm audit --omit=dev` 为 0。根据 Electron 官方 2.7.3 发布说明，此版本通过 namespace import 迁移到 plist 5。安全工作树中的锁文件已按现有范围仅将 `@electron/osx-sign` 从 2.7.2 更新至 2.7.3，并添加其专属 plist 5.2.2 锁项。只读锁审计从 12 个 high 包路径降至 11 个，omit-dev 仍为 0。`@electron/packager` 20.3.1 与 `@electron/universal` 3.0.6 仍声明 plist `^3.1.0`，所以完整公告风险未清除。当前工作树的完整 npm ci、构建、全测和 Windows smoke 尚待 CI 复验。

**知识纠偏与验证。** 先前 PROJECT_VIEW 曾将锁定的 plist 3.1.1 表述为不含受影响解析器，这与当前公告和包源码不一致，已撤回该判断。此前 runtime CI 51356487734 的详情断言失败，是 smoke 只读取首个“编辑”按钮；改为遍历所有详情按钮后，51360497997 对相同产品路径实测通过。旧工作树所链接的 `node_modules` 不是本工作树的隔离安装，故本次以受控锁的 GitHub CI 作为完整构建与测试证据，不把共享依赖上的本机命令冒充隔离复验。

**下一项判断。** 先对 `osx-sign` 2.7.3 的最小锁变更执行受控 npm ci、完整 build/test 和 Windows Electron smoke，并读回更新后的 audit。若通过，保留其已修复路径，再等待或评估 Forge、Packager、universal 对 plist 5 的兼容发布，不用不兼容 override 清零报告。随后继续沿正式提交、验证和负责人接受数据流查缺，不填造接受事件。
## 核实过的版本

- **最新完整成功：[CI 51360497997](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51360497997)。** 精确验证提交 `421a6c01e317c2768ae171965cdb7c6b7599ba9c`，受控依赖、build、485/485 全测、Electron 总览及详情固定比较、Git 流程、依赖审计和隔离 Windows 归档 smoke 全部通过。当前 osx-sign 锁更新尚未纳入此完整证据。
- **本机专项结果。** 在 0ff39cd 内容上，固定比较专项 51/51、ProjectView 与 workspace 回归 37/37。本机安全工作树使用指向保留旧工作树的 `node_modules` 链接，不能作为隔离安装证据。完整构建和 485/485 的当前依据是精确 SHA 的受控 Windows CI。
- **安全审计。** 421a CI 的 omit-dev 审计为 0；全树存在 12 个 high 包路径，归并为单一 plist 公告。本轮锁文件候选只更新 osx-sign 路径，lock-only audit 实际变为 11 个 high，仍属未验证候选。没有运行 `npm audit fix`。上一轮 0ff39cd 详情 smoke 首次失败及 421a6c0 修复通过的过程保留在两次 CI 记录中。
- **知识消费纠偏。** 4b0c5ef首次文档接续知识CI失败于2/128。72ed3a8恢复最新完整Windows CI首读和固定完整研究前序后，knowledge CI 51336309298成功。86ff7c3的全量runtime CI随后验证候选提交和运行证据首读断言。
- **旧工作树保护。** 独立main-ed85a8b仍保留be56142及7项修改，没有覆盖或合并。安全工作树从SSH确认的main继续研发，更新通过正常快进写回唯一main。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。
