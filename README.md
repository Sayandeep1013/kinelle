# Kinelle

**Movies and TV, beautifully.** Kinelle searches any film or show and plays it from free embed servers, with its own player controls on Android and desktop. This edition is a full **Liquid Glass** redesign: Apple-style glass that bends the page behind it, Phosphor icons and smooth transitions on every screen.

**Download:** [the latest release](https://github.com/Sayandeep1013/kinelle/releases/latest), with the Android APK (phones and Android TV), Windows, macOS and Linux. There is also a [download page](https://sayandeep1013.github.io/kinelle/).

Android builds are signed with one permanent key, so every new version installs as an update and keeps your history and My List.

## What's in it

**Look and feel**
- **Liquid Glass**:
  - The header, the floating tab bar, player controls, menus and sheets are glass that refracts the page behind it at the rim. This uses SVG displacement in Chromium: Android WebView, WebView2, Chrome and Edge.
  - The glass has a soft gloss and a deep shadow. Content stays plain underneath.
  - Settings → Look → Glass picks Auto, Full, Light or Solid. Solid is the fastest on older phones.
- **8 colour eras**: Monochrome, Neon Tokyo, Ember, Voltage, Rainfall, Midnight (default), Daybreak Radio and Cathedral. Each era tints the accent and the light behind every screen.
- **Smooth navigation**:
  - Pages cross-fade, and the poster you tap flies into its detail page.
  - Pages are fetched ahead, so they open without a spinner.
  - Back returns to the same place, with your results already there.
- **Every waiting state is designed**:
  - Loading skeletons are shaped like the content that is coming.
  - The player shows a "loading from…" veil and offers another server when one is slow.
  - Server scans show their progress, and there is a retry when the network fails.
  - A broken screen recovers instead of going blank.
- **Phones, laptops and TV**:
  - Phones get a floating tab bar that shrinks as you scroll.
  - Wide screens get a segmented tab bar.
  - Android TV gets D-pad navigation.

**Watching**
- **Search** through IMDbOT (with JustWatch details), with Stremio's Cinemeta catalog as a keyless backup. Recent searches appear as chips.
- **Voice search** from the mic beside the search bar. It uses the Web Speech API in browsers and Android's speech dialog in the app, with no microphone permission. The speech service may send audio to its provider.
- **9 embed servers**, switchable in the player, each with an ad label.
- **Server scan**: when a title opens, the app tries the servers one by one until one really has it, stops there, and remembers it for that title.
- **Kinelle's own player controls** (Android and desktop apps):
  - Seek bar and skip from 5 to 60 s.
  - Speed from 0.25 to 3×, and volume up to 200%.
  - Subtitles from the player's tracks or a .srt/.vtt file, with delay, size, colour and position.
  - Quality from the stream's playlist; fit, zoom, brightness, contrast and colour.
  - Jump to a time, step frame by frame, and A-B repeat.
  - Sleep timer, auto-next episode and VLC-style keys.

  The controls work through `public/player-bridge.js`, which the apps inject into every frame. A web page can't reach inside a cross-origin player, so the browser version keeps the provider's controls.
- **Continue Watching**, **Recently opened** and **My List**, with resume for every server in the apps.
- **Detail screen** with a full-bleed backdrop, synopsis, cast, an in-app trailer, season pills and episode rows.
- **Update prompt** when a newer release is published here.
- **Back that works** with the on-screen button, Android Back and gestures, and the TV remote.
- **Ad protection in the Android app**: popups, redirects out of the app and known ad hosts are blocked.
- **Desktop app** for Windows, macOS and Linux with Tauri (`src-tauri/`).

## Where it comes from

Kinelle was started by **[Raito03](https://github.com/Raito03)**. The original app, with its own pixel-art look, is at **[Raito03/kinelle](https://github.com/Raito03/kinelle)**: check it out.

This repository is my own edition. It keeps up with the original's backend and system work (servers, search, the player bridge, guards) and rebuilds the whole UI as Liquid Glass. The player bridge, server scan and many fixes were also offered back to the original ([PR #1](https://github.com/Raito03/kinelle/pull/1)). The design notes are in [`docs/UI.md`](docs/UI.md), and what was taken from upstream and when is logged in [`docs/UPSTREAM.md`](docs/UPSTREAM.md).

## Tech stack

React 19, TypeScript, Vite, Material UI 7, React Router, Capacitor 8, Tauri 2. Icons: [Phosphor](https://phosphoricons.com) (MIT). Font: Inter.

## Getting started

Needs Node.js 22+.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

```bash
npm run build      # output in dist/
npm run lint
```

## Tests

```bash
npm test               # unit tests (Vitest)
npm run test:e2e       # browser smoke test (Playwright, outside services faked)
npm run test:android   # JVM tests for the Android ad guard (needs JDK 21)
npm run test:desktop   # Rust tests for the desktop guard (needs Rust)
```

To try a change on a phone with the real native side, run CI by hand (Actions → CI → Run workflow):

- **side_by_side:** a standalone test APK that installs beside the real app as `com.kinelle.app.dev`. Each build has a new debug key, so uninstall the previous one first.
- **dev_server=http://127.0.0.1:5173:** the same, but it loads the Vite dev server over `adb reverse tcp:5173 tcp:5173`. Start Vite with `--host 127.0.0.1`.
- **signed_release:** the real app (`com.kinelle.app`), signed with this project's permanent key. It installs as an update.

These are a safety net. Before calling a change done, also use the app by hand in the browser, then on the phone emulator, then on the TV emulator, with real servers.

## Android

Needs JDK 21 and the Android SDK (set `ANDROID_HOME`).

```bash
npm run android:build            # web build + capacitor sync
cd android
JAVA_HOME="path/to/jdk-21" ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Embed servers

Defined in `src/lib/peachify.ts`, in menu and fallback order. "Desktop" is desktop Chrome on 2026-11-28; "Ads" is ad requests the Android app blocked in 2 minutes and 10 taps on the phone emulator on 2026-11-29 (no server got a popup, redirect or app switch through). These services change often.

| Server | URL | Desktop | Ads (blocked) |
| --- | --- | --- | --- |
| Videasy (default) | `videasy.xyz/embed/{movie/id \| tv/id/s/e}` | Played. Sends no progress | Many (80) |
| Viduki (Multi Server) | `viduki.net/1/...` | Played. Reports progress | Few (1) |
| Viduki (Multi Language) | `viduki.net/2/...` | Played | Few (1) |
| VidSrc | `vsembed.ru/embed/...` | Played | Some (7) |
| Viduki (Multi Embeds) | `viduki.net/3/...` | Played, opened a popup | Some (13) |
| Viduki (Premium) | `viduki.net/4/...` | Played, opened a popup | Few (3) |
| 2Embed | `2embed.cc/embed/...` | Played, opened several popups | Didn't load |
| 111Movies | `111movies.net/...` | Stuck fetching | Some (12) |
| Peachify | `peachify.top/embed/...` | Refused to connect | Didn't load |

Stuck-player switching is on for Videasy and Viduki 3 and 4, whose video requests the app could see; players request no video until play is pressed.

VidLove and VidSrc 2 were removed because their domains no longer resolve.

Players can't be sandboxed: they refuse to play.

## Ads

- **Android app:** only the app can be the full page; popup windows are dropped; links that open the browser or another app are refused; ad hosts are blocked with domain rules from EasyList, downloaded at runtime. Some ads drawn inside a player can still appear.
- **Desktop app:** players can't replace the app, open popups or download files. Ad requests inside a player aren't filtered.
- **Browser:** a web page can't stop a cross-origin player from opening a popup tab. The player page asks before it is redirected away. A browser ad blocker such as uBlock Origin helps.

EasyList is by [The EasyList authors](https://easylist.to/), used under CC BY-SA 3.0.

## Project structure

```
src/
  components/   Layout, glass (Glass.tsx), icons, brand mark, player/, settings/
  hooks/        search, back navigation, server scan, redirect guard, scroll memory
  lib/          search APIs, embed servers, progress, storage, themes,
                glass tiers (glass.ts), refraction (liquidGlass.ts), transitions
  styles/       liquid.css: glass, ambient light, skeletons, motion
  pages/        Search, Detail, Player, Watching, Settings, Not found
android/        Capacitor project; ad guard in app/src/main/java/com/kinelle/app/
src-tauri/      Tauri desktop app; guard in src/guard.rs
scripts/brand/  app icons, splash and TV banner (node scripts/brand/build.mjs)
docs/           UI.md (design), RELEASING.md, UPSTREAM.md
tests/          unit/ and e2e/
```

Releases: see [`docs/RELEASING.md`](docs/RELEASING.md) and [`CHANGELOG.md`](CHANGELOG.md).

## Disclaimer

Kinelle is a front end that brings together publicly available third-party services. It does not host, store, upload, transcode or distribute any video or other media, and it runs no servers of its own.

- **What it uses:** catalog and search data from public APIs (IMDbOT, JustWatch data through IMDbOT, Stremio's Cinemeta, YouTube trailers) and video players embedded from third-party websites (the servers listed above). Most of these need no API key. All media is loaded directly from those services into your browser or device.
- **Who is responsible for content:** each third-party service is solely responsible for what it hosts and serves, and for whether it has the rights to do so. Kinelle has no control over, and makes no claims about, the availability, accuracy, legality or safety of their content.
- **No affiliation:** Kinelle is not affiliated with, endorsed by or sponsored by any of these services, or by any studio, network or rights holder. Titles, posters and trademarks belong to their owners.
- **Use:** this project is shared for personal and educational purposes. You are responsible for making sure your use complies with the laws of your country, including copyright law, and with the terms of the services involved.
- **Copyright concerns:** Kinelle doesn't hold any content, so takedown requests should go to the service that hosts it. If you believe a link or embed in this project points to infringing material, open an issue and the reference will be removed promptly.
- **No warranty:** the software is provided "as is", without warranty of any kind (see the license).

This disclaimer is not legal advice.

## License

The app's source code is released under the [MIT License](LICENSE).

The license covers this project's own code only. It grants no rights to the films, shows, posters, trailers or other content shown through the app, which belong to their owners and are served by the third-party services described in the disclaimer above. EasyList, downloaded at runtime by the Android app, is used under CC BY-SA 3.0 (see Ads).
