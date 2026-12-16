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

function renderStatus(isRunning, version) {
	var badge = isRunning
		? E('span', { 'style': 'color:green;font-weight:bold;' }, '● ' + _('Cloudflared RUNNING'))
		: E('span', { 'style': 'color:red;font-weight:bold;' }, '● ' + _('Cloudflared NOT RUNNING'));

	var btn = E('button', {
		'class': 'btn cbi-button cbi-button-action',
		'type': 'button',
		'click': function () {
			fs.exec('/etc/init.d/cloudflared2', ['restart']).then(function () {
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
			uci.load('cloudflared2'),
			getServiceStatus(),
			getCoreVersion()
		]);
	},

	render: function (data) {
		var isRunning = data[1];
		var coreVersion = data[2];

		var m = new form.Map('cloudflared2', _('Cloudflared Tunnel'),
			_('Cloudflare Zero Trust Tunnel daemon with full CLI parameter support. Fill in Tunnel Token for remotely-managed mode, or leave Token empty for local YAML / CLI origin mode.'));

		var s = m.section(form.NamedSection, 'config', 'cloudflared2');
		s.addremove = false;
		s.tab('general', _('General Settings'));
		s.tab('edge', _('Edge & Performance'));
		s.tab('origin', _('Local Origin & Proxy'));
		s.tab('dns_extra', _('DoH Proxy & Extra CLI'));

		// --- Tab 1: General ---
		var o = s.taboption('general', form.DummyValue, '_service_status', _('Service Status'));
		o.rawhtml = true;
		o.cfgvalue = function () { return renderStatus(isRunning, coreVersion); };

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
			_('Token from Cloudflare Zero Trust dashboard. Leave empty to use local config.yml / CLI origin mode.'));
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
		o.rmempty = true;

		o = s.taboption('general', form.Value, 'log_directory', _('Log Directory (--log-directory)'));
		o.placeholder = '/var/log/cloudflared';
		o.rmempty = true;

		o = s.taboption('general', form.ListValue, 'output', _('Log Output Format (--output)'));
		o.value('default', _('Default'));
		o.value('json', 'JSON');
		o.default = 'default';

		// --- Tab 2: Edge & Performance ---
		o = s.taboption('edge', form.Value, 'edge_bind_address', _('Edge Bind Address (--edge-bind-address)'));
		o.datatype = 'ipaddr';
		o.rmempty = true;

		o = s.taboption('edge', form.ListValue, 'region', _('Edge Region (--region)'));
		o.value('', _('Default (Global)'));
		o.value('us', 'US');
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'retries', _('Connection Retries (--retries)'));
		o.datatype = 'uinteger';
		o.placeholder = '5';
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'grace_period', _('Grace Period (--grace-period)'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('edge', form.Flag, 'post_quantum', _('Post-Quantum Cryptography (--post-quantum)'),
			_('Enable experimental post-quantum secure tunnel (requires QUIC).'));
		o.rmempty = true;

		o = s.taboption('edge', form.ListValue, 'compression_quality', _('Cross-Stream Compression (--compression-quality)'));
		o.value('', _('Default (Off)'));
		o.value('0', _('0 - Off'));
		o.value('1', _('1 - Low'));
		o.value('2', _('2 - Medium'));
		o.value('3', _('3 - High'));
		o.rmempty = true;

		o = s.taboption('edge', form.Flag, 'no_prechecks', _('Skip Startup Pre-checks (--no-prechecks)'));
		o.rmempty = true;

		o = s.taboption('edge', form.Flag, 'no_autoupdate', _('Disable Built-in Auto-Update (--no-autoupdate)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('edge', form.Value, 'autoupdate_freq', _('Auto-Update Frequency (--autoupdate-freq)'));
		o.placeholder = '24h0m0s';
		o.depends('no_autoupdate', '0');
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'metrics', _('Metrics Listen Address (--metrics)'));
		o.placeholder = '127.0.0.1:2000';
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'metrics_update_freq', _('Metrics Update Frequency (--metrics-update-freq)'));
		o.placeholder = '5s';
		o.rmempty = true;

		o = s.taboption('edge', form.Flag, 'management_diagnostics', _('Management Diagnostics (--management-diagnostics)'));
		o.default = '1';
		o.rmempty = false;

		o = s.taboption('edge', form.Value, 'label', _('Connector Label (--label)'));
		o.rmempty = true;

		o = s.taboption('edge', form.DynamicList, 'tag', _('Custom Tags (--tag)'),
			_('KEY=VALUE format, can specify multiple tags.'));
		o.placeholder = 'ENV=prod';
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'pidfile', _('PID File (--pidfile)'));
		o.placeholder = '/var/run/cloudflared.pid';
		o.rmempty = true;

		o = s.taboption('edge', form.Value, 'trace_output', _('Trace Output File (--trace-output)'));
		o.rmempty = true;

		// --- Tab 3: Local Origin & Proxy (effective when Token is empty) ---
		o = s.taboption('origin', form.Value, 'config', _('Local Config File (--config)'),
			_('Used when Tunnel Token is empty.'));
		o.default = '/etc/cloudflared/config.yml';
		o.placeholder = '/etc/cloudflared/config.yml';

		o = s.taboption('origin', form.Value, 'origincert', _('Origin Certificate (--origincert)'));
		o.default = '/etc/cloudflared/cert.pem';
		o.placeholder = '/etc/cloudflared/cert.pem';

		o = s.taboption('origin', form.Value, 'credentials_file', _('Credentials File (--credentials-file)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'url', _('Origin URL (--url)'));
		o.placeholder = 'http://localhost:8080';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'unix_socket', _('Origin Unix Socket (--unix-socket)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'hostname', _('Hostname (--hostname)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'lb_pool', _('Load Balancer Pool (--lb-pool)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'name', _('Tunnel Name (--name)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'http_host_header', _('HTTP Host Header (--http-host-header)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'origin_server_name', _('Origin TLS SNI (--origin-server-name)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'origin_ca_pool', _('Origin CA Pool (--origin-ca-pool)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'no_tls_verify', _('Disable Origin TLS Verify (--no-tls-verify)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'no_chunked_encoding', _('Disable Chunked Encoding (--no-chunked-encoding)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'http2_origin', _('Enable HTTP/2 Origin (--http2-origin)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'disable_path_normalization', _('Disable Path Normalization (--disable-path-normalization)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'bastion', _('Bastion / Jump Host Mode (--bastion)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'socks5', _('SOCKS5 Mode (--socks5)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'hello_world', _('Hello World Test Server (--hello-world)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'overwrite_dns', _('Overwrite DNS Records (--overwrite-dns)'));
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_address', _('Proxy Listen Address (--proxy-address)'));
		o.placeholder = '127.0.0.1';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_port', _('Proxy Listen Port (--proxy-port)'));
		o.datatype = 'port';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_connect_timeout', _('Proxy Connect Timeout (--proxy-connect-timeout)'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_tls_timeout', _('Proxy TLS Timeout (--proxy-tls-timeout)'));
		o.placeholder = '10s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_tcp_keepalive', _('Proxy TCP Keepalive (--proxy-tcp-keepalive)'));
		o.placeholder = '30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_keepalive_connections', _('Proxy Keepalive Connections (--proxy-keepalive-connections)'));
		o.datatype = 'uinteger';
		o.placeholder = '100';
		o.rmempty = true;

		o = s.taboption('origin', form.Value, 'proxy_keepalive_timeout', _('Proxy Keepalive Timeout (--proxy-keepalive-timeout)'));
		o.placeholder = '1m30s';
		o.rmempty = true;

		o = s.taboption('origin', form.Flag, 'proxy_no_happy_eyeballs', _('Disable Happy Eyeballs (--proxy-no-happy-eyeballs)'));
		o.rmempty = true;

		// --- Tab 4: DoH Proxy & Extra CLI ---
		o = s.taboption('dns_extra', form.Flag, 'proxy_dns', _('Enable DNS-over-HTTPS Proxy (--proxy-dns)'));
		o.rmempty = true;

		o = s.taboption('dns_extra', form.Value, 'proxy_dns_address', _('DoH Listen Address (--proxy-dns-address)'));
		o.placeholder = '127.0.0.1';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('dns_extra', form.Value, 'proxy_dns_port', _('DoH Listen Port (--proxy-dns-port)'));
		o.datatype = 'port';
		o.placeholder = '5053';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('dns_extra', form.DynamicList, 'proxy_dns_upstream', _('DoH Upstream URLs (--proxy-dns-upstream)'));
		o.placeholder = 'https://1.1.1.1/dns-query';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('dns_extra', form.DynamicList, 'proxy_dns_bootstrap', _('DoH Bootstrap Servers (--proxy-dns-bootstrap)'));
		o.placeholder = 'https://1.1.1.1/dns-query';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('dns_extra', form.Value, 'proxy_dns_max_upstream_conns', _('DoH Max Upstream Conns (--proxy-dns-max-upstream-conns)'));
		o.datatype = 'uinteger';
		o.depends('proxy_dns', '1');
		o.rmempty = true;

		o = s.taboption('dns_extra', form.DynamicList, 'extra_args', _('Extra CLI Arguments'),
			_('One argument per entry, passed directly to "cloudflared tunnel" before "run".'));
		o.placeholder = '--flag=value';
		o.rmempty = true;

		return m.render();
	}
});
