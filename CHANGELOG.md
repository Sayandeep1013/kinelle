# Changelog

## 2.0.1 (2026-12-08)

**Player**
- One set of controls on every server. With Viduki (Multi Embeds), vidfast's own play bar, cast button and Viduki's source picker no longer show through Kinelle's controls. Turning on "Use the player's own controls" still brings them back.
- In phone portrait, a server's title text above the picture no longer covers the top bar.
- The server scan waits up to 35 seconds for a video before trying the next server, so slow phones and TV boxes stop skipping Videasy.

**Search and TV**
- Every search result opens its own details. Before, a result could open a different title with a similar name (for example "Jan Dara" opened "Dara-san of Reiwa").
- On Android TV, Back puts the highlight on the card you opened.

These search, scan and TV fixes come from the original Kinelle by Raito03.

## 2.0.0: Liquid Glass (2026-11-30)

The whole interface was rebuilt in the style of Apple's Liquid Glass. Searching, servers and the player work as before.

**Look**
- Bars, the floating tab bar, player controls, menus and sheets are real glass. They bend the page behind them at the rim (in Chromium: Android, Windows, Chrome, Edge), with a soft gloss and a deep shadow. There are no outlines, and content stays plain underneath.
- Settings → Look → Glass offers Auto, Full, Light or Solid. Auto picks Light on phones and Solid on Android TV and slow devices.
- New brand mark (the crescent and play, redrawn) and new app icons, splash and TV banner.
- Phosphor icons throughout; avatars and eras are drawn as glossy orbs.
- iOS-style settings with coloured section tiles, grouped rows, switches and white selected pills.
- The detail page has a full-bleed backdrop with parallax, season pills and episode rows.
- The player has its controls in glass groups, a plain seek bar that never blurs subtitles, and a glass server menu, settings panel and episode sheet.

**Navigation and speed**
- Pages cross-fade, and the poster you tap flies into its detail page.
- Pages load in the background after launch, so they open without a spinner.
- Back returns to the same scroll position, with search results served from memory.
- A new search keeps the old results visible, dimmed, until the new ones arrive.

**Waiting and error states**
- Skeletons are shaped like the content that is coming.
- A network failure shows "Couldn't reach the catalog" with Try again. Before, it said there were no results.
- The player shows a "Loading from …" veil and offers another server after 12 seconds.
- Server scans show how far they have got ("3 of 9 tried").
- New pages for unknown addresses and for screens that crash.

**Releases**
- Android builds are now signed with one permanent key, so every version installs as an update. Install this version over 1.0.0 only after uninstalling the 1.0.0 build, which used a different key.
- The update check follows this repository's releases.

## 1.0.0 (2026-11-29)

The original Kinelle by [Raito03](https://github.com/Raito03/kinelle), with its pixel-art look. See that repository for its history.
