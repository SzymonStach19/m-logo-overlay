# M Logo Overlay (`szs_mlogo`) 0.2.0

The M logo on BMW's own cluster (plug-in hybrids cannot code it on). One small picture through cluster-render: in the place
of BMW's turn arrow where the service offers it (the Store's M Logo Place, `native/szs-logo-slot`, installed with the app),
else over Waze's map, else over the whole cluster. See the repository README (Polish) for everything else.

| File | What |
|---|---|
| main.js | the loop: settings, the drive mode, the place, decide, show / hide, the pages |
| spot.js | pure: which of the three places, and the service's status text (who is on the map, which other cluster is up) |
| mlogo.js, logo_px.js | the logo's picture: size, shadow, brightness (logo_px.js: tools/make-logo.py) |
| output.js | the one layer on cluster-render |
| place.js | Height and Left / right in <data dir>/place.json (10 px steps; not app.json, whose number settings become BMW menu lists) |
| logic.js | pure: drive mode, When to show, decide() |
| safety.js, diaglog.js | guard, kill file, error trip; the diag log |
| pages.js, ui.js | the centre screen |
| cluster_render_client.js | pinned, unmodified (NOTICE) |
