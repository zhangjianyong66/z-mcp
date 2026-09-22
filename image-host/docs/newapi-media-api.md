# NewAPI 媒体上传接口

本文档说明 `image-host` 为 NewAPI 调用方提供的短期媒体上传接口。上传成功后返回可匿名访问的 HTTPS URL，可直接填入需要公网媒体地址的 NewAPI 请求。

生产服务地址：`https://image.zhangjianyong.top`

## 认证

当服务配置 `NEWAPI_MEDIA_UPLOAD_TOKENS` 时，两个上传接口必须使用 Bearer Token：

```http
Authorization: Bearer <token>
```

该变量可以配置多个逗号分隔的 Token，用于平滑轮换。未配置该变量时，接口改为复用 Image Host 网页登录 Cookie；服务到服务对接应配置并使用 Bearer Token，不建议依赖 Cookie。

匿名读取媒体 URL 不需要 Token 或 Cookie。

认证失败返回：

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="newapi-media"
Content-Type: application/json; charset=utf-8

{"error":"缺少或无效的上传 Token"}
```

## 支持的媒体

每个 multipart 文件必须设置与实际内容一致的 `Content-Type`。服务会校验文件签名或容器头，不能仅靠扩展名绕过校验。

| 类型 | MIME 类型 | 常见扩展名 | 单文件最大值 |
| --- | --- | --- | --- |
| 图片 | `image/jpeg`、`image/png`、`image/gif`、`image/webp` | `.jpg`、`.png`、`.gif`、`.webp` | 10 MiB |
| 音频 | `audio/mpeg`、`audio/wav`、`audio/ogg`、`audio/mp4` | `.mp3`、`.wav`、`.ogg`、`.m4a` | 50 MiB |
| 视频 | `video/mp4`、`video/webm`、`video/quicktime` | `.mp4`、`.webm`、`.mov` | 200 MiB |

批量接口最多接收 9 个文件。应用层总请求体上限按 9 个 200 MiB 视频及 multipart 开销计算。

> 当前生产 Nginx 的 `client_max_body_size` 为 `51m`。因此通过 `https://image.zhangjianyong.top` 上传超过约 51 MiB 的请求会被 Nginx 拒绝，尚不能达到应用层的 200 MiB 视频上限。若需公网大文件上传，先将 Nginx 限制调大并 reload。

## 单文件上传

`POST /api/v1/media/images`

请求必须只包含一个名为 `file` 的 multipart 文件字段。

```bash
curl --fail-with-body \
  --request POST 'https://image.zhangjianyong.top/api/v1/media/images' \
  --header 'Authorization: Bearer <token>' \
  --form 'file=@./intro.mp4;type=video/mp4'
```

成功响应：`201 Created`

```json
{
  "id": "0f9ad0d1d81127e5c5a4f7cd93a6b5e8",
  "url": "https://image.zhangjianyong.top/media/newapi-media/0f9ad0d1d81127e5c5a4f7cd93a6b5e8.mp4",
  "content_type": "video/mp4",
  "size": 1048576,
  "sha256": "3c049f4d1a83e45e974e69d9f7298e23cd2c3849dd1d1cb1889ab6dd711a5d3c",
  "expires_at": "2026-09-24T07:36:52Z"
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 随机媒体标识，不含扩展名。 |
| `url` | string | 可匿名访问的完整公网 URL，应直接传给下游接口。 |
| `content_type` | string | 服务端确认后的 MIME 类型。 |
| `size` | integer | 文件字节数。 |
| `sha256` | string | 文件 SHA-256 小写十六进制摘要，可用于传输完整性校验。 |
| `expires_at` | string | RFC 3339 UTC 过期时间。 |

## 批量上传

`POST /api/v1/media/images/batch`

重复提交 `file` 字段，顺序会保留在响应的 `items` 数组中。每次请求必须包含 1 到 9 个有效媒体文件；批量请求是原子持久化操作，任何一个文件校验失败时返回错误，不创建该请求中的文件。

```bash
curl --fail-with-body \
  --request POST 'https://image.zhangjianyong.top/api/v1/media/images/batch' \
  --header 'Authorization: Bearer <token>' \
  --form 'file=@./first-frame.png;type=image/png' \
  --form 'file=@./voice.mp3;type=audio/mpeg' \
  --form 'file=@./clip.mp4;type=video/mp4'
```

成功响应：`201 Created`

```json
{
  "items": [
    {
      "id": "7be1c2eab36c0df9f562036e5d7c33ef",
      "url": "https://image.zhangjianyong.top/media/newapi-media/7be1c2eab36c0df9f562036e5d7c33ef.png",
      "content_type": "image/png",
      "size": 20480,
      "sha256": "...",
      "expires_at": "2026-09-24T07:36:52Z"
    }
  ]
}
```

每个 `items` 元素与单文件上传成功响应一致。

## 匿名读取

使用上传响应中的 `url` 直接读取，不要手动根据 `id` 拼接 URL。读取请求无需认证：

```bash
curl --location --output media.mp4 '<url>'
```

服务按上传时确认的 MIME 类型返回 `Content-Type`，并返回 `Cache-Control: public, max-age=3600`。媒体默认保留 24 小时，实际时长由服务端 `NEWAPI_MEDIA_TTL_SECONDS` 配置决定；过期、文件不存在或 URL 格式无效时返回 `404 Not Found`。

## 错误处理与重试

错误响应均为 JSON：

```json
{"error":"错误说明"}
```

| HTTP 状态 | 常见原因 | 调用方处理 |
| --- | --- | --- |
| `400` | 缺少 `file`、字段名不对、单文件接口传入多个文件、批量数量为 0 或超过 9、内容签名不匹配 | 修正请求，不要自动重试。 |
| `401` | 缺少/无效 Bearer Token，或未登录 Cookie | 刷新 Token 或登录状态后重试。 |
| `413` | 文件超过对应类型大小限制，或反向代理请求体上限 | 缩小文件；公网大文件还需调整 Nginx 限制。 |
| `415` | MIME 类型不在支持列表 | 转换为支持的媒体格式。 |
| `500` | 文件落盘失败 | 可使用指数退避重试；不要复用即将过期的 URL。 |

为避免重复上传，网络超时后应先根据调用侧记录判断请求是否已经拿到成功响应。服务不会按文件摘要去重，每次成功上传都会生成新的 `id` 和 URL。

## 对接建议

- 下游 NewAPI 请求应保存并使用返回的 `url`，不要使用本地文件路径。
- 在引用前检查 `expires_at`，预计任务会在过期后读取媒体时应重新上传。
- 不要记录或输出 Bearer Token；将其存放在调用方的密钥管理或环境变量中。
- 需要首尾帧时可在一次批量请求中依次提交两个图片，响应 `items[0]` 和 `items[1]` 对应提交顺序。
