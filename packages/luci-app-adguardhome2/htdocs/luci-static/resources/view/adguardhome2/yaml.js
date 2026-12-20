'use strict';
'require view';
'require uci';
'require fs';
'require ui';

var TEMPLATE_YAML = [
	'http:',
	'  pprof:',
	'    port: 6060',
	'    enabled: false',
	'  address: 0.0.0.0:3000',
	'  session_ttl: 720h',
	'users: []',
	'auth_attempts: 5',
	'block_auth_min: 15',
	'language: zh-cn',
	'theme: auto',
	'dns:',
	'  bind_hosts:',
	'    - 0.0.0.0',
	'  port: 5553',
	'  ratelimit: 0',
	'  upstream_dns:',
	'    - https://dns.alidns.com/dns-query',
	'    - https://doh.pub/dns-query',
	'  bootstrap_dns:',
	'    - 223.5.5.5',
	'    - 119.29.29.29',
	'  cache_size: 4194304',
	'  cache_optimistic: true',
	'tls:',
	'  enabled: false',
	'querylog:',
	'  enabled: true',
	'  file_enabled: true',
	'  interval: 24h',
	'  size_memory: 1000',
	'statistics:',
	'  enabled: true',
	'  interval: 24h',
	'log:',
	'  enabled: true',
	'  file: ""',
	'  max_backups: 0',
	'  max_size: 100',
	'  max_age: 3',
	'  compress: false',
	'  local_time: true',
	'  verbose: false',
	'schema_version: 29',
	''
].join('\n');

return view.extend({
	load: function () {
		return uci.load('adguardhome2').then(function () {
			var cfgPath = uci.get('adguardhome2', 'config', 'config_file') || '/etc/AdGuardHome/AdGuardHome.yaml';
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

		var validateAndSave = function (doRestart) {
			var tmp = '/tmp/adguardhome2-yaml-check.yml';
			fs.write(tmp, textarea.value).then(function () {
				return fs.exec('/usr/libexec/adguardhome2-ctl', ['check-yaml', tmp]);
			}).then(function (res) {
				if (res.code !== 0) {
					var msg = (res.stdout || res.stderr || _('Unknown validation error')).trim();
					ui.addNotification(null, E('pre', { 'style': 'white-space:pre-wrap;' }, _('Validation failed (not saved):\n') + msg), 'error');
					return;
				}
				var dir = data.path.replace(/\/[^\/]+$/, '');
				return L.resolveDefault(fs.exec('/bin/mkdir', ['-p', dir]), null).then(function () {
					return fs.write(data.path, textarea.value);
				}).then(function () {
					if (doRestart) {
						return fs.exec('/etc/init.d/adguardhome2', ['restart']).then(function () {
							ui.addNotification(null, E('p', _('Saved and restarted service.')), 'info');
						});
					}
					ui.addNotification(null, E('p', _('Saved: ') + data.path), 'info');
				});
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Operation failed: ') + err.message), 'error');
			});
		};

		var toolbar = E('div', { 'style': 'margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;' }, [
			E('button', {
				'class': 'btn cbi-button cbi-button-neutral',
				'type': 'button',
				'click': function () {
					textarea.value = TEMPLATE_YAML;
					ui.addNotification(null, E('p', _('Loaded recommended template (not yet saved).')), 'info');
				}
			}, _('Load Template')),
			E('button', {
				'class': 'btn cbi-button cbi-button-save',
				'type': 'button',
				'click': function () { validateAndSave(false); }
			}, _('Save Config')),
			E('button', {
				'class': 'btn cbi-button cbi-button-apply',
				'type': 'button',
				'click': function () { validateAndSave(true); }
			}, _('Save & Restart'))
		]);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('AdGuard Home Configuration')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Current file: ') + data.path + ' · ' + _('Validated before saving via AdGuardHome --check-config.')),
			E('div', { 'class': 'cbi-section' }, [toolbar, textarea])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
