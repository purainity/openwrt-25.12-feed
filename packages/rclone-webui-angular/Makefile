include $(TOPDIR)/rules.mk

PKG_NAME:=rclone-webui-angular
PKG_VERSION:=$(if $(RWA_VERSION),$(RWA_VERSION),0.9.1)
PKG_RELEASE:=1
PKG_LICENSE:=MIT

PKG_BUILD_DIR:=$(BUILD_DIR)/rclone-webui-angular-$(PKG_VERSION)

include $(INCLUDE_DIR)/package.mk

define Package/rclone-webui-angular
  SECTION:=net
  CATEGORY:=Network
  SUBMENU:=File Transfer
  TITLE:=Modern Angular WebUI for Rclone (zh-CN / en-US)
  URL:=https://github.com/yuudi/rclone-webui-angular
  PKGARCH:=all
endef

define Package/rclone-webui-angular/description
  Modern Material Design WebUI for Rclone (trimmed to Simplified Chinese and English for minimal router flash usage).
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	curl -fsSL --retry 3 "https://s3.yuudi.dev/rwa/embed/v$(PKG_VERSION)/embed.zip" -o $(PKG_BUILD_DIR)/embed.zip
	unzip -q -o $(PKG_BUILD_DIR)/embed.zip -d $(PKG_BUILD_DIR)
	rm -f $(PKG_BUILD_DIR)/embed.zip
endef

define Build/Compile
endef

define Package/rclone-webui-angular/install
	$(INSTALL_DIR) $(1)/www/rclone-webui-angular
	$(CP) $(PKG_BUILD_DIR)/build/index.html $(1)/www/rclone-webui-angular/
	$(CP) $(PKG_BUILD_DIR)/build/zh-CN $(1)/www/rclone-webui-angular/
	$(CP) $(PKG_BUILD_DIR)/build/en-US $(1)/www/rclone-webui-angular/
endef

$(eval $(call BuildPackage,rclone-webui-angular))
