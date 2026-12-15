# 技术设计：媒体请求记录与查询

## 架构边界

- `config.ts` 解析默认媒体目录和数据库路径。默认媒体目录为 `~/.newapi-media`，数据库路径为 `${defaultOutputDir}/media.sqlite`；调用级输出目录不改变数据库路径。
- 新增 `history-store.ts`，封装 `node:sqlite` 的 `DatabaseSync`、建表、插入、更新和筛选查询。服务层只依赖窄接口，测试可注入内存存储或临时数据库。
- `sanitize.ts` 负责把请求/响应转换为可 JSON 序列化的脱敏结构：移除 API Key；对 Base64 图片保存 MIME、字节数和 SHA-256 摘要；保留提示词、模型、尺寸、时长、远程 URL 和本地路径。
- `image-service.ts` 和 `video-service.ts` 在逻辑请求开始时创建记录，在成功、失败、自动下载和状态更新时更新记录。历史写入失败不应阻塞已经成功的媒体请求，但应写入 stderr 诊断。
- `index.ts` 注册 `list_media_requests`，将查询参数传给 store 并返回 JSON。

## 数据模型

表 `media_requests`：

- `id INTEGER PRIMARY KEY AUTOINCREMENT`
- `request_type TEXT NOT NULL`：`image`、`video`、`download`
- `operation TEXT NOT NULL`：`generate`、`edit`、`create`、`status`、`download`
- `provider TEXT NOT NULL DEFAULT 'newapi'`
- `model TEXT`
- `video_id TEXT`
- `status TEXT NOT NULL`
- `input_json TEXT NOT NULL`
- `output_json TEXT`
- `file_paths_json TEXT`
- `error TEXT`
- `created_at TEXT NOT NULL`
- `updated_at TEXT NOT NULL`

索引：`updated_at`、`request_type + status`、`video_id`。

## 数据流

1. 工具接收参数，服务层构造脱敏输入并插入 `pending`/`queued` 记录。
2. NewAPI 返回后，服务层保存标准化输出、任务 ID、状态和远程 URL。
3. 图片下载或视频自动下载成功后，追加本地文件路径并更新状态；错误写入 `error`，不覆盖已有输出。
4. `get_video_status` 通过 `video_id` 查找最近视频记录并更新响应；找不到时创建 `status` 记录，避免历史丢失。
5. `download_video` 通过 `video_id` 更新最近视频记录；找不到时创建 `download` 记录。
6. `list_media_requests` 只返回摘要字段；`include_payload=true` 时额外解析 `input_json` 和 `output_json`。

## 兼容性与风险

- 使用 Node.js 22.5+ 的 `node:sqlite`，在 `package.json` 增加 `engines.node` 约束；不引入原生 npm SQLite 依赖。
- SQLite 初始化目录使用 `0700`，数据库文件使用默认 SQLite 权限并在首次打开前创建目录。
- JSON 写入失败或损坏时查询返回原始文本/错误标记，不能让单条坏记录阻断整个列表。
- 默认数据库固定于 `~/.newapi-media`，避免调用方把 `output_dir` 指向临时目录导致历史分散。
- 请求历史包含用户提示词和 URL，属于本地敏感数据；README 明确数据库位置和清理方式，但不增加自动清理策略。
