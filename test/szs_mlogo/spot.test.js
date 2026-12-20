'use strict';
/* spot.js: the service's status text, and the place the logo takes. */
const assert = require('assert');
const S = require('../../apps/szs_mlogo/spot');
const cfg = require('../../apps/szs_mlogo/config');

const OLD = 'map:1088x480,panel:1920x720,hud:800x480', NEW = OLD + ',badge:1920x720', M = cfg.spots.map;
const at = (over, now) => S.pick(Object.assign({ targets: OLD, taken: false, seenAt: null, keep: false, free: null }, over), now, cfg);
// as idrive-apps cluster-render 0.10.0 writes it (server.cpp status_text)
const STATUS = [
    'upload: cap 5500 KB/s (ceiling 5500, floor 2000): the ceiling',
    'target map: slot 0x100 scene 0x10004f0 1088x480: shown (us); rendered: renderer 00000000-0000-0000-0000-000000000001 subscribed for 12 s',
    'target panel: slot 0x203 scene 0x10004f8 1920x720: idle; scene published',
    'target badge: slot 0x105 scene 0x10004f1 1920x720: waiting (stock) slot locked',
    'layer 1 video of waze-on-cluster on map, content z 0, guide_hold 0: shown',
    'layer 4 image of szs_ecoquest on panel, content z 93: hidden',
    'layer 9 image of szs_mlogo on badge, content z 90: waiting - target waiting',
    'layer 12 effect of szs_horology on panel, content z 90: shown',
].join('\n') + '\n';

module.exports = [
    ['offers: the hello\'s targets by name', () => {
        assert.ok(S.offers(NEW, 'badge') && !S.offers(OLD, 'badge') && !S.offers('', 'badge') && !S.offers(undefined, 'badge'));
        assert.ok(!S.offers('badger:1x1', 'badge'));
    }],
    ['parseStatus: the targets and every app\'s layers', () => {
        const st = S.parseStatus(STATUS);
        assert.deepStrictEqual(st.targets.map, { state: 'shown', holder: 'us', reason: '' });
        assert.deepStrictEqual(st.targets.panel, { state: 'idle', holder: '', reason: '' });
        assert.deepStrictEqual(st.targets.badge, { state: 'waiting', holder: 'stock', reason: 'slot locked' });
        assert.deepStrictEqual(st.layers.map((l) => [l.app, l.target, l.state]), [['waze-on-cluster', 'map', 'shown'], ['szs_ecoquest', 'panel', 'hidden'], ['szs_mlogo', 'badge', 'waiting'], ['szs_horology', 'panel', 'shown']]);
        assert.strictEqual(st.layers[2].reason, 'target waiting');
        assert.deepStrictEqual(S.parseStatus(null), { targets: {}, layers: [] });
    }],
    ['mapTaken: another app\'s layer on the map with a picture, never ours', () => {
        const one = (app, target, state) => S.mapTaken(S.parseStatus('layer 4 video of ' + app + ' on ' + target + ', content z 0: ' + state + '\n'));
        assert.ok(S.mapTaken(S.parseStatus(STATUS)));
        assert.ok(one('waze-on-cluster', 'map', 'shown') && one('waze', 'map', 'suspended'));
        assert.ok(!one('szs_mlogo', 'map', 'shown') && !one('waze', 'map', 'hidden') && !one('waze', 'map', 'waiting - target parked') && !one('waze', 'hud', 'shown'));
        assert.ok(!S.mapTaken(null));
    }],
    ['clustersUp: the apps with a cluster of their own, only while up', () => {
        assert.deepStrictEqual(S.clustersUp(S.parseStatus(STATUS), cfg.yield.clusters), ['szs_horology']);
        assert.deepStrictEqual(S.clustersUp(S.parseStatus(STATUS.replace('z 90: shown', 'z 90: hidden')), cfg.yield.clusters), []);
        assert.deepStrictEqual(S.clustersUp(null, cfg.yield.clusters), []);
    }],
    ['pick: the turn arrow\'s place whenever it is offered, whoever draws on the map', () => {
        assert.strictEqual(at({ targets: NEW }, 1000).spot, 'badge');
        assert.strictEqual(at({ targets: NEW, taken: true, seenAt: 1000, keep: true }, 1000).spot, 'badge');
    }],
    ['pick: over Waze\'s map while it is there; the whole cluster only after backMs without it', () => {
        assert.strictEqual(at({ taken: true, seenAt: 900 }, 1000).spot, 'map');
        let p = at({ seenAt: 1000 }, 1000);
        assert.deepStrictEqual(p, { spot: null, free: 1000 });
        p = at({ seenAt: 1000 + M.backMs - 1, free: p.free }, 1000 + M.backMs - 1);
        assert.strictEqual(p.spot, null);
        p = at({ seenAt: 1000 + M.backMs, free: p.free }, 1000 + M.backMs);
        assert.strictEqual(p.spot, 'panel');
        assert.strictEqual(at({ taken: true, seenAt: 9000, free: p.free }, 9000).free, null, 'Waze again: the wait starts over');
    }],
    ['pick: BMW\'s widget kept: never the whole cluster', () => {
        assert.strictEqual(at({ keep: true, seenAt: 99000, free: 1000 }, 99000).spot, null);
        assert.strictEqual(at({ keep: true, taken: true, seenAt: 99000 }, 99000).spot, 'map');
    }],
    ['pick: a status older than staleMs, or from the future, says nothing', () => {
        assert.strictEqual(at({ taken: true, seenAt: 1000 }, 1000 + M.staleMs + 1).spot, null);
        assert.strictEqual(at({ taken: true, seenAt: 5000 }, 1000).spot, null);
        assert.strictEqual(at({ free: 5000 }, 1000).free, 1000, 'a backward clock jump starts the wait again');
    }],
    ['onSpot: the same place on the cluster, as the target counts it', () => {
        const b = { x: 900, y: 140, w: 120, h: 60 };
        assert.deepStrictEqual(S.onSpot(b, 'badge', cfg), { x: 900, y: 140 });
        assert.deepStrictEqual(S.onSpot(b, 'panel', cfg), { x: 900, y: 140 });
        assert.deepStrictEqual(S.onSpot(b, 'map', cfg), { x: 900 - M.x, y: 140 - M.y });
        assert.deepStrictEqual(S.onSpot({ x: 0, y: 0, w: 120, h: 60 }, 'map', cfg), { x: 0, y: 0 });
        assert.deepStrictEqual(S.onSpot({ x: 1800, y: 660, w: 120, h: 60 }, 'map', cfg), { x: 968, y: 420 });
    }],
];
