'use strict';
'require view';
'require form';
'require uci';
'require fs';
'require poll';
'require ui';

function fetchStatus() {
	return L.resolveDefault(fs.exec('/usr/libexec/adguardhome2-ctl', ['status']), { stdout: '{}' }).then(function (res) {
		try {
			return JSON.parse((res && res.stdout) ? res.stdout.trim() : '{}');
		} catch (e) {
			return {};
		}
	});
}

function buildWebUrl(st) {
	var proto = (st.web_proto === 'https') ? 'https:' : 'http:';
	var addr = st.web_addr || '0.0.0.0:3000';
	var m = addr.match(/:(\d+)$/);
	var port = m ? m[1] : '3000';
	return proto + '//' + window.location.hostname + ':' + port + '/';
}

function renderStatusContent(st) {
	var badge = st.running
		? E('span', { 'style': 'color:var(--success-color-high, #2ea043);font-weight:600;' }, '● ' + _('Running'))
		: E('span', { 'style': 'color:var(--error-color-high, #cf222e);font-weight:600;' }, '● ' + _('Not Running'));

	var modeText = (st.mode === 'memory')
		? _('RAM Mode') + ' (' + (st.ram_size || '0') + ' / ' + _('Disk') + ': ' + (st.data_size || '0') + ')'
		: _('Disk Mode') + ' (' + (st.data_size || '0') + ')';

	var left = E('div', { 'style': 'display:flex;align-items:center;gap:14px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'opacity:0.85;' }, _('Core Version') + ': ' + (st.version || _('Unknown'))),
		E('span', { 'style': 'opacity:0.85;' }, _('Storage') + ': ' + modeText),
		E('span', { 'style': 'opacity:0.85;' }, 'DNS: :' + (st.dns_port || '5553'))
	]);

	var actions = [
		E('a', {
			'class': 'btn cbi-button cbi-button-apply',
			'href': buildWebUrl(st),
			'target': '_blank',
			'rel': 'noopener noreferrer'
		}, _('Open WebUI'))
	];

	if (st.mode === 'memory') {
		actions.push(E('button', {
			'class': 'btn cbi-button cbi-button-positive',
			'type': 'button',
			'click': function () {
				fs.exec('/usr/libexec/adguardhome2-ctl', ['writeback']).then(function () {
					ui.addNotification(null, E('p', _('RAM data written back to disk.')), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Writeback failed: ') + err.message), 'error');
				});
			}
		}, _('Write Back Now')));
	}

	actions.push(E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/adguardhome2', ['restart']).then(function () {
				ui.addNotification(null, E('p', _('Service restarted.')), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
			});
		}
	}, _('Restart Service')));

	var right = E('div', { 'style': 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, actions);

	return E('div', {
		'style': 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 2px;'
	}, [left, right]);
}

return view.extend({
	load: function () {
		return Promise.all([
			uci.load('adguardhome2'),
			fetchStatus()
		]);
	},

	render: function (data) {
		var st = data[1] || {};

		var m = new form.Map('adguardhome2', _('AdGuard Home'),
			_('Network-wide ads and trackers blocking DNS service with full CLI parameter support.'));

		var stSect = m.section(form.TypedSection);
		stSect.anonymous = true;
		stSect.cfgsections = function () { return ['_status']; };
		stSect.render = function () {
			var box = E('div', { 'class': 'cbi-section', 'id': 'adguardhome2-status-box' }, [
				renderStatusContent(st)
			]);
			poll.add(function () {
				return fetchStatus().then(function (cur) {
					box.innerHTML = '';
					box.appendChild(renderStatusContent(cur));
				});
			}, 5);
			return box;
		};

		var s = m.section(form.NamedSection, 'config', 'adguardhome2');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('memory', _('Storage & Tasks'));
		s.tab('advanced', _('Advanced Settings'));
		s.tab('runtime', _('Runtime & Performance'));

		// --- Tab 1: General Settings ---
		var o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.ListValue, 'dns_mode', _('DNS Integration Mode'),
			_('Choose how AdGuard Home integrates with system DNS (dnsmasq / fw4).'));
		o.value('none', _('None (Manual)'));
		o.value('dnsmasq-upstream', _('As dnsmasq Upstream (Recommended)'));
		o.value('redirect', _('Redirect Port 53 via fw4'));
		o.value('replace-dnsmasq', _('Replace dnsmasq on Port 53'));
		o.default = 'dnsmasq-upstream';

		o = s.taboption('general', form.Flag, 'redirect_ipv4', _('Redirect IPv4 Port 53'));
		o.default = '1';
		o.depends('dns_mode', 'redirect');
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'redirect_ipv6', _('Redirect IPv6 Port 53'));
		o.default = '1';
		o.depends('dns_mode', 'redirect');
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'replace_dnsmasq_port', _('Fallback dnsmasq Port'),
			_('Port for dnsmasq when AdGuard Home occupies port 53 (default: 5553; leave empty to swap with YAML port; 0 disables dnsmasq DNS).'));
		o.datatype = 'port';
		o.placeholder = '5553';
		o.default = '5553';
		o.depends('dns_mode', 'replace-dnsmasq');
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'web_addr', _('WebUI Listen Address'),
			_('CLI: --web-addr. Optional host:port override; leave empty to follow YAML.'));
		o.placeholder = '0.0.0.0:3000';
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'work_dir', _('Work Directory'),
			_('CLI: -w'));
		o.default = '/etc/AdGuardHome';
		o.placeholder = '/etc/AdGuardHome';

		o = s.taboption('general', form.Value, 'config_file', _('Config File Path'),
			_('CLI: -c'));
		o.default = '/etc/AdGuardHome/AdGuardHome.yaml';
		o.placeholder = '/etc/AdGuardHome/AdGuardHome.yaml';

		o = s.taboption('general', form.Value, 'logfile', _('Log File Path'),
			_('CLI: -l. File path, or "syslog" to write to system log.'));
		o.default = '/var/log/adguardhome2.log';
		o.placeholder = '/var/log/adguardhome2.log';

		// --- Tab 2: Storage & Tasks ---
		o = s.taboption('memory', form.Flag, 'run_from_memory', _('Run Data Directory in RAM'),
			_('Keeps YAML on disk while running data/ in /tmp RAM to reduce flash wear.'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('memory', form.Value, 'memory_writeback_interval', _('Writeback Interval (Minutes)'),
			_('Non-restart writeback from RAM to disk (uses rsync if installed, else cp -a). 0 disables periodic writeback.'));
		o.datatype = 'uinteger';
		o.default = '60';
		o.depends('run_from_memory', '1');

		o = s.taboption('memory', form.Flag, 'space_guard', _('Querylog Disk Space Guard'),
			_('Automatically cleans querylog.json.1 / querylog.json before partition fills up.'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('memory', form.Value, 'space_reserve_pct', _('Minimum Free Space (%)'));
		o.datatype = 'range(1,50)';
		o.default = '8';
		o.depends('space_guard', '1');

		o = s.taboption('memory', form.Value, 'space_reserve_mb', _('Minimum Free Space (MiB)'));
		o.datatype = 'uinteger';
		o.default = '64';
		o.depends('space_guard', '1');

		o = s.taboption('memory', form.Flag, 'cron_truncate_querylog', _('Hourly Querylog Line Limit'));
		o.rmempty = true;

		o = s.taboption('memory', form.Value, 'querylog_max_lines', _('Querylog Max Lines'));
		o.datatype = 'uinteger';
		o.default = '5000';
		o.depends('cron_truncate_querylog', '1');

		o = s.taboption('memory', form.Flag, 'cron_truncate_runlog', _('Daily Run Log Line Limit'));
		o.rmempty = true;

		o = s.taboption('memory', form.Value, 'runlog_max_lines', _('Run Log Max Lines'));
		o.datatype = 'uinteger';
		o.default = '2000';
		o.depends('cron_truncate_runlog', '1');

		o = s.taboption('memory', form.Flag, 'wait_on_boot', _('Reload After Boot Network Ready'),
			_('Waits for internet connectivity after boot and reloads filters via SIGHUP.'));
		o.rmempty = true;

		o = s.taboption('memory', form.DynamicList, 'keep_files', _('Sysupgrade Preserved Paths'),
			_('Paths written to /lib/upgrade/keep.d/luci-app-adguardhome2.'));
		o.placeholder = '/etc/AdGuardHome/AdGuardHome.yaml';
		o.rmempty = true;

		// --- Tab 3: Advanced Settings ---
		o = s.taboption('advanced', form.Value, 'bin_path', _('Core Binary Path'));
		o.default = '/usr/bin/AdGuardHome';
		o.placeholder = '/usr/bin/AdGuardHome';

		o = s.taboption('advanced', form.Value, 'pidfile', _('PID File Path'),
			_('CLI: --pidfile'));
		o.placeholder = '/var/run/adguardhome2.pid';
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'no_check_update', _('Disable Built-in Update Check'),
			_('CLI: --no-check-update'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Flag, 'verbose', _('Verbose Logging'),
			_('CLI: -v'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'local_frontend', _('Use Local Frontend'),
			_('CLI: --local-frontend'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'glinet', _('GL-iNet Compatibility Mode'),
			_('CLI: --glinet'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'no_permcheck', _('Skip Permission Check'),
			_('CLI: --no-permcheck'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'jail_enabled', _('Enable procd Filesystem Jail'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('advanced', form.DynamicList, 'jail_mount_ro', _('Jail Read-Only Paths'),
			_('Additional read-only paths mounted inside procd jail.'));
		o.placeholder = '/etc/acme';
		o.depends('jail_enabled', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.DynamicList, 'jail_mount_rw', _('Jail Read-Write Paths'));
		o.depends('jail_enabled', '1');
		o.rmempty = true;

		// --- Tab 4: Runtime & Performance ---
		o = s.taboption('runtime', form.Value, 'user', _('Run As User'));
		o.default = 'root';

		o = s.taboption('runtime', form.Value, 'group', _('Run As Group'));
		o.default = 'root';

		o = s.taboption('runtime', form.Value, 'nice', _('Process Nice Priority'),
			_('Range: -20 to 19.'));
		o.datatype = 'range(-20,19)';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'gogc', _('Go GC Percent (GOGC)'),
			_('0 uses Go default (100).'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'gomaxprocs', _('Go Max CPU Threads (GOMAXPROCS)'),
			_('0 uses all available cores.'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('runtime', form.Value, 'gomemlimit', _('Go Soft Memory Limit (GOMEMLIMIT)'),
			_('0 disables limit. Example: 128MiB or 256MiB.'));
		o.placeholder = '0';
		o.rmempty = true;

		o = s.taboption('runtime', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, appended directly to the command line.'));
		o.placeholder = '--flag=value';
		o.rmempty = true;

		return m.render();
	}
});
