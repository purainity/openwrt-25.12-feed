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
		return out || _('Unknown');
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

function renderStatus(isRunning, version, url) {
	var badge = isRunning
		? E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Rclone RUNNING'))
		: E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Rclone NOT RUNNING'));

	var openBtn = E('a', {
		'class': 'btn cbi-button cbi-button-apply',
		'href': url,
		'target': '_blank',
		'rel': 'noopener noreferrer'
	}, _('Open Rclone WebUI'));

	var restartBtn = E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/rclone-luci', ['restart']).then(function () {
				ui.addNotification(null, E('p', _('Rclone service restarted.')), 'info');
			}).catch(function (err) {
				ui.addNotification(null, E('p', _('Restart failed: ') + err.message), 'error');
			});
		}
	}, _('Restart Service'));

	return E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'color:#666;' }, version),
		openBtn,
		restartBtn
	]);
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
			_('Cloud storage sync and mount daemon (rclone rcd) with full CLI parameter, TLS, metrics, and WebUI support.'));

		var s = m.section(form.NamedSection, 'global', 'rclone');
		s.addremove = false;
		s.tab('general', _('General & WebUI'));
		s.tab('auth_tls', _('Auth & TLS'));
		s.tab('serve', _('Serve, Metrics & Timeouts'));
		s.tab('transfer', _('Transfer, Proxy & Logs'));

		// --- Tab 1: General & WebUI ---
		var o = s.taboption('general', form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () { return renderStatus(isRunning, coreVersion, webUrl); };

		poll.add(function () {
			return getServiceStatus().then(function (running) {
				var el = document.querySelector('[data-name="_service_status"] .cbi-value-field');
				if (el) {
					el.innerHTML = '';
					el.appendChild(renderStatus(running, coreVersion, webUrl));
				}
			});
		}, 5);

		o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'config_path', _('Config File (--config)'));
		o.default = '/etc/rclone/rclone.conf';
		o.placeholder = '/etc/rclone/rclone.conf';

		o = s.taboption('general', form.Value, 'rc_addr', _('RC Listen Address (--rc-addr)'));
		o.default = '0.0.0.0:5572';
		o.placeholder = '0.0.0.0:5572';

		o = s.taboption('general', form.Flag, 'rc_web_gui', _('Enable WebGUI (--rc-web-gui)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'rc_web_gui_no_open_browser', _('Disable Auto Browser (--rc-web-gui-no-open-browser)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'rc_files', _('Local WebUI / Static Files (--rc-files)'),
			_('Path to local static files (e.g. /www/rclone-webui-react if rclone-webui-react is installed).'));
		o.placeholder = '/www/rclone-webui-react';
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'rc_baseurl', _('URL Prefix (--rc-baseurl)'));
		o.placeholder = '/rclone';
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'rc_template', _('Custom HTML Template (--rc-template)'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'rc_web_gui_update', _('Auto Check WebGUI Update (--rc-web-gui-update)'));
		o.rmempty = true;

		o = s.taboption('general', form.Flag, 'rc_web_gui_force_update', _('Force Update WebGUI (--rc-web-gui-force-update)'));
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'rc_web_fetch_url', _('WebGUI Release URL (--rc-web-fetch-url)'));
		o.rmempty = true;

		// --- Tab 2: Auth & TLS ---
		o = s.taboption('auth_tls', form.Flag, 'rc_no_auth', _('Disable Authentication (--rc-no-auth)'),
			_('Not recommended on untrusted networks.'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_user', _('Username (--rc-user)'));
		o.default = 'admin';
		o.depends('rc_no_auth', '0');

		o = s.taboption('auth_tls', form.Value, 'rc_pass', _('Password (--rc-pass)'));
		o.password = true;
		o.default = 'admin';
		o.depends('rc_no_auth', '0');

		o = s.taboption('auth_tls', form.Value, 'rc_htpasswd', _('htpasswd File (--rc-htpasswd)'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_realm', _('Auth Realm (--rc-realm)'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_salt', _('Password Hash Salt (--rc-salt)'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_user_from_header', _('Username From HTTP Header (--rc-user-from-header)'));
		o.depends('rc_no_auth', '0');
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_allow_origin', _('CORS Allow Origin (--rc-allow-origin)'));
		o.default = '*';
		o.placeholder = '*';
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_cert', _('TLS Certificate PEM (--rc-cert)'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_key', _('TLS Private Key PEM (--rc-key)'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.Value, 'rc_client_ca', _('TLS Client CA (--rc-client-ca)'));
		o.rmempty = true;

		o = s.taboption('auth_tls', form.ListValue, 'rc_min_tls_version', _('Minimum TLS Version (--rc-min-tls-version)'));
		o.value('', _('Default'));
		o.value('tls1.0', 'TLS 1.0');
		o.value('tls1.1', 'TLS 1.1');
		o.value('tls1.2', 'TLS 1.2');
		o.value('tls1.3', 'TLS 1.3');
		o.rmempty = true;

		// --- Tab 3: Serve, Metrics & Timeouts ---
		o = s.taboption('serve', form.Flag, 'rc_serve', _('Serve Remote Objects (--rc-serve)'));
		o.rmempty = true;

		o = s.taboption('serve', form.Flag, 'rc_serve_no_modtime', _('Skip Reading ModTime (--rc-serve-no-modtime)'));
		o.depends('rc_serve', '1');
		o.rmempty = true;

		o = s.taboption('serve', form.Flag, 'rc_enable_metrics', _('Enable Prometheus Metrics (--rc-enable-metrics)'));
		o.rmempty = true;

		o = s.taboption('serve', form.Value, 'rc_server_read_timeout', _('Server Read Timeout (--rc-server-read-timeout)'));
		o.placeholder = '1h0m0s';
		o.rmempty = true;

		o = s.taboption('serve', form.Value, 'rc_server_write_timeout', _('Server Write Timeout (--rc-server-write-timeout)'));
		o.placeholder = '1h0m0s';
		o.rmempty = true;

		o = s.taboption('serve', form.Value, 'rc_job_expire_duration', _('Async Job Expire Duration (--rc-job-expire-duration)'));
		o.placeholder = '1m0s';
		o.rmempty = true;

		o = s.taboption('serve', form.Value, 'rc_job_expire_interval', _('Async Job Expire Interval (--rc-job-expire-interval)'));
		o.placeholder = '10s';
		o.rmempty = true;

		o = s.taboption('serve', form.Value, 'rc_max_header_bytes', _('Max Request Header Bytes (--rc-max-header-bytes)'));
		o.datatype = 'uinteger';
		o.placeholder = '4096';
		o.rmempty = true;

		o = s.taboption('serve', form.DynamicList, 'rc_response_header', _('Custom Response Headers (--rc-response-header)'));
		o.placeholder = 'X-Custom-Header: value';
		o.rmempty = true;

		// --- Tab 4: Transfer, Proxy & Logs ---
		o = s.taboption('transfer', form.Value, 'log_file', _('Log File (--log-file)'));
		o.default = '/var/log/rclone.log';
		o.placeholder = '/var/log/rclone.log';

		o = s.taboption('transfer', form.ListValue, 'log_level', _('Log Level (--log-level)'));
		o.value('DEBUG', 'DEBUG');
		o.value('INFO', 'INFO');
		o.value('NOTICE', 'NOTICE');
		o.value('ERROR', 'ERROR');
		o.default = 'INFO';

		o = s.taboption('transfer', form.Value, 'bwlimit', _('Bandwidth Limit (--bwlimit)'));
		o.placeholder = '10M';
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'transfers', _('Parallel Transfers (--transfers)'));
		o.datatype = 'uinteger';
		o.placeholder = '4';
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'checkers', _('Parallel Checkers (--checkers)'));
		o.datatype = 'uinteger';
		o.placeholder = '8';
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'buffer_size', _('In-Memory Buffer Size (--buffer-size)'));
		o.placeholder = '16M';
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'cache_dir', _('Cache Directory (--cache-dir)'));
		o.placeholder = '/tmp/rclone-cache';
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'temp_dir', _('Temp Directory (--temp-dir)'));
		o.placeholder = '/tmp';
		o.rmempty = true;

		o = s.taboption('transfer', form.Flag, 'proxy_enabled', _('Enable Outbound Proxy'));
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'proxy_addr', _('Proxy Address (HTTP/SOCKS5)'));
		o.placeholder = 'socks5://127.0.0.1:1080';
		o.depends('proxy_enabled', '1');
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'no_proxy', _('No Proxy List (NO_PROXY)'));
		o.placeholder = 'localhost,127.0.0.1,192.168.0.0/16';
		o.depends('proxy_enabled', '1');
		o.rmempty = true;

		o = s.taboption('transfer', form.Value, 'user', _('Run As User'));
		o.default = 'root';

		o = s.taboption('transfer', form.Value, 'group', _('Run As Group'));
		o.default = 'root';

		o = s.taboption('transfer', form.Value, 'nice', _('Process Nice Priority (-20 ~ 19)'));
		o.datatype = 'range(-20,19)';
		o.default = '0';

		o = s.taboption('transfer', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, passed directly to "rclone rcd".'));
		o.placeholder = '--vfs-cache-mode=writes';
		o.rmempty = true;

		return m.render();
	}
});
