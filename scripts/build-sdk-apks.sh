#!/usr/bin/env bash
set -euo pipefail

# 使用 OpenWrt 25.12.6 官方 x86_64 SDK 编译源码类纯 JS LuCI 与预编译封装包
# 用法: ./scripts/build-sdk-apks.sh <SDK目录> <输出APK目录>

SDK_DIR="${1:-sdk}"
OUT_DIR="$(realpath -m "${2:-work/apks}")"
REPO_ROOT="$(realpath "$(dirname "$0")/..")"

mkdir -p "$OUT_DIR"

if [[ ! -f "$SDK_DIR/Makefile" ]]; then
  echo "ERROR: OpenWrt SDK not found in $SDK_DIR" >&2
  exit 1
fi

echo "==> 1. 准备自研与社区纯 JS LuCI 源码到 SDK package/ 目录"
CUSTOM_DIR="$SDK_DIR/package/custom-feed"
rm -rf "$CUSTOM_DIR"
mkdir -p "$CUSTOM_DIR"

# 1) 本仓库自维护包：luci-app-adguardhome2, luci-app-cloudflared2, luci-app-syncthing, luci-app-rclone, rclone-webui-angular, ddns-go
cp -a "$REPO_ROOT/packages/luci-app-adguardhome2" "$CUSTOM_DIR/"
cp -a "$REPO_ROOT/packages/luci-app-cloudflared2" "$CUSTOM_DIR/"
cp -a "$REPO_ROOT/packages/luci-app-syncthing" "$CUSTOM_DIR/"
cp -a "$REPO_ROOT/packages/luci-app-rclone" "$CUSTOM_DIR/"
cp -a "$REPO_ROOT/packages/rclone-webui-angular" "$CUSTOM_DIR/"
cp -a "$REPO_ROOT/packages/ddns-go" "$CUSTOM_DIR/"

# 自动探测 ddns-go 与 rclone-webui-angular 最新版本号
DDNS_GO_VER="$(curl -fsSL https://api.github.com/repos/jeessy2/ddns-go/releases/latest | python3 -c 'import sys,json; print(json.load(sys.stdin)["tag_name"].lstrip("v"))' || echo "6.18.3")"
echo "  ddns-go latest version: $DDNS_GO_VER"
export DDNS_GO_VERSION="$DDNS_GO_VER"

RWA_VER="$(curl -fsSL https://s3.yuudi.dev/rwa/embed/version.json | python3 -c 'import sys,json; print(json.load(sys.stdin)["tag_name"].lstrip("v"))' || echo "0.9.1")"
echo "  rclone-webui-angular latest version: $RWA_VER"
export RWA_VERSION="$RWA_VER"

# 2) sirpdboy 系列纯 JS 套件：poweroffdevice, ddns-go, timecontrol, taskplan, watchdog
git clone --depth=1 https://github.com/sirpdboy/luci-app-poweroffdevice.git "$CUSTOM_DIR/_poweroff"
mv "$CUSTOM_DIR/_poweroff/luci-app-poweroffdevice" "$CUSTOM_DIR/luci-app-poweroffdevice"
rm -rf "$CUSTOM_DIR/_poweroff"

git clone --depth=1 https://github.com/sirpdboy/luci-app-ddns-go.git "$CUSTOM_DIR/_ddnsgo"
mv "$CUSTOM_DIR/_ddnsgo/luci-app-ddns-go" "$CUSTOM_DIR/luci-app-ddns-go"
rm -rf "$CUSTOM_DIR/_ddnsgo"

git clone --depth=1 https://github.com/sirpdboy/luci-app-timecontrol.git "$CUSTOM_DIR/_timecontrol"
mv "$CUSTOM_DIR/_timecontrol/luci-app-timecontrol" "$CUSTOM_DIR/luci-app-timecontrol"
rm -rf "$CUSTOM_DIR/_timecontrol"

git clone --depth=1 https://github.com/sirpdboy/luci-app-taskplan.git "$CUSTOM_DIR/_taskplan"
mv "$CUSTOM_DIR/_taskplan/luci-app-taskplan" "$CUSTOM_DIR/luci-app-taskplan"
rm -rf "$CUSTOM_DIR/_taskplan"

git clone --depth=1 https://github.com/sirpdboy/luci-app-watchdog.git "$CUSTOM_DIR/_watchdog"
mv "$CUSTOM_DIR/_watchdog/watchdog" "$CUSTOM_DIR/watchdog"
mv "$CUSTOM_DIR/_watchdog/luci-app-watchdog" "$CUSTOM_DIR/luci-app-watchdog"
rm -rf "$CUSTOM_DIR/_watchdog"

# 3) sbwml/openwrt_pkgs 系列纯 JS 套件：socat, autoreboot, vlmcsd, netspeedtest + speedtest-cli
git clone --depth=1 --filter=blob:none --sparse https://github.com/sbwml/openwrt_pkgs.git "$CUSTOM_DIR/_sbwml"
git -C "$CUSTOM_DIR/_sbwml" sparse-checkout set \
  luci-app-socat \
  luci-app-autoreboot \
  vlmcsd \
  luci-app-vlmcsd \
  speedtest-cli \
  luci-app-netspeedtest
for d in luci-app-socat luci-app-autoreboot vlmcsd luci-app-vlmcsd speedtest-cli luci-app-netspeedtest; do
  mv "$CUSTOM_DIR/_sbwml/$d" "$CUSTOM_DIR/$d"
done
rm -rf "$CUSTOM_DIR/_sbwml"

# 4) gdy666/luci-app-lucky (lucky v3 官方最新预编译二进制 + LuCI)
git clone --depth=1 https://github.com/gdy666/luci-app-lucky.git "$CUSTOM_DIR/_lucky"
mv "$CUSTOM_DIR/_lucky/lucky" "$CUSTOM_DIR/lucky"
mv "$CUSTOM_DIR/_lucky/luci-app-lucky" "$CUSTOM_DIR/luci-app-lucky"
rm -rf "$CUSTOM_DIR/_lucky"

# 5) rabbitrogi/luci-app-zerotier (24.10/25.12 纯 JS ZeroTier)
git clone --depth=1 https://github.com/rabbitrogi/luci-app-zerotier.git "$CUSTOM_DIR/luci-app-zerotier"

# 6) Tokisaki-Galaxy/luci-app-tailscale-community -> luci-app-tailscale2 (去 -community 并以 2 后缀避让官方滞后 CalVer 版)
TS_VER="$(curl -fsSL https://api.github.com/repos/Tokisaki-Galaxy/luci-app-tailscale-community/releases/latest | python3 -c 'import sys,json; print(json.load(sys.stdin)["tag_name"].lstrip("v"))' || echo "4.6.0")"
echo "  luci-app-tailscale2 upstream version: $TS_VER"
git clone --depth=1 https://github.com/Tokisaki-Galaxy/luci-app-tailscale-community.git "$CUSTOM_DIR/_tailscale2"
mv "$CUSTOM_DIR/_tailscale2/luci-app-tailscale-community" "$CUSTOM_DIR/luci-app-tailscale2"
rm -rf "$CUSTOM_DIR/_tailscale2"
sed -i "s|^include \$(TOPDIR)/rules.mk|include \$(TOPDIR)/rules.mk\nPKG_NAME:=luci-app-tailscale2\nPKG_VERSION:=${TS_VER}\nPKG_RELEASE:=1|" "$CUSTOM_DIR/luci-app-tailscale2/Makefile"
mv "$CUSTOM_DIR/luci-app-tailscale2/root/usr/share/luci/menu.d/luci-app-tailscale-community.json" \
   "$CUSTOM_DIR/luci-app-tailscale2/root/usr/share/luci/menu.d/luci-app-tailscale2.json"
mv "$CUSTOM_DIR/luci-app-tailscale2/root/usr/share/rpcd/acl.d/luci-app-tailscale-community.json" \
   "$CUSTOM_DIR/luci-app-tailscale2/root/usr/share/rpcd/acl.d/luci-app-tailscale2.json"
sed -i 's/"luci-app-tailscale-community"/"luci-app-tailscale2"/g' \
   "$CUSTOM_DIR/luci-app-tailscale2/root/usr/share/rpcd/acl.d/luci-app-tailscale2.json"
for pof in "$CUSTOM_DIR"/luci-app-tailscale2/po/*/community.po; do
  [ -f "$pof" ] && mv "$pof" "$(dirname "$pof")/tailscale2.po"
done
[ -f "$CUSTOM_DIR/luci-app-tailscale2/po/templates/community.pot" ] && \
  mv "$CUSTOM_DIR/luci-app-tailscale2/po/templates/community.pot" "$CUSTOM_DIR/luci-app-tailscale2/po/templates/tailscale2.pot"

# 7) pymumu/luci-app-smartdns -> luci-app-smartdns2 (纯 JS 48.5，以 2 后缀避让官方滞后的 1.2023.42)
git clone --depth=1 https://github.com/pymumu/luci-app-smartdns.git "$CUSTOM_DIR/luci-app-smartdns2"
sed -i 's|^PKG_NAME:=luci-app-smartdns$|PKG_NAME:=luci-app-smartdns2|' "$CUSTOM_DIR/luci-app-smartdns2/Makefile"
mv "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/luci/menu.d/luci-app-smartdns.json" \
   "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/luci/menu.d/luci-app-smartdns2.json"
mv "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/rpcd/acl.d/luci-app-smartdns.json" \
   "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/rpcd/acl.d/luci-app-smartdns2.json"
sed -i 's/"luci-app-smartdns"/"luci-app-smartdns2"/g' \
   "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/luci/menu.d/luci-app-smartdns2.json" \
   "$CUSTOM_DIR/luci-app-smartdns2/root/usr/share/rpcd/acl.d/luci-app-smartdns2.json"
for pof in "$CUSTOM_DIR"/luci-app-smartdns2/po/*/smartdns.po; do
  [ -f "$pof" ] && mv "$pof" "$(dirname "$pof")/smartdns2.po"
done
[ -f "$CUSTOM_DIR/luci-app-smartdns2/po/templates/smartdns.pot" ] && \
  mv "$CUSTOM_DIR/luci-app-smartdns2/po/templates/smartdns.pot" "$CUSTOM_DIR/luci-app-smartdns2/po/templates/smartdns2.pot"

echo "==> 2. 仅初始化 base 与必要的 luci 基础包（避免拉入官方 packages 核心重编）"
cd "$SDK_DIR"
./scripts/feeds update base luci
./scripts/feeds install -a -p base
./scripts/feeds install luci-base luci-lib-nixio luci-lib-jsonc luci-lib-ip

# 创建最小化 .config：关闭 ALL，显式以 =m 选中全部自定义包及中文语言包
cat > .config <<'EOF'
CONFIG_TARGET_x86=y
CONFIG_TARGET_x86_64=y
CONFIG_USE_APK=y
CONFIG_LUCI_LANG_zh_Hans=y
# CONFIG_ALL is not set
# CONFIG_ALL_NONSHARED is not set
# CONFIG_ALL_KMODS is not set
CONFIG_PACKAGE_luci-app-adguardhome2=m
CONFIG_PACKAGE_luci-i18n-adguardhome2-zh-cn=m
CONFIG_PACKAGE_luci-app-cloudflared2=m
CONFIG_PACKAGE_luci-i18n-cloudflared2-zh-cn=m
CONFIG_PACKAGE_luci-app-syncthing=m
CONFIG_PACKAGE_luci-i18n-syncthing-zh-cn=m
CONFIG_PACKAGE_rclone-webui-angular=m
CONFIG_PACKAGE_luci-app-rclone=m
CONFIG_PACKAGE_luci-i18n-rclone-zh-cn=m
CONFIG_PACKAGE_ddns-go=m
CONFIG_PACKAGE_luci-app-ddns-go=m
CONFIG_PACKAGE_luci-i18n-ddns-go-zh-cn=m
CONFIG_PACKAGE_luci-app-poweroffdevice=m
CONFIG_PACKAGE_luci-i18n-poweroffdevice-zh-cn=m
CONFIG_PACKAGE_luci-app-timecontrol=m
CONFIG_PACKAGE_luci-i18n-timecontrol-zh-cn=m
CONFIG_PACKAGE_luci-app-taskplan=m
CONFIG_PACKAGE_luci-i18n-taskplan-zh-cn=m
CONFIG_PACKAGE_watchdog=m
CONFIG_PACKAGE_luci-app-watchdog=m
CONFIG_PACKAGE_luci-i18n-watchdog-zh-cn=m
CONFIG_PACKAGE_luci-app-socat=m
CONFIG_PACKAGE_luci-i18n-socat-zh-cn=m
CONFIG_PACKAGE_luci-app-autoreboot=m
CONFIG_PACKAGE_luci-i18n-autoreboot-zh-cn=m
CONFIG_PACKAGE_vlmcsd=m
CONFIG_PACKAGE_luci-app-vlmcsd=m
CONFIG_PACKAGE_luci-i18n-vlmcsd-zh-cn=m
CONFIG_PACKAGE_speedtest-cli=m
CONFIG_PACKAGE_luci-app-netspeedtest=m
CONFIG_PACKAGE_luci-i18n-netspeedtest-zh-cn=m
CONFIG_PACKAGE_lucky=m
CONFIG_PACKAGE_luci-app-lucky=m
CONFIG_PACKAGE_luci-i18n-lucky-zh-cn=m
CONFIG_PACKAGE_luci-app-zerotier=m
CONFIG_PACKAGE_luci-i18n-zerotier-zh-cn=m
CONFIG_PACKAGE_luci-app-tailscale2=m
CONFIG_PACKAGE_luci-i18n-tailscale2-zh-cn=m
CONFIG_PACKAGE_luci-app-smartdns2=m
CONFIG_PACKAGE_luci-i18n-smartdns2-zh-cn=m
EOF
make defconfig

echo "==> 校验自定义包已在 .config 中处于 =m 状态"
grep -E '^CONFIG_PACKAGE_(luci-app-|luci-i18n-|lucky|ddns-go|vlmcsd|speedtest-cli|watchdog|rclone-webui-angular)' .config | grep '=m$' || true

BUILD_TARGETS=(
  "package/custom-feed/luci-app-adguardhome2"
  "package/custom-feed/luci-app-cloudflared2"
  "package/custom-feed/luci-app-syncthing"
  "package/custom-feed/rclone-webui-angular"
  "package/custom-feed/luci-app-rclone"
  "package/custom-feed/ddns-go"
  "package/custom-feed/luci-app-ddns-go"
  "package/custom-feed/luci-app-poweroffdevice"
  "package/custom-feed/luci-app-timecontrol"
  "package/custom-feed/luci-app-taskplan"
  "package/custom-feed/watchdog"
  "package/custom-feed/luci-app-watchdog"
  "package/custom-feed/luci-app-socat"
  "package/custom-feed/luci-app-autoreboot"
  "package/custom-feed/vlmcsd"
  "package/custom-feed/luci-app-vlmcsd"
  "package/custom-feed/speedtest-cli"
  "package/custom-feed/luci-app-netspeedtest"
  "package/custom-feed/lucky"
  "package/custom-feed/luci-app-lucky"
  "package/custom-feed/luci-app-zerotier"
  "package/custom-feed/luci-app-tailscale2"
  "package/custom-feed/luci-app-smartdns2"
)

echo "==> 3. 逐个编译自定义 APK 包"
for tgt in "${BUILD_TARGETS[@]}"; do
  echo "  ---> Building $tgt"
  make "${tgt}/compile" V=s -j"$(nproc)" || make "${tgt}/compile" V=s -j1
done

echo "==> 4. 收集 SDK 产出的所有自定义 APK（排除官方基础依赖包）"
COLLECT_PATTERNS=(
  "luci-app-adguardhome2"
  "luci-i18n-adguardhome2-"
  "luci-app-cloudflared2"
  "luci-i18n-cloudflared2-"
  "luci-app-syncthing"
  "luci-i18n-syncthing-"
  "rclone-webui-angular-"
  "luci-app-rclone"
  "luci-i18n-rclone-"
  "ddns-go-"
  "luci-app-ddns-go"
  "luci-i18n-ddns-go-"
  "luci-app-poweroffdevice"
  "luci-i18n-poweroffdevice-"
  "luci-app-timecontrol"
  "luci-i18n-timecontrol-"
  "luci-app-taskplan"
  "luci-i18n-taskplan-"
  "watchdog-"
  "luci-app-watchdog"
  "luci-i18n-watchdog-"
  "luci-app-socat"
  "luci-i18n-socat-"
  "luci-app-autoreboot"
  "luci-i18n-autoreboot-"
  "vlmcsd-"
  "luci-app-vlmcsd"
  "luci-i18n-vlmcsd-"
  "speedtest-cli-"
  "luci-app-netspeedtest"
  "luci-i18n-netspeedtest-"
  "lucky-"
  "luci-app-lucky"
  "luci-i18n-lucky-"
  "luci-app-zerotier"
  "luci-i18n-zerotier-"
  "luci-app-tailscale2"
  "luci-i18n-tailscale2-"
  "luci-app-smartdns2"
  "luci-i18n-smartdns2-"
)

FOUND=0
while IFS= read -r -d '' f; do
  bn="$(basename "$f")"
  for pat in "${COLLECT_PATTERNS[@]}"; do
    if [[ "$bn" == ${pat}* ]]; then
      if [[ "$bn" == luci-i18n-* && "$bn" != *-zh-cn-* ]]; then
        continue 2
      fi
      cp -f "$f" "$OUT_DIR/$bn"
      echo "  [COLLECTED] $bn"
      FOUND=$((FOUND + 1))
      break
    fi
  done
done < <(find bin/packages -type f -name "*.apk" -print0)

echo "==> SDK 共产出并收集 $FOUND 个 APK 文件"
if [[ "$FOUND" -eq 0 ]]; then
  echo "ERROR: No APKs collected from SDK!" >&2
  exit 1
fi
