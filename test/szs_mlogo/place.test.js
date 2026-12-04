'use strict';
/* place.js: defaults, 10 px snapping and clamping, saved and read back, an old Height carried over, a bad file. */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../../apps/szs_mlogo/config');
const { createPlace } = require('../../apps/szs_mlogo/place');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ml-place-'));

module.exports = [
    ['defaults, snapped to 10 px and clamped, saved and read back', () => {
        const d = dir(), p = createPlace({ fs, dir: d, cfg });
        assert.deepStrictEqual(p.values(), { logoLift: 160, logoShift: 0 });
        assert.strictEqual(p.set('logoShift', 33), true);
        assert.strictEqual(p.values().logoShift, 30);
        assert.strictEqual(p.set('logoShift', 30), false, 'unchanged');
        p.set('logoLift', 9999);
        assert.strictEqual(p.values().logoLift, cfg.place.lift.max);
        assert.deepStrictEqual(createPlace({ fs, dir: d, cfg }).values(), { logoLift: cfg.place.lift.max, logoShift: 30 });
        assert.strictEqual(p.set('bright', 50), false);
    }],
    ['steps: every 10 px of the range', () => {
        const s = createPlace({ fs, dir: dir(), cfg }).steps('logoShift');
        assert.strictEqual(s[0], cfg.place.shift.min);
        assert.strictEqual(s[1] - s[0], 10);
        assert.strictEqual(s[s.length - 1], cfg.place.shift.max);
    }],
    ['an old saved Height when there is no file; a broken file reads as the defaults', () => {
        assert.strictEqual(createPlace({ fs, dir: dir(), cfg, legacy: { logoLift: 300 } }).values().logoLift, 300);
        const d = dir();
        fs.writeFileSync(path.join(d, 'place.json'), '{nope');
        assert.deepStrictEqual(createPlace({ fs, dir: d, cfg }).values(), { logoLift: 160, logoShift: 0 });
    }],
];
