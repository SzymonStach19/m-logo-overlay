'use strict';
/**
 * shader.js - the logo layer's fragment shader (GLSL ES 1.00, Node 8 strings).
 *
 *   logoFs(strip)  the strip layer (strip: its rect on the panel): the logo (sampler u_logo, rgba8, straight alpha) drawn
 *                  into u_box = [x, y, w, h] of the layer (px, y down), fully transparent everywhere else. The logo is
 *                  only ever scaled down (the asset is its largest size), so each pixel averages 2 x 2 bilinear taps
 *                  (no mipmaps on the KOMBI), weighted by their alpha. Under it a soft black shadow: the logo's alpha
 *                  5 x 5 taps around p - u_shadow.xy, u_shadow.z px apart / 2, times u_shadow.w (0: none). u_bright
 *                  scales the colour, u_alive the alpha (the dead-man). 4 uniform vectors.
 */
const PREC = ['#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif'];
const f1 = (v) => (Math.round(v) === v ? v.toFixed(1) : String(Math.round(v * 1e4) / 1e4));
const v2 = (x, y) => 'vec2(' + f1(x) + ', ' + f1(y) + ')';

function logoFs(strip) {
    return PREC.concat([
        'varying vec2 v_uv;',
        'uniform sampler2D u_logo;',
        'uniform vec4 u_box;',
        'uniform vec4 u_shadow;',
        'uniform float u_bright;',
        'uniform float u_alive;',
        'vec4 tap(vec2 p) {',
        '    vec4 c = texture2D(u_logo, clamp((p - u_box.xy) / u_box.zw, 0.0, 1.0));',
        '    return vec4(c.rgb * c.a, c.a);',
        '}',
        'float cover(vec2 p) {',
        '    vec2 t = (p - u_box.xy) / u_box.zw;',
        '    if (t.x < 0.0 || t.y < 0.0 || t.x > 1.0 || t.y > 1.0) return 0.0;',
        '    return texture2D(u_logo, t).a;',
        '}',
        'void main() {',
        '    vec2 p = v_uv * ' + v2(strip.w, strip.h) + ';',
        '    vec2 m = abs(u_shadow.xy) + vec2(2.0 * u_shadow.z + 1.0);',
        '    if (u_box.z <= 0.0 || p.x < u_box.x - m.x || p.y < u_box.y - m.y || p.x > u_box.x + u_box.z + m.x || p.y > u_box.y + u_box.w + m.y) { gl_FragColor = vec4(0.0); return; }',
        '    vec2 t = (p - u_box.xy) / u_box.zw;',
        '    vec4 s = vec4(0.0);',
        '    if (t.x >= 0.0 && t.y >= 0.0 && t.x <= 1.0 && t.y <= 1.0)',
        '        s = 0.25 * (tap(p + vec2(-0.25, -0.25)) + tap(p + vec2(0.25, -0.25)) + tap(p + vec2(-0.25, 0.25)) + tap(p + vec2(0.25, 0.25)));',
        '    float sh = 0.0;',
        '    if (u_shadow.w > 0.0) {',
        '        vec2 q = p - u_shadow.xy;',
        '        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) sh += cover(q + vec2(float(i), float(j)) * u_shadow.z * 0.5);',
        '        sh = sh / 25.0 * u_shadow.w;',
        '    }',
        '    float a = s.a + sh * (1.0 - s.a);',
        '    vec3 c = a > 0.001 ? s.rgb / a : vec3(0.0);',
        '    gl_FragColor = vec4(c * u_bright, a * u_alive);',
        '}',
    ]).join('\n');
}

module.exports = { logoFs, PREC };
