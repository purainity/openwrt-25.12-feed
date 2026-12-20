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

function renderStatusContent(isRunning, version, guiAddr) {
	var badge = isRunning
		? E('span', { 'style': 'color:var(--success-color-high, #2ea043);font-weight:600;' }, '● ' + _('Running'))
		: E('span', { 'style': 'color:var(--error-color-high, #cf222e);font-weight:600;' }, '● ' + _('Not Running'));

	var left = E('div', { 'style': 'display:flex;align-items:center;gap:14px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'opacity:0.85;' }, _('Core Version') + ': ' + version)
	]);

	var right = E('div', { 'style': 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
		E('a', {
			'class': 'btn cbi-button cbi-button-apply',
			'href': buildWebUIUrl(guiAddr),
			'target': '_blank',
			'rel': 'noopener noreferrer'
		}, _('Open WebUI')),
		E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': function () {
				fs.exec('/etc/init.d/syncthing-luci', ['restart']).then(function () {
					ui.addNotification(null, E('p', _('Service restarted.')), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
				});
			}
		}, _('Restart Service'))
	]);

	return E('div', {
		'style': 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 2px;'
	}, [left, right]);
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
			_('Continuous P2P file synchronization service with full CLI parameter support.'));

		var stSect = m.section(form.TypedSection);
		stSect.anonymous = true;
		stSect.cfgsections = function () { return ['_status']; };
		stSect.render = function () {
			var box = E('div', { 'class': 'cbi-section', 'id': 'syncthing-status-box' }, [
				renderStatusContent(isRunning, coreVersion, guiAddr)
			]);
			poll.add(function () {
				return getServiceStatus().then(function (running) {
					box.innerHTML = '';
					box.appendChild(renderStatusContent(running, coreVersion, guiAddr));
				});
			}, 5);
			return box;
		};

		var s = m.section(form.NamedSection, 'syncthing', 'syncthing');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('advanced', _('Advanced Settings'));
		s.tab('runtime', _('Runtime & Performance'));

		// --- Tab 1: General Settings ---
		var o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'gui_address', _('WebUI Listen Address'),
			_('CLI: --gui-address'));
		o.default = 'http://0.0.0.0:8384';
		o.placeholder = 'http://0.0.0.0:8384';

		o = s.taboption('general', form.Value, 'gui_apikey', _('WebUI API Key'),
			_('CLI: --gui-apikey. Optional override.'));
		o.password = true;
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'home', _('Home Directory'),
			_('CLI: --home. Combined config & data directory when --config / --data are empty.'));
		o.default = '/etc/syncthing';
		o.placeholder = '/etc/syncthing';

		o = s.taboption('general', form.Value, 'config', _('Config Directory'),
			_('CLI: --config. Optional separate directory for config.xml and keys.'));
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'data', _('Data Directory'),
			_('CLI: --data. Optional separate directory for database and logs.'));
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'log_file', _('Log File Path'),
			_('CLI: --log-file'));
		o.default = '/var/log/syncthing.log';
		o.placeholder = '/var/log/syncthing.log';

		o = s.taboption('general', form.ListValue, 'log_level', _('Log Level'),
			_('CLI: --log-level'));
		o.value('DEBUG', 'DEBUG');
		o.value('INFO', 'INFO');
		o.value('WARN', 'WARN');
		o.value('ERROR', 'ERROR');
		o.default = 'INFO';

		// --- Tab 2: Advanced Settings ---
		o = s.taboption('advanced', form.Flag, 'paused', _('Start Paused'),
			_('CLI: --paused'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'unpaused', _('Start Unpaused'),
			_('CLI: --unpaused'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'allow_newer_config', _('Allow Newer Config'),
			_('CLI: --allow-newer-config'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'no_browser', _('Disable Auto Browser'),
			_('CLI: --no-browser'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Flag, 'no_port_probing', _('Disable Port Probing'),
			_('CLI: --no-port-probing'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Flag, 'no_restart', _('Disable Self Restart'),
			_('CLI: --no-restart'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Flag, 'no_upgrade', _('Disable Built-in Auto-Update'),
			_('CLI: --no-upgrade'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Value, 'debug_gui_assets_dir', _('Custom WebUI Assets Directory'),
			_('CLI: --debug-gui-assets-dir'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'db_maintenance_interval', _('DB Maintenance Interval'),
			_('CLI: --db-maintenance-interval'));
		o.placeholder = '8h';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'db_delete_retention_interval', _('DB Delete Retention'),
			_('CLI: --db-delete-retention-interval'));
		o.placeholder = '10920h';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'log_max_old_files', _('Max Old Log Files'),
			_('CLI: --log-max-old-files'));
		o.datatype = 'uinteger';
		o.default = '7';

		o = s.taboption('advanced', form.Value, 'log_max_size', _('Max Log File Size (Bytes)'),
			_('CLI: --log-max-size'));
		o.datatype = 'uinteger';
		o.default = '1048576';

		o = s.taboption('advanced', form.Value, 'log_format_timestamp', _('Log Timestamp Format'),
			_('CLI: --log-format-timestamp'));
		o.placeholder = '2006-01-02 15:04:05';
		o.rmempty = true;

		o = s.taboption('advanced', form.ListValue, 'log_format_level_string', _('Log Level String'),
			_('CLI: --log-format-level-string'));
		o.value('', _('Default'));
		o.value('1', _('Enable'));
		o.value('0', _('Disable'));
		o.rmempty = true;

		o = s.taboption('advanced', form.ListValue, 'log_format_level_syslog', _('Syslog Level Prefix'),
			_('CLI: --log-format-level-syslog'));
		o.value('', _('Default'));
		o.value('1', _('Enable'));
		o.value('0', _('Disable'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'audit', _('Enable Event Audit Log'),
			_('CLI: --audit'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'auditfile', _('Audit Log File Path'),
			_('CLI: --auditfile'));
		o.placeholder = '/var/log/syncthing-audit.log';
		o.depends('audit', '1');
		o.rmempty = true;

		// --- Tab 3: Runtime & Performance ---
		o = s.taboption('runtime', form.Value, 'user', _('Run As User'));
		o.default = 'syncthing';

		o = s.taboption('runtime', form.Value, 'group', _('Run As Group'));
		o.default = 'syncthing';

		o = s.taboption('runtime', form.Value, 'nice', _('Process Nice Priority'),
			_('Range: -20 to 19.'));
		o.datatype = 'range(-20,19)';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'gc', _('Go GC Percent (GOGC)'),
			_('0 uses Go default (100).'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'maxprocs', _('Go Max CPU Threads (GOMAXPROCS)'),
			_('0 uses all available cores.'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'memlimit', _('Go Soft Memory Limit (GOMEMLIMIT)'),
			_('0 disables limit. Example: 256MiB or 512MiB.'));
		o.placeholder = '0';
		o.rmempty = true;

		o = s.taboption('runtime', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, appended directly to the command line.'));
		o.placeholder = '--flag=value';
		o.rmempty = true;

		return m.render();
	}
});
