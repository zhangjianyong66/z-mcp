# 实现计划

## 顺序清单

1. 创建 `newapi-media-mcp` 包、TypeScript 配置、依赖、`.env.example` 和测试脚手架。
2. 实现配置加载、输入文件验证和敏感信息脱敏。
3. 实现通用 NewAPI HTTP 客户端：JSON、multipart、二进制、超时和错误映射。
4. 实现图片生成/编辑响应解析与 Base64 文件落盘。
5. 实现视频创建、状态查询和内容下载。
6. 注册四个 MCP 工具，确保工具层只做 schema 校验和服务调用。
7. 编写单元测试：配置、请求路径/方法/请求体、响应解析、文件安全、错误分支。
8. 更新新包 README、根 README 模块矩阵和环境变量说明。
9. 执行类型检查、构建、测试和人工审查；修复后再进入归档。

## 验证命令

```bash
cd newapi-media-mcp && npm ci
cd newapi-media-mcp && npm run check
cd newapi-media-mcp && npm run build
cd newapi-media-mcp && npm test
```

## 风险文件和回滚点

- `newapi-media-mcp/src/client.ts`：所有外部 HTTP 请求的共同边界，优先覆盖非 2xx、超时和二进制响应测试。
- `newapi-media-mcp/src/input.ts`：本地文件安全边界，避免放宽到任意远程 URL。
- `newapi-media-mcp/src/video-service.ts`：NewAPI 视频响应差异集中适配，协议不确定时只改此层。
- `README.md`：根目录文档变更只添加新模块条目，出现不一致时可独立回滚。

## 启动前检查

- [x] 已确认图片和视频使用 OpenAI 兼容路径。
- [x] 已确认视频默认异步，不实现强制等待。
- [x] 已确认参考图仅支持本地文件和 data URL。
- [x] 已确认默认返回 URL/任务 ID，视频下载必须显式调用。
- [x] 已确认密钥只从环境变量读取。
- [x] 用户批准最终规划摘要后运行了 `task.py start`。
