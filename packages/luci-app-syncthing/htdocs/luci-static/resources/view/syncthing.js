'use strict';
'require view';
'require form';
'require uci';
'require rpc';
'require fs';
'require poll';
'require ui';

var callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

function getServiceStatus() {
	return L.resolveDefault(callServiceList('syncthing-luci'), {}).then(function (res) {
		try {
			var inst = res['syncthing-luci'] && res['syncthing-luci'].instances;
			for (var k in inst) {
				if (inst[k].running) return true;
			}
		} catch (e) {}
		return false;
	});
}

function getCoreVersion() {
	return L.resolveDefault(fs.exec('/usr/bin/syncthing', ['--version']), { stdout: '' }).then(function (res) {
		var out = (res && res.stdout) ? res.stdout.trim() : '';
		var m = out.match(/syncthing\s+([^\s]+)/i);
		return m ? m[1] : (out || _('Unknown'));
	});
}

function buildWebUIUrl(guiAddr) {
	var addr = (guiAddr || 'http://0.0.0.0:8384').trim();
	var proto = addr.indexOf('https://') === 0 ? 'https:' : 'http:';
	var m = addr.match(/:(\d+)(?:\/|$)/);
	var port = m ? m[1] : '8384';
	return proto + '//' + window.location.hostname + ':' + port + '/';
}

function renderStatus(isRunning, version, guiAddr) {
	var badge = isRunning
		? E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Syncthing RUNNING'))
		: E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Syncthing NOT RUNNING'));

	var openBtn = E('a', {
		'class': 'btn cbi-button cbi-button-apply',
		'href': buildWebUIUrl(guiAddr),
		'target': '_blank',
		'rel': 'noopener noreferrer'
	}, _('Open Syncthing WebUI'));

	var restartBtn = E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/syncthing-luci', ['restart']).then(function () {
				ui.addNotification(null, E('p', _('Syncthing service restarted.')), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
			});
		}
	}, _('Restart Service'));

	return E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'color:#666;' }, _('Core Version') + ': ' + version),
		openBtn,
		restartBtn
	]);
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('syncthing-luci'),
			getServiceStatus(),
			getCoreVersion()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var coreVersion = data[2];
		var guiAddr = uci.get('syncthing-luci', 'syncthing', 'gui_address') || 'http://0.0.0.0:8384';

		var m = new form.Map('syncthing-luci', _('Syncthing'),
			_('Continuous P2P file synchronization daemon with full CLI parameter and Go runtime tuning support.'));

		var s = m.section(form.NamedSection, 'syncthing', 'syncthing');
		s.addremove = false;
		s.tab('general', _('General & WebUI'));
		s.tab('db_log', _('Database, Logs & Audit'));
		s.tab('runtime', _('Runtime & Go Tuning'));

		// --- Tab 1: General ---
		var o = s.taboption('general', form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () { return renderStatus(isRunning, coreVersion, guiAddr); };

		poll.add(function () {
			return getServiceStatus().then(function (running) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(running, coreVersion, guiAddr));
				}
			});
		}, 5);

		o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'gui_address', _('GUI Listen Address (--gui-address)'));
		o.default = 'http://0.0.0.0:8384';
		o.placeholder = 'http://0.0.0.0:8384';

		o = s.taboption('general', form.Value, 'gui_apikey', _('Override GUI API Key (--gui-apikey)'));
		o.password = true;
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'home', _('Home Directory (--home)'),
			_('Combined configuration and data directory (ignored if --config or --data is specified).'));
		o.default = '/etc/syncthing';
		o.placeholder = '/etc/syncthing';

		o = s.taboption('general', form.Value, 'config', _('Config Directory (--config)'),
			_('Optional separate directory for config.xml and keys.'));
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'data', _('Data Directory (--data)'),
			_('Optional separate directory for database and logs.'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'paused', _('Start Paused (--paused)'),
			_('Start with all devices and folders paused.'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'unpaused', _('Start Unpaused (--unpaused)'),
			_('Start with all devices and folders unpaused.'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'allow_newer_config', _('Allow Newer Config (--allow-newer-config)'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'no_browser', _('Disable Auto Browser (--no-browser)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'no_port_probing', _('Disable Port Probing (--no-port-probing)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'no_restart', _('Disable Self Restart (--no-restart)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'no_upgrade', _('Disable Auto Upgrade (--no-upgrade)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'debug_gui_assets_dir', _('Custom GUI Assets Directory (--debug-gui-assets-dir)'));
		o.rmempty = true;

		// --- Tab 2: Database, Logs & Audit ---
		o = s.taboption('db_log', form.Value, 'db_maintenance_interval', _('DB Maintenance Interval (--db-maintenance-interval)'));
		o.placeholder = '8h';
		o.rmempty = true;

		o = s.taboption('db_log', form.Value, 'db_delete_retention_interval', _('DB Delete Retention (--db-delete-retention-interval)'));
		o.placeholder = '10920h';
		o.rmempty = true;

		o = s.taboption('db_log', form.Value, 'log_file', _('Log File Path (--log-file)'));
		o.default = '/var/log/syncthing.log';
		o.placeholder = '/var/log/syncthing.log';

		o = s.taboption('db_log', form.ListValue, 'log_level', _('Log Level (--log-level)'));
		o.value('DEBUG', 'DEBUG');
		o.value('INFO', 'INFO');
		o.value('WARN', 'WARN');
		o.value('ERROR', 'ERROR');
		o.default = 'INFO';

		o = s.taboption('db_log', form.Value, 'log_max_old_files', _('Max Old Log Files (--log-max-old-files)'));
		o.datatype = 'uinteger';
		o.default = '7';

		o = s.taboption('db_log', form.Value, 'log_max_size', _('Max Log File Size Bytes (--log-max-size)'));
		o.datatype = 'uinteger';
		o.default = '1048576';

		o = s.taboption('db_log', form.Value, 'log_format_timestamp', _('Log Timestamp Format (--log-format-timestamp)'));
		o.placeholder = '2006-01-02 15:04:05';
		o.rmempty = true;

		o = s.taboption('db_log', form.ListValue, 'log_format_level_string', _('Include Level String (--log-format-level-string)'));
		o.value('', _('Default'));
		o.value('1', _('Enable'));
		o.value('0', _('Disable'));
		o.rmempty = true;

		o = s.taboption('db_log', form.ListValue, 'log_format_level_syslog', _('Syslog Level Prefix (--log-format-level-syslog)'));
		o.value('', _('Default'));
		o.value('1', _('Enable'));
		o.value('0', _('Disable'));
		o.rmempty = true;

		o = s.taboption('db_log', form.Flag, 'audit', _('Enable Event Audit Log (--audit)'));
		o.rmempty = true;

		o = s.taboption('db_log', form.Value, 'auditfile', _('Audit Log File (--auditfile)'));
		o.placeholder = '/var/log/syncthing-audit.log';
		o.depends('audit', '1');
		o.rmempty = true;

		// --- Tab 3: Runtime & Go Tuning ---
		o = s.taboption('runtime', form.Value, 'user', _('Run As User'));
		o.default = 'syncthing';

		o = s.taboption('runtime', form.Value, 'group', _('Run As Group'));
		o.default = 'syncthing';

		o = s.taboption('runtime', form.Value, 'nice', _('Process Nice Priority (-20 ~ 19)'));
		o.datatype = 'range(-20,19)';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'gc', _('Go GC Target Percent (GOGC)'),
			_('0 uses Go default (100). Lower values reduce memory usage at the cost of CPU.'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'maxprocs', _('Go Max CPU Threads (GOMAXPROCS)'),
			_('0 uses all available CPU cores.'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'memlimit', _('Go Soft Memory Limit (GOMEMLIMIT)'),
			_('0 disables limit. Example: 256MiB or 512MiB.'));
		o.placeholder = '0';
		o.rmempty = true;

		o = s.taboption('runtime', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, passed directly to "syncthing serve".'));
		o.placeholder = '--flag=value';
		o.rmempty = true;

		return m.render();
	}
});
