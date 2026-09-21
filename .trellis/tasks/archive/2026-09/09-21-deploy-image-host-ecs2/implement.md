# 执行计划

## 1. 本地质量门禁

- [x] `gofmt -w .`
- [x] `go vet ./...`
- [x] `go test ./...`
- [x] `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags='-s -w' -o /tmp/image-host-ecs2/image-host ./cmd/image-host`
- [x] 记录构建产物 sha256 和大小

## 2. 远端只读核查

- [x] 记录 current release、二进制 sha256、服务状态和监听端口
- [x] 确认配置文件、上传目录和 systemd unit 存在

## 3. 发布与切换

- [x] 创建时间戳 release 目录并传输二进制
- [x] 校验传输后的 sha256、所有者、权限
- [x] 原子切换 `/opt/image-host/current`
- [x] 重启 `image-host.service`

## 4. 验证

- [x] `systemctl is-active image-host`
- [x] `ss -ltnp` 确认 `127.0.0.1:18090`
- [x] 本机 `/healthz` 返回 200
- [x] 公网 HTTPS 首页返回预期 303/HTML
- [x] 检查最近 systemd 日志无启动错误

## 5. 回滚条件

若服务未 active、端口未监听、`/healthz` 非 200 或公网入口异常，则恢复部署前 release、重启并重新验证；不删除新 release。

备注：重启后首次立即探测可能遇到进程尚未完成监听的短暂竞态，验证应等待并重试，不应在单次即时连接失败时判定版本不可用。
