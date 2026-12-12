include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-syncthing
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for Syncthing
LUCI_DEPENDS:=+luci-base +syncthing
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
