# ECS2 替换部署 image-host 服务

## Goal

将当前项目 image-host 重新编译打包，核实 ECS2 原有 image-host 服务后进行可回滚替换、重启并完成线上健康验证。

## Requirements

- 使用当前仓库 `image-host/` 代码构建 Linux amd64、静态链接的发布二进制。
- 替换 ECS2 上现有 `image-host.service`，保留 `/etc/image-host/image-host.env`、`/var/lib/image-host/uploads` 和现有 Nginx 配置。
- 发布过程必须保留当前 release，可在启动失败或健康检查失败时恢复旧版本。
- 重启后验证 systemd 服务、监听端口、HTTPS 入口和 NewAPI 参考图匿名访问能力。
- 不执行 sudo；部署命令通过现有 root SSH 连接执行，并记录每个会改变线上状态的步骤。

## Acceptance Criteria

- [ ] 新版本构建检查通过，且 release 文件可传输到 ECS2。
- [ ] ECS2 新版本服务 active/running，监听 `127.0.0.1:18090`。
- [ ] `https://image.zhangjianyong.top` HTTPS 请求正常，Nginx 配置未被破坏。
- [ ] 原有上传数据和生产环境变量未被覆盖。
- [ ] 失败时可将 `/opt/image-host/current` 恢复到部署前 release 并重启服务。

## Confirmed Decisions

- 发布采用新建时间戳 release、原子切换 `/opt/image-host/current`、重启验证、失败切回旧 release 的方式。
- 当前 ECS2 的配置文件、上传目录、Nginx 配置和旧 release 均作为不可覆盖的生产资产保留。
- 上线验证采用无副作用检查，不向生产上传测试文件；上传接口由本地自动化测试覆盖。

## Notes

- Keep `prd.md` focused on requirements, constraints, and acceptance criteria.
- Lightweight tasks can remain PRD-only.
- For complex tasks, add `design.md` for technical design and `implement.md` for execution planning before `task.py start`.
