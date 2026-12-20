# OpenWrt / iStoreOS 25.12 统一签名 APK 软件源 (`x86_64`)

面向 OpenWrt / iStoreOS `25.12` (`apk`) 精简基底的**一站式纯 JS 现代软件源**。通过 GitHub Actions 每日自动同步上游 25.12 预编译 `.apk` 与基于官方 `25.12` SDK 构建的自研/社区纯 JS 套件，统一使用 EC (`prime256v1`) 私钥签名并发布到 GitHub Pages。

## 设计原则

- **现代纯 JS 优先**：拒绝闭源商业组件，自研维护与新收录项目均坚持纯 JS + ucode/Shell（零额外 Go/Lua 重型运行时）。
- **零重名冲突（`2` 后缀避让）**：凡与 OpenWrt 25.12 官方源重名的增强包（参考 `sbwml/luci-app-openlist2`），均采用 `2` 后缀命名（`luci-app-adguardhome2`、`luci-app-cloudflared2`、`openlist2`）并配独立配置与协调服务（零文件冲突），同时剔除官方源已自带的 `v2ray-geoip` / `v2ray-geosite`。无需 `@tag`，在 LuCI「系统 → 软件包」和 `apk add` 中可直接搜索、安装与一键升级，永不被官方 `26.xxx` 版本号覆盖。
- **统一原生 UI 风格 + 全量 CLI 覆盖**：自维护的 4 个 LuCI 均采用统一的 OpenWrt 原生顶置状态卡片、主题自适应 CSS 变量与多标签页排版，不覆盖官方 `/etc/init.d/*` 和 `/etc/config/*`，并尽可能暴露核心程序全部 CLI 参数、Go 运行时调优与附加自定义参数 (`extra_args`)。
- **统一公钥严格验签**：所有 `.apk` 与 `packages.adb` 均经过 CI 端到端公钥验签门禁，路由器端无需 `--allow-untrusted`。

---

## 收录软件包与源码 / 上游仓库清单

### 一、本仓库自研维护（全量 CLI + 统一原生纯 JS UI，SDK 构建）

| 软件包（含简体中文包） | 依赖核心 | 功能简介 | 源码 / 上游仓库 |
|---|---|---|---|
| `luci-app-adguardhome2` / `luci-i18n-adguardhome2-zh-cn` | 官方 `adguardhome`（可选 `rsync`） | 4 种 fw4/IPv6 DNS 接管（统一采用 `5553` 作为备用/上游端口：上游模式 AGH 用 `5553`，替换模式 `dnsmasq` 用 `5553`，留空支持自动互换）、内存防爆盘与无重启回写（有 `rsync` 走块级增量，无则自动降级 `cp -a`）、查询日志空间保护、计划任务截短、全量 CLI 参数、Go 调优与 procd 沙箱、带 `--check-config` 校验的 YAML 编辑器、核心/插件双日志 | 本仓库 [`packages/luci-app-adguardhome2`](packages/luci-app-adguardhome2)（核心上游：[AdguardTeam/AdGuardHome](https://github.com/AdguardTeam/AdGuardHome)） |
| `luci-app-cloudflared2` / `luci-i18n-cloudflared2-zh-cn` | 官方 `cloudflared` | 完整覆盖 `cloudflared tunnel` 全部 CLI 参数（Token/YAML/CLI 源站、后量子加密、压缩、Metrics、DoH 代理、附加参数）、在线 YAML 编辑器与实时日志 | 本仓库 [`packages/luci-app-cloudflared2`](packages/luci-app-cloudflared2)（核心上游：[cloudflare/cloudflared](https://github.com/cloudflare/cloudflared)） |
| `luci-app-syncthing` / `luci-i18n-syncthing-zh-cn` | 官方 `syncthing` | 完整覆盖 `syncthing serve` CLI 参数（`--home`/`--config`/`--data` 分离、数据库维护、审计日志、全部开关）、Go 运行时调优（`GOGC`/`GOMAXPROCS`/`GOMEMLIMIT`）、一键跳转 WebUI 与实时日志 | 本仓库 [`packages/luci-app-syncthing`](packages/luci-app-syncthing)（核心上游：[syncthing/syncthing](https://github.com/syncthing/syncthing)） |
| `luci-app-rclone` / `luci-i18n-rclone-zh-cn` | 官方 `rclone`（可选 `rclone-webui-react`） | 完整覆盖 `rclone rcd` CLI 参数（WebUI、认证与 TLS、远程对象服务、Prometheus Metrics、超时、限速/缓存/代理）、在线编辑 `rclone.conf` 与实时日志 | 本仓库 [`packages/luci-app-rclone`](packages/luci-app-rclone)（核心上游：[rclone/rclone](https://github.com/rclone/rclone)） |
| `ddns-go` | 无（`ca-bundle`） | 官方最新 `linux_x86_64` 预编译二进制封装 + 完整 `procd` 服务与配置 | 本仓库 [`packages/ddns-go`](packages/ddns-go)（核心上游：[jeessy2/ddns-go](https://github.com/jeessy2/ddns-go)） |

### 二、上游同步的 25.12 原生预编译 `.apk`

| 软件包（含简体中文包） | 功能简介 | 上游仓库 |
|---|---|---|
| `bandix` / `luci-app-bandix` / `luci-i18n-bandix-zh-cn` | 基于 eBPF 的局域网终端实时网速监控、历史曲线与单机限速 | [timsaya/openwrt-bandix](https://github.com/timsaya/openwrt-bandix) + [timsaya/luci-app-bandix](https://github.com/timsaya/luci-app-bandix) |
| `openlist2` / `luci-app-openlist2` / `luci-i18n-openlist2-zh-cn` | 紧跟上游最新版的 OpenList 多网盘聚合挂载与纯 JS LuCI | [sbwml/luci-app-openlist2](https://github.com/sbwml/luci-app-openlist2)（核心：[OpenListTeam/OpenList](https://github.com/OpenListTeam/OpenList)） |
| `mosdns` / `geo2txt` / `luci-app-mosdns` / `luci-i18n-mosdns-zh-cn` | MosDNS v5 可编程插件式 DNS 转发引擎（GeoIP/GeoSite 复用官方 25.12 源） | [sbwml/luci-app-mosdns](https://github.com/sbwml/luci-app-mosdns)（核心：[IrineSistiana/mosdns](https://github.com/IrineSistiana/mosdns)） |
| `easytier` / `luci-app-easytier` / `luci-i18n-easytier-zh-cn` | Rust 编写的去中心化 P2P 异地组网与管理界面 | [EasyTier/luci-app-easytier](https://github.com/EasyTier/luci-app-easytier)（核心：[EasyTier/EasyTier](https://github.com/EasyTier/EasyTier)） |
| `rtp2httpd` / `luci-app-rtp2httpd` / `luci-i18n-rtp2httpd-zh-cn` | 高性能 C 语言 IPTV 组播 / RTSP / FCC 快切转 HTTP 服务 | [stackia/rtp2httpd](https://github.com/stackia/rtp2httpd) |
| `airconnect` / `luci-app-airconnect` / `luci-i18n-airconnect-zh-cn` | 将局域网 UPnP/DLNA/Chromecast 音箱桥接为 Apple AirPlay 音箱 | [sbwml/luci-app-airconnect](https://github.com/sbwml/luci-app-airconnect)（核心：[philippe44/AirConnect](https://github.com/philippe44/AirConnect)） |
| `luci-app-footstrap-files` / `luci-i18n-footstrap-files-zh-cn` | 纯 JS 现代化网页文件管理器（拖拽上传、代码高亮查找替换、十六进制编辑） | [VizzleTF/luci-app-footstrap-files](https://github.com/VizzleTF/luci-app-footstrap-files) |
| `luci-app-log-viewer` | 纯 JS + ucode 高级系统/内核日志查看器（实时追踪、关键词过滤、高亮导出） | [gSpotx2f/luci-app-log](https://github.com/gSpotx2f/luci-app-log)（包源：[gSpotx2f/packages-openwrt](https://github.com/gSpotx2f/packages-openwrt)） |
| `luci-app-temp-status` | 纯 JS 硬件温度传感器卡片（嵌入 LuCI 状态概览页，无需 Perl） | [gSpotx2f/luci-app-temp-status](https://github.com/gSpotx2f/luci-app-temp-status) |
| `luci-app-cpu-status` | 纯 JS 各核 CPU 实时负载卡片（嵌入 LuCI 状态概览页） | [gSpotx2f/luci-app-cpu-status](https://github.com/gSpotx2f/luci-app-cpu-status) |
| `luci-app-cpu-perf` | 纯 JS CPU 频率与调速策略管理 | [gSpotx2f/luci-app-cpu-perf](https://github.com/gSpotx2f/luci-app-cpu-perf) |
| `luci-app-disks-info` | 纯 JS 磁盘分区、文件系统与 SMART 健康状态页 | [gSpotx2f/luci-app-disks-info](https://github.com/gSpotx2f/luci-app-disks-info) |
| `luci-app-internet-detector` | 纯 JS 现代外网连通检测器与断网动作触发 | [gSpotx2f/luci-app-internet-detector](https://github.com/gSpotx2f/luci-app-internet-detector) |

### 三、社区现代纯 JS 套件（OpenWrt 25.12 SDK 构建）

| 软件包（含简体中文包） | 功能简介 | 源码 / 上游仓库 |
|---|---|---|
| `lucky` / `luci-app-lucky` / `luci-i18n-lucky-zh-cn` | Lucky v3 全能网络工具（DDNS / 反代 / ACME 证书 / 转发 / STUN / WOL） | [gdy666/luci-app-lucky](https://github.com/gdy666/luci-app-lucky)（核心：[gdy666/lucky](https://github.com/gdy666/lucky)） |
| `luci-app-ddns-go` / `luci-i18n-ddns-go-zh-cn` | DDNS-GO 纯 JS LuCI 界面（配合本源 `ddns-go` 核心） | [sirpdboy/luci-app-ddns-go](https://github.com/sirpdboy/luci-app-ddns-go) |
| `luci-app-poweroffdevice` / `luci-i18n-poweroffdevice-zh-cn` | LuCI「系统」菜单纯 JS 安全关机按钮 | [sirpdboy/luci-app-poweroffdevice](https://github.com/sirpdboy/luci-app-poweroffdevice) |
| `luci-app-zerotier` / `luci-i18n-zerotier-zh-cn` | 适配 24.10 / 25.12 的纯 JS ZeroTier 界面（搭配官方 `zerotier` 核心） | [rabbitrogi/luci-app-zerotier](https://github.com/rabbitrogi/luci-app-zerotier) |
| `luci-app-socat` / `luci-i18n-socat-zh-cn` | 纯 JS + procd Socat 端口转发（搭配官方 `socat` 核心） | [sbwml/openwrt_pkgs (`luci-app-socat`)](https://github.com/sbwml/openwrt_pkgs) |
| `luci-app-webdav` / `luci-i18n-webdav-zh-cn` | 基于官方 `nginx-mod-dav-ext` 的轻量纯 JS WebDAV 服务端 | [sbwml/luci-app-webdav](https://github.com/sbwml/luci-app-webdav) |
| `luci-app-autoreboot` / `luci-i18n-autoreboot-zh-cn` | 纯 JS 定时自动重启路由器 | [sbwml/openwrt_pkgs (`luci-app-autoreboot`)](https://github.com/sbwml/openwrt_pkgs) |
| `luci-app-ramfree` / `luci-i18n-ramfree-zh-cn` | 纯 JS 一键释放内核页面缓存 | [sbwml/openwrt_pkgs (`luci-app-ramfree`)](https://github.com/sbwml/openwrt_pkgs) |
| `vlmcsd` / `luci-app-vlmcsd` / `luci-i18n-vlmcsd-zh-cn` | 局域网 KMS 激活服务端及纯 JS 管理界面 | [sbwml/openwrt_pkgs (`vlmcsd`, `luci-app-vlmcsd`)](https://github.com/sbwml/openwrt_pkgs)（核心：[Wind4/vlmcsd](https://github.com/Wind4/vlmcsd)） |
| `speedtest-cli` / `luci-app-netspeedtest` / `luci-i18n-netspeedtest-zh-cn` | 网页内网 (`iperf3`) / 外网 (Ookla Speedtest) 测速套件 | [sbwml/openwrt_pkgs (`speedtest-cli`, `luci-app-netspeedtest`)](https://github.com/sbwml/openwrt_pkgs) |
| `luci-app-timecontrol` / `luci-i18n-timecontrol-zh-cn` | 纯 JS + nftables (fw4) 按设备定时上网管控 | [sirpdboy/luci-app-timecontrol](https://github.com/sirpdboy/luci-app-timecontrol) |

---

## 仓库初始化与部署（首次配置一次即可）

1. 生成一把用于 OpenWrt 25.12 APKv3 签名的 EC (`prime256v1`) 私钥：
   ```sh
   openssl ecparam -name prime256v1 -genkey -noout
   ```
2. 在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中新增 Secret：
   - Name: `APK_SIGNING_KEY`
   - Value: 完整 PEM 私钥文本（含 `BEGIN/END EC PRIVATE KEY`）
3. 在 **Settings → Pages** 中将 Build and deployment Source 设为 **GitHub Actions**。
4. 进入 **Actions** → **Build & Publish OpenWrt 25.12 Signed APK Feed** → **Run workflow**。

---

## 在路由器上使用（如使用配套 `istoreos-25.12-lite` 固件则已开箱预置）

```sh
# 1. 下载并信任签名公钥
mkdir -p /etc/apk/keys /etc/apk/repositories.d
wget -O /etc/apk/keys/custom-25.12-feed.pem \
  https://<你的用户名>.github.io/openwrt-25.12-feed/keys/feed.pub.pem

# 2. 添加软件源（已做 2 后缀零冲突避让，无需 @tag）
cat >/etc/apk/repositories.d/customfeeds.list <<'EOF'
https://<你的用户名>.github.io/openwrt-25.12-feed/x86_64/packages.adb
EOF

# 3. 更新索引并按需安装（也可直接在 LuCI「系统 → 软件包」搜索安装）
apk update
apk add luci-app-adguardhome2 luci-i18n-adguardhome2-zh-cn
apk add luci-app-cloudflared2 luci-i18n-cloudflared2-zh-cn
apk add luci-app-syncthing luci-i18n-syncthing-zh-cn
apk add luci-app-rclone luci-i18n-rclone-zh-cn
apk add bandix luci-app-bandix luci-i18n-bandix-zh-cn
apk add openlist2 luci-app-openlist2 luci-i18n-openlist2-zh-cn
apk add lucky luci-app-lucky luci-i18n-lucky-zh-cn
apk add ddns-go luci-app-ddns-go luci-i18n-ddns-go-zh-cn
```
