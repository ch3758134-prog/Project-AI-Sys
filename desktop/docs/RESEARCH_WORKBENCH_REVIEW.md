# 专业研究工作台复审：从文档显示转向可追溯研究
基线 d0521753d8a25ba79c3e879dc34bbc22cbad040c；考察日期 2026-12-08（美国当地日期）。本文细化已批准 W02/W05–W07/W09–W12，不新增共享权威、不改变事件合同、不批准正式接受或发布。
## 1. 产品判断
工作台应让使用者从项目问题进入原件，形成可检查认识，再决定是否需要工作，最后把成果及新的认识带回同一项目。阅读、笔记、正式工作、成果接受是不同的动作；不要求每次读资料都新建任务，也不把读过的内容等同于确认的结论。
三空间继续保留：项目管理以目标/领域/工作为主；资料空间以原件、专题、版本、摘录为主；工程空间以文件、符号、差异和实际 IDE 为主。跨空间使用同一对象与来源身份，不另建平行知识库。
## 2. 真实源码发现与处理优先级
|编号|源码证据|实际缺口|处理|
|---|---|---|---|
|R01|package.json、vite.config.ts、markdown-plugins.ts、DiagramBlock.tsx|最新依赖与完整 Electron 渲染尚无当前构建证据，隔离帧不等于已通过安全测试|P0 固定候选构建/全测/实际隔离测试|
|R02|Reader.tsx、CodeView.tsx|原文和渲染仅并排，无行段映射、双向定位；HTML 显式 id 与跨文件初始锚点不统一|P1 解析节点源位置、统一锚点解析与同一文档联动|
|R03|PdfReader.tsx|仅单页 canvas；必须打开另侧提取文字才可引用；没有文字层、连续滚动、页内命中定位；每次搜索从第1页重新提取|P1 采用 PDF.js viewer/display 层，先可选文字与精确跳转，再连续虚拟分页和增量缓存|
|R04|CodeView.tsx|Monaco 只读着色、查找与差异，C/C++/C# 无工程级语义导航；匿名 model 缺少真实文件身份|P1 符号大纲、文件路径和文本匹配；后续可选真实语言服务|
|R05|main.ts register search|只扫描部分扩展、4000文件/1000目录/300结果，未返回覆盖或跳过信息；文本命中不能标记为语义引用|P1 搜索覆盖、取消、分批反馈、路径/符号/正文区分|
|R06|index.tsx globalHits、WorkspaceView.tsx searchHits|全局查找已登记/读取的管理字段及记录；工程正文、PDF、未读仓库文件不在同一覆盖范围，正式工作进展字段也不全|P1 合并已有范围，匹配摘要与精确打开；P2 原件全文索引|
|R07|WorkspaceView.tsx excerpt/create/save/contextLink|有正式定义时选区跟进直接建正式工作；普通笔记主要保存正文和部分来源字符串，缺少可返回的结构化原文定位|P1 低成本摘录/笔记，明确转工作操作；设计兼容已有本地结构，不自动改共享合同|
|R08|work-context.ts、workspace.ts|工作关联每个 workId+route 只允许一条，第二段不同引文需独立笔记；普通笔记反向关系有限|P1 多引用与笔记关联的适配设计，保持现有正式授权边界|
|R09|asset-read.ts、AssetView.tsx、HtmlContent.tsx|本地历史内容固定，但历史图片不完整；本地当前工程图片独立读取，不是原子快照；静态 HTML 不支持脚本驱动报告|P1 保留原件限制，明确版本集合；P2 历史资源包与受限静态报告能力|
|R10|asset-format.ts|CSV/DBC/HEX 目前按代码读，Office/其他格式走外部程序；图片只能缩放，不能区域引用|P2 按真实专业需求补 CSV 表格、其他格式适配；不替代专业 IDE/Office/硬件工具|
|R11|chat-routing.ts、WorkspaceView.tsx chatContext|对话入口、代次及手工接续已有；不会自动读聊天或接收成果，也没有面向具体研究资料的 Skill 浏览|P1 明确可复制的研究上下文及原件/笔记关联；P2 Skill 目录发现、元数据和引用，不自动执行脚本|
|R12|V1_IMPLEMENTATION_PLAN.md W12、asset-read.ts|多轮读取缓存和每种阅读位置会增加本地容量；没有足够综合实际验收|P0/P1 真实容量和引用保护、可取消读取、版本一致验证、统一测试批次|
## 3. 参考研究与设计判断
- VS Code Markdown: https://code.visualstudio.com/docs/languages/markdown 。原文和渲染应依据解析节点的实际源行范围同步，而非按滚动百分比；同名标题依赖确定性锚点，跨文件定位和正文搜索分开。保留 GFM、KaTeX、Mermaid 隔离；不得为渲染打开任意脚本。
- VS Code code navigation: https://code.visualstudio.com/docs/editing/editingevolved 。符号、引用、定义和调用层级是不同精度；单文件可先用语法结构大纲，跨工程语义需实际语言服务。Tree-sitter https://tree-sitter.github.io/tree-sitter/using-parsers/queries/1-syntax.html 支持结构查询，不自动证明跨文件解析结果；Universal Ctags https://docs.ctags.io/en/stable/man/ctags-json-output.5.html 可选离线标签索引。clangd https://clangd.llvm.org/design/compile-commands 和 https://clangd.llvm.org/design/indexing 依赖实际编译配置及索引。Keil、嵌入式宏、条件编译、多个同名函数需独立验证；不把正则搜索称为调用图。先提供可靠的只读语法导航，不强制用户安装编译工具链；真实语义由已配置 IDE/LSP 提供。
- PDF.js https://mozilla.github.io/pdf.js/getting_started/ 区分 display API 和完整 viewer。优先复用已有 viewer/文字层 API，保留原始 PDF 字节、页码、实际文本范围；避免在已有单页实现上叠加大量临时控件。Zotero https://www.zotero.org/support/pdf_reader 、https://www.zotero.org/support/kb/annotations_in_database ：批注与原件分离、笔记可回原始页。扫描件无文字时不宣称全文搜索有效；OCR 非本阶段必需。
- Obsidian https://obsidian.md/help/plugins/backlinks 、https://obsidian.md/help/plugins/outgoing-links ：先做可阅读的反向引用列表和上下文，再判断局部关系图是否有用。知识关系只来自明确链接，不从同名/关键词相似自动生成事实边。
- Zotero https://www.zotero.org/support/searching ：全文索引有覆盖边界。统一查找结果应带来源、版本、位置、命中上下文及覆盖范围；缓存结果不能假装当前工程状态。可派生索引可重建，原件及引用仍由现有保存体系负责。
- Agent Skills https://agentskills.io/specification ：Skill 是含 SKILL.md、可选 references/assets/scripts 的目录。元数据优先、正文按需、资源按需。不复制整套 Skill 到每项目，不自动运行脚本、不把 Skill 当作研发授权。现有项目 skills/、本地选定目录和已固定仓库原件可成为浏览来源；完整目录身份+版本而非文件名即唯一。
- Mermaid 12.4.1 已从 npm 版本页及 GitHub 发行说明核对（https://www.npmjs.com/package/mermaid?activeTab=versions ，https://github.com/mermaid-js/mermaid/releases）；KaTeX 0.18.2 是 GHSA-238p-pmpm-9mq7 首个修复版本，不代表所有依赖安全。当前 Mermaid ES2024 要求及嵌入构建目标需真实验证，不因上游版本存在就认为可构建。
## 4. 具体工作路径与界面
A 阅读：进入项目→资料/工程→定位原件→搜索/目录/符号→双栏对照→选择文字/行→摘录到研究笔记→回原件核对。普通摘录不要求目标、责任或接受条件。右栏只在主动打开时显示相关笔记/资料/工作，允许按需折叠。
B 研究：一个领域内查看现有认识、对应原件、尚未解决的问题，选择一个或多个证据加入笔记，显式记录个人判断和资料陈述的差别；已有笔记允许多次使用而不复制原文。选中问题后可生成专项对话的最小上下文；人决定是否创建正式工作。
C 研发：从工作详情打开实际工程文件、确切候选/已接受版本、关联实验与原始日志；回到工作继续检查，不重新寻找文件。原件更新后引用继续指向旧版本；新结论不覆盖历史。
D 通用性：历史研究只需资料、笔记、认识和研究工作；小型独立项目可以没有 GitHub、角色或 IDE；嵌入式和 C# 工程按实际工具链启用专业导航。
## 5. 具体实现顺序（现有 W06/W07/W10，非新增任务台账）
P0 先收敛当前可运行候选：新依赖安装、npm run build、全量 npm test、现有样例以及真实 PDF/Markdown/HTML/图片/源码，安全隔离和实际启动；失败按实际日志修正，不堆新依赖。
P1a 阅读原件：Markdown 源行映射、稳定章节、长文渲染；PDF 文字层、连续阅读、页内搜索及位置恢复；源码大纲与显式文本匹配；保留准确版本与工作区位置。
P1b 研究记录：独立摘录、普通笔记，明确原件定位和多出处；反向链接与来源验证。正式工作现有数据和关联保持不变。确需新本地结构先完成兼容/备份/迁移设计；共享变更另行决策。
P1c 搜索：先统一可读取索引和结果表达，再离线增量索引已登记、已观察的文件与文档，展示未索引/略过/失败范围，不直接加载未授权文件。支持停止、限制容量、刷新和回原位置。
P2 专业能力扩展：技能库按目录/来源/版本发现与阅读，语法/真实语言服务选配，CSV/工程专业格式及报告静态导出，按真实研究使用验证优先级。
## 6. 验收标准
1. 含中文重复标题、表格、公式、代码、图表、相对图片的真实 MD，原文与渲染对应行、链接往返、两版本差异、重启恢复；外部脚本/路径越界拒绝。
2. 100+页带文字/书签及扫描型 PDF，滚动不抖动，选正文可引用并返回页内位置，搜索取消和缺文字行为明确；不得将单页渲染称连续阅读。
3. 实际 Keil/C、C# 工程，宏/同名/条件编译及跨文件符号；语法索引与语义服务准确区分，不能可靠确定时展示匹配候选，不误指。
4. 同一原件形成两条不同摘录、在不同笔记使用、更新原件后仍能定位旧证据；无项目管理定义仍可研究，不要求建立工作；删除/备份保护历史。
5. 对当前项目资料及工程搜索，结果显示具体原件与位置，明确是否已索引、是否有截断；无网络可用本地数据，其他项目不混入。
6. 真实项目 Skill 目录的元数据、正文、附件及引用按需浏览；只复制明确用户选择的研究上下文，不自动执行 Skill 内脚本或授予权限。
7. 综合 Windows 分辨率、真实数据目录、全测与受检 SHA 对应；不把本报告、局部测试或图示算作正式验收。
## 7. 本轮边界
本轮完成实际源码复审和公开技术文档考察；尚无最新候选完整构建及实机证据，因此不宣称新增能力已经实现。研究设计不代替正式项目状态。优先把未验证能力变成实际可用能力，再继续增加功能。
