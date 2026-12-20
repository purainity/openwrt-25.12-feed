#!/usr/bin/env python3
"""
自动拉取上游已发布 OpenWrt 25.12 x86_64 预编译 .apk 软件包。
用法: python3 scripts/fetch-upstream-apks.py <输出目录>
"""
import json
import os
import re
import shutil
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

OUT_DIR = sys.argv[1] if len(sys.argv) > 1 else "work/apks"
os.makedirs(OUT_DIR, exist_ok=True)

HEADERS = {"User-Agent": "openwrt-25.12-feed-builder/1.0"}
if os.environ.get("GITHUB_TOKEN"):
    HEADERS["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"


def fetch_bytes(url: str, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def fetch_json(url: str):
    return json.loads(fetch_bytes(url, timeout=30).decode("utf-8"))


def download_file(url: str, dest: str):
    data = fetch_bytes(url, timeout=120)
    with open(dest, "wb") as f:
        f.write(data)
    print(f"  [DL] {os.path.basename(dest)} ({len(data) // 1024} KiB)")


def latest_release(repo: str):
    return fetch_json(f"https://api.github.com/repos/{repo}/releases/latest")


def collect_apks_from_archive(archive_path: str, dest_dir: str, exclude_patterns=()):
    tmp = tempfile.mkdtemp(prefix="extract_")
    count = 0
    try:
        if archive_path.endswith(".zip"):
            with zipfile.ZipFile(archive_path) as z:
                z.extractall(tmp)
        else:
            with tarfile.open(archive_path, "r:*") as t:
                t.extractall(tmp)
        for root, _, files in os.walk(tmp):
            for fn in files:
                if not fn.endswith(".apk"):
                    continue
                if any(re.search(pat, fn) for pat in exclude_patterns):
                    print(f"  [SKIP] {fn}")
                    continue
                shutil.copy2(os.path.join(root, fn), os.path.join(dest_dir, fn))
                print(f"  [APK] {fn}")
                count += 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return count


def fetch_github_assets(repo: str, patterns, exclude_in_archive=()):
    print(f"\n==> Syncing {repo} (Releases)")
    rel = latest_release(repo)
    tag = rel.get("tag_name", "unknown")
    print(f"  Latest tag: {tag}")
    assets = rel.get("assets", [])
    matched = 0
    tmp = tempfile.mkdtemp(prefix="gh_")
    try:
        for pat in patterns:
            found = False
            for a in assets:
                name = a["name"]
                if re.fullmatch(pat, name):
                    found = True
                    url = a["browser_download_url"]
                    if name.endswith(".apk"):
                        download_file(url, os.path.join(OUT_DIR, name))
                        matched += 1
                    else:
                        arc = os.path.join(tmp, name)
                        download_file(url, arc)
                        matched += collect_apks_from_archive(arc, OUT_DIR, exclude_in_archive)
                    break
            if not found:
                print(f"  [WARN] Pattern not matched in {repo}@{tag}: {pat}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if matched == 0:
        raise RuntimeError(f"No APK collected from {repo}@{tag}")


def fetch_github_dir_apks(repo: str, dir_path: str, patterns):
    print(f"\n==> Syncing {repo}/{dir_path} (Repository contents)")
    entries = fetch_json(f"https://api.github.com/repos/{repo}/contents/{dir_path}")
    matched = 0
    for pat in patterns:
        found = False
        for e in entries:
            name = e.get("name", "")
            dl = e.get("download_url")
            if dl and re.fullmatch(pat, name):
                found = True
                download_file(dl, os.path.join(OUT_DIR, name))
                matched += 1
                break
        if not found:
            print(f"  [WARN] Pattern not matched in {repo}/{dir_path}: {pat}")
    if matched == 0:
        raise RuntimeError(f"No APK collected from {repo}/{dir_path}")


def main():
    failures = []

    release_jobs = [
        # 1. Bandix (eBPF traffic monitor & rate limit)
        ("timsaya/openwrt-bandix", [
            r"bandix-.*x86_64\.apk",
        ], ()),
        ("timsaya/luci-app-bandix", [
            r"luci-app-bandix-.*\.apk",
            r"luci-i18n-bandix-zh-cn-.*\.apk",
        ], ()),

        # 2. sbwml/luci-app-openlist2 (latest OpenList + LuCI)
        ("sbwml/luci-app-openlist2", [
            r"openwrt-25\.12-x86_64\.tar\.gz",
        ], ()),

        # 3. sbwml/luci-app-mosdns (MosDNS v5; exclude v2ray-geoip/geosite already in OpenWrt 25.12 official feed)
        ("sbwml/luci-app-mosdns", [
            r"x86_64-openwrt-25\.12\.tar\.gz",
        ], (r"^v2ray-geoip", r"^v2ray-geosite")),

        # 4. EasyTier (decentralized P2P mesh VPN; exclude noweb variant to avoid conflict)
        ("EasyTier/luci-app-easytier", [
            r"EasyTier-.*-x86_64-SNAPSHOT\.zip",
        ], (r"easytier-noweb",)),

        # 5. rtp2httpd (modern IPTV multicast/RTSP/FCC forwarder)
        ("stackia/rtp2httpd", [
            r"rtp2httpd-.*x86_64\.apk",
            r"luci-app-rtp2httpd-.*\.apk",
            r"luci-i18n-rtp2httpd-zh-cn-.*\.apk",
        ], ()),

        # 6. sbwml/luci-app-airconnect (DLNA/Chromecast -> AirPlay bridge)
        ("sbwml/luci-app-airconnect", [
            r"airconnect-x86_64-openwrt-25\.12\.tar\.gz",
        ], ()),

        # 7. VizzleTF/luci-app-footstrap-files (pure-JS modern file manager with code highlight & hex editor)
        ("VizzleTF/luci-app-footstrap-files", [
            r"luci-app-footstrap-files-.*\.apk",
            r"luci-i18n-footstrap-files-zh-cn-.*\.apk",
        ], ()),
    ]

    dir_jobs = [
        # 8. gSpotx2f/packages-openwrt (pure-JS system status, sensors, disks, logs, internet detector)
        ("gSpotx2f/packages-openwrt", "25.12", [
            r"luci-app-log-viewer-.*\.apk",
            r"luci-app-temp-status-.*\.apk",
            r"luci-app-cpu-status-.*\.apk",
            r"luci-app-cpu-perf-.*\.apk",
            r"luci-app-disks-info-.*\.apk",
            r"luci-app-internet-detector-.*\.apk",
        ]),
    ]

    for repo, pats, excl in release_jobs:
        try:
            fetch_github_assets(repo, pats, excl)
        except Exception as e:
            print(f"  [ERROR] {repo}: {e}", file=sys.stderr)
            failures.append((repo, str(e)))

    for repo, dpath, pats in dir_jobs:
        try:
            fetch_github_dir_apks(repo, dpath, pats)
        except Exception as e:
            print(f"  [ERROR] {repo}/{dpath}: {e}", file=sys.stderr)
            failures.append((f"{repo}/{dpath}", str(e)))

    if failures:
        print("\n=== Upstream sync failures ===", file=sys.stderr)
        for r, err in failures:
            print(f"  - {r}: {err}", file=sys.stderr)
        sys.exit(1)

    print("\n==> All upstream prebuilt APKs synced successfully!")


if __name__ == "__main__":
    main()
