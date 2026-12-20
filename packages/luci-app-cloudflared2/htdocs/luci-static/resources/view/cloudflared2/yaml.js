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
			'class': 'cbi-input-textarea',
			'style': 'width:100%;min-height:420px;font-family:monospace;font-size:13px;line-height:1.45;padding:8px;box-sizing:border-box;',
			'spellcheck': 'false'
		}, [data.content]);

		var saveConfig = function (doRestart) {
			var dir = data.path.replace(/\/[^\/]+$/, '');
			L.resolveDefault(fs.exec('/bin/mkdir', ['-p', dir]), null).then(function () {
				return fs.write(data.path, textarea.value);
			}).then(function () {
				if (doRestart) {
					return fs.exec('/etc/init.d/cloudflared2', ['restart']).then(function () {
						ui.addNotification(null, E('p', _('Saved and restarted service.')), 'info');
					});
				}
				ui.addNotification(null, E('p', _('Saved: ') + data.path), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Operation failed: ') + err.message), 'error');
			});
		};

		var toolbar = E('div', { 'style': 'margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;' }, [
			E('button', {
				'class': 'btn cbi-button cbi-button-save',
				'type': 'button',
				'click': function () { saveConfig(false); }
			}, _('Save Config')),
			E('button', {
				'class': 'btn cbi-button cbi-button-apply',
				'type': 'button',
				'click': function () { saveConfig(true); }
			}, _('Save & Restart'))
		]);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('Cloudflared Configuration')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Current file: ') + data.path + ' · ' + _('Effective when Tunnel Token is empty.')),
			E('div', { 'class': 'cbi-section' }, [toolbar, textarea])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
