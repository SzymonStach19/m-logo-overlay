'use strict';
/**
 * stages.js - what M Logo Overlay puts on cluster-render's `panel` target: one layer, built by output.js (confirmed by
 * the renderer's status before it shows). Pure apart from inflating the logo once; Node 8.
 *
 *   logoStages(cfg)   1 LOGO: the strip (cfg.strip, transparent but for the logo), one rgba8 bilinear asset (the logo at
 *                     its largest size, logo_px.js); live: u_box (where the logo is, the Height and Size settings, so
 *                     moving it needs no rebuild), u_shadow and u_bright
 *   logoPixels()      the logo's RGBA (inflated once)
 *   memoryOf(cfg)     the layer's share of the renderer's pixel memory (every asset counted twice)
 * A stage: { id, name, what, rect, z, fs, assets: [{ name, format, w, h, sampling, px() }], binds: { sampler: asset },
 *   statics() -> uniforms after the bind, live(frame) -> uniforms on show and update, on(frame) -> used at all }
 */
const zlib = require('zlib');
const S = require('./shader');
const LOGO = require('./logo_px');

let px = null;
function logoPixels() {
    if (!px) px = zlib.inflateSync(Buffer.from(LOGO.deflated, 'base64'));
    if (px.length !== LOGO.w * LOGO.h * 4) throw new Error('logo_px.js: ' + px.length + ' B, not ' + LOGO.w + 'x' + LOGO.h + ' rgba');
    return px;
}
const bytesOf = (a) => a.w * a.h * (a.format === 'r8' ? 1 : 4);

function logoStages(cfg) {
    return [{
        id: 'logo', name: 'LOGO', what: 'the M logo', rect: cfg.strip, z: cfg.build.z,
        fs: S.logoFs(cfg.strip),
        assets: [{ name: 'logo', format: 'rgba8', w: LOGO.w, h: LOGO.h, sampling: 'bilinear', px: logoPixels }],
        binds: { u_logo: 'logo' },
        statics: () => [],
        live: (f) => [['u_box', f.box || [0, 0, 0, 0]], ['u_shadow', f.shadow || [0, 0, 0, 0]], ['u_bright', [typeof f.level === 'number' ? f.level : 1]]],
        on: () => true,
    }];
}
function memoryOf(cfg) {
    let b = 0;
    logoStages(cfg).forEach((s) => s.assets.forEach((a) => { b += bytesOf(a) * 2; }));
    return b;
}

module.exports = { logoStages, logoPixels, memoryOf, bytesOf, LOGO };
