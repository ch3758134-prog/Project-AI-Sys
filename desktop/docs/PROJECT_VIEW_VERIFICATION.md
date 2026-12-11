# V0.3 本轮验证

- Node 22.16.0 实际执行 `npm test`：31 项通过，0 失败，0 跳过（含继承 23 项和新增 8 项），原始输出见 `project-view-test-output.txt`。测试数据包括当前项目管理仓库中可核对的实际来源快照，以及明确的隔离测试用数据。
- 使用现有 TypeScript 5.8.3 和真实安装的 Node 类型声明，对 `src/main/projects.ts`、`src/main/workspace.ts`、`src/shared/project-view.ts`、`tests/*.test.ts` 严格检查通过。不是整个 Electron/React 类型检查。
- TS/TSX 语法检查通过（实际源码 15 个文件）。
- 当前容器未安装工程锁定的 Electron/React 等 npm 依赖，未完成完整 npm typecheck/build、Windows UI、Electron 打包；实际远端同步、离线首次打开和主题/资料跳转需本机验证。不修改依赖版本，版本从 0.2.0 改为 0.3.0 候选。
- 本地 Codex 只负责获取指定候选、真实构建、运行、实测和反馈，不改软件源码、测试或依赖来掩盖失败；正式 Git 仍由负责人控制。
