# 技术设计

## 迁移边界

- 复制源项目业务文件到当前仓库 `image-host/`，不复制 `.git`、`.trellis`、`.codex`、`.agents`、`dist`。
- 当前仓库的项目规则和根 README 是权威入口；`image-host/README.md` 保留 Go 服务专属运行说明。

## NewAPI 媒体存储

- 在现有 `Config` 增加 `NewAPIMediaDir`、`NewAPIMediaTTL` 和 `NewAPIMediaCleanupInterval`，默认分别解析为 `UPLOAD_DIR/newapi-media`、24 小时和 1 小时。
- 新上传文件使用 16 字节随机 ID 和检测到的图片扩展名，写入 `newapi-media` 子目录。
- 返回 URL 使用 `PUBLIC_BASE_URL/media/newapi-media/{id}`；新增路由只允许匹配服务端生成的文件名。
- 使用文件修改时间作为 TTL 来源，避免引入 SQLite；清理只遍历 `newapi-media`。
- `App.New` 启动时执行一次清理，并启动可停止的后台 ticker；测试通过显式 cleanup 方法或短间隔注入验证。

## HTTP 合约

- `POST /api/v1/media/images`：会话鉴权，字段 `file`，成功返回单个对象。
- `POST /api/v1/media/images/batch`：会话鉴权，重复读取 `file` 字段，最多 2 个，返回 `items`。
- `GET /media/newapi-media/{name}`：匿名访问，设置正确 `Content-Type`、长期缓存和 `nosniff`。
- 统一错误 JSON，不能暴露本地路径、密钥或内部堆栈。
- 单图接口可复用现有真实图片类型检测和持久化辅助函数，但新接口的字段、目录和响应独立于旧 `/api/images`。

## 兼容性与风险

- 旧上传允许文档类型，新接口严格限制图片类型。
- 旧文件不带 TTL，不参加清理。
- `PUBLIC_BASE_URL` 只校验 HTTP/HTTPS；生产部署文档和测试使用 HTTPS，开发环境可用 HTTP。
- 后台清理 goroutine 不能阻止 HTTP 服务退出；使用 context 或 close channel 在测试和进程关闭时停止 ticker。
- 批量上传遇到单文件失败时返回每项结果和整体错误状态，不留下半写文件。
