# 执行计划

## image-host

- [x] 增加多 Token 配置解析和 Bearer 校验。
- [x] 为单图、批量上传路由接入 Token 中间件。
- [x] 增加无效、缺失、备用 Token 和读取匿名访问测试。
- [x] 更新 `.env.example`、README 和部署环境说明。

## newapi-media-mcp

- [x] 扩展配置和类型，加入图床地址、Token 列表和 `references`。
- [x] 实现 image-host multipart 上传客户端和 Token 轮换。
- [x] 修改视频请求，自动上传参考图并提交公网 URL。
- [x] 覆盖兼容旧 `reference`、首尾帧、上传失败不提交任务的测试。
- [x] 更新 README、`.env.example` 和请求历史脱敏说明。

## 验证与发布

- [x] `go vet ./...`、`go test ./...`、Go 静态构建。
- [x] `npm run check`、`npm test`、`npm run build`。
- [ ] 本地集成测试验证 Token 和 URL 流程；不在生产环境上传测试文件。
- [ ] 若需部署，分别更新 image-host 环境变量和 MCP 环境变量，并保留回滚配置。
