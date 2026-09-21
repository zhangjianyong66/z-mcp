# newapi-media-mcp

统一的图片和视频生成 MCP，使用 OpenAI 兼容的 NewAPI 接口。

## 工具

- `generate_image`：文本生图或参考图编辑，调用 `/v1/images/generations` / `/v1/images/edits`。
- `generate_video`：创建异步文生视频或图生视频任务，调用 `/v1/videos`；配置 image-host 后会自动上传本地参考图，`references` 最多支持首帧和尾帧两张图。
- `get_video_status`：查询 `/v1/videos/{video_id}`。
- `download_video`：显式下载 `/v1/videos/{video_id}/content` 到输出目录。
- `list_media_requests`：查询本地 SQLite 中的请求历史，支持类型、状态、视频任务 ID、分页和完整载荷。

参考图输入支持本地图片文件和 `data:image/...;base64,...`。配置 image-host 后，视频参考图会先自动上传并把匿名公网 URL 提交给 NewAPI；未配置时保留单图 multipart 直传行为。

## 配置

```bash
cp .env.example .env
export NEW_API_KEY="your-key"
npm install
npm run build
npm start
```

环境变量：

- `NEW_API_KEY`：必填。
- `NEW_API_BASE_URL`：默认 `https://newapi.zhangjianyong.top`。
- `NEW_API_IMAGE_MODEL`：默认 `gpt-image-2.5`。
- `NEW_API_VIDEO_MODEL`：默认 `sora-2`。
- `NEW_API_OUTPUT_DIR`：默认 `~/.newapi-media`（按当前用户主目录解析）。调用工具时可用 `output_dir` 覆盖媒体文件目录。
- SQLite 请求记录固定保存到 `~/.newapi-media/media.sqlite`，不受调用级 `output_dir` 影响。运行时要求 Node.js 22.5 或更高版本（使用内置 `node:sqlite`）。
- `NEW_API_TIMEOUT_MS`：单次 HTTP 请求超时，默认 120 秒。
- `NEW_API_VIDEO_WAIT_SECONDS`：视频自动等待上限，默认 300 秒；设置为 `0` 可关闭自动等待。
- `IMAGE_HOST_BASE_URL`：可选，image-host 的 HTTPS 基础地址，例如 `https://image.zhangjianyong.top`。
- `IMAGE_HOST_UPLOAD_TOKENS`：可选，逗号分隔的当前和备用上传 Token；与 `IMAGE_HOST_BASE_URL` 同时配置后启用视频参考图自动上传。

图片生成会自动保存到 `~/.newapi-media/images/`。视频创建默认等待并保存到 `~/.newapi-media/videos/video-{video_id}.mp4`；工具参数 `wait_seconds` 可以覆盖等待时间。`generate_image` 和 `generate_video` 都支持 `output_dir` 入参覆盖本次调用的媒体输出目录。

请求历史会保存脱敏后的输入/输出 JSON、状态、任务 ID、错误和本地文件路径。API Key 不入库；Base64 参考图只保存 MIME、大小和 SHA-256 摘要；媒体二进制不写入 SQLite。`list_media_requests` 默认只返回摘要，传入 `include_payload=true` 才返回完整脱敏载荷。
