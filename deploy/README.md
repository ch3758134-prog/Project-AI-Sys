# 统一安装与日常接续

[第一阶段合同](../project/design/UNIFIED_DEPLOYMENT.md) · [接手依据](../core/entry/README.md)

## 首台 Windows 电脑

只做一次。使用当前用户 Git、Node 22.16+ 或 24、已登录的 gh 和 Windows PowerShell。无需 npm 安装、管理员权限、服务、全局 Git 设置或业务仓钩子。让受信执行端使用负责人交接的固定公共提交、账号名、数字 ID、范围摘要和选择串。没有这些材料时不得自行猜测或从业务仓获取安装命令。

1. 在当前用户长期保留的独立目录（建议 LOCALAPPDATA 下的 Project-AI-Sys-Bootstrap）用 Git 从 https://github.com/ch3758134-prog/Project-AI-Sys.git 拉取。新目录用 git clone --no-checkout，随后用 git -c core.autocrlf=false checkout --detach 加指定的完整提交。仅本次进程禁用 hooks 和自动凭据提示。已有副本先核对 origin、HEAD、干净状态与文件字节，不覆盖已有文件。禁用继承的 Node 预加载。不从下载的工作区运行第三方安装脚本。
2. 在该固定副本执行下列首装命令。所有示例中的大写参数由接手者从私有交接替换，选择串应完整单引号引用。安装只重建声明中已批准的范围。路径短码只做检索，真正批准依赖独立交接的完整 SHA-256。任何冲突都应停止。程序只按指定用户调用 gh，不切号，不打印令牌，检查 API 身份。首次允许创建该用户自己的 Project-AI-Sys-Private 私仓，默认分支须为 main。已存在的同名仓不能自动接管。绝不降级为公仓、补权限或自动登录。

```text
node --experimental-strip-types deploy/cli.mjs init LOGIN ACCOUNT COMMIT DIGEST 'RECIPE'
node --experimental-strip-types deploy/cli.mjs verify
```

3. 核对退出码、init 的 enrolled 或复装 current、discovery 的 installed 或 current，以及 verify 的 repositories、scopes、documents、各线依据。独立保管 login、account、repoId、anchor、最新 floor 和固定引导提交作为换机凭条。核验后只报告计数、差距和凭条，详细 rows 仅供本人。用现有项目目录试一次 locate，记录宿主能否发现。程序通过与用户实际触发分开判断。
4. 用户状态在 LOCALAPPDATA/Project-AI-Sys-Managed，其他系统恢复端在用户主目录下同名文件夹。两套私钥仅在签发机，由当前 Windows 用户 DPAPI 保护。用户级接手入口在 ~/.agents/skills/project-work-resume-local/SKILL.md，按核对过的范围生成。同名不同内容保留并报错。固定引导不要移动、覆盖或执行日常 git pull。

## 日常工作

在原工程目录用 node --experimental-strip-types 加固定副本中 deploy/cli.mjs 的绝对路径，再接下表动作。由接手端执行，负责人无需填表。现有对话按实际工具读取能力，在正常接手、换线、核验时触发。无服务轮询，不唤醒空闲对话。

| 动作 | 适用范围 |
|---|---|
| locate [产品] | 从实际 origin、分支、目录核对已批准范围和远端依据。能唯一定位的现行管理工作返回 currentWork。歧义、工作树差异或管理缺失时回原件核实，不能重置现场。 |
| resume 产品 原ID 原修订 | 原工作已确认有效且授权未变时，直接读取首机已共享签名回执，核对原文、工作范围和当前撤回集合。没有匹配项不得重选。 |
| work 产品 [独立摘要] | 原件能核实工作身份和约束时，由受信端按 [输入约定](local.md) 传入 UTF-8 JSON。已有工作保留初次选择，只有明确授权的新工作可选新方法。 |
| share 产品 [独立摘要] | 仅在已有交接授权内调用，同上输入。只写独立私仓的一份固定选择凭据。首机签名额外绑定文件名、原文行摘要、任务类型及方法标签，不上传原文行。普通机未签回执须在受信记录独立保存 sharedDigest，接手机经 work 核对。 |
| offline 产品 | 同样输入，只复用本地已核实且工作树一致的历史。离线不代表已检查最新撤回。 |
| verify 或 update | 前者核对全部范围与原件，后者只查程序和方法。日常无需手动执行。 |

## 更新、换机与停用

- 维护端获明确授权后，仅在首机运行 publish 加已审定公共完整提交，可追加需撤回的方法标识。发版前核定代码、适用范围和方法，首机对固定清单自检后签发，私仓写前比较旧版本并回读。客户在下一次联网调用时自动核签、下载、比对、自检并切换。只更新清单内的运行模块和方法。引导、信任、项目范围或协议变化需单独审查。普通 main 提交及公开候选没有执行权。
- 下载或自检失败保留原版本。重试 update 可继续。已知较高版本未装好时暂停补充方法，普通研发不受影响。主动回退由签发机 publish 已知良好提交，序号继续增加，已撤回内容不恢复。禁止手改版本号、删除缓存或用旧目录覆盖。未经确认的提交先查远端。首装 pending.json 存在时重新执行同一 init。建仓结果不明、未形成可信状态、锁残留或签发机遗失须保留现场核查，不能另建信任。
- 第二台设备先独立取得签发机最近一次 verify 的换机凭条，按首步取相同固定引导，运行 restore LOGIN ACCOUNT REPO_ID ANCHOR FLOOR，再 verify。验签、范围和最低序号必须一致，不复制私钥。只恢复已经共享的部分。不得用私仓自报指纹代替独立凭条。
- 在用户状态根目录创建空文件 DISABLED 可停止入口运行，确认后移除此文件恢复。不改业务仓、授权或原对话。网页能读取原件时可照常接续，不能验签时只核对可见事实，禁止推断本机未分享的工作或替用户发布。
