include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-cloudflared
PKG_VERSION:=2.0.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for Cloudflared Tunnel (JS)
LUCI_DESCRIPTION:=Modern pure-JS LuCI interface for official OpenWrt cloudflared package with status, YAML editor, and live logs.
LUCI_DEPENDS:=+luci-base +rpcd-mod-file +cloudflared
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
