'use strict';
/* native/szs-logo-slot/package: its scripts and its drop-in, run by a real shell in a folder that stands for the car. A
 * stand-in systemctl starts cluster-render.service as systemd would, from the drop-in's own ExecStart; the two programs are
 * stand-ins that say which one they are and with what arguments they were started. */
const assert = require('assert');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PKG = path.join(__dirname, '..', '..', 'native', 'szs-logo-slot', 'package');
const spec = JSON.parse(fs.readFileSync(path.join(PKG, 'component.json'), 'utf8'));
const repo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'mgu-repo.json'), 'utf8'));
const read = (f) => fs.readFileSync(path.join(PKG, f), 'utf8');
const mkdirs = (d) => { if (!fs.existsSync(d)) { mkdirs(path.dirname(d)); fs.mkdirSync(d); } };

/** A car with cluster-render `version` installed, its service running, and this part's files in place. */
function car(version) {
    const R = fs.mkdtempSync(path.join(os.tmpdir(), 'szs-place-')), p = (f) => path.join(R, f);
    const put = (f, text, mode) => { mkdirs(path.dirname(p(f))); fs.writeFileSync(p(f), text); fs.chmodSync(p(f), mode || 0o644); };
    // the car's paths are this folder's
    const here = (text) => text.replace(/\/var\/opt\//g, R + '/var/opt/').replace(/\/dev\/shm\//g, R + '/dev/shm/').replace(/\/run\/szs/g, R + '/run/szs').replace(/\/proc\//g, R + '/proc/');
    const own = 'var/opt/cluster-render/current/', mine = 'var/opt/szs-logo-slot/versions/0.1.0/';
    const program = (which) => '#!/bin/sh\ncase "$*" in *status) echo "upload: cap"; ' + (which === 'ours' ? 'echo "target badge: slot 0x105"; ' : '') + 'exit 0;; esac\n' +
        'echo "' + which + ' $*" >> ' + p('ran') + '\necho ' + which + ' > ' + p('running') + '\n';
    const manifest = JSON.stringify({ id: 'cluster-render', kind: 'tool', version, requires: { 'mgu-deploy': '0.4.0' } });
    put(own + 'component.json', manifest);
    put(own + 'cluster-render', program('installed'), 0o755);
    ['cluster-render', 'cluster-render-idrive7'].forEach((f) => put(mine + f, program('ours'), 0o755));
    ['start-cluster-render', 'activate', 'deactivate', 'check.sh'].forEach((f) => put(mine + f, here(read(f)), 0o755));
    fs.symlinkSync('versions/0.1.0', p('var/opt/szs-logo-slot/current'));
    put('dropin.conf', here(read('50-szs-logo-slot.conf')));
    put('ran', ''); put('state', 'active'); put('dev/shm/x', ''); put('run/x', ''); put('proc/uptime', '1000.25 900.00\n'); mkdirs(p('proc/77'));
    put('bin/systemctl', '#!/bin/sh\necho "$*" >> ' + p('asked') + '\ncase $1 in\nis-active) cat ' + p('state') + ' ;;\nshow) echo MainPID=77 ;;\ntry-restart) [ "$(cat ' + p('state') + ')" = active ] && sh ' + p('start') + ' ;;\nesac\nexit 0\n', 0o755);
    // systemd: the last ExecStart, its $$ a $
    const exec = fs.readFileSync(p('dropin.conf'), 'utf8').split('\n').filter((l) => /^ExecStart=./.test(l));
    assert.strictEqual(exec.length, 1);
    put('start', exec[0].slice('ExecStart='.length).replace(/\$\$/g, '$') + '\n');
    const sh = (file, cwd) => cp.spawnSync('/bin/sh', [file], { cwd: cwd || R, encoding: 'utf8', env: { PATH: p('bin') + ':' + process.env.PATH } });
    const exe = () => {
        const which = fs.existsSync(p('running')) ? fs.readFileSync(p('running'), 'utf8').trim() : 'installed', link = p('proc/77/exe');
        const to = which === 'ours' ? p(mine + 'cluster-render-idrive7') : p(own + 'cluster-render');
        if (fs.existsSync(link)) fs.renameSync(link, link + '.was');
        fs.symlinkSync(to, link);
    };
    return {
        p, put, uptime: (s) => put('proc/uptime', s + '.07 1.00\n'),
        /** systemd starts the service: which program ran, and its arguments. */
        start() { const r = sh(p('start')); assert.strictEqual(r.status, 0, r.stderr); const l = fs.readFileSync(p('ran'), 'utf8').trim().split('\n'); return l[l.length - 1]; },
        run(f) { exe(); const r = sh(p(mine + f), p(mine)); return { status: r.status, out: (r.stdout + r.stderr).trim() }; },
        ran: () => fs.readFileSync(p('ran'), 'utf8').trim().split('\n').filter(Boolean),
        asked: () => (fs.existsSync(p('asked')) ? fs.readFileSync(p('asked'), 'utf8') : ''),
        conf: p(own + 'cluster-render.conf'),
    };
}

module.exports = [
    ['installed: the running renderer becomes ours, with the place for the logo; the check names it', () => {
        const c = car('0.10.0');
        assert.strictEqual(c.run('activate').status, 0);
        assert.deepStrictEqual(c.ran(), ['ours -s guide_badge=1 -c ' + c.conf]);
        const r = c.run('check.sh');
        assert.strictEqual(r.status, 0, r.out);
        assert.ok(/the M logo has its place/.test(r.out), r.out);
        assert.ok(c.start().indexOf('ours') === 0, 'and at the next start of the car');
    }],
    ['ours does not come up with the place: the check fails, so the Store takes it off again', () => {
        const c = car('0.10.0'), f = 'var/opt/szs-logo-slot/versions/0.1.0/check.sh';
        c.run('activate');
        c.put('var/opt/szs-logo-slot/versions/0.1.0/cluster-render', '#!/bin/sh\necho "upload: cap"\n', 0o755);
        c.put(f, fs.readFileSync(c.p(f), 'utf8').replace('sleep 1', ':'), 0o644);      // the same tries, sooner
        const r = c.run('check.sh');
        assert.strictEqual(r.status, 1, r.out);
        assert.ok(/did not come up/.test(r.out), r.out);
    }],
    ['a renderer that is not running is left so: ours starts when it does', () => {
        const c = car('0.10.0');
        c.put('state', 'inactive');
        assert.strictEqual(c.run('activate').status, 0);
        assert.deepStrictEqual(c.ran(), []);
        assert.strictEqual(c.run('check.sh').status, 0);
        assert.ok(c.start().indexOf('ours') === 0);
    }],
    ['removed: the installed renderer takes over first, and starts without our folder too', () => {
        const c = car('0.10.0');
        c.run('activate');
        assert.strictEqual(c.run('deactivate').status, 0);
        assert.deepStrictEqual(c.ran().slice(-1), ['installed -c ' + c.conf]);
        assert.strictEqual(c.start(), 'installed -c ' + c.conf);
        fs.renameSync(c.p('var/opt/szs-logo-slot'), c.p('var/opt/gone'));
        assert.strictEqual(c.start(), 'installed -c ' + c.conf, 'a drop-in left behind does no harm');
        fs.renameSync(c.p('var/opt/gone'), c.p('var/opt/szs-logo-slot'));
        c.run('activate');
        assert.ok(c.ran().slice(-1)[0].indexOf('ours') === 0, 'installed again: ours again');
    }],
    ['another version of cluster-render installed: that one runs, and the check says so without failing the app\'s install', () => {
        ['0.9.14', '0.10.1', '1.0.0', '0.10.0-rc1'].forEach((v) => {
            const c = car(v);
            assert.strictEqual(c.start(), 'installed -c ' + c.conf, v);
            const r = c.run('check.sh');
            assert.strictEqual(r.status, 0, r.out);
            assert.ok(r.out.indexOf('made for cluster-render 0.10.0, and this car has ' + v) > 0, r.out);
        });
    }],
    ['the installed manifest as the Store writes it, on one line or many', () => {
        const c = car('0.10.0'), f = 'var/opt/cluster-render/current/component.json';
        c.put(f, JSON.stringify(JSON.parse(fs.readFileSync(c.p(f), 'utf8')), null, 2) + '\n');
        assert.ok(c.start().indexOf('ours') === 0);
        c.put(f, 'nonsense');
        assert.ok(c.start().indexOf('installed') === 0);
    }],
    ['ours does not stay up: after three starts within a minute the installed one, for the rest of the drive', () => {
        const c = car('0.10.0');
        c.run('activate');
        [1005, 1010].forEach((t) => { c.uptime(t); assert.ok(c.start().indexOf('ours') === 0, String(t)); });
        c.uptime(1015);
        assert.ok(c.start().indexOf('installed') === 0, 'the fourth start');
        c.uptime(9000);
        assert.ok(c.start().indexOf('installed') === 0, 'hours later in the same drive');
        assert.strictEqual(c.run('activate').status, 0);
        assert.ok(c.ran().slice(-1)[0].indexOf('ours') === 0, 'installed again: ours gets another try');
    }],
    ['a start now and then is no failure', () => {
        const c = car('0.10.0');
        c.run('activate');
        for (let t = 1100; t < 1100 + 20 * 40; t += 40) { c.uptime(t); assert.ok(c.start().indexOf('ours') === 0, 'at ' + t); }
    }],
    ['the manifest: every file there with its mode, nothing else in the folder, the repository lists it as an extra', () => {
        const listed = spec.files.map((f) => f.path).concat(spec.dropins.map((d) => d.name), 'component.json').sort();
        const there = fs.readdirSync(PKG).filter((f) => f !== '.DS_Store').sort();
        // the two programs are built apart (source/): everything but them is always there
        assert.deepStrictEqual(there.filter((f) => listed.indexOf(f) < 0), []);
        listed.filter((f) => !/^cluster-render/.test(f)).forEach((f) => assert.ok(there.indexOf(f) >= 0, f));
        spec.files.filter((f) => there.indexOf(f.path) >= 0).forEach((f) => {
            assert.strictEqual(!!(fs.statSync(path.join(PKG, f.path)).mode & 0o111), f.mode === '0755', f.path);
        });
        // the rules the Store has for a tool (mgu-store: docs/PUBLISHING.md, deploy/README.md "component.json")
        assert.ok(/^[a-z0-9][a-z0-9-]*$/.test(spec.id) && spec.kind === 'tool' && /^\d+\.\d+\.\d+$/.test(spec.version) && !spec.build);
        spec.dropins.forEach((d) => assert.ok(/^[A-Za-z0-9_.@-]{1,100}\.service$/.test(d.unit) && /^[A-Za-z0-9_.@-]{1,100}\.conf$/.test(d.name)));
        ['activate', 'deactivate'].forEach((k) => assert.ok(spec.files.some((f) => f.path === spec[k][0] && f.mode === '0755'), k + ' is one of its programs'));
        assert.ok(spec.files.some((f) => f.path === spec.check[0]), 'check is one of its files');
        const t = repo.tools.filter((x) => x.id === spec.id)[0];
        assert.ok(t && t.path === 'native/szs-logo-slot/package' && t.optional === true && t.uninstallable === true);
        assert.deepStrictEqual(t.mguHmi, ['ID7']);
        assert.strictEqual(repo.apps.requires[spec.id], spec.version, 'the app brings this version along');
        // the package keeps the app's old name until its next version: a change there would have every car install it again
        assert.strictEqual(t.description, spec.description.replace('M Logo Overlay', 'M Logo'));
    }],
];
