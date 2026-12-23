# 当前研发状态

## 当前接续（2026-12-23 UTC）

**基线与保护现场。** GitHub main、origin/main 与干净接续工作树已核为 587b6fd47860665a8d6b7679fff6adc8a1affa52。当前树位于 D:\08_DevCache\Project-AI-Sys Desktop main-e2fc061，已回读远端提交和全部三个源码 blob，工作区干净。原 main-ed85a8b 工作树仍停在 be56142aae0a5d4f83c20b91afa0c6a074ad50d1，有7项修改，领先远端92个提交、落后17个提交。本轮只读取原树的 Git 状态和 SHA，没有读取或改动原树文件。

**工程结果。** b480c590073d22257454aab9448d4c53cb7e60ce 为登记的同仓工程引用增加精确比较数据，保留分支 HEAD，并在比较不可用时明确报告。后续提交 587b6fd47860665a8d6b7679fff6adc8a1affa52 在已有项目图增加到固定 SHA 差异页的入口，改动限定于项目图、比较模型与对应测试，没有改变依赖锁。

**真实固定引用关系。** GitHub 当前 work/1-controlled-orchestration 为 6c7d0b2dd8e46825eb8010d09dd869115335f5be。实时比较它与 main 的 587b6fd47860665a8d6b7679fff6adc8a1affa52 得到共同祖先为管理引用，main领先353、反向提交为0。旧 C4 候选 21bf89d62aa204289c3ed2415696f9c90a4c901a 与当前 main 比较时领先354、反向提交为0，共同祖先为该候选。这些是精确 Git 历史关系，不表示分支已交付或负责人已验收。

**构建和回归。** 固定差异入口后的本地 npm run build 成功，npm test 为481/481通过。Windows runtime CI 51329642391 对587b6fd精确检出、受控锁安装、完整构建、全部测试、Electron Git 工作流、依赖审计和隔离Windows归档全部成功。前置提交 b480c59 的 runtime CI 51327113707 也成功。Vite仍报告大于500 KB的chunk，入口约1.24 MB；未将构建警告或chunk尺寸解释为实际用户体验提升。此次未用Computer Use，也没有实测负责人原profile或新入口点击。

**知识消费回归。** 首次文档更新提交 4b0c5efe37ddf58b2cb71fabd19a884596220906 的 knowledge CI 51332743819 为126/128。它发现 STATUS 没有保留完整Windows CI的原有可解析标记，认识投影的验证/交付首读仍指向旧CI，且研究前言删掉了固定完整前序入口。没有修改或放宽测试。随后恢复旧原件定位、更新首读顺序及版本事实，本机 workspace 专项回归24/24通过，认识结构和130项本仓共享引用预检通过。

**下一项判断。** 开放的 Issue #3 还要求查看固定交付之间的差异和实际验收证据。当前共享 PROJECT_MANAGEMENT.json 的106条事件没有 delivery 或 acceptance 命令种类，不能据此推断本机资料也没有交付记录。下一步沿实际本地交付模型、固定版本及验证回执核对是否共享同一来源，再决定最小产品工作；不会以分支比较替代交付，也不写入其他项目仓库。
## 核实过的版本

- **最新完整成功：[CI 51329642391](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51329642391)。** 精确验证提交587b6fd47860665a8d6b7679fff6adc8a1affa52，包含锁文件、干净安装、build、全测、Electron Git流程、依赖审计及隔离归档检查。
- **本机全量回归。** 同一提交工作区源码通过 npm run build 及 npm test 481/481。无依赖安装或锁文件改动。完整原始日志保存在本机独立证据目录 D:\08_DevCache\Project-AI-Sys Local Evidence\main-branch-ref-compare-20261223，该本机目录未纳入共享来源。
- **文档消费回归。** 4b0c5ef 首次文档接续的 knowledge CI 51332743819 为126/128，定位到当前验证首读和固定研究前序引用未随摘要一同维护。恢复消费者合同后，本机 workspace.test.ts 24/24通过，project-view结构检查及共享引用预检130/130通过。
- **前置工程引用变化。** b480c590073d22257454aab9448d4c53cb7e60ce 增加同仓管理 SHA 与登记分支 SHA 的关系数据，CI 51327113707 成功。587b6fd增加固定差异入口，CI 51329642391成功。
- **本地工作树保护。** 当前链接工作树干净并与远端 main 完全相同。独立旧工作树 be56142 的7项未提交修改及92个本地独有提交均保留，未与其17个落后提交进行合并。

## 未取得的证据

八维仍为 23/32，严格知识口径 22/32。缺少另一执行者的盲接续、第二真实授权主体、负责人原档案及实际 DPI 操作、跨任务质量与成本对照。28 分和对应独立证据仍是集中查看条件，本轮没有宣布 C4 通过或正式发布。详见 [C4 验收](verification/C4_CONVERGENCE_ACCEPTANCE.md) 与[研究首节](research/system-reassessment.md)。
