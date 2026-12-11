# Desktop V0.2 本轮实际验证与限制

网页端恢复 V0.1.1 原源码及已交付编译修复包（非本机 Codex 最终副本），继承 files.ts/git.ts 原实现和 Electron/Monaco 依赖。原 15 项隔离测试在当前 Linux Node 22.16.0 环境重新执行通过。新增项目模型、独立 JSON 持久化、真实远端导入、受测版本约束、项目管理 UI 及阅读器。实际 Windows 依赖锁和本机额外改动未取得，不能宣称与用户运行版本逐字一致。

- 核心测试：本轮实际 `npm test` 23 项通过、0 失败、0 跳过（Linux Node 22.16.0）；Windows 符号链接权限等需真实复验。
- 使用已安装的 TypeScript 5.8.3 和实际 Node 类型声明严格检查 shared、files、git、projects、workspace 及测试文件；不代表完整 Electron/React 类型检查。
- 所有 TS/TSX 文件通过 TypeScript parser/transpileModule 语法诊断；不代表完整依赖类型检查或生产构建。
- 当前环境 npm ping 失败（EAI_AGAIN registry.npmjs.org），依赖无法安装；全量 npm typecheck/build、Electron Windows 界面/Monaco worker、EXE 包、实际远端同步实测未运行。不能用局部检查替代。
- 旧版 Git 操作、文件编码、工作区保护测试保留；实际新数据测试包含本地非 Git 项目、跨项目隔离、保存、来源幂等、版本绑定、损坏文件保护、明确路线来源、关联证据保护和附件原件保留。

执行者只运行和反馈，不修改源码。正式产品验收需等待真实 Windows 测试通过后由负责人确认。
