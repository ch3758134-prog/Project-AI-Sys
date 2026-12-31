# 方法发布与只读兼容

[合同](../../project/design/METHOD_COMPATIBILITY.md) · [清单](../../methods/catalog.json) · [未签名候选](../../channels/stable.json)

这是供可信调用方使用的 Node 库。使用仓库根目录的 Node 22.16+ 或 24 执行下列隔离检查。不安装插件，不建立订阅，不扫描磁盘或写 Git。[只读接续端](../entry/README.md)可调用本库，未部署到用户客户端。

```sh
node --test core/methods/release.test.mjs core/methods/compat.test.mjs
```

## A 维护端

1. 从专业原件提炼可复用的判断问题。审核词表中每个稳定 ID、修订、来源、范围和前置。更换问题使用新 ID，保留历史 ID。读端只懂已审核词表。发布可调整已知问题的组合和兼容范围。全新问题需先更新读端能力，未识别时拒绝该版本。清单不携带任意自然语言、命令或程序。
2. 先把清单提交至公共框架 main，回读固定提交的 UTF-8 正文（含原换行）。candidate 生成声明。平台侧独立核对维护者授权、路径、提交、序号和累计撤回项。当且仅当获准签发才使用 issue。它只生成签名声明，不能写远端。签名对象为固定域和有序 JSON 的 UTF-8 字节。私钥由外置签发环境传入，发现端在独立信任源固定公钥。本仓候选的空签名不能激活。
3. 发现时在一个确定的 main 提交读取入口。advance 验证签名、高水位、受信身份及固定清单。read 同步回调从已核对的 Git 对象提供 {repo,commit,path,text}。调用方保证来源真实，取不到时抛错。不要依靠文件自报来源。出错保留上次成功状态，不用旧指向启动新工作。首次传 null，不能在被拒后清空高水位重试。
4. 回退采用更大的序号和曾验证的旧清单提交，累计保留已撤回方法。重启时先从可信存储取最近已验证声明和对应原件，用 advance(null, ...) 重建状态，再核对在线指向。不能只靠未知缓存判定最新。签名不保证调用方记录的高水位不会丢失。

```js
import { issue, advance } from './core/methods/release.mjs'
// Separate publisher and reader. Keys, immutable bytes and previous state come from the host.
const pointer = issue({sequence, commit, text, withdrawn}, privateKey)
const current = advance(previous, {pointer, publicKey, read})
```

## B 项目端

observe 接收路径到原件文本的映射，只提供候选版本及行号。只交入经核对的当前入口及其明确原件，禁止递归合并不同来源树或把历史聊天作为决定。它不能理解任意文档的完整语义。无明确声明就不选，有歧义先保留。当前主引用与独立来源确认的决定必须吻合。

resolve 的 scope 和 authorities 必须从已核实身份、当前授权、工作范围与原件分别建立。任何来自普通 Markdown、模型输出或业务 JSON 的自报授权布尔值均不可信。账号与仓库使用数字 ID，ref 为完整分支名，目录为精确相对目录，根目录用空串。独立合同要求 isolated 与 independentContract 同时成立。跨分支需要核实同仓映射并明确允许跨线。可信接入端负责核实决定在当前文件中的有效位置、原始字节、身份与真实授权。当前模块不替代此步骤。

```js
import {resolve, select, restoreReceipt} from './core/methods/compat.mjs'
const scope = {account, repoId, ref, directory, product, isolated:false}
const authority = {account, repoId, ref, file, commit, current:true, authorized:true, decision}
const {binding} = resolve(scope, originals, [authority])
const work = {...scope, id, revision, phase:'new', task:'verify', authorized:true, conflict:false,
  groups:['general','desktop'], topics:['persistence'], covered:[], exclude:[]}
const result = select({binding,work,current,online:true,prior:null})
```

- decision 只包含 schema 数字 1、repoId、ref、directory、product、base（主引用完整提交或 independent）、groups 与 exclude。已验证的跨分支来源在 authority 同时提供实际来源 ref 和 mappingVerified。独立线不得借用。每次重新查当前决定，多个匹配、停用或失效则不提供补充方法。
- groups 可选 general、desktop、maintenance、embedded。任务 task 是本项目标的稳定类型 design、change、verify 或 handover。topics 仅取原任务涉及的 persistence、concurrency、operator、baseline 或 hardware-evidence。由调用方从有效合同提取，缺少依据不猜。covered 是原项目已覆盖的 ID，exclude 是禁止项，禁止优先。范围、目标标识和修订来自已有工作，不能因切换会话改变。
- prior 只有确定为全新工作才传 null。首次结果的 receipt 以 JSON.stringify 保存到已有可靠交接载体，receiptDigest 需独立可验证，例如由原始固定工作记录核对。不要从可疑副本中读取其自报摘要。无额外写权就仅作本端参考。跨端用 restoreReceipt(原字节文本, 已核实摘要)，失败返回 undefined，禁止将失败转成新工作。恢复时从旧签名声明重建 fixed，同时传 current、prior 和 phase 为 resume、review 或 rework 的工作。未接入前的旧工作、共享冲突或数据缺失保留原办法。
- 离线传 online 为 false 和上次可信状态，freshness 为 unknown。停用或缩权优先，只缩小本次可用提示，不重写历史。返回的 writeAuthorized 恒为 false。执行、验证、验收和发布均由原合同决定。

本模块不自动识别聊天中的新目标，不调度工作，不代用户写入项目资料。实际端到端表现需在另行授权的客户端接入中验证。
