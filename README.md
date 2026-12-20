# M Logo (`szs_mlogo`)

An app for iDrive 7 (MGU) that **puts the M logo on BMW's own instrument cluster** (KOMBI). It is for the plug-in hybrids,
where the logo cannot be coded on, and was made for the X5 xDrive45e (G05). Everything but the logo stays BMW's cluster.
Up to version 0.2.0 it was called M Logo Overlay.

![The M logo on the cluster](docs/preview.png)

## Where the logo is

Since version 0.2.0 the logo has **a place of its own: where BMW shows its turn arrow**. So BMW's own widget (media, trip
computer, range) stays on the cluster beside the logo, with BMW's map and with Waze. During a route the logo either stands in
for BMW's arrow or makes room for it, as you like (the setting *BMW's turn arrow*).

That place comes with **M Logo Place**, which the Store installs together with the app. It is `cluster-render` 0.10.0, the
program that draws on the cluster for every app, with this one place added. More about it:
[`native/szs-logo-slot`](native/szs-logo-slot/README.md).

With another version of `cluster-render` in the car the logo goes where it used to: over Waze's map, and without Waze over the
whole cluster. Over the whole cluster BMW takes its widget away, so if the widget matters more to you than the logo, set
*BMW's widget* to *Keep it*.

## Settings (centre screen)

| Page | Setting | What it does |
|---|---|---|
| Home | **M logo on the cluster** | the logo on or off (off until you turn it on) |
| Home | **Height** | how far the logo's centre is above the cluster's bottom edge, 20 to 700 px in 10 px steps (550 by default) |
| Home | **Left / right** | how far it is from the middle of the cluster, −800 to +800 px in 10 px steps (0, the middle, by default) |
| Home | **Size** | the logo's height, 24 to 124 px (40 by default) |
| Look | **Brightness** | 20 to 100 % |
| Look | **Shadow** | *Off*, *Light* (the default: a soft shadow down and to the right) or *Strong* (a dark halo all round, as BMW's eDrive badge) |
| Look | **When to show** | *Always*, *Not in Sport modes* or *Sport and above* |
| Look | **BMW's turn arrow** | during a route: *Logo instead* (the default) or *Keep it* (the logo makes room for the arrow) |
| Look | **BMW's widget** | when the logo has no place of its own: *Logo first* (the default) or *Keep it* (the logo only where the widget stays) |
| Safety | | the signals, where the logo is, and what can switch it off |

Height and Left / right are kept in the app's own file (`place.json`), not in the iDrive settings: the kit turns every number
setting into a list in BMW's menu, one row per value, and a list of 73 values in 0.1.2 left the iDrive controller dead in the
app. The − / + buttons on Home change them, and the logo moves at once.

![A bigger logo, lower down (Height 360, Size 96)](docs/preview-big.png)

## What goes before the logo

- **BMW's seat-belt warning** uses the same place as the turn arrow. When BMW wants to show it, the logo goes, and comes back
  by itself once the warning is gone.
- **Horology Cluster and M Hybrid Cluster**, the apps with a whole cluster of their own: the logo goes while they are up and
  comes back 5 s after. Small indicators (Eco Quest's, for example) stay beside the logo.
- A file named `DISABLE` in the app's data folder switches the logo off, and 5 errors within 10 s switch it off until you turn
  it off and on again.

## Status

In the car (X5 xDrive45e) the logo and BMW's widget show together with BMW's map and with Waze, and during a route the logo
stays in the turn arrow's place. The seat-belt warning has so far been checked on a computer only.

## Install and remove

Add this repository to the MGU Store and install **M Logo**; M Logo Place comes with it. Then: the app → Home → *M logo on the
cluster*. Eco Quest up to version 0.4.0 has an M logo of its own: update it or turn that one off, or there will be two.

To remove it: Store → M Logo → Remove, then M Logo Place → Remove, which puts the usual `cluster-render` back. Never kill or
restart the app by hand.

## For developers

```bash
tools/check.sh                      # Node 8 syntax, the pinned cluster-render client, the tests
python3 tools/make-logo.py          # tools/m-logo.png -> apps/szs_mlogo/logo_px.js
node tools/preview.js <file.png> [Height] [Size] [off|light|strong] [Left / right]
```

The logo is one small picture (`apps/szs_mlogo/mlogo.js`) that the app sends to `cluster-render` (`output.js`); `spot.js` picks
its place.

## The logo and licences

The M logo is a trademark of BMW AG. It is here only so that the owner of a BMW can see it on their own cluster. This is an
unofficial app, not affiliated with BMW. The code is under the MIT licence (`LICENSE`; the kit is from
pinguinooo/idrive7-apps), `cluster_render_client.js` under MPL 2.0 (`apps/szs_mlogo/NOTICE`), and `native/szs-logo-slot` under
GPL 3.0 or later, because it contains a modified `cluster-render` by Robert Nisipeanu
(`native/szs-logo-slot/package/NOTICE`, its source in `native/szs-logo-slot/source`).
