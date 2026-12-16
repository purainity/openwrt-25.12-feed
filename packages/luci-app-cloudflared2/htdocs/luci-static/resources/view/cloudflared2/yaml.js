'use strict';
'require view';
'require uci';
'require fs';
'require ui';

return view.extend({
	load: function () {
		return uci.load('cloudflared2').then(function () {
			var cfgPath = uci.get('cloudflared2', 'config', 'config') || '/etc/cloudflared/config.yml';
			return L.resolveDefault(fs.read(cfgPath), '').then(function (content) {
				return { path: cfgPath, content: content || '' };
			});
		});
	},

	render: function (data) {
		var textarea = E('textarea', {
			'id': 'cloudflared2-yaml-editor',
			'style': 'width:100%;min-height:360px;font-family:monospace;font-size:13px;line-height:1.45;padding:8px;',
			'spellcheck': 'false'
		}, [data.content]);

		var saveBtn = E('button', {
			'class': 'btn cbi-button cbi-button-save',
			'type': 'button',
			'click': function () {
				var dir = data.path.replace(/\/[^\/]+$/, '');
				L.resolveDefault(fs.exec('/bin/mkdir', ['-p', dir]), null).then(function () {
					return fs.write(data.path, textarea.value);
				}).then(function () {
					ui.addNotification(null, E('p', _('Saved: ') + data.path), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Save failed: ') + err.message), 'error');
				});
			}
		}, _('Save Config'));

		var saveRestartBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'type': 'button',
			'click': function () {
				var dir = data.path.replace(/\/[^\/]+$/, '');
				L.resolveDefault(fs.exec('/bin/mkdir', ['-p', dir]), null).then(function () {
					return fs.write(data.path, textarea.value);
				}).then(function () {
					return fs.exec('/etc/init.d/cloudflared2', ['restart']);
				}).then(function () {
					ui.addNotification(null, E('p', _('Saved and restarted Cloudflared.')), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Operation failed: ') + err.message), 'error');
				});
			}
		}, _('Save & Restart'));

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('Cloudflared Local Config (YAML)')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Editing file: ') + data.path + ' (' + _('Effective when Tunnel Token is empty') + ')'),
			E('div', { 'class': 'cbi-section' }, [
				textarea,
				E('div', { 'style': 'margin-top:10px;display:flex;gap:8px;' }, [saveBtn, saveRestartBtn])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
