# 技术设计

## 架构边界

新建 `newapi-media-mcp/`，分为配置、NewAPI HTTP 适配、输入文件处理、媒体服务和 MCP 工具注册层：

- `src/config.ts`：读取并校验环境变量和默认模型。
- `src/types.ts`：定义图片响应、视频任务、工具输入和标准化错误类型。
- `src/input.ts`：验证本地普通文件、解析 `data:` 图片并生成 multipart 文件内容。
- `src/client.ts`：封装带 Bearer 鉴权的 JSON/multipart/二进制 HTTP 请求，统一处理超时、非 2xx 和 JSON 错误。
- `src/image-service.ts`：选择 generations/edits，解析 URL 或 Base64 图片结果。
- `src/video-service.ts`：创建、查询、下载视频任务，兼容标准响应字段。
- `src/index.ts`：只负责 MCP server 初始化、Zod schema 和工具注册。

## 数据流和契约

### 图片

1. `generate_image` 校验参数。
2. 无参考图时 POST `${baseUrl}/v1/images/generations` JSON；有参考图时 POST `${baseUrl}/v1/images/edits` multipart。
3. 客户端提取 `data[].url` 或 `data[].b64_json`。
4. URL 直接作为结构化结果返回；Base64 写入受控输出目录，返回文件路径和 MIME 信息。

### 视频

1. `generate_video` 校验提示词、时长、尺寸和可选参考图。
2. POST `${baseUrl}/v1/videos`，无参考图使用 JSON；有参考图按标准 multipart 发送。
3. 返回标准化 `{ video_id, status, progress?, created_at? }`，不阻塞等待。
4. `get_video_status` GET `/v1/videos/{id}`，映射 `id/status/error/output` 等标准字段。
5. `download_video` GET `/v1/videos/{id}/content`；二进制响应直接落盘，若收到 JSON URL 则由适配器执行一次受控下载。

## 配置

- `NEW_API_KEY`：必填。
- `NEW_API_BASE_URL`：默认 `https://newapi.zhangjianyong.top`，去除尾部 `/`。
- `NEW_API_IMAGE_MODEL`：默认 `gpt-image-2.5`。
- `NEW_API_VIDEO_MODEL`：默认 `sora-2`（可由 NewAPI 部署覆盖）。
- `NEW_API_OUTPUT_DIR`：默认包目录下 `.tmp/newapi-media`，用于 Base64 图片和显式视频下载的相对路径解析。
- `NEW_API_TIMEOUT_MS`：默认 120000，限制单次 HTTP 请求，不能替代异步视频任务。

工具调用的 `model` 优先于环境默认值。

## 错误与安全

- API key 只放在请求头，错误消息和日志通过脱敏函数过滤 Authorization、API key 和请求体中的敏感字段。
- 所有外部响应先检查 HTTP 状态和 JSON 结构，再交给服务层解析。
- 本地参考图使用 `stat`、普通文件检查、大小上限和 MIME/扩展名校验；拒绝目录、特殊文件和不可读文件。
- 下载路径必须是文件路径，创建父目录前拒绝空路径、目录路径和明显的路径遍历；相对路径限制在 `NEW_API_OUTPUT_DIR` 下。
- 使用原子临时文件 + rename 写入媒体，失败时清理临时文件。

## 兼容性与取舍

- MCP 层不暴露厂商私有字段；适配器允许标准响应字段存在差异，但统一返回稳定结构。
- 不复用旧 DashScope service，避免把供应商认证、轮询和响应模型带入新包。
- 不引入数据库或后台任务队列；视频生命周期由 NewAPI 管理，MCP 仅保存显式下载文件。

## 回滚

新包是新增目录，回滚只需移除新包和根 README 的对应条目，不影响现有 MCP 服务。
