#!/usr/bin/env node
'use strict';
/**
 * The logo as it goes on the cluster (the app's own picture and place: apps/szs_mlogo/mlogo.js), over a plain dark cluster,
 * as a PNG: node tools/preview.js <out.png> [Height] [Size] [off|light|strong] [Left / right]
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const APP = path.join(__dirname, '..', 'apps', 'szs_mlogo');
const M = require(path.join(APP, 'mlogo.js')), cfg = require(path.join(APP, 'config.js'));

const [out, lift, size, shadow, shift] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/preview.js <out.png> [Height] [Size] [off|light|strong] [Left / right]'); process.exit(2); }
const num = (x) => (x === undefined ? undefined : Number(x));
const look = M.lookOf({ logoLift: num(lift), logoSize: num(size), shadow, logoShift: num(shift) }, cfg);
const W = cfg.panel.w, H = cfg.panel.h, px = Buffer.alloc(W * H * 4);
for (let i = 0; i < px.length; i += 4) { px[i] = 13; px[i + 1] = 15; px[i + 2] = 18; px[i + 3] = 255; }
const box = M.boxOf(look, cfg), img = M.render(look);
for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
        const s = (y * img.w + x) * 4, o = ((box.y + y) * W + box.x + x) * 4, a = img.px[s + 3] / 255;
        for (let c = 0; c < 3; c++) px[o + c] = Math.round(img.px[s + c] * a + px[o + c] * (1 - a));
    }
}
const table = [];
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8);
    b.writeUInt32BE(crc(b.slice(4, 8 + data.length)), 8 + data.length);
    return b;
}
const head = Buffer.alloc(13), rows = Buffer.alloc((W * 4 + 1) * H);
head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 6;
for (let y = 0; y < H; y++) px.copy(rows, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
fs.writeFileSync(out, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote ' + out + ': ' + JSON.stringify(look) + ' at ' + JSON.stringify(box));
