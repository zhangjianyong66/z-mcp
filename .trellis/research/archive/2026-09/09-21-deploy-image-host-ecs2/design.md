# 技术设计

## 部署边界

- 代码来源：当前工作区 `image-host/`。
- 目标主机：SSH 别名 `ecs2`，服务用户为 root 连接、systemd 运行用户为 `imagehost`。
- 运行入口：`/opt/image-host/current/image-host`，监听 `127.0.0.1:18090`。
- 持久化资产：`/etc/image-host/image-host.env`、`/var/lib/image-host/uploads`，禁止覆盖或迁移。
- 公网入口：现有 Nginx `image.zhangjianyong.top`，本次不修改配置。

## 发布流程

1. 本地执行 gofmt、vet、test，并构建 `linux/amd64` 静态二进制。
2. 读取 ECS2 当前 release 真实路径和 sha256，作为回滚点。
3. 在 `/opt/image-host/releases/<timestamp>` 创建新目录，以临时文件传输后原子改名，设置 `imagehost:imagehost` 和可执行权限。
4. 先执行二进制文件存在性、权限和 sha256 校验；原子更新 `/opt/image-host/current` 符号链接。
5. `systemctl restart image-host`，检查 active 状态、日志、端口和 `/healthz`。
6. 通过 HTTPS 检查公网入口；失败时将 current 链回旧 release 并重启，保留新 release 供排查。

## 安全与回滚

- 不读取、输出或修改生产密钥；环境文件只验证变量名和文件存在性。
- 不执行 sudo，不清理旧 release，不修改 Nginx 或证书。
- 任何切换前记录旧链接；回滚只切换符号链接并重启服务。
- 健康验证不上传文件，不产生持久化数据。
