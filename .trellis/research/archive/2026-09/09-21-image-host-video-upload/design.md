# 技术设计

## 配置与认证

- image-host 使用 `NEWAPI_MEDIA_UPLOAD_TOKENS`，值为逗号分隔的一个或多个 Token；启动时去除空白并拒绝空列表。
- MCP 使用 `IMAGE_HOST_BASE_URL` 和 `IMAGE_HOST_UPLOAD_TOKENS`，后者同样支持逗号分隔并按顺序尝试。
- image-host 仅在两个上传 handler 前执行 Bearer 校验，使用常量时间比较；Token 不出现在错误信息、日志或响应中。
- 读取接口不认证，确保 NewAPI 可直接抓取参考图。

## MCP 数据流

1. `generate_video` 接收 `reference` 或 `references`，规范化为 1-2 个本地/data URL 输入。
2. 配置了图床时，对参考图执行 multipart 上传；单图调用单上传接口，两张图调用 batch 接口。
3. 依次尝试配置的 Token；只有收到成功响应才继续，全部失败立即报错。
4. 从上传响应读取公网 URL，向 `/v1/videos` 提交 URL 参考字段；无参考图时保持原文生视频 JSON 请求。
5. 历史记录只保存脱敏后的参考图摘要、上传 URL 和任务结果，不保存 Token。

## 兼容性

- `reference` 保留作为单图别名；`references` 与 `reference` 同时提供时报错，避免语义不确定。
- 未配置 image-host 时，保留当前 multipart 直传 NewAPI 的单参考图行为；`references` 两张图在无图床配置时明确报错。
- 具体 NewAPI 视频参考 URL 字段沿用现有中转接口约定，并通过单元测试固定请求体。
