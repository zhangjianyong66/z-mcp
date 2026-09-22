# Image Host

一个轻量的本地文件托管服务：输入密码后批量上传媒体或文档，上传成功后展示可复制的公开链接；链接无需登录即可访问。

## 功能

- 仅密码登录，不需要用户名
- 支持最多 9 个文件批量上传：JPEG、PNG、GIF、WebP、MP3、WAV、OGG、M4A、MP4、WebM、MOV、PDF、EPUB、TXT、MD、DOCX、XLSX、PPTX
- 图片最大 10 MiB；音频最大 50 MiB；视频最大 200 MiB；文档最大 50 MiB
- 服务端校验浏览器声明类型与文件签名、容器结构或 UTF-8 文本内容
- 服务端生成随机文件名，本地持久化存储
- 图片上传后预览；文档显示文件信息与可复制的公开链接
- PDF、TXT、MD 可直接在浏览器打开；EPUB 和现代 Office 文档会下载
- 提供 NewAPI 媒体单图/批量上传接口，最多 9 个文件，支持图片、音频和视频，返回无需登录即可访问的公网媒体 URL
- NewAPI 参考图默认保留 24 小时，并在启动时及每小时自动清理

## 本地运行

需要 Go 1.22 或更高版本。

```bash
export UPLOAD_PASSWORD='替换为上传密码'
export SESSION_SECRET='替换为至少32字符的随机密钥'
export COOKIE_SECURE=false
go run ./cmd/image-host
```

浏览器打开 `http://127.0.0.1:8080`。默认上传目录为 `./uploads`，可通过以下环境变量调整：

| 变量 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `UPLOAD_PASSWORD` | 是 | 无 | 上传页面的登录密码 |
| `SESSION_SECRET` | 是 | 无 | 至少 32 字符，用于签名登录 Cookie |
| `LISTEN_ADDR` | 否 | `127.0.0.1:8080` | HTTP 监听地址 |
| `UPLOAD_DIR` | 否 | `./uploads` | 上传文件持久化目录 |
| `PUBLIC_BASE_URL` | 否 | `http://localhost:8080` | 返回给用户的公开链接前缀 |
| `COOKIE_SECURE` | 否 | `true` | HTTPS 部署设为 `true`，本地 HTTP 设为 `false` |
| `NEWAPI_MEDIA_DIR` | 否 | `${UPLOAD_DIR}/newapi-media` | NewAPI 参考图独立存储目录 |
| `NEWAPI_MEDIA_TTL_SECONDS` | 否 | `86400` | NewAPI 参考图保留秒数 |
| `NEWAPI_MEDIA_CLEANUP_INTERVAL_SECONDS` | 否 | `3600` | 过期文件清理间隔秒数 |
| `NEWAPI_MEDIA_UPLOAD_TOKENS` | 否 | 空 | 逗号分隔的 NewAPI 参考图上传 Bearer Token；配置后仅 Token 可调用两个上传接口，支持备用 Token |

## NewAPI 参考图上传

未配置 `NEWAPI_MEDIA_UPLOAD_TOKENS` 时，以下接口复用网页登录 Cookie；配置后使用 `Authorization: Bearer <token>`，支持逗号分隔的当前和备用 Token。返回的 `url` 不需要登录或 Cookie，能够直接作为 NewAPI 视频接口的参考图 URL。

- `POST /api/v1/media/images`：multipart 字段 `file`，单个图片、音频或视频文件，分别最大 10/50/200 MiB。
- `POST /api/v1/media/images/batch`：重复提交 `file` 字段，最多 9 个图片、音频或视频文件。
- `GET /media/newapi-media/{id}`：匿名读取未过期的媒体文件。

单图成功响应包含 `id`、`url`、`content_type`、`size`、`sha256` 和 `expires_at`。

完整对接方式、认证、curl 示例、错误处理和生产请求体限制见 [NewAPI 媒体上传接口文档](./docs/newapi-media-api.md)。

## 检查与构建

```bash
gofmt -w .
go vet ./...
go test ./...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags='-s -w' -o image-host ./cmd/image-host
```

## 服务器部署布局

- 二进制：`/opt/image-host/current/image-host`
- 配置：`/etc/image-host/image-host.env`
- 上传文件：`/var/lib/image-host/uploads`
- systemd：`/etc/systemd/system/image-host.service`
- Nginx：`/usr/local/nginx/conf/conf.d/image.zhangjianyong.top.conf`

仓库的 `deploy/` 包含与 ecs2 当前环境对应的 systemd 和 Nginx 配置模板。生产配置示例：

```bash
LISTEN_ADDR=127.0.0.1:18090
UPLOAD_DIR=/var/lib/image-host/uploads
NEWAPI_MEDIA_DIR=/var/lib/image-host/uploads/newapi-media
NEWAPI_MEDIA_TTL_SECONDS=86400
NEWAPI_MEDIA_CLEANUP_INTERVAL_SECONDS=3600
UPLOAD_PASSWORD=替换为强密码
SESSION_SECRET=替换为随机密钥
PUBLIC_BASE_URL=https://image.zhangjianyong.top
COOKIE_SECURE=true
```

上传目录必须放在发布目录之外并定期备份。当前服务没有磁盘配额、病毒扫描和内容审核功能，应监控磁盘使用量；仅 `newapi-media` 子目录按 TTL 自动清理，旧上传文件不会自动删除。

## SSL 续期

ecs2 使用 root cron 和 `/root/ssl_auto_renew/ssl_auto_renew.sh` 管理证书。`image.zhangjianyong.top` 必须登记为：

```text
image.zhangjianyong.top:/usr/local/nginx/conf/conf.d/image.zhangjianyong.top.conf
```

Nginx 的 ACME 验证目录为 `/var/www/letsencrypt`。续期后应使用 `/usr/local/nginx/sbin/nginx -t` 检查配置，并通过 deploy hook reload Nginx。
