# OpenWrt / iStoreOS 25.12 统一签名 APK 软件源 (`x86_64`)

配合干净的 OpenWrt / iStoreOS 25.12 精简基底使用：**路由器只需添加这一个带公钥验签的软件源**，即可在 LuCI「系统 → 软件包」页面或通过 `apk add` / `apk upgrade` 一键安装并持续追新主流第三方原生软件与现代纯 JS LuCI。

## 收录软件包清单（全部经过统一 EC 私钥重签名与公钥验签门禁）

### 一、自动同步上游预编译 25.12 `.apk`
- **AdGuard Home 现代 JS 界面**：`luci-app-adguardhome` + 中文包（`terrytyc/luci-app-adguardhome`，纯 JS + ucode + 内存 data 回写，搭配官方源 `adguardhome` 核心）
- **Bandix 流量监控与限速**：`bandix` + `luci-app-bandix` + 中文包（`timsaya/openwrt-bandix` + `luci-app-bandix`，eBPF + 纯 JS）
- **OpenList 最新版**：`openlist2` + `luci-app-openlist2` + 中文包（`sbwml/luci-app-openlist2`）
- **MosDNS v5**：`mosdns` + `luci-app-mosdns` + 中文包 + `geo2txt` + `v2ray-geoip/geosite`（`sbwml/luci-app-mosdns`）
- **EasyTier 去中心化组网**：`easytier` + `luci-app-easytier` + 中文包（`EasyTier/luci-app-easytier`）
- **rtp2httpd 现代 IPTV 转发**：`rtp2httpd` + `luci-app-rtp2httpd` + 中文包（`stackia/rtp2httpd`）

### 二、OpenWrt 25.12 SDK 自动编译（纯 JS LuCI 与官方二进制封装）
- **Lucky v3 全能网络工具**：`lucky`（官方最新预编译二进制）+ `luci-app-lucky` + 中文包（`gdy666/luci-app-lucky`）
- **DDNS-GO 最新版**：`ddns-go`（自动追新 `jeessy2/ddns-go` 官方最新预编译二进制）+ `luci-app-ddns-go` + 中文包（`sirpdboy/luci-app-ddns-go`）
- **安全网页关机**：`luci-app-poweroffdevice` + 中文包（`sirpdboy/luci-app-poweroffdevice`，纯 JS + ubus）
- **ZeroTier 纯 JS 界面**：`luci-app-zerotier` + 中文包（`rabbitrogi/luci-app-zerotier`，搭配官方源 `zerotier` 核心）
- **Socat 纯 JS 界面**：`luci-app-socat` + 中文包（`sbwml/openwrt_pkgs`，纯 JS + procd，搭配官方源 `socat` 核心）
- **Cloudflared 增强纯 JS 界面**：`luci-app-cloudflared` + 中文包（本仓库维护，100% 兼容官方 `cloudflared` 核心，零文件冲突；支持实时状态与版本号、Token/YAML 双模式、全参数配置、在线 YAML 编辑器与实时日志查看）
- **Syncthing 极简纯 JS 界面**：`luci-app-syncthing` + 中文包（本仓库维护，控制官方源 `syncthing` 启停、目录与 `:8384` WebUI 跳转）
- **Rclone 极简纯 JS 界面**：`luci-app-rclone` + 中文包（本仓库维护，控制官方源 `rclone` / `rclone-config` / `rclone-webui-react` 与 `:5572` WebUI 跳转）

---

## 首次部署指南（仅需 3 分钟）

1. 在本地生成一把符合 OpenWrt 25.12 APKv3 规范的 **EC prime256v1 (SEC1 PEM)** 私钥（**切勿提交私钥到仓库**）：
   ```bash
   openssl ecparam -name prime256v1 -genkey -noout
   ```
2. 在 GitHub 上新建一个**公开仓库**（例如 `openwrt-25.12-feed`）：
   - 进入仓库 **Settings → Secrets and variables → Actions → New repository secret**：
     - Name：`APK_SIGNING_KEY`
     - Secret：粘贴上一步输出的完整 PEM 私钥（包含 `-----BEGIN EC PRIVATE KEY-----` 到 `-----END EC PRIVATE KEY-----`）
   - 进入仓库 **Settings → Pages → Build and deployment → Source**，选择 **`GitHub Actions`**。
3. 推送本仓库并运行一次工作流：
   ```bash
   cd openwrt-25.12-feed
   git remote add origin https://github.com/<你的用户名>/openwrt-25.12-feed.git
   git push -u origin main
   ```
   打开 **Actions → Build & Publish OpenWrt 25.12 Signed APK Feed → Run workflow**（全流程约 4~6 分钟）。

---

## 路由器一键添加软件源

发布完成后，访问 `https://<你的用户名>.github.io/openwrt-25.12-feed/` 可查看当前收录包清单，并在路由器 SSH 执行一次：

```sh
mkdir -p /etc/apk/keys /etc/apk/repositories.d
wget -O /etc/apk/keys/custom-25.12-feed.pem \
  https://<你的用户名>.github.io/openwrt-25.12-feed/keys/feed.pub.pem
feed='@custom https://<你的用户名>.github.io/openwrt-25.12-feed/x86_64/packages.adb'
grep -qxF "$feed" /etc/apk/repositories.d/customfeeds.list 2>/dev/null || \
  printf '%s\n' "$feed" >> /etc/apk/repositories.d/customfeeds.list
apk update
```

- 安装非官方同名包（或直接在 LuCI「系统 → 软件包」里搜索点击安装）：
  ```sh
  apk add bandix luci-app-bandix luci-i18n-bandix-zh-cn
  apk add luci-app-poweroffdevice luci-i18n-poweroffdevice-zh-cn
  apk add luci-app-syncthing luci-i18n-syncthing-zh-cn
  apk add luci-app-rclone luci-i18n-rclone-zh-cn
  ```
- 安装覆盖官方源的增强同名包（加上 `@custom` 锁定源）：
  ```sh
  apk add adguardhome luci-app-adguardhome@custom luci-i18n-adguardhome-zh-cn@custom
  apk add cloudflared luci-app-cloudflared@custom luci-i18n-cloudflared-zh-cn@custom
  ```
- 保留配置升级固件时，可将 `/etc/apk/keys/custom-25.12-feed.pem` 加入 `/etc/sysupgrade.conf` 一并备份。
