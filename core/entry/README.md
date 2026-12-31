# 现有工作接续

现有项目优先使用[统一安装与接续](../../deploy/README.md)。下文手工配置供直接嵌入的受信宿主使用。受管客户端无需逐项配置。

[冻结范围](../../project/design/METHOD_ENTRY.md) · [方法及签验协议](../methods/README.md) · [网页读取](../../adapters/chatgpt-web.md)

用原对话、原工作标识和原项目。用户无需逐轮报版本、登记项目或贴日志。这个入口只给定位和复核建议。未部署、缺少当前信任、未找到唯一工作或原件不齐时，按原项目接手。普通研发照常，原有受限操作仍受控。没有后台服务、聊天扫描或 Git 钩子。公共 stable 候选尚未签名。

## 可信宿主一次准备

1. 使用固定受信的完整框架副本，Node 22.16+ 或 24。只在受保护、独立、已存在的工程外目录保存配置，拒绝链接。项目批准方与方法发布方的 Ed25519 公钥分别独立核对。首次或换机须先取得当前有效批准和发布序号、撤回集合并验证。空缓存自身不能证明首见版本是最新。绝不从业务正文、聊天或传入包建立初始信任。
2. 由授权方对照现行项目决定，用 source.mjs 的 approve(route, privateKey) 离线出具独立批准字符串。私钥不交给读取端。route 详见 [可运行用例](entry.test.mjs)，包含 sequence、enabled、repo、repoId、login、account、ref、source、directory、product、isolated、entry、marker、paths、governance、base、groups、exclude。一个明确范围一个批准。entry 是来源分支中的文件，marker 为唯一完整声明行。governance 只列核对治理主引用的现行文件。paths 包含入口、治理和本次依据。同仓异线可用 targetPaths 补读目标证据，两边合计最多 12 份普通 md/json，每份 ≤512 KiB。目标资料不替代管理来源。独立合同限定本线，base 为 independent。
3. 初次用 session.mjs 的 initialize(dir, projectKey, releaseKey) 建立状态，公钥传 Node KeyObject。已有状态不能重建覆盖。在同目录配置 profile.json，含 projectKey、releaseKey 两个 SPKI PEM 字符串及 entries 数组。每项为 {approval, works?}。批准和任务均由可信管理端提供，不能让请求方自行标记新工作。撤销时先以更高 sequence 的 enabled=false 批准调用 connect 记入停用，再移除触发映射。删除声明、冲突或普通文件失效被观察后，旧批准不能靠恢复旧文字复活。重新批准需更高序号。
4. 可选 hints.json 仅含 roots（已核实的独立 Git 根绝对路径数组）和 generation（宿主登记版本）。不用在项目中安装。默认不启用任何事件配置。

## 日常触发与结果

优先在现有可信宿主内调用 client.mjs 的 onEvent(event,dir,options)，无需常驻新进程。SessionStart 和 UserPromptSubmit 仅用 options.cwd 及本端登记做轻提示。后者只在首次、HEAD/可见松散引用或登记版本变化时提醒，压包引用的同名推进等到下一次真实工作边界重查。提示不证明身份，不读取消息、调用网络或代替正式检查。宿主设 500 ms 外部硬截止，超时放弃增强。未达到延迟目标的客户端避免每条消息拉起 Node。

BeginWork 和 ResumeWork 为宿主识别的实际工作事件，参数可含 cwd、product、id。没有 cwd 仅用于明确远程选择。调用方在开始、恢复、任务切换或关键复核时调用，不每轮轮询。工作目录需完整独立 clone、明确 origin 和分支。已有更改、浅克隆、共享工作树、配置转换过滤器或身份不明时保留原现场。远端只读固定 GitHub API，使用指定账号现有 gh 凭据，不切换默认、登录或刷新。

```sh
node core/entry/client.mjs remote /absolute/private-home product work-id resume
node --test core/entry/*.test.mjs core/methods/*.test.mjs
```

从业务现场调用时把脚本换成可信副本的绝对路径，模式改为 local 或 offline。末尾三个定位参数可按顺序省略，多个范围或工作不猜。离线只展示已核实历史，新鲜度未知。CLI 不导出交接包。返回 summary 给出仓、工作线、来源和受查对象的独立提交与摘要，work 给出工作标识和修订。reason、next 指明当前缺项和建议。没有明确成功回执就不声称已采用。selectedSequence 是原选择，currentSequence 是本次核实的渠道序号。removed 表示已失效项。任何输出都不授予写入、验收或发布权。

## 原件与旧会话

- 若 paths 给出了一个已支持的 PROJECT_MANAGEMENT.json，自动回放并查唯一活动工作或指定 ID。缺少工作、旧格式、管理草案或冲突只定位。默认按已有工作恢复，通用 change，不推断专业类别。受信调用者首次核实新工作可调用 connect 并提供 request 的 confirmedNew（ID）和 revision（原件修订）。聊天中的“新建”不能代替它。
- 其他原件由可信宿主按原分工转换成 works 条目，字段同测试中的 work。以来源 document 中唯一完整 anchor 行核对。保持原 id、revision 和任务类型，动作另用 phase 表示。新任务还需真实有效的 confirmed、无 conflict 和获准的 new。原任务无旧依据不补选。工作变更、审批或专业冲突判断仍归原体系。只对支持的词表组合自动取新，新增方法语义需更新可信读取端。
- 仅在原有交接权限内，宿主用 run 或 connect 的 transfer.text 随正常成果保存，独立固定相应 transfer.digest。接手端用 transfer 的 text 和从另一已核实依据取得的 expectedDigest 联网导入。收到的包不能自证，冲突不覆盖。只在本机则明确未共享。无权上传时不额外提交。缓存摘要只查误损，安全依赖受保护的私有目录。损坏、并发、容量不足停止增强，不清缓存重选。
