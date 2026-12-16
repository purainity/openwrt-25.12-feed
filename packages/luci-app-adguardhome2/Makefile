include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-adguardhome2
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for AdGuard Home 2 (All-in-One Full CLI, JS)
LUCI_DESCRIPTION:=Zero-conflict pure-JS LuCI for official OpenWrt AdGuard Home combining 4 fw4/IPv6 DNS modes with PassWall sync, RAM data mode with incremental writeback, querylog space guard, scheduled truncation, Go runtime tuning, procd jail, full CLI flags, validated YAML editor, and dual logs.
LUCI_DEPENDS:=+luci-base +rpcd-mod-file +adguardhome +rsync
LUCI_PKGARCH:=all

define Package/luci-app-adguardhome2/conffiles
/etc/config/adguardhome2
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
