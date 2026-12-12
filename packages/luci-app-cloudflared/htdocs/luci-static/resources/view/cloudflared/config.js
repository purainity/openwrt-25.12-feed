'use strict';
'require view';
'require form';
'require uci';
'require rpc';
'require fs';
'require poll';
'require ui';
'require tools.widgets as widgets';

var callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

function getServiceStatus() {
	return L.resolveDefault(callServiceList('cloudflared'), {}).then(function (res) {
		try {
			var inst = res.cloudflared && res.cloudflared.instances;
			for (var k in inst) {
				if (inst[k].running) return true;
			}
		} catch (e) {}
		return false;
	});
}

function getCoreVersion() {
	return L.resolveDefault(fs.exec('/usr/bin/cloudflared', ['--version']), { stdout: '' }).then(function (res) {
		var out = (res && res.stdout) ? res.stdout.trim() : '';
		var m = out.match(/version\s+([^\s]+)/i);
		return m ? m[1] : (out || _('Unknown'));
	});
}

function renderStatus(isRunning, version) {
	var badge = isRunning
		? E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Cloudflared RUNNING'))
		: E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Cloudflared NOT RUNNING'));

	var btn = E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/cloudflared', ['restart']).then(function () {
				ui.addNotification(null, E('p', _('Cloudflared service restarted.')), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
			});
		}
	}, _('Restart Service'));

	return E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'color:#666;' }, _('Core Version') + ': ' + version),
		btn
	]);
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('cloudflared'),
			getServiceStatus(),
			getCoreVersion()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var coreVersion = data[2];

		var m = new form.Map('cloudflared', _('Cloudflared Tunnel'),
			_('Cloudflare Zero Trust Tunnel daemon. Fill in Tunnel Token for remotely-managed tunnel, or leave Token empty to use local config.yml + cert.pem.'));

		var s = m.section(form.NamedSection, 'config', 'cloudflared');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('advanced', _('Advanced Settings'));

		var o = s.taboption('general', form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return renderStatus(isRunning, coreVersion);
		};

		poll.add(function () {
			return getServiceStatus().then(function (running) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(running, coreVersion));
				}
			});
		}, 5);

		o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'token', _('Tunnel Token'),
			_('Token from Cloudflare Zero Trust dashboard. Leave empty to use local config.yml mode.'));
		o.password = true;
		o.rmempty = true;

		o = s.taboption('general', form.ListValue, 'protocol', _('Transport Protocol'));
		o.value('auto', _('Auto'));
		o.value('quic', 'QUIC');
		o.value('http2', 'HTTP/2');
		o.default = 'auto';

		o = s.taboption('general', form.ListValue, 'edge_ip_version', _('Edge IP Version'));
		o.value('auto', _('Auto'));
		o.value('4', 'IPv4');
		o.value('6', 'IPv6');
		o.default = 'auto';
		o.rmempty = true;

		o = s.taboption('general', widgets.NetworkSelect, 'interfaces', _('Trigger Interfaces'),
			_('Restart cloudflared automatically when selected interfaces come up.'));
		o.multiple = true;
		o.nocreate = true;
		o.default = 'wan';

		o = s.taboption('general', form.ListValue, 'loglevel', _('Log Level'));
		o.value('debug', 'debug');
		o.value('info', 'info');
		o.value('warn', 'warn');
		o.value('error', 'error');
		o.value('fatal', 'fatal');
		o.default = 'info';

		o = s.taboption('general', form.Value, 'logfile', _('Log File Path'));
		o.default = '/var/log/cloudflared.log';
		o.placeholder = '/var/log/cloudflared.log';

		// Advanced tab (100% aligned with official /etc/init.d/cloudflared)
		o = s.taboption('advanced', form.Value, 'config', _('Local Config File'),
			_('Used only when Tunnel Token is empty.'));
		o.default = '/etc/cloudflared/config.yml';
		o.placeholder = '/etc/cloudflared/config.yml';

		o = s.taboption('advanced', form.Value, 'origincert', _('Origin Certificate Path'),
			_('Used only when Tunnel Token is empty.'));
		o.default = '/etc/cloudflared/cert.pem';
		o.placeholder = '/etc/cloudflared/cert.pem';

		o = s.taboption('advanced', form.Value, 'edge_bind_address', _('Edge Bind Address'),
			_('Bind outgoing connections to a specific local IP address.'));
		o.datatype = 'ipaddr';
		o.rmempty = true;

		o = s.taboption('advanced', form.ListValue, 'region', _('Region'));
		o.value('', _('Default (Global)'));
		o.value('us', 'US');
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'retries', _('Connection Retries'));
		o.datatype = 'uinteger';
		o.placeholder = '5';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'grace_period', _('Grace Period'),
			_('Wait time before terminating connections on shutdown, e.g. 30s.'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'metrics', _('Metrics Listen Address'),
			_('Optional Prometheus metrics endpoint, e.g. 127.0.0.1:2000.'));
		o.placeholder = '127.0.0.1:2000';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'tag', _('Custom Tags'),
			_('Optional tunnel tags in KEY=VALUE format.'));
		o.placeholder = 'ENV=prod';
		o.rmempty = true;

		return m.render();
	}
});
