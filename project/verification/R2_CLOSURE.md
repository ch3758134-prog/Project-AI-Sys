# R2 交付与接续 · 2026-12-26

**R1 和 R2 首项已正式接受。R2 余项完成研发和验证，提交负责人验收。停止，不启动 R3。** 日常编辑、调试、普通 Git 无新增步骤。申请受管评审时，核对的是提交中的内容，不包含留在公司电脑的未提交文件。

## 从哪里接续

|问题|固定依据|
|---|---|
|负责人已经接受什么|[两项接受](R1_R2_FIRST_ACCEPTANCE.md) · [M2 156 条](https://github.com/ch3758134-prog/Project-AI-Sys/commit/9d97e2087eac7812c3fe89a4a7c5a43ec0289137)|
|本轮交付什么|[V05–V10 合同](../design/R2_CLOSURE.md) · [固定授权与设计](https://github.com/ch3758134-prog/Project-AI-Sys/commit/d0c5d6c1de0f01b7679c3a66a7bfa7172b16d2e8)|
|评审哪一版代码|[0cddfb91](https://github.com/ch3758134-prog/Project-AI-Sys/commit/0cddfb91fe2e315b021f8a73b03428d4cba4201d) · [两平台原始运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934544137) · [知识 130/130](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934544170)|
|怎样独立复核|[固定证据包](https://github.com/ch3758134-prog/Project-AI-Sys/tree/10f0665446a5699d0866a1838eea1f9a54aa05a3/core/evidence/receipt) · [跨副本实测](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934789958/job/160571785134) · [两端复跑](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934789958)|
|接下来做什么|只审查 r2-closure-20261226 的固定成果。报告、复核器和后续管理提交不自动继承实现候选的许可。无运行中接续任务。|

## 本次发现和修复

1. [首轮](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934398662) 两平台各 9/10。丢失 journal.json 被归为内容不合格。修正文件检查顺序，缺失返回 4，内容不合格返回 3，均不授予许可。固定两套测试和 Git、M2 核心文件版本后原断言通过。
2. [首次独立复核](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51934740310) 在完整工程回归通过后仍失败。单独取出管理解析器漏了 continuity.ts。补齐两份固定安装的运行依赖后重做，未依赖原会话、公司目录、登录信息或安装包。该次被后续提交替代的常规 CI 不计为通过。
3. 复核方从 GitHub 读取两份原始作业日志、运行状态、HEAD 和冻结文件，保存脱敏摘录及摘要。项目自己的测试结果须与这些独立读取的版本对应。两平台各 10 项，共 20 次测试执行，未计为 20 项不同功能。测试使用真实 Git 与临时数据，分类为 simulation，不包含实板。

## 验收结果

|项|实际观察|
|---|---|
|V05|实际 M2 前缀按原 TS 回放。已分配的合法工作可预检，错仓库、执行者、审批、缺文件、哈希、依赖、无预算、重复开始受拒。|
|V06|临时 Git 仓库的 HEAD、refs、index、配置、暂存后再编辑的文件、ignored、未跟踪内容前后相同。错误来源、分叉、改后撤回的越界文件、Git 链接均拒绝。|
|V07|研究、构建、仿真和硬件四类协议组合。缺项、跳过、非零退出、错数量、时间、输入、验证器或原件不能通过。硬件只测试缺证和协议，不声称完成设备验证。|
|V08|旧 attempt 的证据不能转给新尝试，明确重做后通过。重新启动结果一致。退回、依赖重开、阻塞及错误成果被拒。不能通过 sync 或改候选文件得到正式写权限。|
|V09|实现候选两平台各 10/10，0 失败、0 跳过。隔离副本从 Git 对象取回 161 条历史，已接受版本 cd2bf22 独立读取原 R1 证据。独立安装的固定版 gate 在有效期内两次新进程均复核成功。原件追加字节被拒、过期被拒，formalSyncAuthorized=false。修复复核器后两平台各 10/10。|
|V10|M2 原 154 条逐条保留，追加两项验收、决定/批准/工作/分配/开始和本次提交，共 162 条。使用 parseJournal、append、replay、workValid 和 parseProjectView 核验；最终回读以本报告所在 main 提交及其 Actions 为准。|

## 给接续者的操作说明

仅复现本次结果时，在完整历史的独立副本、Node 24 和 Git 下运行以下命令。脚本会在系统临时目录生成并清除自己的独立副本，不写工程。快照过期后 liveCLIReplays=0，历史通过不能重新取得有效许可。

```sh
node --test --test-reporter=spec core/evidence/check.test.mjs core/evidence/gate.test.mjs
node core/evidence/replay.mjs
```

在新任务中使用当前只读入口时，用可信安装运行以下命令。MODE 是 begin、seal 或 review，后面依次是独立工程绝对路径、外部证据目录绝对路径、管理方另行确认的 authority.json SHA-256、执行者标识和 40 位目标提交。

```sh
node core/evidence/gate.mjs MODE ABS_REPO ABS_AUTHORITY_DIR PIN ACTOR SHA
```

- 管理方先回读当前 ref、有效授权和 M2，将原始字节保存为 journal.json。按 [样例](../../core/evidence/receipt/authority.json) 固定工作、时限、输入和各项验证器。contract 为 M2 中标记后合同 JSON 原文 SHA-256。begin 使用基线，seal 使用已提交候选，二者 records 为空对象。仅支持完整独立副本、标准 HTTPS origin、main、明确授权的结构性工作、1–32 个线性候选提交。未覆盖的情况保留普通开发方式。
- seal 输出的摘要固定策略、树和 start 事件。独立复核方逐项检查原始结果，保存 TYPE.proof 和 TYPE.json，将每份记录字节的 SHA-256 写入 records，保留原策略及字段顺序。更换策略、attempt 或输入需重新封存和验证。缺件先取回原件，证据失败需显式重做。
- review 将证据与实际提交、M2 和外部 pin 比较。0 成功，2 调用错误，3 拒绝，4 输入缺失或无法访问。只有 review 的 reviewEligible 才能作为指定快照的评审依据，不能替代 M2 接受。begin 不写 start，重复写入由 M2 和远端版本检查拒绝。接续时重新读取最新管理状态，不能继续用旧授权单独推进。
- 真实候选树为 `d79a777ecb5b4aa860d46d9839906883e5db0893`，封存摘要 `7bc42737d5516af68f57321123c1ec5dc527e095cec2d64d45b9ac79116106bf`，当次外部固定值 `fa1f7fe7405e7fb5e5ab9b67ad45623d4caddf2423e9370991fa16378accdfcd`。样例只供历史复现。当前调用者若能同时替换验证器、策略和 pin，可自行造出一致的离线结果。必须在候选之外固定可信来源，CLI 本身不认证操作者，不自动探测授权撤销或最新远端。
- 无操作系统级隔离或生产写入证明。未安装服务、改变账号、操作其他工程或启动桌面改造；未测试实体硬件，公司机器是否有未推送修改仍未知。R3 未启动。
