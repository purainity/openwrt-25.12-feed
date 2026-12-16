include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-cloudflared2
PKG_VERSION:=2.1.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI support for Cloudflared Tunnel 2 (Full CLI, JS)
LUCI_DESCRIPTION:=Zero-conflict pure-JS LuCI interface for official OpenWrt cloudflared with full CLI parameter coverage, online YAML editor, and live logs.
LUCI_DEPENDS:=+luci-base +rpcd-mod-file +cloudflared
LUCI_PKGARCH:=all

define Package/luci-app-cloudflared2/conffiles
/etc/config/cloudflared2
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
