# 重设计 NewAPI 媒体 MCP

## Goal

新建一个独立的统一媒体 MCP，使用标准 OpenAI 兼容的 NewAPI 接口提供图片生成、图片编辑和视频生成能力，替代现有分别依赖 DashScope 的媒体服务，降低客户端配置和模型切换成本。

## Background / Confirmed Facts

- 仓库当前有独立的 `image-mcp` 和 `video-mcp`，均为 Node.js ESM + TypeScript MCP 服务。
- 图片 skill 已定义 NewAPI 图片接口、参数约束、参考图处理和密钥安全要求。
- 视频采用 OpenAI 兼容异步任务协议；创建任务后通过任务 ID 查询和下载。
- 本任务新建独立包，不删除或改造现有媒体包。

## Requirements

### R1. MCP 工具

- 提供 `generate_image`：调用 `/v1/images/generations`；有参考图时调用 `/v1/images/edits`。
- 提供 `generate_video`：调用 `/v1/videos`，默认异步返回任务 ID 和状态。
- 提供 `get_video_status`：调用 `/v1/videos/{video_id}` 查询状态和结果元数据。
- 提供 `download_video`：调用 `/v1/videos/{video_id}/content`，仅在调用方提供本地输出路径时下载。

### R2. 图片能力

- `prompt` 必填；支持 `model`、`size`、`quality`、`style`、`n`、`response_format`。
- 参数约束遵循 skill：尺寸为 `1024x1024`、`1536x1024`、`1024x1536`；质量为 `standard`/`hd`；风格为 `vivid`/`natural`；`n` 为 1-10；响应格式为 `url`/`b64_json`。
- 参考图仅支持本地普通文件和 `data:image/...;base64`，不自动下载公网 URL。
- URL 结果直接返回；`b64_json` 结果保存到安全的本地输出目录并返回文件路径。

### R3. 视频能力

- `generate_video` 支持 `prompt`、可选 `model`、`size`、`seconds` 和可选参考图。
- 不传等待参数时立即返回任务 ID；不要求 MCP 阻塞等待。
- 参考图遵循 R2 的输入限制。
- `download_video` 不自动执行，必须显式传入目标路径。

### R4. 配置和安全

- `NEW_API_KEY` 必填，仅从环境变量读取，不写入代码、文档、任务文件、日志或返回内容。
- `NEW_API_BASE_URL` 可选，默认 `https://newapi.zhangjianyong.top`。
- `NEW_API_IMAGE_MODEL` 和 `NEW_API_VIDEO_MODEL` 提供默认模型；每次工具调用可用 `model` 覆盖。
- API 错误、无效 JSON、缺少结果、文件读写失败和下载失败都必须返回明确的 MCP 错误，不得伪报成功。

### R5. 项目集成

- 新包遵循仓库的 ESM、TypeScript、MCP SDK、Zod、`npm run check`、`npm run build`、`npm test` 约定。
- 新包 README、`.env.example` 和根 README 模块矩阵/配置说明同步更新。

## Acceptance Criteria

- [x] 启动新 MCP 后能发现并注册四个工具，工具输入 schema 可校验必填项和枚举范围。
- [x] `generate_image` 无参考图使用 `/v1/images/generations`，有参考图使用 `/v1/images/edits`，且图片参数与 skill 一致。
- [x] 图片 `url` 和 `b64_json` 响应均能被正确解析；Base64 图片能安全落盘并返回路径。
- [x] `generate_video` 能提交异步视频任务并返回 `video_id`/状态，不因未等待而报错。
- [x] `get_video_status` 能区分处理中、成功和失败，并返回成功视频 URL 或错误原因。
- [x] `download_video` 只在显式指定路径时下载视频，并拒绝危险或无效目标路径。
- [x] 缺少 `NEW_API_KEY`、非 2xx 响应、非法 JSON、缺少媒体结果和下载失败均有可诊断错误。
- [x] 新包通过 `npm run check`、`npm run build` 和 `npm test`；相关 README 和根目录模块矩阵内容一致。

## Out of Scope

- 不删除、迁移或修改现有 `image-mcp`、`video-mcp` 的运行行为。
- 不支持公网参考图 URL、蒙版、透明背景专用参数或厂商私有视频接口。
- 不实现自动轮询等待参数；调用方通过 `get_video_status` 自行决定轮询策略。
- 不在日志、README、示例配置或测试 fixture 中写入真实 API Key。

## Risks / Deferred Items

- NewAPI 部署的 `/v1/videos` 字段细节可能因代理版本不同而变化；实现需对标准 OpenAI 字段做容错解析，并在 README 标注可配置路径/模型假设。
- 视频参考图的标准 multipart 字段名需要以 NewAPI 兼容实现为准；第一版集中在清晰的适配层，避免把协议细节散落在 MCP 工具注册中。
- 视频内容下载响应可能是二进制流或 JSON 包装 URL；下载器需同时处理两种标准兼容形态。

## Open Questions

无。产品范围、返回策略、输入来源和配置方式已确认。
