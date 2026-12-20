'use strict';
/* ===================== EDIT HERE =====================
 * Every tunable of M Logo Overlay. app.json settings only pick between the choices drawn from here;
 * test/szs_mlogo/manifest.test.js checks app.json's defaults against this file.
 * [U] = unproven until the car. Node 8: plain ES2017 only.
 */
module.exports = Object.freeze({
    panel: { w: 1920, h: 720 },     // the whole cluster, px: Height and Left / right count on it
    // where the logo sits (place.js, <data dir>/place.json; not app.json settings, see there): its centre lift px above
    // the cluster's bottom edge, shift px right of its middle (negative: left), in 10 px steps
    place: {
        lift: { min: 20, max: 700, step: 10, def: 550 },
        shift: { min: -800, max: 800, step: 10, def: 0 },
    },
    size: { min: 16, max: 124, def: 40 },       // px high
    bright: { min: 20, max: 100, def: 100 },    // %
    // where the logo's layer goes: the first of these that can be had (spot.js)
    spots: {
        // the place of BMW's turn arrow and of the car's own badge: the target `badge` of cluster-render, there with the
        // Store's M Logo Place (native/szs-logo-slot). Its picture area is taken to be the whole cluster, from its top
        // left corner [U]
        badge: { klass: 'content', z: 90 },
        // the middle of the cluster, over another app's map (Waze): where it lies on the cluster [U]; the logo over Waze's
        // picture (content, z 0), under what others put on top of it. A status older than staleMs says nothing;
        // nobody on the map for backMs: the whole cluster again
        map: { klass: 'content', z: 6, x: 416, y: 120, w: 1088, h: 480, staleMs: 4000, backMs: 4000 },
        // the whole cluster: always there, but the cluster takes BMW's own widget away while it is shown
        panel: { klass: 'content', z: 93 },
    },
    // the logo gives way to apps that draw a cluster of their own (their client names), and comes back yieldMs after they are
    // gone. Anything else on the cluster (a shift light, a small indicator, a map) stays beside it
    yield: {
        clusters: ['szs_horology', 'szs_mhybrid'],
        yieldMs: 5000,
    },
    renderer: {
        statusMs: 1000,         // its status is asked this often: who draws on the map, which cluster is up
    },
    safety: {
        errorLimit: 5,          // errors within errorWindowMs stop the logo (Shift Lights' rule)
        errorWindowMs: 10000,
        killFile: 'DISABLE',    // this file in the app's data folder turns the logo off (path logged at start)
        showHoldMs: 1000,       // every condition must hold this long before the logo shows (again)
        tickMs: 100,            // the logo loop's period
    },
    diagLogKb: 128,             // mlogo-diag.log, then .1
});
