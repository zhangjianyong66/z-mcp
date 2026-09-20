# YYAPI 参考图上传服务需求

## 目标

为 YYAPI 视频参考图提供独立的图片上传服务，将本地图片转换为公网 HTTPS URL，供 `POST /v1/videos` 使用。

## 需求来源

YYAPI 视频接口不接受本地路径或 Base64 参考图，只接受公网可访问的 `http/https` 图片 URL。需求文档已保存到 `newapi-media-mcp/docs/yyapi-image-upload-service-requirement.md`，该文件是交付给另一个项目的完整版本。

## 必须覆盖

- multipart 图片上传和公网 HTTPS URL 返回
- 文件头类型校验、大小限制、服务端文件名、鉴权和路径安全
- 对象存储或可持久化文件存储
- URL 生命周期、过期清理和失败处理
- 与 YYAPI 视频接口的集成流程和验收测试
- 不记录 API Key、Authorization 或完整 Base64 内容

## 范围外

- 不在本任务实现上传服务代码
- 不在本任务调用 YYAPI 视频接口
- 不默认实现任意公网 URL 代理下载

## Goal

为 YYAPI 视频参考图提供图片上传和公网 URL 服务的跨项目需求文档

## Requirements

- TBD

## Acceptance Criteria

- [ ] TBD

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
