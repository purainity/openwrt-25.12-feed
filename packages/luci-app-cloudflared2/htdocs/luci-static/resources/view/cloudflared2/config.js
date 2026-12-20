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
	return L.resolveDefault(callServiceList('cloudflared2'), {}).then(function (res) {
		try {
			var inst = res.cloudflared2 && res.cloudflared2.instances;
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

function renderStatusContent(isRunning, version) {
	var badge = isRunning
		? E('span', { 'style': 'color:var(--success-color-high, #2ea043);font-weight:600;' }, '● ' + _('Running'))
		: E('span', { 'style': 'color:var(--error-color-high, #cf222e);font-weight:600;' }, '● ' + _('Not Running'));

	var left = E('div', { 'style': 'display:flex;align-items:center;gap:14px;flex-wrap:wrap;' }, [
		badge,
		E('span', { 'style': 'opacity:0.85;' }, _('Core Version') + ': ' + version)
	]);

	var right = E('div', { 'style': 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
		E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button',
			'click': function () {
				fs.exec('/etc/init.d/cloudflared2', ['restart']).then(function () {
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
			uci.load('cloudflared2'),
			getServiceStatus(),
			getCoreVersion()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var coreVersion = data[2];

		var m = new form.Map('cloudflared2', _('Cloudflared'),
			_('Cloudflare Zero Trust Tunnel daemon with full CLI parameter support.'));

		var stSect = m.section(form.TypedSection);
		stSect.anonymous = true;
		stSect.cfgsections = function () { return ['_status']; };
		stSect.render = function () {
			var box = E('div', { 'class': 'cbi-section', 'id': 'cloudflared2-status-box' }, [
				renderStatusContent(isRunning, coreVersion)
			]);
			poll.add(function () {
				return getServiceStatus().then(function (running) {
					box.innerHTML = '';
					box.appendChild(renderStatusContent(running, coreVersion));
				});
			}, 5);
			return box;
		};

		var s = m.section(form.NamedSection, 'config', 'cloudflared2');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('origin', _('Local Origin & Proxy'));
		s.tab('advanced', _('Advanced Settings'));
		s.tab('runtime', _('Runtime & Performance'));

		// --- Tab 1: General Settings ---
		var o = s.taboption('general', form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'token', _('Tunnel Token'),
			_('Token from Cloudflare Zero Trust dashboard; leave empty to use local YAML / CLI mode.'));
		o.password = true;
		o.rmempty = true;

		o = s.taboption('general', form.ListValue, 'protocol', _('Transport Protocol'),
			_('CLI: --protocol'));
		o.value('auto', _('Auto'));
		o.value('quic', 'QUIC');
		o.value('http2', 'HTTP/2');
		o.default = 'auto';

		o = s.taboption('general', form.ListValue, 'edge_ip_version', _('Edge IP Version'),
			_('CLI: --edge-ip-version'));
		o.value('auto', _('Auto'));
		o.value('4', 'IPv4');
		o.value('6', 'IPv6');
		o.default = 'auto';

		o = s.taboption('general', widgets.NetworkSelect, 'interfaces', _('Trigger Interfaces'),
			_('Restart service automatically when selected interfaces come up.'));
		o.multiple = true;
		o.nocreate = true;
		o.default = 'wan';

		o = s.taboption('general', form.Value, 'config', _('Config File Path'),
			_('CLI: --config. Effective when Tunnel Token is empty.'));
		o.default = '/etc/cloudflared/config.yml';
		o.placeholder = '/etc/cloudflared/config.yml';

		o = s.taboption('general', form.Value, 'logfile', _('Log File Path'),
			_('CLI: --logfile'));
		o.default = '/var/log/cloudflared.log';
		o.placeholder = '/var/log/cloudflared.log';
		o.rmempty = true;

		o = s.taboption('general', form.ListValue, 'loglevel', _('Log Level'),
			_('CLI: --loglevel'));
		o.value('debug', 'debug');
		o.value('info', 'info');
		o.value('warn', 'warn');
		o.value('error', 'error');
		o.value('fatal', 'fatal');
		o.default = 'info';

		o = s.taboption('general', form.Value, 'log_directory', _('Log Directory'),
			_('CLI: --log-directory'));
		o.placeholder = '/var/log/cloudflared';
		o.rmempty = true;

		o = s.taboption('general', form.ListValue, 'output', _('Log Output Format'),
			_('CLI: --output'));
		o.value('default', _('Default'));
		o.value('json', 'JSON');
		o.default = 'default';

		// --- Tab 2: Local Origin & Proxy ---
		o = s.taboption('origin', form.Value, 'origincert', _('Origin Certificate Path'),
			_('CLI: --origincert'));
		o.default = '/etc/cloudflared/cert.pem';
		o.placeholder = '/etc/cloudflared/cert.pem';

		o = s.taboption('origin', form.Value, 'credentials_file', _('Credentials File Path'),
			_('CLI: --credentials-file'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'url', _('Origin URL'),
			_('CLI: --url'));
		o.placeholder = 'http://localhost:8080';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'unix_socket', _('Origin Unix Socket'),
			_('CLI: --unix-socket'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'hostname', _('Hostname'),
			_('CLI: --hostname'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'lb_pool', _('Load Balancer Pool'),
			_('CLI: --lb-pool'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'name', _('Tunnel Name'),
			_('CLI: --name'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'http_host_header', _('HTTP Host Header'),
			_('CLI: --http-host-header'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'origin_server_name', _('Origin TLS SNI'),
			_('CLI: --origin-server-name'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'origin_ca_pool', _('Origin CA Pool'),
			_('CLI: --origin-ca-pool'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'no_tls_verify', _('Disable Origin TLS Verify'),
			_('CLI: --no-tls-verify'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'no_chunked_encoding', _('Disable Chunked Encoding'),
			_('CLI: --no-chunked-encoding'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'http2_origin', _('Enable HTTP/2 Origin'),
			_('CLI: --http2-origin'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'disable_path_normalization', _('Disable Path Normalization'),
			_('CLI: --disable-path-normalization'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'bastion', _('Bastion Mode'),
			_('CLI: --bastion'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'socks5', _('SOCKS5 Mode'),
			_('CLI: --socks5'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'hello_world', _('Hello World Test Server'),
			_('CLI: --hello-world'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'overwrite_dns', _('Overwrite DNS Records'),
			_('CLI: --overwrite-dns'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_address', _('Proxy Listen Address'),
			_('CLI: --proxy-address'));
		o.placeholder = '127.0.0.1';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_port', _('Proxy Listen Port'),
			_('CLI: --proxy-port'));
		o.datatype = 'port';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_connect_timeout', _('Proxy Connect Timeout'),
			_('CLI: --proxy-connect-timeout'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_tls_timeout', _('Proxy TLS Timeout'),
			_('CLI: --proxy-tls-timeout'));
		o.placeholder = '10s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_tcp_keepalive', _('Proxy TCP Keepalive'),
			_('CLI: --proxy-tcp-keepalive'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_keepalive_connections', _('Proxy Keepalive Connections'),
			_('CLI: --proxy-keepalive-connections'));
		o.datatype = 'uinteger';
		o.placeholder = '100';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_keepalive_timeout', _('Proxy Keepalive Timeout'),
			_('CLI: --proxy-keepalive-timeout'));
		o.placeholder = '1m30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'proxy_no_happy_eyeballs', _('Disable Happy Eyeballs'),
			_('CLI: --proxy-no-happy-eyeballs'));
		o.rmempty = true;

		// --- Tab 3: Advanced Settings (Edge, Metrics & DoH Proxy) ---
		o = s.taboption('advanced', form.Value, 'edge_bind_address', _('Edge Bind Address'),
			_('CLI: --edge-bind-address'));
		o.datatype = 'ipaddr';
		o.rmempty = true;

		o = s.taboption('advanced', form.ListValue, 'region', _('Edge Region'),
			_('CLI: --region'));
		o.value('', _('Default (Global)'));
		o.value('us', 'US');
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'retries', _('Connection Retries'),
			_('CLI: --retries'));
		o.datatype = 'uinteger';
		o.placeholder = '5';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'grace_period', _('Grace Period'),
			_('CLI: --grace-period'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'post_quantum', _('Post-Quantum Cryptography'),
			_('CLI: --post-quantum. Requires QUIC.'));
		o.rmempty = true;

		o = s.taboption('advanced', form.ListValue, 'compression_quality', _('Cross-Stream Compression'),
			_('CLI: --compression-quality'));
		o.value('', _('Default (Off)'));
		o.value('0', _('0 - Off'));
		o.value('1', _('1 - Low'));
		o.value('2', _('2 - Medium'));
		o.value('3', _('3 - High'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'no_prechecks', _('Skip Startup Pre-checks'),
			_('CLI: --no-prechecks'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'no_autoupdate', _('Disable Built-in Auto-Update'),
			_('CLI: --no-autoupdate'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Value, 'autoupdate_freq', _('Auto-Update Frequency'),
			_('CLI: --autoupdate-freq'));
		o.placeholder = '24h0m0s';
		o.depends('no_autoupdate', '0');
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'metrics', _('Metrics Listen Address'),
			_('CLI: --metrics'));
		o.placeholder = '127.0.0.1:2000';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'metrics_update_freq', _('Metrics Update Frequency'),
			_('CLI: --metrics-update-freq'));
		o.placeholder = '5s';
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'management_diagnostics', _('Management Diagnostics'),
			_('CLI: --management-diagnostics'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('advanced', form.Value, 'label', _('Connector Label'),
			_('CLI: --label'));
		o.rmempty = true;

		o = s.taboption('advanced', form.DynamicList, 'tag', _('Custom Tags'),
			_('CLI: --tag. KEY=VALUE format.'));
		o.placeholder = 'ENV=prod';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'pidfile', _('PID File Path'),
			_('CLI: --pidfile'));
		o.placeholder = '/var/run/cloudflared.pid';
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'trace_output', _('Trace Output File'),
			_('CLI: --trace-output'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Flag, 'proxy_dns', _('Enable DNS-over-HTTPS Proxy'),
			_('CLI: --proxy-dns'));
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'proxy_dns_address', _('DoH Listen Address'),
			_('CLI: --proxy-dns-address'));
		o.placeholder = '127.0.0.1';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'proxy_dns_port', _('DoH Listen Port'),
			_('CLI: --proxy-dns-port'));
		o.datatype = 'port';
		o.placeholder = '5053';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.DynamicList, 'proxy_dns_upstream', _('DoH Upstream URLs'),
			_('CLI: --proxy-dns-upstream'));
		o.placeholder = 'https://1.1.1.1/dns-query';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.DynamicList, 'proxy_dns_bootstrap', _('DoH Bootstrap Servers'),
			_('CLI: --proxy-dns-bootstrap'));
		o.placeholder = 'https://1.1.1.1/dns-query';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('advanced', form.Value, 'proxy_dns_max_upstream_conns', _('DoH Max Upstream Connections'),
			_('CLI: --proxy-dns-max-upstream-conns'));
		o.datatype = 'uinteger';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		// --- Tab 4: Runtime & Performance (Identical across all 4 apps) ---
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
