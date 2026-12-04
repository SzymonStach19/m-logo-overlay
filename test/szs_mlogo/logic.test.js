'use strict';
/* logic.js: the drive mode, When to show, every reason decide() gives, and where Height and Size put the logo. */
const assert = require('assert');
const L = require('../../apps/szs_mlogo/logic');
const cfg = require('../../apps/szs_mlogo/config');
const { LOGO } = require('../../apps/szs_mlogo/stages');

const OK = { logoOn: true, killed: false, tripped: false, lastErrorAt: null, mode: null, when: 'always', link: 'ready', target: 'idle', heldUntil: null, others: 0, busy: '', yieldUntil: null };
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
        assert.strictEqual(at({ target: 'waiting' }).reason, 'held');
        assert.strictEqual(at({ heldUntil: 12000 }).reason, 'held');
        assert.strictEqual(at({ others: 1 }).reason, 'other');
        assert.strictEqual(at({ busy: 'the HUD is acquiring' }).reason, 'other');
        assert.strictEqual(at({ yieldUntil: 12000 }).reason, 'other');
        assert.strictEqual(at({ yieldUntil: 9000 }).reason, 'showing');
        assert.strictEqual(at({ others: 1 }).since, null, 'a failing condition restarts the hold');
    }],
    ['decide: a backward clock jump starts the hold again', () => {
        assert.strictEqual(at({}, 10000, 20000).reason, 'hold');
    }],
    ['boxOf: centred across the strip, Size is the drawn logo height, Height lifts its centre', () => {
        const b = L.boxOf({ logoLift: 120, logoSize: 40 }, LOGO, cfg), k = 40 / (LOGO.h - 2 * LOGO.pad);
        assert.ok(Math.abs(b[3] - LOGO.h * k) < 0.01 && Math.abs(b[2] - LOGO.w * k) < 0.01);
        assert.ok(Math.abs(cfg.strip.x + b[0] + b[2] / 2 - 960) < 0.01, 'centred');
        const right = L.boxOf({ logoLift: 120, logoSize: 40, logoShift: 300 }, LOGO, cfg);
        assert.ok(Math.abs(right[0] - b[0] - 300) < 0.01, '+ moves it right');
        const far = L.boxOf({ logoLift: 120, logoSize: 124, logoShift: -2000 }, LOGO, cfg);
        assert.ok(far[0] >= LOGO.haloPad * far[2] / LOGO.w - 0.01, 'kept inside with its halo');
        assert.ok(Math.abs(cfg.strip.y + b[1] + b[3] / 2 - (720 - 120)) < 0.01, 'centre 120 px above the bottom');
        const up = L.boxOf({ logoLift: 300, logoSize: 40 }, LOGO, cfg);
        assert.ok(up[1] < b[1], '+ moves it up');
    }],
    ['boxOf: the largest size still fits the strip', () => {
        const spec = require('../../apps/szs_mlogo/app.json');
        const sizes = spec.settings.filter((s) => s.key === 'logoSize')[0].steps;
        const b = L.boxOf({ logoLift: 360, logoSize: Math.max.apply(null, sizes) }, LOGO, cfg);
        assert.ok(b[0] >= 0 && b[0] + b[2] <= cfg.strip.w, JSON.stringify(b));
        assert.ok(Math.max.apply(null, sizes) <= LOGO.h - 2 * LOGO.pad, 'never scaled up');
    }],
    ['shadowOf: Light down and to the right on the soft mask; Strong the halo, not offset across; Off none', () => {
        const box = L.boxOf({ logoLift: 160, logoSize: 40 }, LOGO, cfg), big = L.boxOf({ logoLift: 160, logoSize: 96 }, LOGO, cfg);
        const s = L.shadowOf({ shadow: 'light' }, box);
        assert.ok(s[0] > 0 && s[1] > 0 && s[2] === 0 && s[3] > 0);
        assert.ok(L.shadowOf({ shadow: 'light' }, big)[1] > s[1], 'scaled with Size');
        const st = L.shadowOf({ shadow: 'strong' }, box);
        assert.ok(st[0] === 0 && st[2] === 1 && st[3] > s[3]);
        assert.deepStrictEqual(L.shadowOf({ shadow: 'off' }, box), [0, 0, 0, 0]);
    }],
    ['the largest logo and its halo stay inside the strip', () => {
        const { HALO } = require('../../apps/szs_mlogo/stages');
        const b = L.boxOf({ logoLift: 360, logoSize: 124 }, LOGO, cfg), k = b[2] / LOGO.w;
        assert.ok(b[0] - HALO.pad * k >= 0 && b[0] + b[2] + HALO.pad * k <= cfg.strip.w, JSON.stringify(b));
    }],
    ['levelOf: brightness as 0..1', () => {
        assert.strictEqual(L.levelOf({ bright: 60 }), 0.6);
        assert.strictEqual(L.levelOf({}), 1);
    }],
];
