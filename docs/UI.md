# Kinelle UI: Liquid Glass

This is the look of this repository (Sayandeep1013/kinelle, `main`). The original app ([Raito03/kinelle](https://github.com/Raito03/kinelle)) and the `ux-overhaul` branch (PR #1 to it) keep the pixel look. Logic (servers, player bridge, progress, guards) is shared with the original; everything visual here is this edition's own.

## Direction

Apple's Liquid Glass (iOS 26 / macOS 26), adapted to a dark streaming app on Android (WebView) and Windows (WebView2).

- **Two layers.** Content (posters, backdrops, episode rows, settings rows, text) sits on the ambient background with no glass. Controls float above it in glass: the header, the tab bar, player controls, menus, sheets, dialogs, toasts and back buttons.
- **No glass on glass.** A button inside a glass surface is a plain translucent fill. The theme enforces this: outlined buttons inside menus, popovers, dialogs and drawers lose their glass, and the refraction engine skips any glass element nested in another.
- **Tint only the primary action.** Play, Resume, Try again and Scan again use the era accent. Everything else is untinted glass or white-on-dark.
- **Capsules and concentric corners.** Bars and buttons are capsules. Sheets use 28–30px corners, menus 20px and cards 16px.
- **Selected means white.** Season pills, option choices and segmented controls show the chosen item as white with dark text, as iOS does.

## Where things live

| Piece | File |
|---|---|
| Glass, ambient light, skeletons, splash, View Transitions, motion tokens | `src/styles/liquid.css` |
| Glass tiers (Full / Light / Solid), sx presets (`glassSurface`, `glassIconButton`, `innerButton`, `surface`, `POSTER_GRID`) | `src/lib/glass.ts` |
| Refraction engine (SVG displacement per element) | `src/lib/liquidGlass.ts` |
| MUI theme (type scale, buttons, sheets, iOS switch, slider) | `src/theme.ts` |
| Icons (Phosphor plus our ±10s skip icons) | `src/components/icons.tsx` |
| Brand mark (era-coloured) | `src/components/BrandMark.tsx` |
| App icons, splash PNGs, TV banner, favicon | `scripts/brand/build.mjs`, then `npx tauri icon src-tauri/icons/app-icon-1024.png` |
| Avatars (gradient orbs with glyphs; ids kept from the pixel set) | `src/components/avatars/` |
| Page changes, shared poster, preloadable lazy pages | `src/lib/transitions.ts`, `src/hooks/useSmoothNavigate.ts` |
| Scroll memory across Back | `src/hooks/useScrollMemory.ts` |
| Loading, empty and error states | `PageSkeleton.tsx`, `EmptyState.tsx`, `ErrorBoundary.tsx` |

## The glass

Each glass surface is built from four parts:

1. **Refraction (Chromium only).** `liquidGlass.ts` finds every `.liquid`, `.glass`, popover, dialog and drawer paper. For each size and shape it builds a displacement map in pixels: flat in the middle, and pulling the backdrop inward across a rim about a third of the short side wide, so lines bend around the edge. The pull stays under 0.58× the rim width so the image never folds over. The filter runs a light blur, the displacement, saturate, then a small brightness lift.
   - Bars and buttons are clear: about 1.2px of blur on Full and none on Light (phones). The bending carries the look, not frost.
   - Menus, sheets and dialogs are frosted (blur 10px), because they carry text over anything.
   - Maps are cached by size, shape and tier, and are rebuilt only when a ResizeObserver reports a new size. Surfaces larger than about 1.4 Mpx are skipped.
2. **Gloss.** `--glass-sheen` is a soft reflection band across the top plus light gathering at the bottom.
3. **Inner light.** `--glass-rim` is soft glows inside the top-left and bottom-right edges.
4. **Soft, deep shadow.** `--glass-shadow`.

**No outlines.** No strokes, hairline rings or white borders on glass or on content. The user rejected them as out of place: Apple's edge light comes from the bending.

**The selected tab** (`GlassLens` in `components/Glass.tsx`, class `.lens`):
- A soft light capsule under the active tab's accent icon and white label. It glides between tabs on the spring and swells slightly as it lands.
- No magnification: on the phone, a magnifying lens warped the icon.
- Bars draw their glass as a `GlassLayer` sibling *behind* their content, so the bar's content and its capsule never sit inside a backdrop root.

**Selected pills** (`pearl` in `lib/glass.ts`) are solid white with a soft shadow.

Outside Chromium (macOS and Linux desktop builds use WebKit, and Firefox), no filter is attached. The CSS fallback `blur(18px) saturate(180%)` is used, 

**Tiers** are set on `html[data-glass]` and chosen in Settings → Look → Glass:

- **Auto** resolves as follows:
  - **Solid** when Reduce Transparency is on, on Android TV, or on devices with ≤4 cores or ≤3 GB of RAM.
  - **Light** on phones and other touch-first devices.
  - **Full** on computers.
- **Light:** lighter blur and a gentler lens.
- **Solid:** no blur and no refraction. Bars become near-opaque. This is the fastest tier.

**Pitfall: backdrop roots.** Never put `view-transition-name`, `filter`, `opacity < 1`, `mask`, `mix-blend-mode` or `backdrop-filter` on an *ancestor* of a glass surface. Any of these makes that ancestor a backdrop root, and the glass inside it stops seeing the page: it looks merely transparent. This is why the header and tab bar have no `view-transition-name`.

## Motion

- **Tokens:** `--ease-out: cubic-bezier(0.32, 0.72, 0, 1)` and `--spring` (a `linear()` spring with bounce ≈ 0.15). Durations are 160ms (press), 300ms (enter) and 450ms (bars and sheets).
- **Page changes:** a View Transition cross-fade of 260ms, opacity only. The tapped poster carries `view-transition-name: poster` into the detail page, which shows the same image at once (`location.state.poster`) while its own details load.
- **Press feedback:** scale to 0.92–0.97 on everything tappable.
- **Tab bar and segmented controls:** the selection pill slides with the spring. The phone tab bar shrinks while scrolling down and returns on the way up.
- **Reduced motion:** turns off entrances, shimmer, parallax and View Transitions.

## Screens and in-between states

| Screen / state | What it does now | File |
|---|---|---|
| Launch splash | The mark materialises out of an accent glow and lifts away (1.26s, once per session, never blocks input) | `Splash.tsx` |
| Page code loading | A page-shaped skeleton that fades in only after 180ms; pages are normally preloaded right after launch, so it rarely shows | `PageSkeleton.tsx`, `App.tsx` |
| Screen crash | A recovery card with Reload instead of a blank page | `ErrorBoundary.tsx` |
| Unknown address | "This page doesn't exist", with Go to Search | `NotFoundPage.tsx` |
| Home, first run | Mark with glow, a large title and an explanation | `SearchPage.tsx` |
| Home, with library | Greeting, large title, recent-search chips, then Continue Watching, Recently Opened and My List rails | `SearchPage.tsx` |
| Typing a search | Spinner in the field during the 650ms pause; Enter searches at once; a clear button | `SearchField.tsx` |
| Searching (first time) | Poster skeletons the same shape as the cards | `SearchPage.tsx` |
| Searching (new query) | Old results stay, dimmed, with a thin top progress bar | `SearchPage.tsx` |
| Results | Grid of posters (content layer), type tag, year and rating dot | `SearchPage.tsx`, `PosterCard.tsx` |
| Opening a result | Spinner on the card while the TMDB id resolves, then the poster flies to the detail page | `PosterCard.tsx` |
| No results | "No matches for …", tips, and recent searches as chips | `SearchPage.tsx` |
| Search failed (network) | "Couldn't reach the catalog", with Try again (previously this wrongly said "no results") | `SearchPage.tsx` |
| Back to results | Results come from cache at once and the scroll position is restored | `useIMDbSearch.ts`, `useScrollMemory.ts` |
| Detail, loading | Handed-over poster, blurred poster as the backdrop, and skeletons for text and episodes | `DetailPage.tsx` |
| Detail | Full-bleed backdrop with parallax that fades into the ambient light; tinted Play/Resume; glass My List, Trailer and Restart; synopsis with More; season pills; episode rows; cast | `DetailPage.tsx` |
| Detail, no data | "Details … aren't available right now. You can still play it." | `DetailPage.tsx` |
| Trailer | Glass dialog with a 16:9 video and a glass close button | `DetailPage.tsx` |
| Player, frame loading | A black veil saying "Loading from <server>"; after 12s, "This server is slow" with Try another server | `PlayerPage.tsx` |
| Player, scanning servers | Glass toast showing a determinate progress bar ("3 of 9 tried"), with Stay here and Skip | `ScanBanner.tsx` |
| Player, asking | "Is it playing?", with Yes and a tinted Next server | `ScanBanner.tsx` |
| Player, none found | "No server has it right now", with a tinted Scan again | `ScanBanner.tsx` |
| Player controls | Clear-glass top bar buttons. The bottom has a plain seek bar (never glass, so subtitles stay sharp) and glass groups: transport (±skip, white play/pause, next and previous episode), volume, and options (speed, quality, CC, settings, full screen) | `ControlDock.tsx`, `PlayerPage.tsx` |
| Player OSD | A glass pill for seek, play and sleep notices | `PlayerPage.tsx` |
| Server menu | Glass menu with a found/failed mark per server, ad-level pills and a tinted Find a working server | `ServerToggle.tsx` |
| Player settings | Glass popover growing from its button (a side sheet on short screens), with a sliding segmented tab bar | `PlayerSettings.tsx` |
| Episodes | Inset glass side sheet with season select, an episode list or stepper, and previous/next | `PlayerPage.tsx`, `EpisodeList.tsx`, `EpisodeDial.tsx` |
| Watching | Large title, sections with counts, Clear History; empty state "Nothing here yet" | `ContinueWatchingPage.tsx` |
| Settings | Large title. Sections have iOS-style coloured glyph tiles and inset grouped rows with hairlines. Era orbs, a Glass tier option, avatar orbs, iOS switches and white-selected option pills. A sticky section menu on wide screens | `SettingsPage.tsx`, `settings/*` |
| Dialogs (clear history, update) | Glass sheets with 28px corners; Cancel/Later are plain fills, Delete/Update tinted | theme `MuiDialog` |
| Voice search | The mic fills with the accent and a ring breathes while listening; status in a glass bubble | `VoiceSearchButton.tsx` |
| Header / tab bar | A floating glass capsule header (brand, search, and segmented nav on wide screens), plus a floating glass tab bar on phones and TV, with scroll-edge fades | `Layout.tsx` |

## References used

- Apple HIG, Materials: https://developer.apple.com/design/human-interface-guidelines/materials
- WWDC25 "Meet Liquid Glass" (219) and "Get to know the new design system" (356)
- Apple, Adopting Liquid Glass: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- kube.io, Liquid Glass in the browser (refraction with SVG): https://kube.io/blog/liquid-glass-css-svg/
- rdev/liquid-glass-react (MIT), rim layering: https://github.com/rdev/liquid-glass-react
- Josh Comeau on backdrop-filter: https://www.joshwcomeau.com/css/backdrop-filter/
- Gallery: https://liquidglassdesign.com/ ; Dribbble "liquid glass streaming": https://dribbble.com/search/liquid-glass-streaming
- Apple TV app on iOS 26 (vertical posters, glass tab bar): https://9to5mac.com/2025/07/16/apples-tv-app-gets-fresh-design-in-ios-26-and-tvos-26-heres-whats-new/
- Infuse 8.2.7 removed glass from the seek bar (subtitle legibility): https://community.firecore.com/t/infuse-8-2-7-now-available/57570
- NN/g on skeleton screens: https://www.nngroup.com/articles/skeleton-screens/
- Phosphor icons (MIT): https://phosphoricons.com

## Measured on a phone

On 2026-11-30 the standalone debug APK (CI `side_by_side`) ran on an A059 (Android 17, WebView 157, 120 Hz) in landscape. The test was 12 swipes over search results, counting late frames with `dumpsys gfxinfo`:

| Glass | Late frames | Median frame |
|---|---|---|
| Solid | 5.9% | 16 ms |
| Light (phone default: refraction without blur) | 10.1–10.2% | 18 ms |
| Full | 11.4–11.8% | 18 ms |

With blur inside the filter, Light was 28% on the dev server, which is why phones drop it.

Two more fixes came from the phone:
- **Rim pull is capped.** It stays under 0.58× the rim width (`FOLD_SAFE`). Beyond about 0.62× the image folds over and shows a mirrored copy of the text under the bar.
- **Selected states.** The selected tab is a plain soft capsule, because a magnifying lens warped the icon. Selected pills are solid white, because a gradient bead looked muddy grey.

## Not yet verified

- Phone in portrait (the bottom tab bar) and over a playing video in the player.
- Refraction in the installed Windows app (WebView2 is Chromium, so it should behave like Edge).
- Android TV. TV resolves to Solid, and D-pad focus on the new tab bar and pills still needs to be checked on a TV.
