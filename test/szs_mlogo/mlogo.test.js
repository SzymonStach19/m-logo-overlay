'use strict';
/* mlogo.js: the logo's picture and its place on the cluster. */
const assert = require('assert');
const M = require('../../apps/szs_mlogo/mlogo');
const cfg = require('../../apps/szs_mlogo/config');
const spec = require('../../apps/szs_mlogo/app.json');

const look = (over) => M.lookOf(Object.assign({ logoLift: 550, logoShift: 0, logoSize: 40, bright: 100, shadow: 'light' }, over), cfg);
/** The drawn logo's bounding box in a picture without a shadow. */
function drawn(img) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.px[(y * img.w + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
}

module.exports = [
    ['lookOf: the defaults for what is missing or bad, numbers kept in range', () => {
        assert.deepStrictEqual(M.lookOf({}, cfg), { lift: 550, shift: 0, size: 40, bright: 100, shadow: 'light' });
        assert.deepStrictEqual(M.lookOf({ logoLift: 9999, logoShift: -9999, logoSize: 'x', bright: 5, shadow: 'neon' }, cfg), { lift: 700, shift: -800, size: 40, bright: 20, shadow: 'light' });
        assert.strictEqual(M.lookOf(null, cfg).size, 40);
    }],
    ['boxOf: the logo\'s centre at Height and Left / right, on the cluster with its shadow', () => {
        const b = M.boxOf(look(), cfg);
        assert.ok(Math.abs(b.x + b.w / 2 - 960) <= 1, 'in the middle: ' + JSON.stringify(b));
        assert.ok(Math.abs(b.y + b.h / 2 - 170) <= 1, '550 px up from the bottom');
        assert.strictEqual(M.boxOf(look({ logoShift: 300 }), cfg).x - b.x, 300, '+ moves it right');
        assert.strictEqual(b.y - M.boxOf(look({ logoLift: 560 }), cfg).y, 10, '+ moves it up');
        [[20, -800], [700, 800], [20, 800], [700, -800]].forEach((p) => {
            const f = M.boxOf(look({ logoLift: p[0], logoShift: p[1], logoSize: 124 }), cfg);
            assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 1920 && f.y + f.h <= 720, JSON.stringify(f));
        });
    }],
    ['render: Size is the drawn logo\'s height, in the middle of its picture, its edge clear, at every size', () => {
        spec.settings.filter((s) => s.key === 'logoSize')[0].steps.forEach((size) => {
            const l = look({ logoSize: size, shadow: 'off' }), img = M.render(l), d = drawn(img), b = M.boxOf(l, cfg);
            assert.deepStrictEqual([img.w, img.h, img.px.length], [b.w, b.h, b.w * b.h * 4]);
            assert.ok(Math.abs(d.h - size) <= 2, size + ' px: drawn ' + d.h);
            assert.ok(Math.abs(d.cx - img.w / 2) <= 1.5 && Math.abs(d.cy - img.h / 2) <= 1.5, size + ' px: centre ' + d.cx + ', ' + d.cy + ' of ' + img.w + ' x ' + img.h);
        });
        const s = M.render(look({ shadow: 'strong' }));
        for (let x = 0; x < s.w; x++) assert.ok(s.px[x * 4 + 3] < 12 && s.px[((s.h - 1) * s.w + x) * 4 + 3] < 12, 'no hard edge');
    }],
    ['render: the shadow adds alpha only, Strong more than Light; Brightness scales the colour', () => {
        const sum = (o, ch) => { const i = M.render(look(o)); let n = 0; for (let k = ch; k < i.px.length; k += 4) n += i.px[k]; return n; };
        const off = sum({ shadow: 'off' }, 3), light = sum({ shadow: 'light' }, 3), strong = sum({ shadow: 'strong' }, 3);
        assert.ok(off < light && light < strong, [off, light, strong].join(' '));
        const full = sum({ shadow: 'off' }, 0), half = sum({ shadow: 'off', bright: 60 }, 0);
        assert.ok(Math.abs(half / full - 0.6) < 0.02, String(half / full));
    }],
    ['keyOf: the same for another place, another for another picture', () => {
        assert.strictEqual(M.keyOf(look()), M.keyOf(look({ logoLift: 100, logoShift: 50 })));
        [{ logoSize: 48 }, { shadow: 'off' }, { bright: 60 }].forEach((o) => assert.notStrictEqual(M.keyOf(look()), M.keyOf(look(o))));
    }],
];
