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
	return L.resolveDefault(callServiceList('rclone-luci'), {}).then(function (res) {
		try {
			var inst = res['rclone-luci'] && res['rclone-luci'].instances;
			for (var k in inst) {
				if (inst[k].running) return true;
			}
		} catch (e) {}
		return false;
	});
}

function getCoreVersion() {
	return L.resolveDefault(fs.exec('/usr/bin/rclone', ['--version']), { stdout: '' }).then(function (res) {
		var out = (res && res.stdout) ? res.stdout.trim().split('\n')[0] : '';
		var m = out.match(/rclone\s+([^\s]+)/i);
		return m ? m[1] : (out || _('Unknown'));
	});
}

function buildWebUIUrl(rcAddr, cert, baseurl) {
	var addr = (rcAddr || '0.0.0.0:5572').trim();
	var proto = cert ? 'https:' : 'http:';
	var m = addr.match(/:(\d+)$/);
	var port = m ? m[1] : '5572';
	var prefix = (baseurl || '').replace(/^\/+|\/+$/g, '');
	return proto + '//' + window.location.hostname + ':' + port + (prefix ? '/' + prefix + '/' : '/');
}

function renderStatusContent(isRunning, version, url) {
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
			'href': url,
			'target': '_blank',
			'rel': 'noopener noreferrer'
		}, _('Open WebUI')),
		E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': function () {
				fs.exec('/etc/init.d/rclone-luci', ['restart']).then(function () {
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
			uci.load('rclone-luci'),
			getServiceStatus(),
			getCoreVersion()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var coreVersion = data[2];
		var rcAddr = uci.get('rclone-luci', 'global', 'rc_addr') || '0.0.0.0:5572';
		var rcCert = uci.get('rclone-luci', 'global', 'rc_cert') || '';
		var rcBaseurl = uci.get('rclone-luci', 'global', 'rc_baseurl') || '';
		var webUrl = buildWebUIUrl(rcAddr, rcCert, rcBaseurl);

		var m = new form.Map('rclone-luci', _('Rclone'),
			_('Cloud storage sync and mount service (rclone rcd) with full CLI parameter support.'));

		var stSect = m.section(form.TypedSection);
		stSect.anonymous = true;
		stSect.cfgsections = function () { return ['_status']; };
		stSect.render = function () {
			var box = E('div', { 'class': 'cbi-section', 'id': 'rclone-status-box' }, [
				renderStatusContent(isRunning, coreVersion, webUrl)
			]);
			poll.add(function () {
				return getServiceStatus().then(function (running) {
					box.innerHTML = '';
					box.appendChild(renderStatusContent(running, coreVersion, webUrl));
				});
			}, 5);
			return box;
		};

		var s = m.section(form.NamedSection, 'global', 'rclone');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('auth_tls', _('Auth & TLS'));
		s.tab('advanced', _('Advanced Settings'));
		s.tab('runtime', _('Runtime & Performance'));

		// --- Tab 1: General Settings ---
		var o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'rc_addr', _('WebUI Listen Address'),
			_('CLI: --rc-addr'));
		o.default = '0.0.0.0:5572';
		o.placeholder = '0.0.0.0:5572';

		o = s.taboption('general', form.Flag, 'rc_web_gui', _('Enable WebUI'),
			_('CLI: --rc-web-gui'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'rc_web_gui_no_open_browser', _('Disable Auto Browser'),
			_('CLI: --rc-web-gui-no-open-browser'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'rc_files', _('Local WebUI Static Directory'),
			_('CLI: --rc-files. Example: /www/rclone-webui-angular.'));
		o.placeholder = '/www/rclone-webui-angular';
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'config_path', _('Config File Path'),
			_('CLI: --config'));
		o.default = '/etc/rclone/rclone.conf';
		o.placeholder = '/etc/rclone/rclone.conf';

		o = s.taboption('general', form.Value, 'log_file', _('Log File Path'),
			_('CLI: --log-file'));
		o.default = '/var/log/rclone.log';
		o.placeholder = '/var/log/rclone.log';

		o = s.taboption('general', form.ListValue, 'log_level', _('Log Level'),
			_('CLI: --log-level'));
		o.value('DEBUG', 'DEBUG');
		o.value('INFO', 'INFO');
		o.value('NOTICE', 'NOTICE');
		o.value('ERROR', 'ERROR');
		o.default = 'INFO';

		// --- Tab 2: Auth & TLS ---
		o = s.taboption('auth_tls', form.Flag, 'rc_no_auth', _('Disable Authentication'),
			_('CLI: --rc-no-auth. Only use on trusted networks.'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_user', _('Username'),
			_('CLI: --rc-user'));
		o.default = 'admin';
		o.depends('rc_no_auth', '0');

		o = s.taboption('auth_tls', form.Value, 'rc_pass', _('Password'),
			_('CLI: --rc-pass'));
		o.password = true;
		o.default = 'admin';
		o.depends('rc_no_auth', '0');

		o = s.taboption('auth_tls', form.Value, 'rc_htpasswd', _('htpasswd File Path'),
			_('CLI: --rc-htpasswd'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_realm', _('Auth Realm'),
			_('CLI: --rc-realm'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_salt', _('Password Hash Salt'),
			_('CLI: --rc-salt'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_user_from_header', _('Username From HTTP Header'),
			_('CLI: --rc-user-from-header'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_allow_origin', _('CORS Allow Origin'),
			_('CLI: --rc-allow-origin'));
		o.default = '*';
		o.placeholder = '*';
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_cert', _('TLS Certificate PEM'),
			_('CLI: --rc-cert'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_key', _('TLS Private Key PEM'),
			_('CLI: --rc-key'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_client_ca', _('TLS Client CA'),
			_('CLI: --rc-client-ca'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.ListValue, 'rc_min_tls_version', _('Minimum TLS Version'),
			_('CLI: --rc-min-tls-version'));
		o.value('', _('Default'));
		o.value('tls1.0', 'TLS 1.0');
		o.value('tls1.1', 'TLS 1.1');
		o.value('tls1.2', 'TLS 1.2');
		o.value('tls1.3', 'TLS 1.3');
		o.rmempty = true;

		// --- Tab 3: Advanced Settings ---
		o = s.taboption('advanced', form.Value, 'rc_baseurl', _('URL Prefix'),
			_('CLI: --rc-baseurl'));
		o.placeholder = '/rclone';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_template', _('Custom HTML Template'),
			_('CLI: --rc-template'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'rc_web_gui_update', _('Auto Check WebUI Update'),
			_('CLI: --rc-web-gui-update'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'rc_web_gui_force_update', _('Force Update WebUI'),
			_('CLI: --rc-web-gui-force-update'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_web_fetch_url', _('WebUI Release URL'),
			_('CLI: --rc-web-fetch-url'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'rc_serve', _('Serve Remote Objects'),
			_('CLI: --rc-serve'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'rc_serve_no_modtime', _('Skip Reading ModTime'),
			_('CLI: --rc-serve-no-modtime'));
		o.depends('rc_serve', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'rc_enable_metrics', _('Enable Prometheus Metrics'),
			_('CLI: --rc-enable-metrics'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_server_read_timeout', _('Server Read Timeout'),
			_('CLI: --rc-server-read-timeout'));
		o.placeholder = '1h0m0s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_server_write_timeout', _('Server Write Timeout'),
			_('CLI: --rc-server-write-timeout'));
		o.placeholder = '1h0m0s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_job_expire_duration', _('Async Job Expire Duration'),
			_('CLI: --rc-job-expire-duration'));
		o.placeholder = '1m0s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_job_expire_interval', _('Async Job Expire Interval'),
			_('CLI: --rc-job-expire-interval'));
		o.placeholder = '10s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'rc_max_header_bytes', _('Max Request Header Bytes'),
			_('CLI: --rc-max-header-bytes'));
		o.datatype = 'uinteger';
		o.placeholder = '4096';
		o.rmempty = true;

		o = s.taboption('advanced', form.DynamicList, 'rc_response_header', _('Custom Response Headers'),
			_('CLI: --rc-response-header'));
		o.placeholder = 'X-Custom-Header: value';
		o.rmempty = true;

		// --- Tab 4: Runtime & Performance ---
		o = s.taboption('runtime', form.Value, 'bwlimit', _('Bandwidth Limit'),
			_('CLI: --bwlimit'));
		o.placeholder = '10M';
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'transfers', _('Parallel Transfers'),
			_('CLI: --transfers'));
		o.datatype = 'uinteger';
		o.placeholder = '4';
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'checkers', _('Parallel Checkers'),
			_('CLI: --checkers'));
		o.datatype = 'uinteger';
		o.placeholder = '8';
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'buffer_size', _('In-Memory Buffer Size'),
			_('CLI: --buffer-size'));
		o.placeholder = '16M';
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'cache_dir', _('Cache Directory'),
			_('CLI: --cache-dir'));
		o.placeholder = '/tmp/rclone-cache';
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'temp_dir', _('Temp Directory'),
			_('CLI: --temp-dir'));
		o.placeholder = '/tmp';
		o.rmempty = true;

		o = s.taboption('runtime', form.Flag, 'proxy_enabled', _('Enable Outbound Proxy'));
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'proxy_addr', _('Proxy Address'),
			_('HTTP or SOCKS5 proxy URL.'));
		o.placeholder = 'socks5://127.0.0.1:1080';
		o.depends('proxy_enabled', '1');
		o.rmempty = true;

		o = s.taboption('runtime', form.Value, 'no_proxy', _('No Proxy List'),
			_('Environment: NO_PROXY'));
		o.placeholder = 'localhost,127.0.0.1,192.168.0.0/16';
		o.depends('proxy_enabled', '1');
		o.rmempty = true;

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
		o.placeholder = '--vfs-cache-mode=writes';
		o.rmempty = true;

		return m.render();
	}
});
