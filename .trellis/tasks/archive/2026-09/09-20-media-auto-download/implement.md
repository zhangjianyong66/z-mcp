# 实现计划

1. 为配置增加视频等待秒数和合法范围校验。
2. 抽取安全媒体文件写入、URL 下载和扩展名推断辅助函数。
3. 修改图片服务，将 URL 和 Base64 结果统一落盘并逐项报告错误。
4. 修改视频服务，增加状态轮询、自动下载、超时和失败结果。
5. 修改 MCP schema、README 和 `.env.example`。
6. 补充 URL 下载、轮询、超时、失败和路径安全测试。
7. 运行 `npm ci`、`npm run check`、`npm test`、`npm run build`。

## 风险文件

- `newapi-media-mcp/src/image-service.ts`
- `newapi-media-mcp/src/video-service.ts`
- `newapi-media-mcp/src/config.ts`
- `newapi-media-mcp/src/index.ts`

## 启动前检查

- [x] 图片和视频自动落盘行为已确认。
- [x] 默认等待 300 秒、参数覆盖和 `0` 禁用等待已确认。
- [x] 失败保留任务 ID并返回错误已确认。
- [x] 用户批准最终规划摘要后运行 `task.py start`。
