include $(TOPDIR)/rules.mk

PKG_NAME:=ddns-go
PKG_VERSION:=$(if $(DDNS_GO_VERSION),$(DDNS_GO_VERSION),6.18.2)
PKG_RELEASE:=1
PKG_LICENSE:=MIT

PKG_SOURCE:=ddns-go_$(PKG_VERSION)_linux_x86_64.tar.gz
PKG_SOURCE_URL:=https://github.com/jeessy2/ddns-go/releases/download/v$(PKG_VERSION)/
PKG_HASH:=skip

PKG_BUILD_DIR:=$(BUILD_DIR)/ddns-go-$(PKG_VERSION)

include $(INCLUDE_DIR)/package.mk

define Package/ddns-go
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=IP Addresses and Names
  TITLE:=DDNS-GO (official prebuilt binary)
  URL:=https://github.com/jeessy2/ddns-go
  DEPENDS:=@TARGET_x86_64 +ca-bundle
endef

define Package/ddns-go/description
  Simple and easy to use DDNS tool supporting IPv4/IPv6 (official upstream release binary).
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	tar -xzf $(DL_DIR)/$(PKG_SOURCE) -C $(PKG_BUILD_DIR)
endef

define Build/Compile
endef

define Package/ddns-go/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/ddns-go $(1)/usr/bin/ddns-go
endef

$(eval $(call BuildPackage,ddns-go))
