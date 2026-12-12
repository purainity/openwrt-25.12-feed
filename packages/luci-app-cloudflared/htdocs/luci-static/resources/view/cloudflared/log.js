'use strict';
'require view';
'require uci';
'require fs';
'require poll';
'require ui';

function formatLog(raw) {
	if (!raw || !raw.trim()) return _('Log file is empty.');
	var lines = raw.trim().split('\n');
	var tail = lines.slice(-200).reverse();
	return tail.join('\n');
}

return view.extend({
	load: function () {
		return uci.load('cloudflared').then(function () {
			var logPath = uci.get('cloudflared', 'config', 'logfile') || '/var/log/cloudflared.log';
			return L.resolveDefault(fs.read(logPath), '').then(function (content) {
				return { path: logPath, content: content || '' };
			});
		});
	},

	render: function (data) {
		var pre = E('pre', {
			'style': 'width:100%;min-height:360px;max-height:600px;overflow:auto;background:#1e1e1e;color:#d4d4d4;padding:12px;border-radius:6px;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-all;'
		}, formatLog(data.content));

		var refreshLog = function () {
			return L.resolveDefault(fs.read(data.path), '').then(function (content) {
				pre.textContent = formatLog(content);
			});
		};

		poll.add(refreshLog, 5);

		var refreshBtn = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': refreshLog
		}, _('Refresh'));

		var clearBtn = E('button', {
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
		}, _('Clear Log'));

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('Cloudflared Logs')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Showing latest 200 lines (newest first) from: ') + data.path),
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'margin-bottom:10px;display:flex;gap:8px;' }, [refreshBtn, clearBtn]),
				pre
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
