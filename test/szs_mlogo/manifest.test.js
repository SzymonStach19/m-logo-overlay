'use strict';
/* app.json against config.js: defaults among their steps and in range, short lists for BMW's menu, the logo's pictures
 * inflate to their sizes, no name left over from the code it came from. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '..', '..', 'apps', 'szs_mlogo');
const spec = require(path.join(APP, 'app.json'));
const cfg = require(path.join(APP, 'config.js'));
const M = require(path.join(APP, 'mlogo.js'));
const { clean } = require(path.join(APP, 'settings_check.js'));

module.exports = [
    ['every setting default is valid', () => {
        const r = clean(spec.settings, {});
        spec.settings.forEach((s) => assert.strictEqual(r.values[s.key], s.default));
        spec.settings.filter((s) => s.type === 'number').forEach((s) => assert.ok(s.steps.indexOf(s.default) >= 0, s.key));
        assert.strictEqual(spec.settings.filter((s) => s.key === 'logoOn')[0].default, false, 'off until turned on');
    }],
    ['the settings\' numbers within config.js\'s ranges, the same defaults', () => {
        const of = (k) => spec.settings.filter((x) => x.key === k)[0];
        [['logoSize', cfg.size], ['bright', cfg.bright]].forEach((p) => {
            assert.strictEqual(of(p[0]).default, p[1].def, p[0]);
            of(p[0]).steps.forEach((x) => assert.ok(x >= p[1].min && x <= p[1].max, p[0] + ' ' + x));
        });
        assert.deepStrictEqual(of('shadow').options.map((o) => o[0]), M.SHADOWS);
        ['lift', 'shift'].forEach((k) => { const r = cfg.place[k]; assert.strictEqual((r.def - r.min) % r.step, 0, k + ': the default is on a step'); });
        assert.deepStrictEqual(Object.keys(cfg.spots), ['badge', 'map', 'panel']);
        const m = cfg.spots.map;
        assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= cfg.panel.w && m.y + m.h <= cfg.panel.h, 'the map inside the cluster');
    }],
    ['the logo\'s pictures: rgba8 with a clear edge, two shadow masks with a clear corner', () => {
        const px = M.picture('deflated'), L = M.LOGO;
        assert.strictEqual(px.length, L.w * L.h * 4);
        for (let x = 0; x < L.w; x++) { assert.strictEqual(px[x * 4 + 3], 0); assert.strictEqual(px[((L.h - 1) * L.w + x) * 4 + 3], 0); }
        let opaque = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i] === 255) opaque++;
        assert.ok(opaque > L.w * L.h * 0.2, 'mostly drawn: ' + opaque);
        ['light', 'strong'].forEach((k) => { const m = M.picture(k); assert.strictEqual(m.length, M.HALO.w * M.HALO.h); assert.strictEqual(m[0], 0); });
    }],
    ['no drop-down in BMW\'s settings menu longer than 20 rows (the 73-row one left the controller dead)', () => {
        spec.settings.forEach((s) => assert.ok((s.steps || s.options || []).length <= 20, s.key + ': ' + (s.steps || s.options || []).length));
        assert.ok(!spec.settings.some((s) => s.key === 'logoLift' || s.key === 'logoShift'), 'Height and Left / right live in place.json');
    }],
    ['no other app\'s name in the app', () => {
        fs.readdirSync(APP).filter((f) => /\.js$/.test(f) && f !== 'cluster_render_client.js' && f !== 'config.js').forEach((f) => {
            const t = fs.readFileSync(path.join(APP, f), 'utf8');
            assert.ok(!/szs_horology|szs_mhybrid|HOROLOGY_/.test(t), f);
        });
    }],
];
