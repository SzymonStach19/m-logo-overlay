# M Logo Place (`szs-logo-slot`)

The part of M Logo Overlay that gives the logo a place of its own on the cluster: the one BMW's turn arrow has during a
route, and the car's own badge without one. There BMW's own widget (media, trip, range) stays on the cluster beside the
logo, with BMW's map and with Waze. Without this part the logo goes over Waze's map or over the whole cluster, and over the
whole cluster BMW takes its widget away.

For iDrive 7 and cluster-render 0.10.0. The Store installs it together with the app. With another version of cluster-render
in the car it does nothing: the installed one runs.

## What it does in the car

Apps draw on the cluster through one service, [cluster-render](https://github.com/robertnisipeanu/idrive-apps) by Robert
Nisipeanu. It had no way to draw in the turn arrow's place, so this part ships cluster-render 0.10.0 with that added, and
has `cluster-render.service` start it. The installed files are not touched.

| File | What |
|---|---|
| `cluster-render`, `cluster-render-idrive7` | the modified renderer (it calls itself `0.10.0+badge` in its log) |
| `50-szs-logo-slot.conf` | the drop-in that has `cluster-render.service` start `start-cluster-render` |
| `start-cluster-render` | becomes the modified renderer, or the installed one: when the Store has installed another version of cluster-render since, while this part is being removed, and for the rest of the drive when the modified one has started three times within a minute |
| `activate`, `deactivate`, `check.sh` | run by the Store after the install and before the removal: the change takes effect at once, is checked, and is taken back if the check fails |

Removing **M Logo Place** in the Store (after M Logo Overlay, which needs it) puts the installed renderer back. `guide_badge = 0` in
`/var/opt/cluster-render/cluster-render.local.conf` turns only the new place off.

## The rules of that place

- **BMW's seat-belt warning goes first.** It uses the same place. Shown there, or with no route put there at all, it has
  the logo off the cluster at once; the logo comes back by itself when the warning goes. It is never taken off the cluster.
- Nothing but BMW's turn arrow is ever put behind the logo, and that only while the app's *BMW's turn arrow* is set to
  *Logo instead*.
- After a lock (a door opened) the logo comes back with the slot.
- With no logo on it the place is what it was: BMW's turn arrow hidden under Waze's map, left alone otherwise.

## Source

`source/cluster-render-0.10.0+badge.tar.gz` is the whole program as built, `source/badge.patch` the change alone, against
commit `ecc91f4` of `robertnisipeanu/idrive-apps`. To build: unpack it and run `make target` (Docker; its README.md,
"Building"), then copy `build/target/cluster-render` and `build/target/cluster-render-idrive7` into `package/`. `make test`
runs its tests; those of the new place are `badge_*` in `test/slots_test.cpp` and `badge_target` in
`test/service_test.cpp`.

The tests of the scripts here: `test/szs-logo-slot/` (run by `tools/check.sh`).

GPL-3.0-or-later (`package/COPYING`, `package/NOTICE`). Not affiliated with BMW, nor with the author of cluster-render.
