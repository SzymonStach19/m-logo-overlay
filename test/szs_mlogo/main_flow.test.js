'use strict';
/* main.js end to end: the real cluster-render client against the fake service. A default install never connects;
 * turned on, the logo builds (one layer, made hidden, confirmed, written) and shows with u_alive 1 after the 1 s hold;
 * Height and Size move it live (u_box, no new layer); another app's layer on the panel makes it give way at once, and it
 * comes back once that app is gone; BMW taking the panel drops it; When to show follows the drive mode; turning it
 * off closes the connection. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { createFake } = require('./fake_cluster_render');
const { ClusterRender } = require('../../apps/szs_mlogo/cluster_render_client');

const KIT = path.join(__dirname, '..', '..', 'kit', 'runtime');
const APP = path.join(__dirname, '..', '..', 'apps', 'szs_mlogo');
const MAIN = path.join(APP, 'main.js');
const SPEC = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
const cfg = require(path.join(APP, 'config.js'));
const { Recorder } = require(path.join(KIT, 'record.js'));
const themes = require(path.join(KIT, 'themes.js'));
const FES = 'de.bmw.infotainment.drivingexcitement.FES';
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
async function until(fn, ms, what) {
    const end = Date.now() + (ms || 4000);
    while (Date.now() < end) { if (fn()) return; await wait(5); }
    throw new Error('timed out waiting for ' + what);
}
process.setMaxListeners(100);

let seq = 0;
async function start(saved, opts) {
    const o = opts || {};
    let lastCv = null, tabFn = null;
    const sock = path.join(os.tmpdir(), 'ml-main-' + process.pid + '-' + (++seq) + '.sock');
    const msgs = [], lines = [], subs = {}, values = {}, listeners = [];
    SPEC.settings.forEach((s) => { values[s.key] = s.default; });
    Object.assign(values, saved);
    const settings = { get: (k) => values[k], set: (k, v) => { values[k] = v; listeners.forEach((fn) => fn(k, v)); }, onChange: (fn) => listeners.push(fn), schema: SPEC.settings, cycle: () => {} };
    const fake = createFake(sock, (m) => msgs.push(m), null, { lingerMs: 300 });
    const log = { info: (m) => lines.push(m), warn: (m) => lines.push('WARN ' + m), error: (m) => lines.push('ERR ' + m) };
    const signals = { watch: (iface, inst, h) => { (subs[iface] = subs[iface] || []).push(h); return Promise.resolve({ iface, available: true, error: null }); } };
    const ctx = {
        settings, log, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ml-data-')), spec: SPEC, signals,
        ui: { isVisible: () => true, onVisible: () => {}, onClick: () => {}, image: (n, cv) => { lastCv = cv; return Promise.resolve(); }, open: () => Promise.resolve() },
        loop: () => {}, theme: () => themes.theme('m_tricolour'), onTab: (fn) => { tabFn = fn; },
        canvas: (w, h) => {
            const r = new Recorder(w, h, { textScale: 1 }).reset();
            if (!o.own) return r;
            r.own = true; r.chrome = { tabs: null }; r.drawn = [];
            const text = r.text.bind(r);
            r.text = function (str) { r.drawn.push(String(str)); return text.apply(null, arguments); };
            return r;
        },
    };
    const realResolve = Module._resolveFilename;
    Module._resolveFilename = function (req, parent) {
        if (/^\.\/kit\//.test(req) && parent && parent.filename && path.dirname(parent.filename) === APP) return realResolve.call(this, path.join(KIT, req.slice(6)), parent);
        return realResolve.apply(this, arguments);
    };
    let app = null;
    const id = path.join(KIT, 'mgu.js');
    try {
        process.env.MLOGO_CR_SOCKET = sock;
        require.cache[id] = { id, filename: id, loaded: true, exports: { run: (a) => { app = a; } } };
        delete require.cache[MAIN];
        require(MAIN);
        await app.start(ctx);
    } finally {
        Module._resolveFilename = realResolve;
        delete require.cache[id];
        delete process.env.MLOGO_CR_SOCKET;
    }
    const appOf = (conn) => { const h = msgs.filter((m) => m.conn === conn && m.op === 'hello')[0]; return h ? h.app : ''; };
    const live = () => msgs.filter((m) => m.op === 'layer' && appOf(m.conn) === 'szs_mlogo' && !msgs.some((d) => d.op === 'drop' && d.ref === m.ref && d.conn === m.conn));
    const shown = () => live().some((l) => msgs.some((x) => x.conn === l.conn && x.ref === l.ref && x.op === 'uniform' && x.name === 'u_alive' && String(x.v) === '1'));
    return {
        settings, lines, msgs, fake, sock, live, shown, appOf, dataDir: ctx.dataDir,
        mode: (raw) => (subs[FES] || []).forEach((h) => h.statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: raw })),
        boxes: () => msgs.filter((m) => m.op === 'uniform' && m.name === 'u_box').map((m) => String(m.v).split(' ').map(Number)),
        page: async (i) => { tabFn(i); await wait(30); },
        screen: () => (lastCv && lastCv.drawn ? lastCv.drawn.join('\n') : ''),
        targets: () => (lastCv && lastCv.targets ? lastCv.targets.map((t) => t.key) : []),
        press: async (key) => { const t = lastCv && lastCv.targets.filter((x) => x.key === key)[0]; if (!t) throw new Error('no control ' + key + ' in ' + (lastCv ? lastCv.targets.map((x) => x.key).join(' ') : '-')); t.run(); await wait(30); },
        done: () => new Promise((res) => { settings.set('logoOn', false); setTimeout(() => fake.close(res), 30); }),
    };
}

module.exports = [
    ['a default install never connects', async () => {
        const r = await start({});
        await wait(400);
        assert.strictEqual(r.msgs.filter((m) => m.op === 'hello').length, 0);
        await r.done();
    }],
    ['turned on: one strip layer, the logo asset, shown with u_alive 1 after the hold', async () => {
        const r = await start({ logoOn: true });
        const t0 = Date.now();
        await until(r.shown, 5000, 'the logo');
        assert.ok(Date.now() - t0 >= cfg.safety.showHoldMs - 50, 'the hold');
        const l = r.live();
        assert.strictEqual(l.length, 1);
        assert.deepStrictEqual([l[0].x, l[0].y, l[0].w, l[0].h, l[0].z], [cfg.strip.x, cfg.strip.y, cfg.strip.w, cfg.strip.h, 90]);
        assert.ok(!l[0].exclusive, 'never exclusive');
        const a = r.msgs.filter((m) => m.op === 'asset');
        assert.deepStrictEqual(a.map((x) => [x.format, x.sampling]), [['rgba8', 'bilinear'], ['r8', 'bilinear'], ['r8', 'bilinear']]);
        await r.done();
    }],
    ['the Home page: every control is a focus target the controller can reach, no draw error', async () => {
        const r = await start({}, { own: true });
        await wait(60);
        const keys = r.targets();
        ['home:logoOn', 'home:logoLift:-', 'home:logoLift:+', 'home:logoShift:-', 'home:logoShift:+', 'home:logoSize:-', 'home:logoSize:+']
            .forEach((k) => assert.ok(keys.indexOf(k) >= 0, k + ' missing from ' + keys.join(' ')));
        for (let i = 1; i < 4; i++) { await r.page(i); assert.ok(r.screen().length > 0, 'page ' + i + ' drawn'); }
        await r.page(1);
        assert.ok(r.targets().indexOf('look:shadow:strong') >= 0, r.targets().join(' '));
        assert.ok(!r.lines.some((x) => /^ERR/.test(x)), r.lines.filter((x) => /^ERR/.test(x)).join('\n'));
        await r.done();
    }],
    ['Height and Left / right: 10 px a press, live (a new u_box, no new layer), kept in place.json', async () => {
        const r = await start({ logoOn: true }, { own: true });
        await until(r.shown, 5000, 'the logo');
        const layers = r.msgs.filter((m) => m.op === 'layer').length, b0 = r.boxes().slice(-1)[0];
        await r.press('home:logoLift:+');
        await until(() => { const b = r.boxes().slice(-1)[0]; return b && Math.abs(b0[1] - b[1] - 10) < 0.01; }, 2000, 'the logo 10 px up');
        await r.press('home:logoShift:-');
        await until(() => { const b = r.boxes().slice(-1)[0]; return b && Math.abs(b0[0] - b[0] - 10) < 0.01; }, 2000, 'the logo 10 px left');
        await r.press('home:logoSize:+');
        await until(() => { const b = r.boxes().slice(-1)[0]; return b && b[3] > b0[3]; }, 2000, 'the logo bigger');
        assert.strictEqual(r.msgs.filter((m) => m.op === 'layer').length, layers, 'no rebuild');
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(r.dataDir, 'place.json'), 'utf8')), { logoLift: 170, logoShift: -10 });
        await r.done();
    }],
    ['place.json comes back at the next start; an old saved Height carries over', async () => {
        const r = await start({ logoOn: true, logoLift: 300 }, { own: true });
        await until(r.shown, 5000, 'the logo');
        const b = r.boxes().slice(-1)[0];
        assert.ok(Math.abs(b[1] + b[3] / 2 - (720 - 300)) < 0.01, 'the old Height');
        await r.done();
    }],
    ['another app on the panel: the logo gives way, and comes back after it is gone', async () => {
        const r = await start({ logoOn: true });
        await until(r.shown, 5000, 'the logo');
        const other = new ClusterRender('szs_horology', r.sock);
        await new Promise((res) => { other.on('ready', res); other.connect(); });
        const ref = other.effect({ target: 'panel', klass: 'content', z: 90, x: 0, y: 0, w: 1920, h: 720, fs: 'precision mediump float; void main(){gl_FragColor=vec4(0.0);}' });
        assert.ok(ref);
        await until(() => r.live().length === 0, 5000, 'the logo dropped');
        assert.ok(r.lines.some((x) => /gave way to szs_horology on panel/.test(x)), r.lines.join('\n'));
        other.drop(ref); other.close();
        await until(r.shown, 15000, 'the logo back');
        await r.done();
    }],
    ['BMW takes the panel: dropped', async () => {
        const r = await start({ logoOn: true });
        await until(r.shown, 5000, 'the logo');
        r.fake.target('panel', 'waiting', 'stock');
        await until(() => r.live().length === 0, 3000, 'the logo dropped');
        await r.done();
    }],
    ['When to show = Sport and above: waits for Sport, drops in Comfort', async () => {
        const r = await start({ logoOn: true, whenToShow: 'sport' });
        await wait(1500);
        assert.strictEqual(r.live().length, 0, 'no mode: no logo');
        r.mode(15);
        await until(r.shown, 5000, 'the logo in Sport');
        r.mode(17);
        await until(() => r.live().length === 0, 2000, 'dropped in Comfort');
        await r.done();
    }],
    ['turned off: the connection closes', async () => {
        const r = await start({ logoOn: true });
        await until(r.shown, 5000, 'the logo');
        r.settings.set('logoOn', false);
        await until(() => r.lines.some((x) => /cluster-render: closed \(logo off\)/.test(x)), 2000, 'closed');
        await new Promise((res) => setTimeout(() => r.fake.close(res), 30));
    }],
];
