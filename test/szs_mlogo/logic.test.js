'use strict';
/* logic.js: the drive mode, When to show, every reason decide() gives. */
const assert = require('assert');
const L = require('../../apps/szs_mlogo/logic');
const cfg = require('../../apps/szs_mlogo/config');

const OK = { logoOn: true, killed: false, tripped: false, lastErrorAt: null, mode: null, when: 'always', link: 'ready', clusters: 0, yieldUntil: null, place: 'badge' };
const at = (over, now, since) => L.decide(Object.assign({}, OK, over), now || 10000, since === undefined ? 0 : since, cfg);

module.exports = [
    ['drive modes: numbers and names', () => {
        assert.strictEqual(L.driveModeOf(2), 'sportplus');
        assert.strictEqual(L.driveModeOf(15), 'sport');
        assert.strictEqual(L.driveModeOf('16'), 'sportind');
        assert.strictEqual(L.driveModeOf(17), 'comfort');
        assert.strictEqual(L.driveModeOf('ECO_PRO'), 'comfort');
        assert.strictEqual(L.driveModeOf(99), null);
    }],
    ['When to show: Always needs no mode; Not in Sport and Sport and above need one', () => {
        assert.ok(L.allowed(null, 'always'));
        assert.ok(L.allowed('comfort', 'comfort') && !L.allowed('sportplus', 'comfort') && !L.allowed(null, 'comfort'));
        assert.ok(L.allowed('sportind', 'sport') && !L.allowed('comfort', 'sport'));
        assert.ok(!L.allowed('comfort', 'garbage'));
    }],
    ['decide: every reason, the hold first', () => {
        assert.deepStrictEqual(at({}), { want: true, reason: 'showing', since: 0 });
        assert.strictEqual(at({}, 10000, 9500).reason, 'hold');
        assert.strictEqual(at({}, 10000, null).reason, 'hold');
        assert.strictEqual(at({ logoOn: false }).reason, 'off');
        assert.strictEqual(at({ killed: true }).reason, 'kill');
        assert.strictEqual(at({ tripped: true }).reason, 'tripped');
        assert.strictEqual(at({ lastErrorAt: 9800 }).reason, 'error');
        assert.strictEqual(at({ when: 'sport', mode: 'comfort' }).reason, 'mode');
        assert.strictEqual(at({ link: 'connecting' }).reason, 'renderer');
        assert.strictEqual(at({ clusters: 1 }).reason, 'other');
        assert.strictEqual(at({ yieldUntil: 12000 }).reason, 'other');
        assert.strictEqual(at({ yieldUntil: 9000 }).reason, 'showing');
        assert.strictEqual(at({ place: null }).reason, 'place');
        assert.strictEqual(at({ clusters: 1 }).since, null, 'a failing condition restarts the hold');
        Object.keys(L.REASONS).forEach((k) => assert.ok(L.REASONS[k]));
    }],
    ['decide: a backward clock jump starts the hold again', () => {
        assert.strictEqual(at({}, 10000, 20000).reason, 'hold');
    }],
];
