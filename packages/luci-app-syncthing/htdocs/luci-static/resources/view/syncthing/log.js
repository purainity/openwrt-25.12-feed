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
		return uci.load('syncthing-luci').then(function () {
			var logPath = uci.get('syncthing-luci', 'syncthing', 'log_file') || '/var/log/syncthing.log';
			return L.resolveDefault(fs.read(logPath), '').then(function (content) {
				return { path: logPath, content: content || '' };
			});
		});
	},

	render: function (data) {
		var pre = E('pre', {
			'style': 'width:100%;min-height:380px;max-height:600px;overflow:auto;padding:12px;border:1px solid var(--border-color-medium, rgba(128,128,128,0.3));border-radius:4px;background:var(--background-color-low, rgba(128,128,128,0.08));font-family:monospace;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-all;box-sizing:border-box;'
		}, formatLog(data.content));

		var refreshLog = function () {
			return L.resolveDefault(fs.read(data.path), '').then(function (content) {
				pre.textContent = formatLog(content);
			});
		};

		poll.add(refreshLog, 5);

		var toolbar = E('div', { 'style': 'margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;' }, [
			E('button', {
				'class': 'btn cbi-button cbi-button-action',
				'type': 'button',
				'click': refreshLog
			}, _('Refresh')),
			E('button', {
				'class': 'btn cbi-button cbi-button-reset',
				'type': 'button',
				'click': function () {
					fs.write(data.path, '').then(function () {
						pre.textContent = _('Log file is empty.');
						ui.addNotification(null, E('p', _('Log cleared.')), 'info');
					}).catch(function (err) {
						ui.addNotification(null, E('p', _('Clear failed: ') + err.message), 'error');
					});
				}
			}, _('Clear Log'))
		]);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('Syncthing Logs')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Showing latest 200 lines (newest first):') + ' ' + data.path),
			E('div', { 'class': 'cbi-section' }, [toolbar, pre])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
