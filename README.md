# HA Wallpaper

Home Assistant on your desktop: a Wallpaper Engine web wallpaper with live tiles and themes.
Work in progress — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Development

```
npm install
npm test            # unit tests
npm run typecheck
npm run build       # release build into dist/
npm run we          # dev build into dist-dev/, copy to myprojects/ha-wallpaper-dev, open on a monitor
npm run we -- --release   # release build into myprojects/ha-wallpaper (wiped first, no dev files)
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

Without an address the wallpaper runs in demo mode with made-up data.

## License

MIT. The Archive theme adapts styles from YoRHa Terminal (MIT) — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
