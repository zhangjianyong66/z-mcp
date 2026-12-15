# CDP_ENDPOINT 进程作用域：源码核对

结论：现有 `AGENTS.md` 的 `cdp-browser-mcp` 节所述进程级连接限制与当前源码一致；本主题仅补充核对依据，不新增长期规则。

- `cdp-browser-mcp/src/index.ts:29` 在模块初始化时从环境变量读取一次 `CDP_ENDPOINT`，缺省为 `http://127.0.0.1:9222`；`:473` 的 `main()` 随后连接 MCP transport。
- 同文件 `:69` 的 `getJson()` 和 `:97` 的 `withBrowser()` 均使用该常量。`:221` 起的全部工具参数中没有连接地址覆写入口；浏览器操作每次重新连接，但连接目标保持为该常量。修改启动环境后需要重启服务才能重新读取。
- 同文件 `:249` 将 `cdp_port` 转为子进程环境变量 `CDP_PORT`，`:259` 执行启动脚本，`:273` 返回启动端口对应的地址；没有修改父进程连接目标。`cdp-browser-mcp/scripts/start-chrome-cdp.sh:5`、`:6`、`:101` 分别读取端口、构造脚本自身的探测地址并传给 Chrome。脚本中的同名 `CDP_ENDPOINT` 是子进程变量，不会回写 Node.js 常量；工具返回地址不代表后续操作已经切换。

检索来源：`mini-trellis mem recall "CDP_ENDPOINT"` 命中 `AGENTS.md` 的 `cdp-browser-mcp` 节，随后实际展开以下引用（输出有预算截断，但包含完整相关节）：

```text
doc:v1:eyJraW5kIjoiZG9jIiwicGF0aCI6IkFHRU5UUy5tZCIsImhhc2giOiI0YzliZTM4ZTJkYWZhNzBmZDIwM2E4NDIiLCJzdGFydCI6ODU2OCwiZW5kIjo4NTgwfQ
```

验证边界：以上为源码静态核对，未启动 Chrome、未调用浏览器工具，也未实测多实例切换。本次已实际执行记忆检索和引用展开；主题与日志写入结果以读回为准。本会话未收到可见的 mini-trellis SessionStart hook 注入，检查时 `.trellis/.runtime/hooks/codex.json` 不存在；仅确认 `.codex/hooks.json` 配置了 SessionStart，不能据此认定宿主已触发或交付 hook，也未手动运行 hook 伪造验证。
