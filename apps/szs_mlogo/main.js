'use strict';
/**
 * M Logo Overlay - the M logo on BMW's own instrument cluster, for the plug-in hybrids that cannot code it on.
 * One small picture through the cluster-render service (output.js, mlogo.js); everything else stays BMW's cluster. Where
 * it goes (spot.js): in the place of BMW's turn arrow and of the car's own badge, where the service offers it; else over
 * Waze's map; else over the whole cluster. Height, Left / right and Size (Home) count from the whole cluster in all three.
 * It gives way to apps that draw a cluster of their own (cfg.yield), and is off with the kill file, after repeated errors
 * and in the drive modes that When to show leaves out. Default off.
 * Every callback goes through safety.guard: nothing may throw out of the main loop.
 */
const fs = require('fs');
const mgu = require('./kit/mgu');
const L = require('./logic');
const M = require('./mlogo');
const S = require('./spot');
const { createSafety } = require('./safety');
const { createOutput } = require('./output');
const { createDiag } = require('./diaglog');
const { ClusterRender } = require('./cluster_render_client');
const { createUi } = require('./ui');
const { createPlace } = require('./place');

const FES = 'de.bmw.infotainment.drivingexcitement.FES';
/** Test hooks (never used on the car). */
const hooks = {};

module.exports = { hooks };
mgu.run({
    async start(ctx) {
        const { ui, settings, log } = ctx;
        try {
            const cfg = require('./config');
            const safety = createSafety({ cfg, log });
            const guard = safety.guard;
            const killPath = safety.killFile(ctx.dataDir);
            log.info('kill switch file: ' + killPath);
            const diag = createDiag(ctx.dataDir, cfg.diagLogKb);
            diag('start: M Logo Overlay ' + ((ctx.spec && ctx.spec.version) || '?') + ', node ' + process.version);
            const schema = settings.schema || (ctx.spec && ctx.spec.settings) || [];
            // Height and Left / right: the app's own file (place.js), so BMW's settings menu has no huge drop-downs
            const legacy = {};
            try { const old = settings.get('logoLift'); if (typeof old === 'number') legacy.logoLift = old; } catch (e) { /* none saved */ }
            const place = createPlace({ fs, dir: ctx.dataDir, cfg, legacy, log });
            const get = (k) => (place.has(k) ? place.values()[k] : settings.get(k));
            const warned = Object.create(null);
            const read = () => {
                const r = L.readSettings(get, schema);
                r.bad.forEach((k) => { if (!warned[k]) { warned[k] = true; log.warn('settings: ' + k + ' was not valid, using ' + JSON.stringify(r.values[k])); } });
                return Object.assign({}, r.values, place.values());
            };
            let v = read();

            /* ---------- the drive mode (only for When to show) ---------- */
            let carMode = null, fesState = 'waiting', killed = safety.pollKill(fs, killPath);
            if (ctx.signals) {
                Promise.resolve(ctx.signals.watch(FES, '1', {
                    statusFESVehicleDynamicSwitchHMI: guard('drive mode', (x) => {
                        fesState = 'present';
                        const raw = x && x.actualValueModeDrivingExperience, m = L.driveModeOf(raw);
                        if (m === carMode) return;
                        carMode = m;
                        log.info('car drive mode ' + JSON.stringify(raw) + ' -> ' + (m || 'none'));
                        tick(); changed();
                    }),
                }, log)).then(guard('watch FES', (res) => { if (res && res.error && fesState !== 'present') fesState = 'unoffered'; }), () => { fesState = 'unoffered'; });
            } else fesState = 'unoffered';

            /* ---------- the logo on the cluster ---------- */
            const output = createOutput({
                ClusterRender, socketPath: process.env.MLOGO_CR_SOCKET || undefined, log, cfg, guard, diag,
                fault: (msg) => guard('cluster-render', () => { throw new Error(msg); })(),
            });
            let since = null, free = null, spot = null, dec = { want: false, reason: 'off' }, clusters = [], yieldUntil = null, askedAt = -Infinity, sigKey = '';

            function rearm() {
                if (v.logoOn === true && !killed && !safety.tripped()) output.open();
                else if (output.close(v.logoOn !== true ? 'logo off' : killed ? 'kill file' : 'stopped after errors')) { since = null; free = null; }
            }
            function sigNow() {
                const st = output.status();
                return { mode: carMode, fes: fesState, link: st.link, spot, badge: S.offers(st.targets, 'badge'), layer: st.visible ? st.layer : null,
                    target: st.target, clusters, lastError: st.lastError, killed, tripped: safety.tripped() };
            }
            const placeSteps = { logoLift: place.steps('logoLift'), logoShift: place.steps('logoShift') };
            const model = () => ({ get, schema, cfg, reason: dec.reason, version: (ctx.spec && ctx.spec.version) || '', sig: sigNow(), place: place.values(), placeSteps });

            function tick() {
                const now = Date.now(), st = output.status();
                // who draws on the map, and which other cluster is up, is in the service's status
                if (st.link === 'ready' && (now - askedAt >= cfg.renderer.statusMs || now < askedAt)) { askedAt = now; output.ask(); }
                clusters = S.clustersUp(st.seen, cfg.yield.clusters);
                if (clusters.length) yieldUntil = now + cfg.yield.yieldMs;
                const p = S.pick({ targets: st.targets, taken: S.mapTaken(st.seen), seenAt: st.seenAt, keep: v.widget === 'keep', free }, now, cfg);
                free = st.link === 'ready' ? p.free : null;
                spot = st.link === 'ready' ? p.spot : null;
                const before = dec.reason;
                dec = L.decide({
                    logoOn: v.logoOn, killed, tripped: safety.tripped(), lastErrorAt: safety.lastErrorAt(), mode: carMode, when: v.whenToShow,
                    link: st.link, clusters: clusters.length, yieldUntil, place: spot,
                }, now, since, cfg);
                since = dec.since;
                if (dec.want) output.show(M.lookOf(v, cfg), spot, v.arrow !== 'bmw');
                else output.hide();
                const key = JSON.stringify(sigNow());
                if (dec.reason !== before || key !== sigKey) { sigKey = key; changed(); }
                if (dec.reason !== before) log.info('logo: ' + (L.REASONS[dec.reason] || dec.reason) + (dec.reason === 'other' && clusters.length ? ' (' + clusters.join(', ') + ')' : ''));
            }
            const loop = guard('logo', () => {
                const k = safety.pollKill(fs, killPath);
                if (k !== killed) { killed = k; log.warn(k ? 'kill file found: logo off' : 'kill file gone: logo allowed'); rearm(); changed(); }
                tick();
            });
            safety.onError(() => { output.hide(); since = null; });
            safety.onTrip(() => { output.close('stopped after errors'); since = null; changed(); });

            /* ---------- settings pages ---------- */
            const pages = createUi();
            let drawQueued = false;
            const draw = guard('draw', () => {
                drawQueued = false;
                if (!ui.isVisible('MAIN')) return undefined;
                const t = ctx.theme(), cv = ctx.canvas(1600, 520).clear(t.bg);
                pages.draw(cv, t, model(), act);
                return ui.image('MAIN_GFX', cv);
            });
            function changed() { if (!drawQueued) { drawQueued = true; setTimeout(draw, 0); } }
            const act = (writes) => guard('ui ' + writes.map((w) => w[0]).join(' '), () => {
                let moved = false;
                writes.forEach((w) => { if (place.has(w[0])) moved = place.set(w[0], w[1]) || moved; else settings.set(w[0], w[1]); });
                if (moved) { v = read(); tick(); changed(); }    // a new place goes out at once
            });
            hooks.act = act;      // the tests press the Home buttons through this

            let wasOn = v.logoOn === true;
            settings.onChange(guard('settings', (key, value) => {
                v = read();
                if (key === 'logoOn') {
                    if (value === true && !wasOn && safety.tripped()) { safety.reset(); log.info('safety reset by the logo switch'); }
                    wasOn = value === true;
                }
                rearm();
                tick();           // a new size or place goes out at once
                changed();
            }));
            ui.onClick('BTN_LOGO', guard('logo on/off', () => settings.cycle('logoOn')));
            if (ctx.hideButton) ['BTN_LOGO', 'BTN_ALL'].forEach((b) => ctx.hideButton(b));
            ui.onClick('BTN_ALL', guard('settings button', () => ui.open && ui.open('SETTINGS')));
            ui.onVisible(guard('visible', (name, on) => { if (name === 'MAIN' && on) changed(); }));
            if (ctx.onTab) ctx.onTab(guard('tab', (i) => { pages.tab(i); changed(); }));
            if (ctx.onLayout) ctx.onLayout(guard('layout', changed));
            if (ui.onFocus) ui.onFocus(guard('focus', (name, on) => { if (name === 'MAIN' && on) changed(); }));

            process.on('exit', () => { try { output.close('exit'); } catch (e) { /* exiting */ } });
            setInterval(loop, cfg.safety.tickMs);
            rearm();
            changed();
            log.info('started: logo ' + (v.logoOn ? 'on' : 'off') + ', height ' + v.logoLift + ' px, size ' + v.logoSize + ' px, when ' + v.whenToShow +
                ', shadow ' + v.shadow + ', brightness ' + v.bright + ' %, BMW\'s arrow ' + v.arrow + ', BMW\'s widget ' + v.widget);
        } catch (e) {
            log.error('start: ' + (e && e.stack || e));
        }
    },
});
