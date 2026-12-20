'use strict';
/**
 * output.js - the logo on the cluster: one image layer (mlogo.js) on one of cluster-render's targets (spot.js), through
 * one client. Node 8.
 *
 *   const out = createOutput({ ClusterRender, socketPath, log, cfg, guard, diag, fault })
 *   out.open()                 connect; true when it was closed
 *   out.close(why)             the connection closed, the layer with it; true when it was open
 *   out.show(look, spot, over) the logo there: its layer made when there is none, made again for another place, size,
 *                              shadow or brightness, only moved for another Height or Left / right. over: on `badge`,
 *                              the logo takes the place from BMW's turn arrow (contend); false: it leaves it to the
 *                              arrow. Call it as often as you like. False: the service took no layer
 *   out.hide()                 hidden; the layer is kept, so it is back at once
 *   out.ask()                  the service's status asked for (status().seen)
 *   out.status()               { link: 'none' | 'connecting' | 'ready', targets (the hello's), spot, visible, layer: { state,
 *                              reason } (the service's word on the layer), target: { state, holder, reason } (of its
 *                              place), seen (spot.js parseStatus), seenAt, lastError }
 *
 * The client makes the layer again by itself when the service restarts. A layer the service refuses goes to fault(text)
 * and is forgotten: the next show() makes a new one.
 */
const M = require('./mlogo');
const S = require('./spot');

function createOutput(o) {
    const cfg = o.cfg, log = o.log, guard = o.guard, diag = o.diag || (() => {}), fault = o.fault || (() => {});
    let cr = null, link = 'none', targets = {}, seen = null, seenAt = null, seenLine = null, lastError = null;
    const none = () => ({ ref: 0, spot: null, key: '', x: 0, y: 0, visible: false, over: false, state: '', reason: '' });
    let lg = none();

    function forget() {
        if (cr && lg.ref) cr.drop(lg.ref);
        lg = none();
    }
    function open() {
        if (cr) return false;
        const c = new o.ClusterRender(S.APP, o.socketPath);
        cr = c; link = 'connecting';
        c.on('ready', guard('cr ready', () => {
            if (cr !== c) return;
            link = 'ready'; targets = {};
            log.info('cluster-render: connected (' + c.backend + ', ' + c.targets + ')');
            c.status();
        }));
        c.on('disconnected', guard('cr disconnected', () => {
            if (cr !== c) return;
            link = 'connecting'; targets = {}; seen = null; seenAt = null;
            log.warn('cluster-render: connection lost, reconnecting');
        }));
        c.on('target', guard('cr target', (name, state, holder, reason) => {
            if (cr !== c) return;
            const was = targets[name] || {};
            targets[name] = { state, holder: holder || '', reason: reason || '' };
            if (name === lg.spot && (was.state !== state || was.reason !== (reason || ''))) {
                log.info('cluster-render: ' + name + ' ' + state + (holder && holder !== 'none' ? ', held by ' + holder : '') + (reason ? ' (' + reason + ')' : ''));
            }
        }));
        c.on('layer', guard('cr layer', (ref, state, reason) => {
            if (cr !== c || ref !== lg.ref) return;
            lg.state = state; lg.reason = reason || '';
            diag('layer on ' + lg.spot + ': ' + state + (reason ? ' - ' + reason : ''));
            if (state === 'error') { const why = 'cluster-render: the logo\'s layer failed' + (reason ? ' (' + reason + ')' : ''); forget(); fault(why); }
        }));
        c.on('refused', guard('cr refused', (op, ref, reason) => {
            if (cr !== c || op === 'drop') return;
            lastError = { op, reason: String(reason || ''), at: Date.now() };
            if (op === 'layer' && ref === lg.ref) forget();     // dropped: the client would send it again with the next connection
            fault('cluster-render refused ' + op + ': ' + reason);
        }));
        c.on('status', guard('cr status', (text) => {
            if (cr !== c) return;
            seen = S.parseStatus(text); seenAt = Date.now();
            const line = seen.layers.map((l) => l.app + ' on ' + l.target + ' ' + l.state).join(', ');
            if (line !== seenLine) { seenLine = line; diag('on the cluster: ' + (line || 'nothing')); }     // only what changed: asked every second
        }));
        c.connect();
        return true;
    }
    function close(why) {
        if (!cr) return false;
        try { cr.close(); } catch (e) { /* closing */ }
        cr = null; link = 'none'; targets = {}; seen = null; seenAt = null; lg = none();
        log.info('cluster-render: closed (' + why + ')');
        return true;
    }

    function show(look, spot, over) {
        if (!cr || !spot) return false;
        const key = M.keyOf(look), box = M.boxOf(look, cfg), at = S.onSpot(box, spot, cfg), P = cfg.spots[spot];
        const contend = spot === 'badge' && over === true;
        if (lg.ref && (lg.spot !== spot || lg.key !== key)) forget();
        if (!lg.ref) {
            const img = M.render(look);
            const ref = cr.image({ target: spot, klass: P.klass, z: P.z, x: at.x, y: at.y, w: img.w, h: img.h, visible: true, exclusive: false, contend });
            if (!ref) return false;
            lg = { ref, spot, key, x: at.x, y: at.y, visible: true, over: contend, state: 'sent', reason: '' };
            cr.pixels(ref, null, img.px);
            log.info('logo: on ' + spot + ' at ' + at.x + ', ' + at.y + ', ' + img.w + ' x ' + img.h + ' px' + (spot === 'badge' ? contend ? ', over BMW\'s turn arrow' : ', BMW\'s turn arrow kept' : ''));
            return true;
        }
        const set = {};
        if (at.x !== lg.x) set.x = lg.x = at.x;
        if (at.y !== lg.y) set.y = lg.y = at.y;
        if (!lg.visible) set.visible = lg.visible = true;
        if (contend !== lg.over) set.contend = lg.over = contend;
        if (Object.keys(set).length) cr.set(lg.ref, set);
        return true;
    }
    function hide() {
        if (cr && lg.ref && lg.visible) { cr.set(lg.ref, { visible: false }); lg.visible = false; }
    }

    return {
        open, close, show, hide,
        ask() { if (cr && link === 'ready') cr.status(); },
        status: () => ({
            link, targets: cr && link === 'ready' ? String(cr.targets || '') : '', spot: lg.spot, visible: lg.visible,
            layer: { state: lg.state, reason: lg.reason }, target: targets[lg.spot] || { state: '', holder: '', reason: '' },
            seen, seenAt, lastError,
        }),
    };
}

module.exports = { createOutput };
