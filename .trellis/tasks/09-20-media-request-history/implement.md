# 实施计划

1. 更新配置和类型：默认输出目录改为 `~/.newapi-media`，增加数据库路径和运行时约束，保留输出目录覆盖。
2. 实现脱敏序列化和 SQLite history store：建表、索引、创建记录、按视频 ID 更新、分页查询。
3. 接入图片服务：记录生成/编辑请求、响应、下载路径和错误。
4. 接入视频服务：记录创建、状态更新、自动等待下载和显式下载；保证轮询不产生重复主记录。
5. 在 MCP 注册 `list_media_requests`，校验筛选和分页参数，并控制 `include_payload` 返回内容。
6. 增加配置、store、服务、查询工具测试，更新 README 和 `.env.example`。
7. 运行 `npm run check`、`npm test`、`npm run build`，检查临时 SQLite 文件和敏感字段不会泄露。

## 风险检查点

- Node.js 版本低于 22.5 时 `node:sqlite` 无法启动；启动错误需给出明确提示。
- 服务层的 fake client 测试不能因 history store 真实写盘而互相污染；测试应使用临时目录或内存数据库。
- 图片下载失败、视频超时和 NewAPI HTTP 错误都必须留下可查询的失败记录。
- 现有调用级 `output_dir` 安全校验和媒体路径格式不能回归。
