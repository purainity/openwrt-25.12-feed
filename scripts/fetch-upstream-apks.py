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


def main():
    failures = []

    release_jobs = [
        # 1. timsaya: Bandix (single-interface) & Bandix Plus (multi-interface)
        ("timsaya/openwrt-bandix", [
            r"bandix-.*x86_64\.apk",
        ], ()),
        ("timsaya/luci-app-bandix", [
            r"luci-app-bandix-.*\.apk",
            r"luci-i18n-bandix-zh-cn-.*\.apk",
        ], ()),
        ("timsaya/openwrt-bandix-plus", [
            r"bandix-plus-.*x86_64\.apk",
        ], ()),
        ("timsaya/luci-app-bandix-plus", [
            r"luci-app-bandix-plus-.*\.apk",
            r"luci-i18n-bandix-plus-zh-cn-.*\.apk",
        ], ()),

        # 2. sbwml: OpenList2, MosDNS v5 (exclude duplicate v2ray-geoip/geosite), AirConnect
        ("sbwml/luci-app-openlist2", [
            r"openwrt-25\.12-x86_64\.tar\.gz",
        ], ()),
        ("sbwml/luci-app-mosdns", [
            r"x86_64-openwrt-25\.12\.tar\.gz",
        ], (r"^v2ray-geoip", r"^v2ray-geosite")),
        ("sbwml/luci-app-airconnect", [
            r"airconnect-x86_64-openwrt-25\.12\.tar\.gz",
        ], ()),

        # 3. VizzleTF: Footstrap Files & Footstrap Theme
        ("VizzleTF/luci-app-footstrap-files", [
            r"luci-app-footstrap-files-.*\.apk",
            r"luci-i18n-footstrap-files-zh-cn-.*\.apk",
        ], ()),
        ("VizzleTF/luci-theme-footstrap", [
            r"luci-theme-footstrap-.*\.apk",
        ], ()),

        # 4. EasyTier (exclude noweb variant to avoid conflict)
        ("EasyTier/luci-app-easytier", [
            r"EasyTier-.*-x86_64-SNAPSHOT\.zip",
        ], (r"easytier-noweb",)),

        # 5. stackia: rtp2httpd
        ("stackia/rtp2httpd", [
            r"rtp2httpd-.*x86_64\.apk",
            r"luci-app-rtp2httpd-.*\.apk",
            r"luci-i18n-rtp2httpd-zh-cn-.*\.apk",
        ], ()),

        # 6. Modern ucode 25.12 themes: Aurora, Outline, Vantage
        ("eamonxg/luci-theme-aurora", [
            r"luci-theme-aurora-.*\.apk",
        ], ()),
        ("tickcount/luci-theme-outline", [
            r"luci-theme-outline-.*\.apk",
        ], ()),
        ("anothaDev/luci-theme-vantage", [
            r"luci-theme-vantage-.*\.apk",
            r"luci-i18n-vantage-theme-zh-cn-.*\.apk",
            r"luci-app-vantage-[0-9].*\.apk",
            r"luci-i18n-vantage-zh-cn-.*\.apk",
            r"luci-app-vantage-aps-.*\.apk",
            r"luci-i18n-vantage-aps-zh-cn-.*\.apk",
            r"luci-app-vantage-tailscale-.*\.apk",
            r"luci-i18n-vantage-tailscale-zh-cn-.*\.apk",
            r"luci-app-vantage-traffic-.*\.apk",
            r"luci-app-vantage-updater-.*\.apk",
            r"luci-i18n-vantage-updater-zh-cn-.*\.apk",
        ], ()),
    ]

    for repo, pats, excl in release_jobs:
        try:
            fetch_github_assets(repo, pats, excl)
        except Exception as e:
            print(f"  [ERROR] {repo}: {e}", file=sys.stderr)
            failures.append((repo, str(e)))

    if failures:
        print("\n=== Upstream sync failures ===", file=sys.stderr)
        for r, err in failures:
            print(f"  - {r}: {err}", file=sys.stderr)
        sys.exit(1)

    print("\n==> All upstream prebuilt APKs synced successfully!")


if __name__ == "__main__":
    main()
