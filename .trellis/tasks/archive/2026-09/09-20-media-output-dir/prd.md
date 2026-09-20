# 调整媒体输出目录

## Goal

默认使用系统 /tmp/newapi-media，并支持工具调用指定输出目录。

## Requirements

- 默认输出目录使用 `os.tmpdir()/newapi-media`，Linux 默认路径为 `/tmp/newapi-media`。
- `NEW_API_OUTPUT_DIR` 可设置服务级默认目录。
- `generate_image` 和 `generate_video` 增加可选 `output_dir`，仅覆盖当前调用。
- 自动图片和视频文件均写入调用目录，保持现有 `images/`、`videos/` 子目录结构和路径安全校验。
- 更新 README、示例环境变量和测试；不改变旧 MCP。

## Acceptance Criteria

- [x] 未设置环境变量时默认使用 `/tmp/newapi-media`。
- [x] `NEW_API_OUTPUT_DIR` 能覆盖服务级默认目录。
- [x] 图片和视频工具支持 `output_dir` 调用参数并输出到指定目录。
- [x] 现有测试、类型检查和构建通过。
