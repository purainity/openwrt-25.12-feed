'use strict';
'require view';
'require uci';
'require fs';
'require poll';
'require ui';

function formatLog(raw) {
	if (!raw || !raw.trim()) return _('Log file is empty.');
	var lines = raw.trim().split('\n');
	return lines.slice(-200).reverse().join('\n');
}

return view.extend({
	load: function () {
		return uci.load('adguardhome2').then(function () {
			var coreLog = uci.get('adguardhome2', 'config', 'logfile') || '/var/log/adguardhome2.log';
			var pluginLog = '/var/log/adguardhome2-plugin.log';
			return Promise.all([
				L.resolveDefault(fs.read(coreLog), ''),
				L.resolveDefault(fs.read(pluginLog), '')
			]).then(function (res) {
				return {
					corePath: coreLog,
					pluginPath: pluginLog,
					coreContent: res[0] || '',
					pluginContent: res[1] || ''
				};
			});
		});
	},

	render: function (data) {
		var currentTab = 'core';

		var pre = E('pre', {
			'style': 'width:100%;min-height:360px;max-height:600px;overflow:auto;background:#1e1e1e;color:#d4d4d4;padding:12px;border-radius:6px;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-all;'
		}, formatLog(data.coreContent));

		var pathHint = E('span', { 'style': 'color:#666;margin-left:8px;' }, data.corePath);

		var activePath = function () {
			return currentTab === 'core' ? data.corePath : data.pluginPath;
		};

		var refreshLog = function () {
			var p = activePath();
			pathHint.textContent = p;
			return L.resolveDefault(fs.read(p), '').then(function (content) {
				pre.textContent = formatLog(content);
			});
		};

		poll.add(refreshLog, 5);

		var coreBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'type': 'button',
			'click': function () {
				currentTab = 'core';
				coreBtn.className = 'btn cbi-button cbi-button-apply';
				pluginBtn.className = 'btn cbi-button cbi-button-neutral';
				refreshLog();
			}
		}, _('Core Log'));

		var pluginBtn = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'type': 'button',
			'click': function () {
				currentTab = 'plugin';
				pluginBtn.className = 'btn cbi-button cbi-button-apply';
				coreBtn.className = 'btn cbi-button cbi-button-neutral';
				refreshLog();
			}
		}, _('Plugin Events Log'));

		var refreshBtn = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': refreshLog
		}, _('Refresh'));

		var clearBtn = E('button', {
			'class': 'btn cbi-button cbi-button-reset',
			'type': 'button',
			'click': function () {
				fs.write(activePath(), '').then(function () {
					pre.textContent = _('Log file is empty.');
					ui.addNotification(null, E('p', _('Log cleared.')), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Clear failed: ') + err.message), 'error');
				});
			}
		}, _('Clear Log'));

		var truncBtn = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'type': 'button',
			'click': function () {
				fs.exec('/usr/libexec/adguardhome2-ctl', ['truncate-logs', 'all']).then(function () {
					ui.addNotification(null, E('p', _('Logs truncated to configured line limits.')), 'info');
					refreshLog();
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Truncate failed: ') + err.message), 'error');
				});
			}
		}, _('Truncate Logs Now'));

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('AdGuard Home Logs')),
			E('div', { 'class': 'cbi-map-descr' }, [_('Showing latest 200 lines (newest first):'), pathHint]),
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;' }, [coreBtn, pluginBtn, refreshBtn, truncBtn, clearBtn]),
				pre
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
