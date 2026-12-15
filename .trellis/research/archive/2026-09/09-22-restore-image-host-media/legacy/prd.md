# 恢复 Image Host 媒体批量上传并扩展 NewAPI 接口

## Goal

让当前仓库的 Image Host 恢复参考项目的通用媒体托管能力，同时增加并保留 NewAPI 专用媒体上传能力。用户可以在网页端一次上传最多 9 个图片、音频、视频或文档，并获得每个文件的公开链接；NewAPI 可以通过独立接口上传最多 9 个短期有效的图片、音频或视频。

## Background / Confirmed Facts

- 当前通用 `POST /api/images` 在 `image-host/internal/app/upload.go` 中只读取一个 `image` multipart 文件。
- 当前通用类型只有 JPEG、PNG、GIF、WebP、PDF、EPUB、TXT、MD、DOCX、XLSX、PPTX。
- 参考项目已实现最多 9 个文件的批量上传、逐文件成功/失败结果，以及 MP3、WAV、OGG、M4A、MP4、WebM、MOV 校验和公开访问。
- 当前仓库已实现 NewAPI 专用 `POST /api/v1/media/images`、`POST /api/v1/media/images/batch` 和匿名读取接口；NewAPI 批量接口当前最多 2 张图片，使用 `file` 字段，并带独立目录、Bearer Token、SHA-256 和 TTL 清理。

## Requirements

### 通用上传

- `POST /api/images` 恢复最多 9 个文件批量上传，multipart 字段保持为 `image`，兼容参考项目客户端。
- 支持 JPEG、PNG、GIF、WebP、MP3、WAV、OGG、M4A、MP4、WebM、MOV、PDF、EPUB、TXT、MD、DOCX、XLSX、PPTX。
- 限制保持参考项目行为：图片 10 MiB、音频 50 MiB、视频 200 MiB、文档 50 MiB；整个请求按 9 个视频和 multipart 开销设置上限。
- 服务端继续校验声明 MIME 与文件签名、容器结构或 UTF-8 内容；随机文件名和公开匿名访问保持不变。
- 批量请求返回每个输入文件的文件名、`uploaded`/`failed` 状态、成功 URL 或失败原因；超过 9 个文件、请求格式错误或请求体超限时整体拒绝。

### Web 上传页面

- 支持多文件选择和拖放，最多 9 个文件；前端在上传前检查类型、空文件和大小限制。
- 图片显示缩略图，音频/视频/文档显示类型标识和文件名。
- 上传结果逐文件展示成功链接和失败原因，支持复制每个成功链接，并可继续上传。

### NewAPI 专用接口

- 保留当前单图接口和批量接口路径、`file` 字段、Bearer Token/Cookie 认证、匿名读取、SHA-256、过期时间和自动清理行为。
- NewAPI 单图和批量接口支持 PNG/JPEG/GIF/WebP、MP3、WAV、OGG、M4A、MP4、WebM、MOV；批量最多 9 个文件，单文件大小遵循图片 10 MiB、音频 50 MiB、视频 200 MiB。
- 通用上传和 NewAPI 参考图使用不同目录、命名规则和清理策略，互不删除对方文件。

### 测试与文档

- 增加/恢复后端测试：9 文件成功、超过 9 文件拒绝、部分成功、音频/视频签名校验、公开 Content-Type，以及 NewAPI 接口回归测试。
- 更新 `image-host/README.md` 和前端提示，准确说明支持类型、大小限制、批量上限及 NewAPI 配置。

## Acceptance Criteria

- [x] 登录后网页端可选择并上传 9 个混合类型文件，服务端返回 9 个逐文件结果，成功文件可匿名访问。
- [x] 第 10 个通用文件被服务端拒绝；单个超限文件只产生对应失败结果，不影响同批其他合法文件。
- [x] MP3/WAV/OGG/M4A、MP4/WebM/MOV 能通过正确签名校验并按正确 MIME 公开访问，伪造内容被拒绝。
- [x] 图片、音频、视频、文档的前后端大小限制分别为 10/50/200/50 MiB。
- [x] NewAPI 单图、最多 9 个媒体批量、Bearer Token、匿名读取和 TTL 清理测试通过；图片、音频和视频均能按正确 MIME 访问。
- [x] `go test ./...`、`go vet ./...` 和前端静态语法检查通过，工作区无无关改动。

## Out of Scope

- 文件删除、磁盘配额、病毒扫描、内容审核、用户级权限和数据库元数据。
- 改变 NewAPI 现有响应字段、认证方式、目录隔离和 TTL 清理语义。
