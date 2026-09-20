# newapi-media-mcp

统一的图片和视频生成 MCP，使用 OpenAI 兼容的 NewAPI 接口。

## 工具

- `generate_image`：文本生图或参考图编辑，调用 `/v1/images/generations` / `/v1/images/edits`。
- `generate_video`：创建异步文生视频或图生视频任务，调用 `/v1/videos`。
- `get_video_status`：查询 `/v1/videos/{video_id}`。
- `download_video`：显式下载 `/v1/videos/{video_id}/content` 到输出目录。

参考图仅支持本地图片文件和 `data:image/...;base64,...`，不自动下载公网 URL。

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
- `NEW_API_OUTPUT_DIR`：默认 `/tmp/newapi-media`。
- `NEW_API_TIMEOUT_MS`：单次 HTTP 请求超时，默认 120 秒。
- `NEW_API_VIDEO_WAIT_SECONDS`：视频自动等待上限，默认 300 秒；设置为 `0` 可关闭自动等待。

图片生成会自动保存到 `/tmp/newapi-media/images/`。视频创建默认等待并保存到 `/tmp/newapi-media/videos/video-{video_id}.mp4`；工具参数 `wait_seconds` 可以覆盖等待时间。`generate_image` 和 `generate_video` 都支持 `output_dir` 入参覆盖本次调用的输出目录。
