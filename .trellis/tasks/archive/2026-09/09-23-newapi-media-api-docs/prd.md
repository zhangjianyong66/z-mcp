# 补充 NewAPI 媒体接口对接文档

## Goal

为 image-host 的 NewAPI 图片、音频和视频上传接口生成一份可直接交给调用方的中文对接文档，减少接口调整时对源码和 README 的依赖。

## Requirements

- 新增独立文档，说明服务地址、认证方式、支持的 MIME/扩展名、单文件大小、批量数量、multipart 字段和完整请求示例。
- 说明单文件接口 `POST /api/v1/media/images`、批量接口 `POST /api/v1/media/images/batch` 和匿名读取 URL 的请求/响应 JSON 契约。
- 给出 Bearer Token 和网页登录 Cookie 两种认证方式，并说明 `NEWAPI_MEDIA_UPLOAD_TOKENS` 配置后的行为。
- 记录成功响应字段 `id`、`url`、`content_type`、`size`、`sha256`、`expires_at`，批量响应的 `items` 结构，以及常见错误状态码。
- 说明 URL 的 TTL、匿名访问、缓存行为和失败后的重试建议；不记录任何真实密钥。
- 在 `image-host/README.md` 增加文档入口，确保文档与当前代码契约一致。

## Acceptance Criteria

- [x] 调用方仅阅读新文档即可构造单文件和多文件 curl 请求。
- [x] 文档准确写明图片 10 MiB、音频 50 MiB、视频 200 MiB、批量最多 9 个文件。
- [x] 文档包含认证、成功响应、错误响应、匿名读取和过期规则。
- [x] README 包含新文档链接，且不泄露 Token、Cookie 或服务器敏感配置。

## Scope Boundary

- 不新增接口、不改变现有字段或认证逻辑。
- 不在文档中记录真实 Bearer Token、Cookie、密码或环境文件内容。
