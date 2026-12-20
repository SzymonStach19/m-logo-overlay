'use strict';
/**
 * spot.js - where on the cluster the logo's layer goes, and what cluster-render says about it (pure; Node 8).
 * Three places, the first that can be had:
 *
 *   badge   the place of BMW's turn arrow and of the car's own badge. BMW's widget stays on the cluster, with BMW's map
 *           and with Waze's. Only where the service offers it (its target `badge`: the Store's M Logo Place,
 *           native/szs-logo-slot)
 *   map     the middle of the cluster, over another app's map (Waze): BMW's widget stays. Only while another app draws
 *           there, as a layer of ours alone would hold BMW's own map away
 *   panel   the whole cluster: always there, but the cluster takes BMW's widget away (seen on the car: 0.2 s after the
 *           logo came). Not with the setting BMW's widget = Keep it
 *
 *   offers(targets, name)   whether the service's hello ("map:1088x480,panel:1920x720,...") has that target
 *   parseStatus(text)       the service's status text -> { targets: { name: { state, holder, reason } },
 *                           layers: [{ kind, app, target, state, reason }] }
 *   mapTaken(st)            another app's layer is on the map now
 *   clustersUp(st, names)   the apps of names (cfg.yield.clusters) that are on the whole cluster now
 *   pick(s, now, cfg) -> { spot: 'badge' | 'map' | 'panel' | null (none now), free }   s = { targets, taken, seenAt (the last
 *                           status, or null), keep (BMW's widget = Keep it), free (the free of the last call, or null) }
 *   onSpot(box, spot, cfg)  a place on the whole cluster as one of the target's, kept inside it
 */
const APP = 'szs_mlogo';
const MINE = /^szs_mlogo(-|$)/;
const ON = ['shown', 'suspended'];      // a layer with a picture: on the display, or under an exclusive one

const offers = (targets, name) => String(targets || '').split(',').some((t) => t.split(':')[0] === name);

function parseStatus(text) {
    const out = { targets: {}, layers: [] };
    String(text || '').split('\n').forEach((line) => {
        let m = /^target (\w+): slot \S+ scene \S+ \d+x\d+: (\w+)(?: \((\w+)\))?([^;]*)/.exec(line);
        if (m) { out.targets[m[1]] = { state: m[2], holder: m[3] || '', reason: m[4].trim() }; return; }
        m = /^layer \d+ (\w+) of (.+) on (\w+), \w+ z -?\d+[^:]*: (\w+)(?: - (.*))?$/.exec(line);
        if (m) out.layers.push({ kind: m[1], app: m[2], target: m[3], state: m[4], reason: m[5] || '' });
    });
    return out;
}
const on = (st, target) => (st ? st.layers : []).filter((l) => l.target === target && ON.indexOf(l.state) >= 0);
const mapTaken = (st) => on(st, 'map').some((l) => !MINE.test(l.app));
const clustersUp = (st, names) => on(st, 'panel').map((l) => l.app).filter((a, i, all) => names.indexOf(a) >= 0 && all.indexOf(a) === i);

function pick(s, now, cfg) {
    if (offers(s.targets, 'badge')) return { spot: 'badge', free: null };
    const M = cfg.spots.map, fresh = typeof s.seenAt === 'number' && now >= s.seenAt && now - s.seenAt <= M.staleMs;
    if (fresh && s.taken) return { spot: 'map', free: null };
    // the whole cluster only after backMs without another app's map, so the logo does not hop between the two
    const free = typeof s.free === 'number' && s.free <= now ? s.free : now;
    return { spot: !s.keep && now - free >= M.backMs ? 'panel' : null, free };
}

function onSpot(box, spot, cfg) {
    if (spot !== 'map') return { x: box.x, y: box.y };
    const M = cfg.spots.map;
    return { x: Math.max(0, Math.min(M.w - box.w, box.x - M.x)), y: Math.max(0, Math.min(M.h - box.h, box.y - M.y)) };
}

module.exports = { APP, offers, parseStatus, mapTaken, clustersUp, pick, onSpot };
