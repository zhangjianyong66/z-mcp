# 增加媒体自动落盘

## Goal

让 `newapi-media-mcp` 的图片和视频生成结果默认可直接在本地使用：图片自动下载，视频自动等待完成并下载，同时保留异步任务的超时和重试能力。

## Confirmed Facts

- 当前图片 URL 结果只返回远程地址，未自动落盘；Base64 图片已可保存。
- 当前视频创建立即返回任务，下载需要单独调用 `download_video`。
- 输出根目录由 `NEW_API_OUTPUT_DIR` 控制，默认 `.tmp/newapi-media`。

## Requirements

- `generate_image` 对 URL 和 `b64_json` 结果都自动保存到 `${NEW_API_OUTPUT_DIR}/images/`，并返回本地 `filePath`；URL 结果同时保留原始 URL。
- 图片多结果使用时间戳和序号生成唯一文件名，单个下载失败不得隐藏其他成功结果。
- `generate_video` 默认轮询视频状态，完成后自动下载到 `${NEW_API_OUTPUT_DIR}/videos/`。
- 视频自动文件名为 `video-{video_id}` 加响应类型对应扩展名。
- 默认最多等待 300 秒；支持环境变量 `NEW_API_VIDEO_WAIT_SECONDS` 和工具参数 `wait_seconds` 覆盖，`0` 表示不等待。
- 视频超时或下载失败时返回 `video_id`、当前状态和明确错误，不能伪报成功；后续仍可通过状态查询和下载工具重试。
- 保留现有 `download_video`，允许显式指定输出路径并复用安全路径校验。
- 同步更新 README、`.env.example`、测试和任务规范；不修改旧媒体 MCP。

## Acceptance Criteria

- [x] URL 图片和 Base64 图片均自动落盘到 `images/`，结果包含本地路径；URL 图片额外包含原始 URL。
- [x] 图片多结果部分失败时仍返回成功文件和逐项错误。
- [x] 视频默认等待完成并自动保存到 `videos/video-{id}.<ext>`。
- [x] `wait_seconds: 0` 立即返回任务，正数超时返回任务信息而不丢失任务。
- [x] `NEW_API_VIDEO_WAIT_SECONDS` 默认 300 且可被单次参数覆盖。
- [x] 视频状态失败、超时、下载失败均有明确错误，且可通过原工具重试。
- [x] 自动落盘目录权限受控，路径不允许越出输出根目录。
- [x] `npm run check`、`npm test`、`npm run build` 全部通过。

## Out of Scope

- 不自动下载公网参考图输入。
- 不删除或改变 `download_video` 的显式下载能力。
- 不修改现有 `image-mcp` 和 `video-mcp`。

## Risks / Deferred Items

- 视频接口的内容响应可能是二进制或 JSON URL，下载适配器需兼容两种形式。
- 超时不代表 NewAPI 任务失败，返回状态必须允许后续查询。

## Open Questions

无。
