'use strict';
'require view';
'require form';
'require uci';
'require rpc';
'require poll';

var callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

function getServiceStatus() {
	return L.resolveDefault(callServiceList('rclone'), {}).then(function (res) {
		try {
			var inst = res.rclone && res.rclone.instances;
			for (var k in inst) {
				if (inst[k].running) return true;
			}
		} catch (e) {}
		return false;
	});
}

function renderStatus(isRunning, port) {
	var p = port || '5572';
	var webUrl = window.location.protocol + '//' + window.location.hostname + ':' + p;
	if (isRunning) {
		return E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
			E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Rclone RUNNING')),
			E('a', {
				'class': 'btn cbi-button cbi-button-apply',
				'href': webUrl,
				'target': '_blank',
				'rel': 'noopener noreferrer'
			}, _('Open WebUI') + ' (' + p + ')')
		]);
	}
	return E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Rclone NOT RUNNING'));
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('rclone'),
			getServiceStatus()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var port = uci.get('rclone', 'config', 'port') || '5572';

		var m = new form.Map('rclone', _('Rclone'),
			_('Cloud storage sync and mount tool. Manage Rclone RCD daemon and WebUI access here.'));

		var s = m.section(form.NamedSection, 'global', 'global', _('General Settings'));
		s.addremove = false;

		var o = s.option(form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return renderStatus(isRunning, port);
		};

		poll.add(function () {
			return getServiceStatus().then(function (running) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(running, uci.get('rclone', 'config', 'port') || port));
				}
			});
		}, 5);

		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		var c = m.section(form.NamedSection, 'config', 'conf', _('WebUI & Config'));
		c.addremove = false;

		o = c.option(form.ListValue, 'addr_type', _('Listen Scope'));
		o.value('local', _('Local only (127.0.0.1)'));
		o.value('lan', _('LAN Address'));
		o.value('all', _('All Interfaces (0.0.0.0)'));
		o.default = 'lan';

		o = c.option(form.Value, 'port', _('WebUI Port'));
		o.datatype = 'port';
		o.default = '5572';

		o = c.option(form.Value, 'username', _('Username'));
		o.default = 'admin';

		o = c.option(form.Value, 'password', _('Password'));
		o.password = true;
		o.default = 'admin';

		o = c.option(form.Value, 'config_path', _('Config File Path'));
		o.default = '/etc/rclone/rclone.conf';

		var p = m.section(form.NamedSection, 'proxy', 'proxy', _('Proxy Settings'));
		p.addremove = false;

		o = p.option(form.Flag, 'enabled', _('Enable Proxy'));
		o.rmempty = false;

		o = p.option(form.Value, 'proxy_addr', _('Proxy Address'));
		o.placeholder = 'socks5://127.0.0.1:1080';
		o.depends('enabled', '1');

		var l = m.section(form.NamedSection, 'log', 'log', _('Logging'));
		l.addremove = false;

		o = l.option(form.Value, 'path', _('Log File Path'));
		o.default = '/var/log/rclone/output';

		return m.render();
	}
});
