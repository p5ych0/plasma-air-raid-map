# Air Raid Map for KDE Plasma

This native wallpaper plugin shows the air-raid alerts across Ukraine as
your KDE Plasma 6 wallpaper. It draws the map from live NEPTUN data with
Qt Quick, and it uses no browser. The map updates every 30 seconds. The map
is display-only: desktop icons and mouse actions stay usable.

**Original idea:** [FullyRealist/LivelyAirRaidAlert](https://github.com/FullyRealist/LivelyAirRaidAlert)
shows a live alert map on Windows through Lively Wallpaper. Credit for the
original wallpaper idea belongs to FullyRealist. This project brings the idea
to KDE Plasma 6 on Linux. It draws a native map from NEPTUN's public alert,
threat, and boundary data.

![The air-raid map as the KDE Plasma wallpaper](docs/images/kde-plasma-air-raid-map.png)

KDE Plasma 6 with a panel at the top, live NEPTUN data (16 September 2026,
08:51 UTC).

## Requirements

- KDE Plasma 6 on Linux.
- Internet access to `neptun.in.ua` over HTTPS.

The plugin needs no root access, no browser, no Node.js, and no API key. It
also needs no Qt WebEngine and no background service. It uses the Qt Quick
components that Plasma includes.

## Install

```sh
git clone https://github.com/p5ych0/plasma-air-raid-map.git
cd plasma-air-raid-map
kpackagetool6 --type Plasma/Wallpaper --install package/
```

Right-click the desktop, open **Configure Desktop and Wallpaper**, and choose
**Air Raid Map** as the wallpaper type. Configure each screen separately.

To install a release ZIP, use the same command with the path of the ZIP
instead of `package/`.

### Update

```sh
cd plasma-air-raid-map
git pull
kpackagetool6 --type Plasma/Wallpaper --upgrade package/
```

If Plasma continues to show the old version, log out and log in again. On
systems where the user service `plasma-plasmashell.service` manages Plasma,
you can restart only the desktop shell:
`systemctl --user restart plasma-plasmashell.service`.

### Uninstall

First, select another wallpaper. Then run:

```sh
kpackagetool6 --type Plasma/Wallpaper --remove io.github.p5ych0.airraidmap
```

### What the program changes

`kpackagetool6` installs only the Plasma package
`io.github.p5ych0.airraidmap`. The plugin has no settings of its own, and its
code writes no files.

## What the map shows

- The oblasts and raions (districts) of Ukraine, with the oblast names in
  Ukrainian.
- The red and yellow alert levels from NEPTUN. The map draws red after
  yellow, so a yellow alert cannot hide a red alert.
- Small transparent threat icons at the positions that NEPTUN reports. The
  types are drones, FPV drones, reconnaissance aircraft, cruise missiles,
  ballistic missiles, guided bombs (КАБ), MiG-31K aircraft, and unknown
  threats. A new threat type that the plugin does not know shows the icon
  for unknown threats.
- Each icon is 12 to 16 logical pixels, with no background and no type label.
  A group shows only a small count, such as **×2** or **×3**. A single report
  has no text. Advisory icons are blue.
- An icon turns to its direction only when NEPTUN gives a direction without
  its presumed-course flag. Each icon stays at its reported position. The
  plugin does not predict movement between updates.
- A report outside the map area does not show. The plugin never moves it to
  the edge of the map.
- Reports with a region but no position show in a list at the left, never on
  the map. A long list ends with an overflow count. Advisory reports in the
  list have the label **Спостереження**.
- Top left: the title **ПОВІТРЯНІ ТРИВОГИ**.
- Top right: **Тривоги: HH:MM:SS** and **Загрози: HH:MM:SS · N повідомл.**
  HH:MM:SS is the time of the last successful update of that feed. N is the
  number of active threat reports.
- Bottom left: the legend. Bottom right: **Дані: NEPTUN** and
  **Дотримуйтеся офіційних сигналів тривоги.** (Follow official air-raid
  alerts.)

### Stale data

The map never shows old data as current data. It never shows "no alert"
after a failed request.

- Data is stale after a failed request or an invalid response. It is also
  stale 90 seconds after the last valid response.
- An invalid response never replaces the last valid data. An alert response
  with a region that is not in the boundary files is an invalid response.
- Each valid response replaces all of the previous data of its feed. Threat
  reports that NEPTUN marks as resolved or stale do not show.
- Stale alerts: the alert colors show at 40 % opacity. The status line shows
  **ДАНІ ЗАСТАРІЛИ**. The center of the map shows
  **Немає актуальних даних тривог** and **Повторна спроба автоматично**.
- Stale threats: the map shows no threat icons and no region list. The status
  line shows **Загрози: немає актуальних даних**.
- Before the first valid alert data, the status line shows
  **ОЧІКУВАННЯ ДАНИХ**.
- Without the boundary files (for example, NEPTUN is not available when the
  wallpaper starts), the map shows **Завантаження мапи…**.
- A failure of the threat feed does not stop the alert updates. A failure of
  the alert feed does not stop the threat updates.

## Multiple monitors

- Each screen has its own wallpaper instance. Configure each screen
  separately. Each instance sends its own requests to NEPTUN.
- Each screen gets its own full map, in the size and aspect ratio of that
  screen. The map background fills the whole screen.
- When the size of a screen changes, the map draws again.
- The text follows the desktop area that Plasma makes available, also when
  panels move or change size. The text stays at least 64 logical pixels from
  each screen edge, and 20 pixels inside the desktop area of Plasma.

## Limits

- **A display-only map.** You cannot zoom or pan the map. The map has no
  animation and no sound. The source link **NEPTUN** is the only element of
  the plugin that you can click.
- **Delay.** Each wallpaper instance requests new data every 30 seconds. A
  change in the NEPTUN data shows within 30 seconds plus the time of one
  request. On a slow network, a request can take up to 15 seconds (the time
  limit of a request).
- **Language.** The text on the map is in Ukrainian only.

### Resource use

The plugin runs inside the Plasma desktop shell. It draws the map with the
CPU-backed 2D canvas of Qt Quick. It uses no WebGL and no Chromium, and it has
no animation that runs all the time. The map draws again when new alert or
threat data arrives, when the data becomes stale, or when the screen changes
size.

This repository has no measured CPU or memory values.

## Development

No compilation is required. Tests use Qt Quick Test and `qmltestrunner`.
On Fedora the Qt tools are under `/usr/lib64/qt6/bin/`.

```sh
QT_QPA_PLATFORM=offscreen QT_QUICK_BACKEND=software \
  /usr/lib64/qt6/bin/qmltestrunner -input tests

/usr/lib64/qt6/bin/qmllint package/contents/ui/*.qml
```

For a live-provider smoke test, run the preview separately from Plasma:

```sh
QT_QPA_PLATFORM=offscreen QT_QUICK_BACKEND=software \
  /usr/lib64/qt6/bin/qml tests/preview.qml
```

The preview uses software rendering, requires at least two valid updates from each API,
and saves `/tmp/plasma-air-raid-map-preview.png`. Its temporary five-second
polling interval follows the provider's documented minimum; the installed
wallpaper uses 30 seconds.

For an offline visual fixture covering every threat icon, advisory and
region-only reports, and a threat-feed outage:

```sh
QT_QPA_PLATFORM=offscreen QT_QUICK_BACKEND=software \
  /usr/lib64/qt6/bin/qml tests/preview-threats.qml
```

It saves `/tmp/plasma-air-raid-threat-symbols.png` and
`/tmp/plasma-air-raid-threat-outage.png`. These contain clearly labeled synthetic
data; fixtures are not included in the installed wallpaper.
Append `-- --panels` to the same preview command to simulate panels on all four edges
and save `/tmp/plasma-air-raid-panels.png` for checking text clearance.

Build the installable release ZIP with `python3 scripts/package.py`.
The archive and its SHA-256 checksum are written to `dist/`.

The implementation plan and its decisions are in
[docs/implementation-plan.md](docs/implementation-plan.md).

## Data and terms

- The data comes from [NEPTUN](https://neptun.in.ua/): the alerts, the
  threats, and the oblast and raion boundaries.
- The plugin sends only GET requests. Each wallpaper instance requests
  `/api/v1/alerts` and `/api/v1/threats` at most once every 30 seconds.
- Each wallpaper instance downloads the boundary files when it starts, and
  keeps them only in memory. After a failed download, it tries again at the
  next update.
- This repository does not contain NEPTUN's GeoJSON files. The boundary
  data belongs to its owners (OpenStreetMap and others).
- Each map shows the attribution **Дані: NEPTUN**, with a link to
  `https://neptun.in.ua/`.

See [NEPTUN's API documentation](https://neptun.in.ua/developers) and
[terms](https://neptun.in.ua/api-terms).

NEPTUN is an information aggregator, not an official alert system. The
provider controls the availability and the accuracy of the data.
**Follow official air-raid alerts.**

## Other desktops

- KDE Plasma 6: this project, a native wallpaper plugin.
- GNOME: [gnome-air-raid-map](https://github.com/p5ych0/gnome-air-raid-map),
  a live GNOME Shell extension and a wallpaper updater with a systemd user
  timer.
- Hyprland, Sway, and niri: [wayland-air-raid-map](https://github.com/p5ych0/wayland-air-raid-map),
  a wallpaper updater with a systemd user timer and awww (or hyprpaper on Hyprland).

## Credits and license

- Original live-wallpaper idea: [FullyRealist/LivelyAirRaidAlert](https://github.com/FullyRealist/LivelyAirRaidAlert).
- The map, the data rules, and the threat icons come from the KDE Plasma 6
  version, [p5ych0/plasma-air-raid-map](https://github.com/p5ych0/plasma-air-raid-map).
  The GNOME version, [p5ych0/gnome-air-raid-map](https://github.com/p5ych0/gnome-air-raid-map),
  ports them. The Hyprland, Sway, and niri version,
  [p5ych0/wayland-air-raid-map](https://github.com/p5ych0/wayland-air-raid-map),
  copies the map code of the GNOME version 0.2.0.
- Alert, threat, and map-boundary data: [NEPTUN](https://neptun.in.ua/),
  under its provider terms.
- This project: MIT license. See [LICENSE](LICENSE).

The MIT license of this repository does not relicense provider content or
services.
