# 媒体请求记录与查询

## 目标

将 `newapi-media-mcp` 的默认媒体输出目录统一迁移到用户主目录下的 `~/.newapi-media`，并引入 SQLite 持久化记录图片和视频请求，提供 MCP 查询工具，便于追踪任务状态、输入参数和输出文件。

## 背景与约束

- 当前实现位于 `newapi-media-mcp/`，图片和视频服务通过 `MediaConfig.outputDir` 选择媒体输出目录。
- 当前默认目录为 `~/project/tmp/newapi-media`，环境变量 `NEW_API_OUTPUT_DIR` 和工具参数 `output_dir` 支持覆盖。
- 当前 MCP 工具包括 `generate_image`、`generate_video`、`get_video_status`、`download_video`。
- 图片会自动下载到 `<outputDir>/images/`，视频完成后会自动下载到 `<outputDir>/videos/`。
- SQLite 数据库固定位于默认媒体目录 `~/.newapi-media/media.sqlite`；调用级 `output_dir` 只影响媒体文件，不改变数据库位置。
- 当前运行时为 Node.js 22.22.1，已验证 `node:sqlite` 的 `DatabaseSync` 可用；优先使用 Node 内置 SQLite，避免原生编译依赖。该 API 在当前 Node 版本仍标记为 experimental，需要在 README 和运行时要求中说明。

## 需求

1. 默认输出目录改为 `~/.newapi-media`，并保持现有环境变量和调用级目录覆盖能力。
2. 在 `~/.newapi-media` 下初始化 SQLite 数据库，记录图片生成/编辑、视频创建、视频状态更新和视频下载的逻辑请求。
3. 每条记录保存完整的脱敏输入 JSON 和输出 JSON；不得保存 API Key。Base64 参考图只保存类型、大小和摘要，不保存原始内容；媒体二进制只落盘，数据库保存文件路径。
4. 一次逻辑请求只创建一条主记录：视频状态查询和自动等待轮询更新对应视频记录，不为每次轮询新增记录；显式下载更新对应视频记录，找不到关联记录时才新增下载记录。
5. 新增 `list_media_requests` MCP tool，参数如下：
   - `request_type`：`image` 或 `video`，可选；
   - `status`：状态字符串，可选；
   - `video_id`：视频任务 ID，可选；
   - `limit`：默认 20，最大 100；
   - `offset`：默认 0；
   - `include_payload`：默认 `false`，为 `true` 时返回完整脱敏输入/输出 JSON。
6. 更新 README、环境变量示例、运行时要求和测试。

## 验收标准

- 未设置输出目录环境变量时，图片、视频和 SQLite 数据库目录均为 `~/.newapi-media`；数据库文件可自动创建。
- `NEW_API_OUTPUT_DIR` 和工具参数 `output_dir` 仍可覆盖媒体文件输出目录，但不改变数据库位置。
- 图片生成/编辑和视频创建请求均产生可查询记录，记录包含类型、时间、模型、状态、脱敏输入、脱敏输出、文件路径和错误信息。
- 视频状态更新、自动等待和显式下载能够更新原视频记录；独立下载在无关联任务时可被查询。
- `list_media_requests` 支持已定义筛选、分页和摘要/完整载荷两种返回模式，结果按最近更新时间倒序且字段稳定。
- API Key 和 Base64 原始图片内容不会写入 SQLite。
- `npm run check`、`npm test`、`npm run build` 全部通过。

## 范围外

- 不把图片或视频二进制内容存入 SQLite。
- 不新增独立的删除历史、归档历史或全文搜索工具。
- 不改变 NewAPI 请求协议、模型选择逻辑或现有媒体下载安全边界。
