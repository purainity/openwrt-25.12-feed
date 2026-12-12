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
	return L.resolveDefault(callServiceList('syncthing'), {}).then(function (res) {
		try {
			var inst = res.syncthing && res.syncthing.instances;
			for (var k in inst) {
				if (inst[k].running) return true;
			}
		} catch (e) {}
		return false;
	});
}

function renderStatus(isRunning, guiAddr) {
	var port = '8384';
	if (guiAddr) {
		var m = guiAddr.match(/:(\d+)$/);
		if (m) port = m[1];
	}
	var webUrl = window.location.protocol + '//' + window.location.hostname + ':' + port;
	if (isRunning) {
		return E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
			E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Syncthing RUNNING')),
			E('a', {
				'class': 'btn cbi-button cbi-button-apply',
				'href': webUrl,
				'target': '_blank',
				'rel': 'noopener noreferrer'
			}, _('Open WebUI') + ' (' + port + ')')
		]);
	}
	return E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Syncthing NOT RUNNING'));
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('syncthing'),
			getServiceStatus()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var guiAddr = uci.get('syncthing', 'syncthing', 'gui_address') || 'http://0.0.0.0:8384';

		var m = new form.Map('syncthing', _('Syncthing'),
			_('Continuous file synchronization service. Manage startup, config directory, and WebUI listen address here.'));

		var s = m.section(form.TypedSection, 'syncthing');
		s.anonymous = true;
		s.addremove = false;

		var o = s.option(form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () {
			return renderStatus(isRunning, guiAddr);
		};

		poll.add(function () {
			return getServiceStatus().then(function (running) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(running, uci.get('syncthing', 'syncthing', 'gui_address') || guiAddr));
				}
			});
		}, 5);

		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.option(form.Value, 'gui_address', _('WebUI Listen Address'),
			_('Use http://0.0.0.0:8384 to allow LAN access (default 127.0.0.1:8384 only allows local access).'));
		o.default = 'http://0.0.0.0:8384';
		o.placeholder = 'http://0.0.0.0:8384';

		o = s.option(form.Value, 'home', _('Config Directory'),
			_('Directory storing Syncthing database and config (recommend pointing to external storage).'));
		o.default = '/etc/syncthing';
		o.placeholder = '/mnt/data/syncthing';

		o = s.option(form.Value, 'user', _('Run as User'));
		o.default = 'syncthing';
		o.placeholder = 'syncthing or root';

		o = s.option(form.Value, 'nice', _('Process Priority (nice)'));
		o.datatype = 'range(-20,19)';
		o.default = '19';

		return m.render();
	}
});
