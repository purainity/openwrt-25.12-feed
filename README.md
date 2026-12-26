# OpenWrt / iStoreOS 25.12 统一签名 APK 软件源 (`x86_64`)

面向 OpenWrt / iStoreOS `25.12` (`apk`) 精简基底的**一站式纯 JS 现代软件源**。通过 GitHub Actions 每日自动同步上游 25.12 预编译 `.apk` 与基于官方 `25.12` SDK 构建的自研/社区纯 JS 套件，统一使用 EC (`prime256v1`) 私钥签名并发布到 GitHub Pages。

## 设计原则

- **现代纯 JS 优先**：拒绝闭源商业组件，自研维护与新收录项目均坚持纯 JS + ucode/Shell（零额外 Go/Lua 重型运行时）。
- **零重名冲突（`2` 后缀避让）**：凡与 OpenWrt 25.12 官方源重名的增强或上游追新包（参考 `sbwml/luci-app-openlist2`），均采用 `2` 后缀命名（`luci-app-adguardhome2`、`luci-app-cloudflared2`、`luci-app-tailscale2`、`luci-app-smartdns2`、`openlist2`），并剔除官方源已自带的 `v2ray-geoip` / `v2ray-geosite`。无需 `@tag`，在 LuCI「系统 → 软件包」和 `apk add` 中可直接搜索、安装与一键升级，永不被官方滞后版本或 `26.xxx` CalVer 版本号覆盖。
- **统一原生 UI 风格 + 全量 CLI 覆盖**：自维护的 4 个 LuCI 均采用统一的 OpenWrt 原生顶置状态卡片、主题自适应 CSS 变量与多标签页排版，不覆盖官方 `/etc/init.d/*` 和 `/etc/config/*`，并尽可能暴露核心程序全部 CLI 参数、Go 运行时调优与附加自定义参数 (`extra_args`)。
- **统一公钥严格验签**：所有 `.apk` 与 `packages.adb` 均经过 CI 端到端公钥验签门禁，路由器端无需 `--allow-untrusted`。

---

## 收录软件包与源码 / 上游仓库清单（同作者归类排序）

### 一、本仓库自研维护（全量 CLI + 统一原生纯 JS UI，SDK 构建）

| 软件包（含简体中文包） | 依赖核心 | 功能简介 | 源码 / 上游仓库 |
|---|---|---|---|
| `luci-app-adguardhome2` / `luci-i18n-adguardhome2-zh-cn` | 官方 `adguardhome`（可选 `rsync`） | 4 种 fw4/IPv6 DNS 接管（统一采用 `5553` 作为备用/上游端口：上游模式 AGH 用 `5553`，替换模式 `dnsmasq` 用 `5553`，留空自动互换）、内存防爆盘与无重启回写（有 `rsync` 走块级增量，无则自动降级 `cp -a`）、查询日志空间保护、计划任务截短、全量 CLI 参数、Go 调优与 procd 沙箱、带 `--check-config` 校验的 YAML 编辑器、核心/插件双日志 | 本仓库 [`packages/luci-app-adguardhome2`](packages/luci-app-adguardhome2)（核心上游：[AdguardTeam/AdGuardHome](https://github.com/AdguardTeam/AdGuardHome)） |
| `luci-app-cloudflared2` / `luci-i18n-cloudflared2-zh-cn` | 官方 `cloudflared` | 完整覆盖 `cloudflared tunnel` 全部 CLI 参数（Token/YAML/CLI 源站、后量子加密、压缩、Metrics、DoH 代理）、Go 运行时调优、在线 YAML 编辑器与核心/插件双日志 | 本仓库 [`packages/luci-app-cloudflared2`](packages/luci-app-cloudflared2)（核心上游：[cloudflare/cloudflared](https://github.com/cloudflare/cloudflared)） |
| `luci-app-syncthing` / `luci-i18n-syncthing-zh-cn` | 官方 `syncthing` | 完整覆盖 `syncthing serve` CLI 参数（`--home`/`--config`/`--data` 分离、数据库维护、审计日志、全部开关）、Go 运行时调优、一键跳转 WebUI 与核心/插件双日志 | 本仓库 [`packages/luci-app-syncthing`](packages/luci-app-syncthing)（核心上游：[syncthing/syncthing](https://github.com/syncthing/syncthing)） |
| `luci-app-rclone` / `luci-i18n-rclone-zh-cn` | 官方 `rclone` + 本源 `rclone-webui-angular` | 完整覆盖 `rclone rcd` CLI 参数（离线简体中文现代 Material WebUI、认证与 TLS、远程对象服务、Prometheus Metrics、超时、限速/缓存/代理）、Go 运行时调优、在线编辑 `rclone.conf` 与核心/插件双日志 | 本仓库 [`packages/luci-app-rclone`](packages/luci-app-rclone)（核心上游：[rclone/rclone](https://github.com/rclone/rclone)） |
| `rclone-webui-angular` | 无（纯静态前端） | 现代中文 Material Design Rclone WebUI（裁剪仅保留 `zh-CN` / `en-US`，仅约 `3.2 MB`） | 本仓库 [`packages/rclone-webui-angular`](packages/rclone-webui-angular)（前端上游：[yuudi/rclone-webui-angular](https://github.com/yuudi/rclone-webui-angular)） |
| `ddns-go` | 无（`ca-bundle`） | 官方最新 `linux_x86_64` 预编译二进制封装 + 完整 `procd` 服务与配置 | 本仓库 [`packages/ddns-go`](packages/ddns-go)（核心上游：[jeessy2/ddns-go](https://github.com/jeessy2/ddns-go)） |

### 二、上游同步的 25.12 原生预编译 `.apk`

| 软件包（含简体中文包） | 功能简介 | 上游仓库 |
|---|---|---|
| `bandix` / `luci-app-bandix` / `luci-i18n-bandix-zh-cn` | 基于 eBPF 的单网口局域网终端实时网速监控、历史曲线与单机限速 | [timsaya/openwrt-bandix](https://github.com/timsaya/openwrt-bandix) + [timsaya/luci-app-bandix](https://github.com/timsaya/luci-app-bandix) |
| `bandix-plus` / `luci-app-bandix-plus` / `luci-i18n-bandix-plus-zh-cn` | 基于 eBPF 的多网口/VLAN/PPPoE/隧道流量监控、IPv4/IPv6 区分与定时限速 | [timsaya/openwrt-bandix-plus](https://github.com/timsaya/openwrt-bandix-plus) + [timsaya/luci-app-bandix-plus](https://github.com/timsaya/luci-app-bandix-plus) |
| `openlist2` / `luci-app-openlist2` / `luci-i18n-openlist2-zh-cn` | 紧跟上游最新版的 OpenList 多网盘聚合挂载（自带 WebDAV）与纯 JS LuCI | [sbwml/luci-app-openlist2](https://github.com/sbwml/luci-app-openlist2)（核心：[OpenListTeam/OpenList](https://github.com/OpenListTeam/OpenList)） |
| `mosdns` / `geo2txt` / `luci-app-mosdns` / `luci-i18n-mosdns-zh-cn` | MosDNS v5 可编程插件式 DNS 转发引擎（GeoIP/GeoSite 复用官方 25.12 源） | [sbwml/luci-app-mosdns](https://github.com/sbwml/luci-app-mosdns)（核心：[IrineSistiana/mosdns](https://github.com/IrineSistiana/mosdns)） |
| `airconnect` / `luci-app-airconnect` / `luci-i18n-airconnect-zh-cn` | 将局域网 UPnP/DLNA/Chromecast 音箱桥接为 Apple AirPlay 音箱 | [sbwml/luci-app-airconnect](https://github.com/sbwml/luci-app-airconnect)（核心：[philippe44/AirConnect](https://github.com/philippe44/AirConnect)） |
| `easytier` / `luci-app-easytier` / `luci-i18n-easytier-zh-cn` | Rust 编写的去中心化 P2P 异地组网与管理界面 | [EasyTier/luci-app-easytier](https://github.com/EasyTier/luci-app-easytier)（核心：[EasyTier/EasyTier](https://github.com/EasyTier/EasyTier)） |
| `rtp2httpd` / `luci-app-rtp2httpd` / `luci-i18n-rtp2httpd-zh-cn` | 高性能 C 语言 IPTV 组播 / RTSP / FCC 快切转 HTTP 服务 | [stackia/rtp2httpd](https://github.com/stackia/rtp2httpd) |
| `luci-app-footstrap-files` / `luci-i18n-footstrap-files-zh-cn` | 纯 JS 现代化网页文件管理器（拖拽上传、代码高亮查找替换、十六进制编辑） | [VizzleTF/luci-app-footstrap-files](https://github.com/VizzleTF/luci-app-footstrap-files) |
| `luci-theme-aurora` | TailwindCSS v4 + ucode 现代极光主题（支持 `Ctrl+K` 全局命令面板与无刷新切页） | [eamonxg/luci-theme-aurora](https://github.com/eamonxg/luci-theme-aurora) |
| `luci-theme-shadcn` | 基于 `shadcn/ui` 设计语言的极简现代 ucode 主题 | [eamonxg/luci-theme-shadcn](https://github.com/eamonxg/luci-theme-shadcn) |
| `luci-theme-outline` | ChatGPT 设置页风格极简 ucode 主题（胶囊控件、细线卡片、无刷新切页） | [tickcount/luci-theme-outline](https://github.com/tickcount/luci-theme-outline) |
| `luci-theme-vantage` / `luci-app-vantage`（含附属模块与中文包） | 现代高密度仪表盘 ucode 主题及配套概览插件 | [anothaDev/luci-theme-vantage](https://github.com/anothaDev/luci-theme-vantage) |
| `luci-theme-proton2025` | 现代深/浅双色 ucode 主题，自带多文件 `.apk` 批量上传安装增强 | [ChesterGoodiny/luci-theme-proton2025](https://github.com/ChesterGoodiny/luci-theme-proton2025) |
| `luci-theme-material3` | Google Material Design 3 现代 ucode 主题（复用 LuCI 原生完整中文） | [michioxd/luci-theme-material3](https://github.com/michioxd/luci-theme-material3) |
| `luci-theme-fluent` / `luci-i18n-fluent-zh-cn` | 微软 Fluent 2 (Windows 11 风格) 现代 ucode 主题与配置面板 | [LazuliKao/luci-theme-fluent](https://github.com/LazuliKao/luci-theme-fluent) |
| `luci-theme-uniwrt` / `luci-i18n-uniwrt-zh-cn` | 仿 Ubiquiti UniFi OS 企业级风格 ucode 主题与网络拓扑页 | [ox1d3x3/uniwrt-luci](https://github.com/ox1d3x3/uniwrt-luci) |
| `luci-theme-graphite` / `luci-i18n-graphite-zh-cn` | 极致克制的工业灰层级设计 ucode 主题（内置 6 套深浅调色盘） | [Zakkaus/luci-theme-graphite](https://github.com/Zakkaus/luci-theme-graphite) |
| `luci-theme-aether` / `luci-i18n-aether-zh-cn` | 深/浅双色动态侧边栏 ucode 主题与实时状态图表 | [mindwolf80/luci-theme-aether](https://github.com/mindwolf80/luci-theme-aether) |

### 三、社区现代纯 JS 套件（OpenWrt 25.12 SDK 构建）

| 软件包（含简体中文包） | 功能简介 | 源码 / 上游仓库 |
|---|---|---|
| `luci-app-ddns-go` / `luci-i18n-ddns-go-zh-cn` | DDNS-GO 纯 JS LuCI 界面（配合本源 `ddns-go` 核心） | [sirpdboy/luci-app-ddns-go](https://github.com/sirpdboy/luci-app-ddns-go) |
| `luci-app-poweroffdevice` / `luci-i18n-poweroffdevice-zh-cn` | LuCI「系统」菜单纯 JS 安全关机按钮 | [sirpdboy/luci-app-poweroffdevice](https://github.com/sirpdboy/luci-app-poweroffdevice) |
| `luci-app-timecontrol` / `luci-i18n-timecontrol-zh-cn` | 纯 JS + nftables (fw4) 按设备定时上网管控 | [sirpdboy/luci-app-timecontrol](https://github.com/sirpdboy/luci-app-timecontrol) |
| `luci-app-taskplan` / `luci-i18n-taskplan-zh-cn` | 纯 JS 开机任务 + 定时任务中心（定时重启/断网重连/自定义脚本/日志） | [sirpdboy/luci-app-taskplan](https://github.com/sirpdboy/luci-app-taskplan) |
| `watchdog` / `luci-app-watchdog` / `luci-i18n-watchdog-zh-cn` | 纯 JS + fw4 路由安全登录看门狗（监控 LuCI / SSH 爆破并自动拉黑） | [sirpdboy/luci-app-watchdog](https://github.com/sirpdboy/luci-app-watchdog) |
| `luci-app-socat` / `luci-i18n-socat-zh-cn` | 纯 JS + procd Socat 端口转发（搭配官方 `socat` 核心） | [sbwml/openwrt_pkgs (`luci-app-socat`)](https://github.com/sbwml/openwrt_pkgs) |
| `luci-app-autoreboot` / `luci-i18n-autoreboot-zh-cn` | 纯 JS 轻量定时自动重启路由器 | [sbwml/openwrt_pkgs (`luci-app-autoreboot`)](https://github.com/sbwml/openwrt_pkgs) |
| `vlmcsd` / `luci-app-vlmcsd` / `luci-i18n-vlmcsd-zh-cn` | 局域网 KMS 激活服务端及纯 JS 管理界面 | [sbwml/openwrt_pkgs (`vlmcsd`, `luci-app-vlmcsd`)](https://github.com/sbwml/openwrt_pkgs)（核心：[Wind4/vlmcsd](https://github.com/Wind4/vlmcsd)） |
| `speedtest-cli` / `luci-app-netspeedtest` / `luci-i18n-netspeedtest-zh-cn` | 网页内网 (`iperf3`) / 外网 (Ookla Speedtest) 测速套件 | [sbwml/openwrt_pkgs (`speedtest-cli`, `luci-app-netspeedtest`)](https://github.com/sbwml/openwrt_pkgs) |
| `lucky` / `luci-app-lucky` / `luci-i18n-lucky-zh-cn` | Lucky v3 全能网络工具（DDNS / 反代 / ACME 证书 / 转发 / STUN / WOL） | [gdy666/luci-app-lucky](https://github.com/gdy666/luci-app-lucky)（核心：[gdy666/lucky](https://github.com/gdy666/lucky)） |
| `luci-app-tailscale2` / `luci-i18n-tailscale2-zh-cn` | 上游最新 `v4.x` 纯 JS + ucode Tailscale 管理面板（含 `tailscale-settings` 开机重放、`dns_mode`、Exit Node 防火墙修复，搭配官方 `tailscale` 核心，以 `2` 后缀避让官方滞后快照） | [Tokisaki-Galaxy/luci-app-tailscale-community](https://github.com/Tokisaki-Galaxy/luci-app-tailscale-community) |
| `luci-app-smartdns2` / `luci-i18n-smartdns2-zh-cn` | 上游最新 `48.5` 纯 JS SmartDNS 管理面板（完整对齐官方 `smartdns 48.5` 核心，以 `2` 后缀避让官方停留在 `1.2023.42` 的旧界面） | [pymumu/luci-app-smartdns](https://github.com/pymumu/luci-app-smartdns) |
| `luci-app-zerotier` / `luci-i18n-zerotier-zh-cn` | 适配 24.10 / 25.12 的纯 JS ZeroTier 界面（搭配官方 `zerotier` 核心） | [rabbitrogi/luci-app-zerotier](https://github.com/rabbitrogi/luci-app-zerotier) |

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
apk add luci-app-tailscale2 luci-i18n-tailscale2-zh-cn
apk add luci-app-smartdns2 luci-i18n-smartdns2-zh-cn
apk add bandix luci-app-bandix luci-i18n-bandix-zh-cn
apk add bandix-plus luci-app-bandix-plus luci-i18n-bandix-plus-zh-cn
apk add openlist2 luci-app-openlist2 luci-i18n-openlist2-zh-cn
apk add lucky luci-app-lucky luci-i18n-lucky-zh-cn
apk add ddns-go luci-app-ddns-go luci-i18n-ddns-go-zh-cn
```
