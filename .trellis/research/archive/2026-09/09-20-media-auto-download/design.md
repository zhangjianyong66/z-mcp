# 技术设计

## 目录和数据流

- `image-service.ts`：所有图片结果先标准化，再落盘到 `outputDir/images`；URL 通过 HTTP 下载，Base64 直接解码。
- `video-service.ts`：拆分创建、状态轮询、内容下载和扩展名推断；自动等待调用复用同一下载器。
- `config.ts`：增加 `videoWaitSeconds`，读取 `NEW_API_VIDEO_WAIT_SECONDS`，默认 300。
- `index.ts`：`generate_video` 增加可选 `wait_seconds`，返回创建任务和自动下载结果。

## 图片落盘契约

每个结果返回 `{ filePath, mimeType, url? }`。URL 下载失败时该结果返回错误信息，其他结果继续处理。目录权限为 0700，文件权限为 0600，写入使用临时文件后 rename。

## 视频轮询契约

`generate_video` 创建任务后：

1. `wait_seconds === 0` 直接返回任务。
2. 否则每 5 秒查询 `/v1/videos/{id}`，直到 `completed`/`succeeded`、`failed`/`cancelled` 或达到截止时间。
3. 完成状态调用 `/content` 下载到 `videos/video-{id}.<ext>`。
4. 超时返回 `timedOut: true` 和任务信息；失败返回 `error`，保留 `videoId`。

环境变量默认值和工具参数覆盖顺序为：工具 `wait_seconds` > `NEW_API_VIDEO_WAIT_SECONDS` > 300。

## 安全和兼容

所有自动路径都由 `outputDir` 派生，继续执行路径遍历检查；远程图片只下载 NewAPI 返回的结果 URL，不开放用户提供的远程参考图。轮询期间不记录 API key、完整 URL 签名或响应体。
