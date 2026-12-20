'use strict';
/* main.js end to end: the real cluster-render client against the fake service. A default install never connects; turned
 * on, the logo is one small picture: in the place of BMW's turn arrow where the service offers it, whoever draws on the
 * map; with an older service over Waze's map while that is there, else over the whole cluster (or nowhere, with BMW's
 * widget kept). Height and Left / right move it, Size makes it again. A BMW warning in its place is no error. It gives way
 * to another cluster, not to a small indicator. When to show, the kill file, repeated errors and the switch take it off. */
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
/** The same rules, sooner: only while a test of this file runs (the other files check the real times). */
const TIMES = [[cfg.safety, 'showHoldMs', 250], [cfg.yield, 'yieldMs', 700], [cfg.spots.map, 'backMs', 700], [cfg.renderer, 'statusMs', 150]];
const sooner = (fn) => async () => {
    const real = TIMES.map((t) => t[0][t[1]]);
    TIMES.forEach((t) => { t[0][t[1]] = t[2]; });
    try { await fn(); } finally { TIMES.forEach((t, i) => { t[0][t[1]] = real[i]; }); }
};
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
    const fake = createFake(sock, (m) => msgs.push(m), null, { lingerMs: 100, badge: o.badge !== false });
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
    const ours = (op) => msgs.filter((m) => m.op === op && appOf(m.conn) === 'szs_mlogo');
    const gone = (l) => msgs.some((d) => d.conn === l.conn && ((d.op === 'drop' && d.ref === l.ref) || d.ev === 'close'));
    /** The last value of a layer's field, from its layer message and the sets after it. */
    const now = (l, k) => ours('set').filter((m) => m.conn === l.conn && m.ref === l.ref && m[k] !== undefined).reduce((x, m) => m[k], l[k]);
    const live = () => ours('layer').filter((l) => !gone(l));
    const up = () => live().filter((l) => now(l, 'visible') !== 0 && ours('frame').some((f) => f.conn === l.conn && f.ref === l.ref));
    const on = (target) => up().some((l) => l.target === target) && up().length === 1;
    return {
        settings, lines, msgs, fake, sock, ours, live, up, on, now, appOf, dataDir: ctx.dataDir,
        mode: (raw) => (subs[FES] || []).forEach((h) => h.statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: raw })),
        page: async (i) => { tabFn(i); await wait(30); },
        screen: () => (lastCv && lastCv.drawn ? lastCv.drawn.join('\n') : ''),
        targets: () => (lastCv && lastCv.targets ? lastCv.targets.map((t) => t.key) : []),
        press: async (key) => { const t = lastCv && lastCv.targets.filter((x) => x.key === key)[0]; if (!t) throw new Error('no control ' + key + ' in ' + (lastCv ? lastCv.targets.map((x) => x.key).join(' ') : '-')); t.run(); await wait(30); },
        done: () => new Promise((res) => { settings.set('logoOn', false); setTimeout(() => fake.close(res), 30); }),
    };
}

/** Another app on the cluster: a connected client. */
async function app(r, name) {
    const c = new ClusterRender(name, r.sock);
    c.on('refused', () => {});
    await new Promise((res) => { c.once('ready', res); c.connect(); });
    c.picture = (target, visible, z) => { const ref = c.image({ target, klass: 'content', z: z || 0, x: 0, y: 0, w: 32, h: 32, visible: visible !== false }); c.pixels(ref, null, Buffer.alloc(32 * 32 * 4, 255)); return ref; };
    return c;
}
const errors = (r) => r.lines.filter((x) => /^ERR/.test(x));
const centre = (r, l) => [r.now(l, 'x') + l.w / 2, r.now(l, 'y') + l.h / 2];

module.exports = [
    ['a default install never connects', async () => {
        const r = await start({});
        await wait(300);
        assert.strictEqual(r.msgs.filter((m) => m.op === 'hello').length, 0);
        await r.done();
    }],
    ['the turn arrow\'s place: one small picture there after the hold, over the arrow, and it stays when Waze comes and goes', async () => {
        const r = await start({ logoOn: true }), t0 = Date.now();
        await until(() => r.on('badge'), 4000, 'the logo');
        assert.ok(Date.now() - t0 >= cfg.safety.showHoldMs - 50, 'the hold');
        const l = r.up()[0];
        assert.deepStrictEqual([l.kind, l.contend, !l.exclusive, l.z], ['image', 1, true, 90]);
        assert.ok(l.w < 250 && l.h < 130, 'only the logo: ' + l.w + ' x ' + l.h);
        assert.ok(Math.abs(centre(r, l)[0] - 960) <= 1 && Math.abs(centre(r, l)[1] - 170) <= 1, 'at Height 550: ' + centre(r, l));
        await until(() => r.fake.state('badge').state === 'shown', 2000, 'shown by the service');
        const n = r.msgs.length, waze = await app(r, 'waze-on-cluster');
        waze.picture('map');
        await until(() => r.fake.state('map').state === 'shown', 2000, 'Waze on the map');
        await wait(4 * cfg.renderer.statusMs);
        waze.close();
        await until(() => r.fake.state('map').state === 'idle', 2000, 'Waze gone');
        await wait(cfg.spots.map.backMs + 4 * cfg.renderer.statusMs);
        const after = r.msgs.slice(n).filter((m) => r.appOf(m.conn) === 'szs_mlogo' && m.op !== 'status');
        assert.deepStrictEqual(after, [], 'nothing changed for the logo');
        assert.ok(r.on('badge') && !errors(r).length, errors(r).join('\n'));
        await r.done();
    }],
    ['BMW\'s turn arrow kept: the logo leaves it the place, set live', async () => {
        const r = await start({ logoOn: true, arrow: 'bmw' });
        await until(() => r.on('badge'), 4000, 'the logo');
        const l = r.up()[0];
        assert.ok(!r.now(l, 'contend'), 'not over the arrow');
        r.settings.set('arrow', 'logo');
        await until(() => r.now(l, 'contend') === 1, 1000, 'over it now');
        r.settings.set('arrow', 'bmw');
        await until(() => r.now(l, 'contend') === 0, 1000, 'and not again');
        assert.strictEqual(r.ours('layer').length, 1, 'the same layer');
        await r.done();
    }],
    ['a BMW warning takes the place: no error, nothing sent, the page says so, and the logo is back by itself', async () => {
        const r = await start({ logoOn: true }, { own: true });
        await until(() => r.on('badge') && r.fake.state('badge').state === 'shown', 4000, 'the logo');
        const n = r.msgs.length;
        r.fake.target('badge', 'idle', '');
        await until(() => /Waiting: BMW is using that place now/.test(r.screen()), 2000, 'the page');
        await wait(cfg.spots.map.backMs + 1200);
        const sent = r.msgs.slice(n).filter((m) => r.appOf(m.conn) === 'szs_mlogo' && m.op !== 'status');
        assert.deepStrictEqual(sent, [], 'left to the service');
        r.fake.target('badge', 'shown');
        await until(() => /Showing in the turn arrow's place/.test(r.screen()), 2000, 'the page again');
        assert.ok(r.on('badge') && !errors(r).length, errors(r).join('\n'));
        await r.done();
    }],
    ['an older service: over the whole cluster, over Waze\'s map while that is there, and back', async () => {
        const r = await start({ logoOn: true }, { badge: false });
        await until(() => r.on('panel'), 6000, 'the logo on the cluster');
        const p = r.up()[0];
        assert.ok(!p.contend && Math.abs(centre(r, p)[1] - 170) <= 1);
        const waze = await app(r, 'waze-on-cluster');
        waze.picture('map');
        await until(() => r.on('map'), 4000, 'the logo over Waze');
        const m = r.up()[0], M = cfg.spots.map;
        assert.ok(Math.abs(centre(r, m)[0] + M.x - 960) <= 1 && Math.abs(centre(r, m)[1] + M.y - 170) <= 1, 'the same place: ' + centre(r, m));
        await until(() => r.fake.state('panel').state === 'idle', 2000, 'the whole cluster let go: BMW\'s widget may come back');
        waze.close();
        await until(() => r.up().length === 0 && r.fake.state('map').state === 'idle', 2000, 'the map given back with Waze gone');
        await until(() => r.on('panel'), 4000, 'the whole cluster again');
        assert.ok(!errors(r).length, errors(r).join('\n'));
        await r.done();
    }],
    ['an older service, BMW\'s widget kept: only over Waze\'s map, never over the whole cluster', async () => {
        const r = await start({ logoOn: true, widget: 'keep' }, { badge: false, own: true });
        await wait(cfg.spots.map.backMs + cfg.safety.showHoldMs + 600);
        assert.strictEqual(r.ours('layer').length, 0, 'nothing yet');
        assert.ok(/Waiting for Waze on the cluster/.test(r.screen()), r.screen());
        const waze = await app(r, 'waze-on-cluster');
        waze.picture('map');
        await until(() => r.on('map'), 4000, 'the logo over Waze');
        waze.close();
        await until(() => r.up().length === 0, 2000, 'gone with Waze');
        await wait(cfg.spots.map.backMs + cfg.safety.showHoldMs + 600);
        assert.ok(!r.ours('layer').some((l) => l.target === 'panel'));
        await r.done();
    }],
    ['Height and Left / right move it, Size makes it again; kept in place.json', async () => {
        const r = await start({ logoOn: true }, { own: true });
        await until(() => r.on('badge'), 4000, 'the logo');
        const l = r.up()[0], x = r.now(l, 'x'), y = r.now(l, 'y');
        await r.press('home:logoLift:+');
        await until(() => r.now(l, 'y') === y - 10, 1000, '10 px up');
        await r.press('home:logoShift:-');
        await until(() => r.now(l, 'x') === x - 10, 1000, '10 px left');
        assert.strictEqual(r.ours('layer').length, 1, 'only moved');
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(r.dataDir, 'place.json'), 'utf8')), { logoLift: 560, logoShift: -10 });
        await r.press('home:logoSize:+');
        await until(() => r.on('badge') && r.up()[0].h > l.h, 1500, 'a bigger logo');
        assert.ok(Math.abs(centre(r, r.up()[0])[0] - 950) <= 1 && Math.abs(centre(r, r.up()[0])[1] - 160) <= 1, 'where it was');
        assert.strictEqual(r.live().length, 1, 'the old one dropped');
        await r.done();
    }],
    ['a Height saved by 0.1.x carries over', async () => {
        const r = await start({ logoOn: true, logoLift: 300 });
        await until(() => r.on('badge'), 4000, 'the logo');
        assert.ok(Math.abs(centre(r, r.up()[0])[1] - 420) <= 1, String(centre(r, r.up()[0])));
        await r.done();
    }],
    ['another cluster (Horology) on the panel: the logo goes, and is back after it; a small indicator does not matter', async () => {
        const r = await start({ logoOn: true });
        const eco = await app(r, 'szs_ecoquest');
        eco.picture('hud'); eco.picture('panel', false); eco.picture('panel', true, 92);
        await until(() => r.on('badge'), 4000, 'the logo beside Eco Quest\'s indicator');
        await wait(4 * cfg.renderer.statusMs);
        assert.ok(r.on('badge'));
        const other = await app(r, 'szs_horology');
        other.picture('panel');
        await until(() => r.up().length === 0, 3000, 'the logo hidden');
        assert.ok(r.lines.some((x) => /Gave way to another cluster \(szs_horology\)/.test(x)), r.lines.join('\n'));
        const t0 = Date.now();
        other.close();
        await until(() => r.on('badge'), 5000, 'the logo back');
        assert.ok(Date.now() - t0 >= cfg.yield.yieldMs - 50, 'not at once');
        eco.close();
        await r.done();
    }],
    ['When to show = Sport and above: waits for Sport, goes in Comfort', async () => {
        const r = await start({ logoOn: true, whenToShow: 'sport' });
        await wait(700);
        assert.strictEqual(r.up().length, 0, 'no mode: no logo');
        r.mode(15);
        await until(() => r.on('badge'), 3000, 'the logo in Sport');
        r.mode(17);
        await until(() => r.up().length === 0, 1000, 'gone in Comfort');
        r.mode(15);
        await until(() => r.on('badge'), 3000, 'and back');
        assert.strictEqual(r.ours('layer').length, 1, 'the same layer, hidden between');
        await r.done();
    }],
    ['the service restarts: the logo is back; restarted as an older one: over the whole cluster, no stop', async () => {
        const r = await start({ logoOn: true });
        await until(() => r.on('badge'), 4000, 'the logo');
        r.fake.restart(() => {});
        await until(() => r.up().length === 0, 2000, 'gone with the service');
        await until(() => r.on('badge'), 6000, 'the logo back');
        r.fake.restart(() => {}, { badge: false });
        await until(() => r.up().length === 0, 2000, 'gone with the service');
        await until(() => r.on('panel'), 8000, 'over the whole cluster');
        assert.ok(!r.lines.some((x) => /STOPPED/.test(x)), errors(r).join('\n'));
        await r.done();
    }],
    ['the service refuses the layer again and again: stopped, until the logo is turned off and on', async () => {
        const r = await start({ logoOn: true });
        const fill = await app(r, 'greedy');
        // the service's pixel memory full: every picture of ours refused
        for (let i = 0; i < 2; i++) fill.image({ target: 'hud', klass: 'content', z: 0, x: 0, y: 0, w: 800, h: 480, iw: 1456, ih: 720, visible: false });
        // each refused layer dropped before the next is made: the client would send it again with the next connection
        await until(() => r.ours('layer').length >= 3, 8000, 'the third try');
        r.ours('layer').slice(0, -1).forEach((l) => assert.ok(r.ours('drop').some((d) => d.ref === l.ref), 'layer ' + l.ref + ' dropped'));
        await until(() => r.lines.some((x) => /STOPPED after 5 errors/.test(x)), 12000, 'the stop');
        await until(() => r.live().length === 0, 2000, 'nothing left');
        fill.close();
        await wait(300);
        r.settings.set('logoOn', false);
        r.settings.set('logoOn', true);
        await until(() => r.on('badge'), 5000, 'the logo after off and on');
        await r.done();
    }],
    ['the kill file: the logo off, the connection closed; back when it is gone', async () => {
        const r = await start({ logoOn: true });
        await until(() => r.on('badge'), 4000, 'the logo');
        const kill = path.join(r.dataDir, 'DISABLE');
        fs.writeFileSync(kill, '');
        await until(() => r.lines.some((x) => /cluster-render: closed \(kill file\)/.test(x)), 2000, 'closed');
        await until(() => r.up().length === 0, 1000, 'off the cluster');
        fs.unlinkSync(kill);
        await until(() => r.on('badge'), 4000, 'back');
        await r.done();
    }],
    ['the pages: every control is a focus target the controller can reach, no draw error, the arrow and widget rows say what is so here', async () => {
        const r = await start({ logoOn: true }, { own: true });
        await until(() => r.on('badge'), 4000, 'the logo');
        await wait(60);
        const keys = r.targets();
        ['home:logoOn', 'home:logoLift:-', 'home:logoLift:+', 'home:logoShift:-', 'home:logoShift:+', 'home:logoSize:-', 'home:logoSize:+']
            .forEach((k) => assert.ok(keys.indexOf(k) >= 0, k + ' missing from ' + keys.join(' ')));
        for (let i = 1; i < 4; i++) { await r.page(i); assert.ok(r.screen().length > 0, 'page ' + i + ' drawn'); }
        assert.ok(/M Logo Overlay \d/.test(r.screen()), r.screen());
        await r.page(2);
        assert.ok(/turn arrow's place: offered by the renderer/.test(r.screen()), r.screen());
        await r.page(1);
        ['look:shadow:strong', 'look:arrow:logo', 'look:arrow:bmw', 'look:widget:logo', 'look:widget:keep'].forEach((k) => assert.ok(r.targets().indexOf(k) >= 0, k));
        assert.ok(/the logo has a place of its own/.test(r.screen()), r.screen());
        await r.press('look:arrow:bmw');
        assert.strictEqual(r.settings.get('arrow'), 'bmw');
        assert.ok(!errors(r).length, errors(r).join('\n'));
        await r.done();
        const o = await start({ logoOn: true }, { own: true, badge: false });
        await until(() => o.on('panel'), 6000, 'the logo, older service');
        await o.page(1);
        assert.ok(/Not available: the cluster renderer in this car has no such place/.test(o.screen()), o.screen());
        await o.done();
    }],
    ['turned off: the connection closes', async () => {
        const r = await start({ logoOn: true });
        await until(() => r.on('badge'), 4000, 'the logo');
        r.settings.set('logoOn', false);
        await until(() => r.lines.some((x) => /cluster-render: closed \(logo off\)/.test(x)), 2000, 'closed');
        await new Promise((res) => setTimeout(() => r.fake.close(res), 30));
    }],
].map((t) => [t[0], sooner(t[1])]);
