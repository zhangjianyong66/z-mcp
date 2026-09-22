# 技术设计

## 边界

- 通用上传逻辑继续位于 `image-host/internal/app/upload.go`，恢复媒体类型、大小常量、批量读取和逐文件结果。
- NewAPI 逻辑继续位于 `image-host/internal/app/newapi_media.go` 与 `newapi_cleanup.go`，扩展为图片/音频/视频媒体和最多 9 个文件，但不改变路径、字段、认证和响应字段。
- 网页交互继续使用嵌入式 `image-host/web/upload.html`、`upload.js` 和 `styles.css`。

## 数据流与协议

1. `POST /api/images` 使用 `http.MaxBytesReader` 限制总请求体，遍历 multipart part，最多读取 9 个 `image` 字段。
2. 每个 part 根据声明 MIME 查找类型和单文件上限，读取后做签名/容器/UTF-8 校验。
3. 合法文件独立持久化到 `UPLOAD_DIR`，失败项不写入文件；响应保持 `201` 和 `results` 数组，以便兼容参考项目前端。
4. 公开访问根据扩展名映射 MIME 与 `Content-Disposition`；媒体使用 inline，文档沿用当前 inline/attachment 规则。
5. NewAPI 继续使用 `NEWAPI_MEDIA_DIR`、独立命名和 TTL 清理；通用上传不进入该目录。NewAPI 单图与批量共用媒体类型校验，批量最多 9 个，按类型计算总请求体上限。

## 兼容性与取舍

- 恢复参考项目的 `/api/images` 请求字段和 JSON 结果，避免破坏已有网页客户端。
- 保留当前 NewAPI `/api/v1/media/images*` 的路径、`file` 字段和响应结构，仅把批量数量从 2 调整为 9，并扩展媒体类型，避免影响现有视频生成调用方。
- 部分失败采用单项结果而非整体失败；只有 multipart 结构错误、超过文件数或总请求体超限才整体返回错误。
- 前端采用现有原生 JavaScript，不引入构建依赖。

## 运维与回滚

- 配置变量保持现有变量名；只扩展 README 和示例中的通用媒体说明。
- 若上线后出现兼容问题，可回滚 `upload.go`、`upload.js`、`upload.html`、`styles.css`，NewAPI 新增文件不影响旧通用路径。
