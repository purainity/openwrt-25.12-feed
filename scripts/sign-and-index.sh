#!/usr/bin/env bash
set -euo pipefail

# OpenWrt 25.12 APKv3 统一规范重命名、签名、建索引与公钥验签门禁脚本
# 用法: ./scripts/sign-and-index.sh <SDK目录> <原始APK目录> <站点输出目录> <EC私钥PEM路径>

SDK_DIR="$(realpath "${1:-sdk}")"
RAW_DIR="$(realpath "${2:-work/apks}")"
SITE_DIR="$(realpath -m "${3:-site}")"
KEY_FILE="$(realpath "${4:-feed.pem}")"

APK_BIN="$SDK_DIR/staging_dir/host/bin/apk"
if [[ ! -x "$APK_BIN" ]]; then
  echo "ERROR: host apk binary not found at $APK_BIN" >&2
  exit 1
fi

if [[ ! -s "$KEY_FILE" ]]; then
  echo "ERROR: signing key missing or empty: $KEY_FILE" >&2
  exit 1
fi

# 校验私钥必须是 EC prime256v1 (OpenWrt 25.12 APKv3 要求)
openssl ec -in "$KEY_FILE" -check -noout >/dev/null 2>&1 || {
  echo "ERROR: signing key must be an EC (prime256v1 SEC1) private key PEM!" >&2
  exit 1
}

PUB_DIR="$SITE_DIR/keys"
PKG_DIR="$SITE_DIR/x86_64"
rm -rf "$SITE_DIR"
mkdir -p "$PUB_DIR" "$PKG_DIR"

PUB_KEY="$PUB_DIR/feed.pub.pem"
openssl ec -in "$KEY_FILE" -pubout -out "$PUB_KEY" 2>/dev/null
PUB_SHA256="$(sha256sum "$PUB_KEY" | awk '{print $1}')"
echo "==> 派生公钥成功: $PUB_KEY (SHA256: $PUB_SHA256)"

echo "==> 1. 读取每个 APK 内部元数据，按 <name>-<version>.apk 规范重命名（防止 404）"
shopt -s nullglob
RAW_FILES=("$RAW_DIR"/*.apk)
if [[ "${#RAW_FILES[@]}" -eq 0 ]]; then
  echo "ERROR: No .apk files found in $RAW_DIR" >&2
  exit 1
fi

for f in "${RAW_FILES[@]}"; do
  # 使用 apk-tools v3 adbdump 读取包内真实 name 与 version（兼容任意缩进）
  meta="$("$APK_BIN" adbdump "$f" 2>/dev/null | head -n 50)"
  pkg_name="$(printf '%s\n' "$meta" | sed -nE 's/^[[:space:]]*name:[[:space:]]*//p' | head -n 1)"
  pkg_ver="$(printf '%s\n' "$meta" | sed -nE 's/^[[:space:]]*version:[[:space:]]*//p' | head -n 1)"
  if [[ -z "$pkg_name" || -z "$pkg_ver" ]]; then
    echo "ERROR: Failed to parse name/version from $f" >&2
    exit 1
  fi
  canon="${pkg_name}-${pkg_ver}.apk"
  cp -f "$f" "$PKG_DIR/$canon"
  echo "  $(basename "$f") -> $canon"
done

echo "==> 2. 统一使用仓库 EC 私钥逐个为每个 APK 重签名 (apk adbsign)"
for f in "$PKG_DIR"/*.apk; do
  "$APK_BIN" adbsign --allow-untrusted --reset-signatures --sign-key "$KEY_FILE" "$f"
done

echo "==> 3. 生成签名索引 packages.adb (apk mkndx)"
(
  cd "$PKG_DIR"
  "$APK_BIN" mkndx \
    --allow-untrusted \
    --sign-key "$KEY_FILE" \
    --output packages.adb \
    ./*.apk
  sha256sum *.apk packages.adb > sha256sums.txt
)

echo "==> 4. 端到端验签门禁：仅用公开公钥模拟真实 OpenWrt 25.12 路由器验证"
TRUST_TMP="$(mktemp -d)"
trap 'rm -rf "$TRUST_TMP"' EXIT
cp "$PUB_KEY" "$TRUST_TMP/custom-feed.pem"

"$APK_BIN" --keys-dir "$TRUST_TMP" --no-network verify "$PKG_DIR"/*.apk
PKG_LIST="$("$APK_BIN" --keys-dir "$TRUST_TMP" --no-network --repositories-file /dev/null --repository "$PKG_DIR/packages.adb" search -v | sort)"
PKG_COUNT="$(printf '%s\n' "$PKG_LIST" | grep -c . || true)"
echo "==> 验签通过！共索引 $PKG_COUNT 个软件包："
printf '%s\n' "$PKG_LIST"

echo "==> 5. 生成 GitHub Pages 首页 index.html"
BUILD_DATE="$(date -u '+%Y-%m-%d %H:%M UTC')"
REPO_SLUG="${GITHUB_REPOSITORY:-<owner>/<repo>}"
OWNER="${REPO_SLUG%%/*}"
REPO_NAME="${REPO_SLUG#*/}"
PAGES_BASE="https://${OWNER}.github.io/${REPO_NAME}"

{
cat <<EOF
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OpenWrt 25.12 Signed APK Feed (x86_64)</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; color: #1f2328; }
  pre { background: #f6f8fa; padding: 1rem; border-radius: 8px; overflow-x: auto; font-size: 0.9rem; }
  code { background: #f6f8fa; padding: 0.15rem 0.35rem; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.92rem; }
  th, td { border: 1px solid #d0d7de; padding: 0.45rem 0.65rem; text-align: left; }
  th { background: #f6f8fa; }
</style>
</head>
<body>
<h1>OpenWrt / iStoreOS 25.12 统一签名 APK 软件源 (x86_64)</h1>
<p>最后构建：<code>${BUILD_DATE}</code> · 收录软件包数：<strong>${PKG_COUNT}</strong> · 公钥 SHA-256：<code>${PUB_SHA256}</code></p>

<h2>一键添加到路由器</h2>
<pre>mkdir -p /etc/apk/keys /etc/apk/repositories.d
wget -O /etc/apk/keys/custom-25.12-feed.pem ${PAGES_BASE}/keys/feed.pub.pem
feed='${PAGES_BASE}/x86_64/packages.adb'
grep -qxF "\$feed" /etc/apk/repositories.d/customfeeds.list 2>/dev/null || printf '%s\n' "\$feed" >> /etc/apk/repositories.d/customfeeds.list
apk update</pre>
<p>本源已对与 OpenWrt 25.12 官方源重名的软件包统一采用 <code>2</code> 后缀避让（如 <code>luci-app-adguardhome2</code>、<code>luci-app-cloudflared2</code>、<code>luci-app-openlist2</code>），零重名冲突，无需 <code>@tag</code> 即可直接在 LuCI「系统 → 软件包」或 <code>apk add</code> 搜索、安装与升级。</p>

<h2>当前索引软件包列表</h2>
<table>
<thead><tr><th>软件包 (Name - Version)</th><th>说明</th><th>下载</th></tr></thead>
<tbody>
EOF
while IFS= read -r line; do
  [[ -z "$line" ]] && continue
  nv="${line%% - *}"
  desc="${line#* - }"
  [[ "$desc" == "$line" ]] && desc=""
  echo "<tr><td><code>${nv}</code></td><td>${desc}</td><td><a href=\"x86_64/${nv}.apk\">.apk</a></td></tr>"
done <<< "$PKG_LIST"
cat <<'EOF'
</tbody>
</table>
</body>
</html>
EOF
} > "$SITE_DIR/index.html"
touch "$SITE_DIR/.nojekyll"
echo "==> 站点目录已生成: $SITE_DIR"
