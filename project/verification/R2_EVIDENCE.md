# R2 首项复核报告

[候选 cd2bf22](https://github.com/ch3758134-prog/Project-AI-Sys/commit/cd2bf220a6065c7e2c29caa0653aca37f0266ab4) · [设计范围](../design/R2_EVIDENCE.md) · [真实输入所在版本](https://github.com/ch3758134-prog/Project-AI-Sys/commit/4a5e3e18ab10ac9d4fa6a4839ac3eb3418f2787c)

## 输入与结果

从 GitHub 读取 R1 的 [运行](https://github.com/ch3758134-prog/Project-AI-Sys/actions/runs/51926812847)、job 160546575198、artifact 17903962524 和实际测试输出，记录三组实际回归结果和工作区回读指纹中的提交。证据为脱敏元数据摘要，封存原件的字节 SHA-256 为 `66a91be34fbef03fd5df806471146d3651d914b62ab2563b378fe5c4bf9d72c1`。核验时读取实际 153 条 M2 记录。使用 Linux、Node 24.24.0，无公司电脑及其账号。

```text
node --test core/evidence/check.test.mjs
node core/evidence/check.mjs --policy core/evidence/r1-policy.json --evidence core/evidence/r1-evidence.json --journal project/PROJECT_MANAGEMENT.json --candidate 78a8e70f7d21152f05578f84a057c046773f483b
```

实测 4 组通过，0 失败，0 跳过。CLI 实际返回如下。

```json
{"ok":true,"work":"r1-workflow-lab-20261225","state":"submitted","candidate":"78a8e70f7d21152f05578f84a057c046773f483b","run":51926812847,"checks":["control","binding","workflow"],"scope":"offline-evidence-match","formalSyncAuthorized":false}
```

| 编号 | 核对结果 |
|---|---|
| V01 | 从固定来源匹配 R0 13、R0-A 7、R1 13 项通过。前后输入指纹相同。历史回归在指定复核时间下重放，CLI 使用实际当前时间。 |
| V02 | 目标和 checkout SHA、身份、ref、workflow、job、attempt、运行状态、错误结果、工件、缺项、跳过、失败、字节变化和有效期均覆盖拒绝样本。语义反例更新了样本哈希后仍拒绝。 |
| V03 | M2 重复事件、未提交时的历史、错误版本、重新打开前置接受导致失效，均拒绝。全部反例仅在内存运行。 |
| V04 | 只读 CLI 参数错误返回 2、不可读返回 4、证据无效返回 3。无成功或失败路径发放生产权限。 |

## 保留限制

当前输入要求由评审方提供可信策略及 M2。使用示例时从受信版本取得，不能将执行者任意给出的策略作为独立审批。脚本只读固定记录，无法证明线上最新状态、同权限防篡改、硬件实测或人工确认。工件摘要取自 GitHub 注册记录，未重新计算压缩包内容。工件到期时间为 2027-01-09T09:17:06Z，过期后当前 CLI 将拒绝复用。保留历史回归结果。

本次只完成 R2 首项，R2 整体尚需处理跨项目通用封存、不同验证类型、独立信任来源和许可边界。未启用 R3 或其他仓库。
