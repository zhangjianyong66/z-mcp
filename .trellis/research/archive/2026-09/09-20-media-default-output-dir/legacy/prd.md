# 调整媒体默认输出目录

## Goal

将 newapi-media-mcp 图片和视频的默认输出目录调整为 ~/project/tmp/newapi-media，并同步示例配置、文档和测试。

## Requirements

- 未设置 `NEW_API_OUTPUT_DIR` 时，默认目录为当前用户主目录下的 `~/project/tmp/newapi-media`。
- 继续支持环境变量和工具调用级 `output_dir` 覆盖默认目录。
- 同步 `.env.example`、模块 README、根 README 和默认路径测试。

## Acceptance Criteria

- [ ] 配置默认目录解析为 `<用户主目录>/project/tmp/newapi-media`。
- [ ] 图片与视频落盘逻辑继续使用该配置，调用级目录覆盖不受影响。
- [ ] 文档和示例配置不再宣称 `/tmp/newapi-media` 为默认目录。
- [ ] `npm run check`、`npm test`、`npm run build` 通过。

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
