# 接入 image-host 作为 NewAPI 视频参考图床

## Goal

为 image-host 增加独立 Bearer 上传 Token，并让 newapi-media-mcp 自动上传视频参考图后提交公网 URL，支持首尾帧和 Token 轮换。

## Requirements

- image-host 增加独立的 NewAPI 参考图上传 Bearer Token 配置，支持当前 Token 与备用 Token 轮换。
- Bearer Token 仅保护 `POST /api/v1/media/images` 和 `POST /api/v1/media/images/batch`；匿名读取 `/media/newapi-media/{name}` 保持不变。
- newapi-media-mcp 的 `generate_video` 自动将本地路径或 data URL 参考图上传到 image-host，再将返回的公网 URL 提交给 NewAPI 视频接口。
- `generate_video` 新增 `references` 数组，最多 2 张，按顺序表示首帧和尾帧；现有 `reference` 参数继续兼容。
- 图床上传失败时立即终止视频请求，不退化为文生视频。
- Token、图床地址和上传结果不得写入日志或 SQLite 明文敏感字段；媒体文件继续按现有目录策略落盘。

## Acceptance Criteria

- [x] image-host 未配置上传 Token 时保持兼容现有网页登录上传；配置 Token 后两个 NewAPI 上传接口拒绝无效 Token。
- [x] 有效 Bearer Token 可上传单图和最多两张批量参考图，读取 URL 无需 Token。
- [x] MCP 可从本地文件/data URL 自动上传单图或首尾帧，并将 URL 传入视频请求。
- [x] 旧 `reference` 调用行为不回归，上传失败不会创建 NewAPI 视频任务。
- [x] image-host Go 测试和 newapi-media-mcp 类型检查、测试、构建全部通过。

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
