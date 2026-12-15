# Hestia — Home Assistant Wallpaper

Home Assistant on your desktop. Hestia is a [Wallpaper Engine](https://www.wallpaperengine.io/) web wallpaper
that shows and controls your home with live tiles, laid out like a Home Assistant dashboard and edited
right on the wallpaper.

![Hestia showcase](docs/media/hestia.gif)

▶ **[Get it on Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3854359417)** · **[Video showcase on YouTube](https://youtu.be/q3FX1jnBEWQ)**

## Features

- **Tiles** for lights (brightness, colour), switches, fans and automations, covers, media players, cameras
  (live picture, pan/tilt arrows), sensors with charts, gauges and rings, weather with a forecast,
  calendars, to-do lists, the logbook, buttons for scripts and scenes, selects, numbers, RSS news with
  a built-in article reader, images and maps, lists of many entities (birthdays, batteries), text, and
  links between cards and boards.
- **Popup windows**: any section can pop up over the board when an entity changes, such as a doorbell,
  an intercom or a motion sensor. Its tiles work in the window, so a door button or a camera is one click
  away. The section can also stay off the board and show only as a popup.
- **Notifications** from Home Assistant: a counter next to the clock and a list to read and dismiss them.
- **Templates**: text tiles and the board heading accept Home Assistant templates, such as
  `{{ states('sensor.outside_temperature') }}°C outside`.
- **[GLaSSIST](https://github.com/SmolinskiP/GLaSSIST) voice assistant**: while you talk to it, the
  wallpaper turns into its full-screen animation, with the reply as text, in the style of your theme.
- **Editor on the wallpaper**: boards, cards, sections and tiles, drag and drop, undo/redo, an on-screen
  keyboard (Wallpaper Engine passes no keystrokes to wallpapers). Nothing is saved until you press Done.
- **Ten themes**: Archive, Glass, Graphite, Onyx, Weather, Hacker, Cyber, Retro CRT, E-ink and Blueprint.
  Each has its own colours, effects, boot sequence, sounds and settings, and any of them can react to the
  weather from Home Assistant.
- **Stored in Home Assistant**: boards and settings live in Home Assistant, so every PC shows the same ones.
  Each monitor can show a different board.
- **Now playing** from Wallpaper Engine's media integration, with an audio visualizer.
- A board heading that shows the board name, your own text, or a field from a JSON or XML document on the
  web (a daily quote by default).

### Ten themes

Every theme has a dark and a light variant.

<details open>
<summary>Dark</summary>

![All ten themes, dark](docs/media/themes-dark.jpg)

</details>

<details>
<summary>Light</summary>

![All ten themes, light](docs/media/themes-light.jpg)

</details>

Each theme has its own boot sequence:

![Boot sequences: Retro CRT, Blueprint, Hacker, Archive](docs/media/boot-sequences.jpg)

### Screenshots

| | |
|---|---|
| ![Weather theme](docs/media/weather-home.jpg) | ![Archive theme](docs/media/archive-home.jpg) |
| ![Media player](docs/media/weather-media.jpg) | ![Chart in a details window](docs/media/weather-chart.jpg) |
| ![Cameras](docs/media/cameras.jpg) | ![News reader](docs/media/news-reader.jpg) |
| ![Robot card](docs/media/onyx-robot.jpg) | ![Robot map](docs/media/robot-map.jpg) |
| ![Energy](docs/media/energy.jpg) | ![Finance](docs/media/finance.jpg) |
| ![On-screen keyboard in the settings](docs/media/keyboard.jpg) | ![Media player in Archive](docs/media/archive-media.jpg) |

## Setup

1. Subscribe to the wallpaper on the Steam Workshop and apply it.
2. In Home Assistant, create a long-lived access token: your profile > Security > Long-lived access tokens.
   Wallpaper Engine stores properties in plain text, so create the token for a separate Home Assistant
   user made for the wallpaper.
3. In the wallpaper's properties enter the Home Assistant address (for example `http://192.168.1.10:8123`)
   and the token.
4. Press the pencil next to the clock to edit. The first board is made from your Home Assistant areas.

Without an address the wallpaper runs a demo with made-up data.

### Wallpaper properties

| Property | What it does |
|---|---|
| Home Assistant address, token | The connection. Empty address = demo. |
| View only | Shows the home without switching anything. |
| Board name for this monitor | Picks a board per monitor; empty = the first one. |
| Hide the edit button on this PC | Locks the layout on this PC. |
| Board position, width, size, gap above, taskbar height | Where the board sits on the screen. |
| Language | Auto, English or Polish. |
| Sound folder | Your own sound files, named after the sound: `select`, `confirm`, `open`, `close`, `tab`, `boot`, `bootline`, `error`, `cursor`, `back`, `key`. |
| Audio sensitivity, boost quiet audio | The Now playing visualizer. |
| GLaSSIST full-screen animation, port | Off, Animation, or Animation and reply. See below. |

Theme, effects, boot sequence, sounds, clock format and weather are set in the wallpaper itself
(edit mode > Settings) and saved in Home Assistant.

### Popup windows

In edit mode, every section has a **Popup** button. Pick the entity that opens the window, the state it
changes to (or any event, for event entities), how long the window stays, and whether the section also
shows on the board. Scripts and automations pop up on every run, which suits a doorbell that only runs a
script. **Show now** previews the window.

### GLaSSIST

![GLaSSIST on the Hestia wallpaper](docs/media/glassist.gif)

[GLaSSIST](https://github.com/SmolinskiP/GLaSSIST) 3.13 or newer, running on the same PC, can draw its
animation on the wallpaper instead of in its own window:

1. In GLaSSIST: **Settings → Advanced → Animation output**, choose **Wallpaper only** or
   **GLaSSIST window and wallpaper**, save and restart GLaSSIST.
2. In the wallpaper's properties: **GLaSSIST full-screen animation**, choose **Animation** or
   **Animation and reply**. Keep the port at `8765` unless you changed it in GLaSSIST.
3. For the reply text, also turn on **Show response text on screen** in GLaSSIST.

The wallpaper shows the animation you picked in GLaSSIST and switches when you pick another one.

## Development

```
npm install
npm test            # unit tests
npm run typecheck
npm run build       # release build into dist/
npm run we          # dev build into dist-dev/, copy to myprojects/ha-wallpaper-dev, open on a monitor
npm run we -- --release   # release build into myprojects/hestia (wiped first, no dev files)
```

`npm run we` reads `we.local.json` (not committed):

```json
{ "weDir": "E:/steam/steamapps/common/wallpaper_engine", "monitor": 2, "dev": true }
```

Dev builds load an optional `dev.local.js` (not committed, never in release builds) so you do not
have to type the address and token into the wallpaper's properties while testing:

```js
window.HAW_DEV = { haurl: "http://192.168.1.10:8123", hatoken: "..." };
```

Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

MIT. The Archive theme adapts styles from YoRHa Terminal (MIT) — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
