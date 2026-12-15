# 迁移 image-host 并支持 NewAPI 参考图

## 目标

将 `/home/zhangjianyong/project/image-host` 的 Go 图片托管服务迁移到当前仓库的 `image-host/`，保留既有图片和文档托管能力，并新增面向 NewAPI 视频参考图的公网图片上传能力。

## 已确认事实

- 源项目是 Go 1.22+ HTTP 服务，已有密码登录、Cookie 会话、本地持久化、公开链接、图片/文档类型校验和部署模板。
- NewAPI/YYAPI 视频接口需要参考图使用公网可访问的 HTTPS URL，不能使用本地路径或 Base64。
- 源项目包含独立 `.git`、`.trellis`、`.codex`、`.agents` 和已编译 `dist/image-host`；这些不迁移。
- 迁移目标是当前仓库下的 `image-host/`；迁移以复制为主，不删除源项目目录。

## 需求

### 迁移

1. 保留 `cmd/`、`internal/`、`web/`、`deploy/`、`uploads/.gitkeep`、`go.mod`、README 和 LICENSE。
2. 不迁移源项目 Git 元数据、Trellis/Codex/Agents 配置或已编译二进制。
3. 更新当前仓库 README，登记新增 `image-host` 项目和运行/测试命令。
4. 迁移后的 Go 项目必须独立执行 `gofmt`、`go vet ./...`、`go test ./...` 和构建。

### 兼容能力

1. 保留原有登录、退出、会话、Web 上传页面和公开文件访问。
2. 保留现有 PDF、EPUB、TXT、MD、DOCX、XLSX、PPTX 托管能力。
3. 保留 `POST /api/images`（字段 `image`）和 `/images/{name}` 行为，不改变旧客户端协议。

### NewAPI 媒体上传

1. 新增 `POST /api/v1/media/images`，字段 `file`，仅允许 PNG、JPEG、WebP、GIF 图片。
2. 新增 `POST /api/v1/media/images/batch`，最多上传 2 张图片，支持首帧/尾帧场景。
3. 新接口使用现有密码会话鉴权；返回 URL 不需要登录、Cookie 或自定义请求头即可访问。
4. 返回字段至少包括 `id`、`url`、`content_type`、`size`、`sha256`、`expires_at`。
5. URL 必须是配置的公网 HTTPS 基础地址，服务端生成不可预测文件名，不使用用户原始文件名。
6. NewAPI 文件统一使用 `newapi-media` 标识：存储目录为 `UPLOAD_DIR/newapi-media/`，公开路径为 `/media/newapi-media/{id}`；不得使用 `yyapi` 标识。
7. 默认 TTL 为 24 小时；服务启动时清理一次，之后每小时后台清理过期 NewAPI 文件。清理不影响旧上传目录。
8. TTL 和清理间隔可通过环境变量配置；清理失败记录日志，不影响正常上传和读取。
9. 校验真实文件头和大小，拒绝路径穿越、伪造 MIME、空文件、超限文件和不支持格式。
10. 不实现任意公网 URL 代理下载，不把图片二进制写入数据库。

## 验收标准

- 迁移后的 `image-host/` 可独立构建和测试，源目录不被删除。
- 旧 Web 上传、登录、公开图片和文档链接测试继续通过。
- 单图新接口上传成功后返回公网 HTTPS URL，匿名客户端可以直接读取该 URL。
- 返回 URL 可作为 NewAPI 视频接口的参考图 URL 使用。
- 批量接口最多接受两张图片，并返回每张图片的独立结果。
- 上传目录、URL 路径和响应中使用 `newapi-media`，不出现 `yyapi` 标识。
- 过期 NewAPI 文件会被清理，旧 `UPLOAD_DIR` 文件不会被清理任务删除。
- 未授权、非图片、伪造 MIME、超大文件、批量超限和路径穿越请求均返回明确错误。
- API 密钥、Cookie 密钥和完整图片内容不写入日志。
- `gofmt -w .`、`go vet ./...`、`go test ./...` 和 Linux 构建全部通过。

## 范围外

- 不删除或改造源项目目录。
- 不在 image-host 中调用 NewAPI 视频生成接口。
- 不默认支持公网 URL 导入、签名 URL、病毒扫描或内容审核模型。
