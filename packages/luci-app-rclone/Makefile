include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-rclone
PKG_VERSION:=2.2.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for Rclone (Full CLI, JS)
LUCI_DESCRIPTION:=Modern pure-JS LuCI interface for official OpenWrt rclone with full rcd CLI options, offline Chinese rclone-webui-angular, TLS/auth/metrics/serve, online rclone.conf editor, and live logs.
LUCI_DEPENDS:=+luci-base +rpcd-mod-file +rclone +rclone-webui-angular
LUCI_PKGARCH:=all

define Package/luci-app-rclone/conffiles
/etc/config/rclone-luci
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
