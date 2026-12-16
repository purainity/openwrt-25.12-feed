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

function renderStatus(st) {
	var badge = st.running
		? E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('AdGuard Home RUNNING'))
		: E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('AdGuard Home NOT RUNNING'));

	var modeText = (st.mode === 'memory')
		? _('RAM Mode') + ' (' + (st.ram_size || '0') + ' / ' + _('Disk') + ': ' + (st.data_size || '0') + ')'
		: _('Disk Mode') + ' (' + (st.data_size || '0') + ')';

	var openBtn = E('a', {
		'class': 'btn cbi-button cbi-button-apply',
		'href': buildWebUrl(st),
		'target': '_blank',
		'rel': 'noopener noreferrer'
	}, _('Open WebUI'));

	var restartBtn = E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/adguardhome2', ['restart']).then(function () {
				ui.addNotification(null, E('p', _('AdGuard Home restarted.')), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
			});
		}
	}, _('Restart Service'));

	var nodes = [
		badge,
		E('span', { 'style': 'color:#666;' }, _('Version') + ': ' + (st.version || _('Unknown'))),
		E('span', { 'style': 'color:#666;' }, _('Storage') + ': ' + modeText),
		E('span', { 'style': 'color:#666;' }, 'DNS: :' + (st.dns_port || '53335')),
		openBtn,
		restartBtn
	];

	if (st.mode === 'memory') {
		nodes.push(E('button', {
			'class': 'btn cbi-button cbi-button-positive',
			'type': 'button',
			'click': function () {
				fs.exec('/usr/libexec/adguardhome2-ctl', ['writeback']).then(function () {
					ui.addNotification(null, E('p', _('RAM data written back to disk without restart.')), 'info');
				}).catch(function (err) {
					ui.addNotification(null, E('p', _('Writeback failed: ') + err.message), 'error');
				});
			}
		}, _('Write Back Now')));
	}

	return E('div', { 'style': 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, nodes);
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
			_('All-in-one pure-JS LuCI for AdGuard Home: 4 fw4/IPv6 DNS modes with PassWall sync, RAM mode with non-restart incremental writeback, querylog space guard, full CLI options, Go runtime tuning, and procd jail.'));

		var s = m.section(form.NamedSection, 'config', 'adguardhome2');
		s.addremove = false;
		s.tab('general', _('General & DNS Mode'));
		s.tab('memory', _('RAM Mode & Space Guard'));
		s.tab('cli_go', _('CLI, Go Tuning & Jail'));
		s.tab('tasks', _('Scheduled Tasks & Backup'));

		// --- Tab 1: General & DNS Mode ---
		var o = s.taboption('general', form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () { return renderStatus(st); };

		poll.add(function () {
			return fetchStatus().then(function (cur) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(cur));
				}
			});
		}, 5);

		o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.ListValue, 'dns_mode', _('DNS Integration Mode'),
			_('Recommended with PassWall / PassWall2: use "As dnsmasq Upstream" and keep PassWall direct DNS on Auto.'));
		o.value('none', _('None (Manual / No Takeover)'));
		o.value('dnsmasq-upstream', _('As dnsmasq Upstream (Recommended for PassWall)'));
		o.value('redirect', _('Redirect Port 53 via fw4/nftables'));
		o.value('replace-dnsmasq', _('Replace dnsmasq on Port 53'));
		o.default = 'dnsmasq-upstream';

		o = s.taboption('general', form.Flag, 'passwall_sync', _('PassWall / PassWall2 Auto DNS Sync'),
			_('Automatically reload PassWall / PassWall2 when AdGuard Home starts, stops, or changes upstream port.'));
		o.default = '1';
		o.depends('dns_mode', 'dnsmasq-upstream');
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'redirect_ipv4', _('Redirect IPv4 Port 53 (fw4)'));
		o.default = '1';
		o.depends('dns_mode', 'redirect');
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'redirect_ipv6', _('Redirect IPv6 Port 53 (fw4)'));
		o.default = '1';
		o.depends('dns_mode', 'redirect');
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'replace_dnsmasq_port', _('Fallback dnsmasq Port'),
			_('Port to move dnsmasq onto when AdGuard Home takes over port 53 directly.'));
		o.datatype = 'port';
		o.default = '5353';
		o.depends('dns_mode', 'replace-dnsmasq');

		o = s.taboption('general', form.Value, 'work_dir', _('Work Directory (-w)'));
		o.default = '/etc/AdGuardHome';
		o.placeholder = '/etc/AdGuardHome';

		o = s.taboption('general', form.Value, 'config_file', _('YAML Config File (-c)'));
		o.default = '/etc/AdGuardHome/AdGuardHome.yaml';
		o.placeholder = '/etc/AdGuardHome/AdGuardHome.yaml';

		o = s.taboption('general', form.Value, 'web_addr', _('Override WebUI Address (--web-addr)'),
			_('Optional host:port override (e.g. 0.0.0.0:3000). Leave empty to follow YAML.'));
		o.placeholder = '0.0.0.0:3000';
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'logfile', _('Log File (-l)'),
			_('Path to log file, or "syslog" to write to system log.'));
		o.default = '/var/log/adguardhome2.log';
		o.placeholder = '/var/log/adguardhome2.log';

		// --- Tab 2: RAM Mode & Space Guard ---
		o = s.taboption('memory', form.Flag, 'run_from_memory', _('Run Data Directory in RAM'),
			_('Keeps YAML on disk while running data/ (stats & querylog) in /tmp RAM to reduce flash wear and speed up queries.'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('memory', form.Value, 'memory_writeback_interval', _('Periodic Writeback Interval (Minutes)'),
			_('Non-restart incremental rsync writeback from RAM to disk. Set 0 to disable periodic writeback (still writes back on stop).'));
		o.datatype = 'uinteger';
		o.default = '60';
		o.depends('run_from_memory', '1');

		o = s.taboption('memory', form.Flag, 'space_guard', _('Enable Querylog Disk Space Guard'),
			_('Periodically checks free space on data partition and automatically cleans querylog.json.1 / querylog.json before disk fills up.'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('memory', form.Value, 'space_reserve_pct', _('Minimum Free Partition Space (%)'));
		o.datatype = 'range(1,50)';
		o.default = '8';
		o.depends('space_guard', '1');

		o = s.taboption('memory', form.Value, 'space_reserve_mb', _('Minimum Free Partition Space (MiB)'));
		o.datatype = 'uinteger';
		o.default = '64';
		o.depends('space_guard', '1');

		// --- Tab 3: CLI, Go Tuning & Jail ---
		o = s.taboption('cli_go', form.Value, 'bin_path', _('Core Binary Path'));
		o.default = '/usr/bin/AdGuardHome';
		o.placeholder = '/usr/bin/AdGuardHome';

		o = s.taboption('cli_go', form.Value, 'pidfile', _('PID File (--pidfile)'));
		o.placeholder = '/var/run/adguardhome2.pid';
		o.rmempty = true;

		o = s.taboption('cli_go', form.Flag, 'no_check_update', _('Disable Built-in Update Check (--no-check-update)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('cli_go', form.Flag, 'verbose', _('Verbose Logging (-v / --verbose)'));
		o.rmempty = true;

		o = s.taboption('cli_go', form.Flag, 'local_frontend', _('Use Local Frontend (--local-frontend)'));
		o.rmempty = true;

		o = s.taboption('cli_go', form.Flag, 'glinet', _('GL-iNet Compatibility Mode (--glinet)'));
		o.rmempty = true;

		o = s.taboption('cli_go', form.Flag, 'no_permcheck', _('Skip Permission Check (--no-permcheck)'));
		o.rmempty = true;

		o = s.taboption('cli_go', form.Value, 'user', _('Run As User'));
		o.default = 'root';

		o = s.taboption('cli_go', form.Value, 'group', _('Run As Group'));
		o.default = 'root';

		o = s.taboption('cli_go', form.Value, 'nice', _('Process Nice Priority (-20 ~ 19)'));
		o.datatype = 'range(-20,19)';
		o.default = '0';

		o = s.taboption('cli_go', form.Value, 'gogc', _('Go GC Percent (GOGC)'),
			_('0 uses Go default (100).'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('cli_go', form.Value, 'gomaxprocs', _('Go Max CPU Threads (GOMAXPROCS)'),
			_('0 uses all available cores.'));
		o.datatype = 'uinteger';
		o.default = '0';

		o = s.taboption('cli_go', form.Value, 'gomemlimit', _('Go Soft Memory Limit (GOMEMLIMIT)'),
			_('0 disables limit. Example: 128MiB or 256MiB.'));
		o.placeholder = '0';
		o.rmempty = true;

		o = s.taboption('cli_go', form.Flag, 'jail_enabled', _('Enable procd Filesystem Jail'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('cli_go', form.DynamicList, 'jail_mount_ro', _('Jail Read-Only Paths'),
			_('Additional files or directories mounted read-only inside the procd jail (e.g. ACME TLS certs).'));
		o.placeholder = '/etc/acme';
		o.depends('jail_enabled', '1');
		o.rmempty = true;

		o = s.taboption('cli_go', form.DynamicList, 'jail_mount_rw', _('Jail Read-Write Paths'));
		o.depends('jail_enabled', '1');
		o.rmempty = true;

		o = s.taboption('cli_go', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, passed directly to AdGuardHome.'));
		o.placeholder = '--flag=value';
		o.rmempty = true;

		// --- Tab 4: Scheduled Tasks & Backup ---
		o = s.taboption('tasks', form.Flag, 'cron_truncate_querylog', _('Hourly Querylog Line Limit (Cron)'));
		o.rmempty = true;

		o = s.taboption('tasks', form.Value, 'querylog_max_lines', _('Querylog Max Lines'));
		o.datatype = 'uinteger';
		o.default = '5000';
		o.depends('cron_truncate_querylog', '1');

		o = s.taboption('tasks', form.Flag, 'cron_truncate_runlog', _('Daily Run Log Line Limit (Cron)'));
		o.rmempty = true;

		o = s.taboption('tasks', form.Value, 'runlog_max_lines', _('Run Log Max Lines'));
		o.datatype = 'uinteger';
		o.default = '2000';
		o.depends('cron_truncate_runlog', '1');

		o = s.taboption('tasks', form.Flag, 'wait_on_boot', _('Reload After Boot Network Ready'),
			_('Waits for internet connectivity after boot and sends SIGHUP so blocklist filters refresh cleanly.'));
		o.rmempty = true;

		o = s.taboption('tasks', form.DynamicList, 'keep_files', _('Sysupgrade Preserved Paths'),
			_('Files or directories written to /lib/upgrade/keep.d/luci-app-adguardhome2 to survive firmware upgrades.'));
		o.placeholder = '/etc/AdGuardHome/AdGuardHome.yaml';
		o.rmempty = true;

		return m.render();
	}
});
