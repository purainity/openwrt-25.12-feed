include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-syncthing
PKG_VERSION:=2.1.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for Syncthing (Full CLI, JS)
LUCI_DESCRIPTION:=Modern pure-JS LuCI interface for official OpenWrt syncthing with full serve CLI options, Go runtime tuning, and live logs.
LUCI_DEPENDS:=+luci-base +rpcd-mod-file +syncthing
LUCI_PKGARCH:=all

define Package/luci-app-syncthing/conffiles
/etc/config/syncthing-luci
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
