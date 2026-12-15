# 整理云影视频模型资料

## Goal

整理通过 CDP 模型广场确认的云影视频模型、价格及参考图/视频/音频能力，保存为项目文档。

## Requirements

- 新增 `newapi-media-mcp/docs/yyapi-video-models.md`。
- 记录来源页面、查询日期、25 个 `openai-video` 模型名称及当前模型广场可见价格。
- 记录参考图、参考视频、输入音频和输出音频能力，并区分页面明确说明与未确认能力。
- 标明价格可能受账号分组倍率和站点配置变化影响。

## Acceptance Criteria

- [ ] 文档包含 25 个接口模型名称，且不记录 API 密钥。
- [ ] 文档包含已从 CDP 模型广场读取到的按次/按秒价格和能力描述。
- [ ] 对未能从公开页面确认的能力明确标记为“未确认”。
- [ ] 文档为中文 Markdown，表格可读，内容经过文件检查。

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
