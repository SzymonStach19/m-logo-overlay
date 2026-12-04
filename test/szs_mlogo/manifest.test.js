'use strict';
/* app.json against config.js and the layer: defaults among their steps, the strip inside the panel and in its middle
 * field, the logo asset inflates to its size, the renderer memory under budget, the shader within GLSL ES 1.00's
 * limits, no other app's name left over from the code it came from. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '..', '..', 'apps', 'szs_mlogo');
const spec = require(path.join(APP, 'app.json'));
const cfg = require(path.join(APP, 'config.js'));
const ST = require(path.join(APP, 'stages.js'));
const { clean } = require(path.join(APP, 'settings_check.js'));

module.exports = [
    ['every setting default is valid', () => {
        const r = clean(spec.settings, {});
        spec.settings.forEach((s) => assert.strictEqual(r.values[s.key], s.default));
        spec.settings.filter((s) => s.type === 'number').forEach((s) => assert.ok(s.steps.indexOf(s.default) >= 0, s.key));
        assert.strictEqual(spec.settings.filter((s) => s.key === 'logoOn')[0].default, false, 'off until turned on');
    }],
    ['the layer: inside the panel, every Height step inside it', () => {
        const R = cfg.strip;
        assert.ok(R.x >= 0 && R.y >= 0 && R.x + R.w <= 1920 && R.y + R.h <= 720);
        assert.ok(cfg.place.lift.min > 0 && cfg.place.lift.max < R.h);
    }],
    ['the logo asset: rgba8 of its size, transparent edge, straight alpha', () => {
        const px = ST.logoPixels(), L = ST.LOGO;
        assert.strictEqual(px.length, L.w * L.h * 4);
        for (let x = 0; x < L.w; x++) { assert.strictEqual(px[x * 4 + 3], 0); assert.strictEqual(px[((L.h - 1) * L.w + x) * 4 + 3], 0); }
        let opaque = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i] === 255) opaque++;
        assert.ok(opaque > L.w * L.h * 0.2, 'mostly drawn: ' + opaque);
    }],
    ['no drop-down in BMW\'s settings menu longer than 20 rows (the 73-row one left the controller dead)', () => {
        spec.settings.forEach((s) => assert.ok((s.steps || s.options || []).length <= 20, s.key + ': ' + (s.steps || s.options || []).length));
        assert.ok(!spec.settings.some((s) => s.key === 'logoLift' || s.key === 'logoShift'), 'Height and Left / right live in place.json');
    }],
    ['renderer memory under the budget', () => {
        assert.strictEqual(ST.memoryOf(cfg), (ST.LOGO.w * ST.LOGO.h * 4 + 2 * ST.HALO.w * ST.HALO.h) * 2);
        assert.ok(ST.memoryOf(cfg) <= cfg.memoryBudgetBytes);
    }],
    ['the stage: one layer, z 90 content, the logo bound, live box and brightness', () => {
        const s = ST.logoStages(cfg);
        assert.strictEqual(s.length, 1);
        assert.deepStrictEqual(s[0].rect, cfg.strip);
        assert.strictEqual(s[0].z, 90);
        assert.deepStrictEqual(s[0].binds, { u_logo: 'logo', u_haloL: 'haloL', u_haloS: 'haloS' });
        ['light', 'strong'].forEach((h) => { const m = ST.haloPixels(h); assert.strictEqual(m.length, ST.HALO.w * ST.HALO.h); assert.strictEqual(m[0], 0, 'mask corner clear'); });
        assert.deepStrictEqual(s[0].live({ box: [1, 2, 3, 4], level: 0.5 }), [['u_box', [1, 2, 3, 4]], ['u_shadow', [0, 0, 0, 0]], ['u_bright', [0.5]]]);
        const u = (s[0].fs.match(/^uniform (?!sampler)/gm) || []).length;
        assert.ok(u <= 16, u + ' uniform vectors');
        assert.ok(/gl_FragColor = vec4\(0\.0\)/.test(s[0].fs), 'transparent outside the logo');
    }],
    ['no other app\'s name in the app', () => {
        fs.readdirSync(APP).filter((f) => /\.js$/.test(f) && f !== 'cluster_render_client.js').forEach((f) => {
            const t = fs.readFileSync(path.join(APP, f), 'utf8');
            assert.ok(!/szs_horology|szs_mhybrid|HOROLOGY_/.test(t), f);
        });
    }],
];
