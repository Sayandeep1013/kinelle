# Upstream review log

The fork (Sayandeep1013/kinelle) takes **backend and system logic** from the original app (Raito03/kinelle, remote `upstream`) and does its **own UI** (`main`, see `docs/UI.md`). At the start of every working session, check whether upstream has new work, weigh it, and port what makes the app better after the owner approves.

## How to check

```bash
git fetch upstream
git log --oneline --date=short --format='%h %ad %an %s' <last reviewed>..upstream/main
git ls-remote upstream            # other branches, PR heads
gh release list -R Raito03/kinelle
```

For each new commit, read the diff. Sort it into:

- **Port:** servers and sources (`src/lib/peachify.ts`, `embedUrl.ts`, `serverScout.ts`), search and catalog (`imdbotApi.ts`, `cinemeta.ts`, `details.ts`), progress and storage, the player bridge (`public/player-bridge.js`, `usePlayerBridge.ts`), guards (Android `MainActivity`/guard, `src-tauri/src/guard.rs`), build and CI fixes.
- **Adapt:** a logic change wrapped in his UI. Take the logic and draw it in the glass UI.
- **Skip:** pixel-look styling, which this fork replaced.

Report the list with a recommendation for each item. Port only after approval, onto `main`, in this edition's UI. Then add a row below. (`ux-overhaul` is only for work offered back to the original in PR #1.)

## Log

| Date | Upstream head reviewed | New commits | Outcome |
|---|---|---|---|
| 2026-11-30 | `22a878b` (main, tag v1.0.0) | none since the fork's base | Nothing to import. PR #1 (ux-overhaul) is still open upstream. |
| 2026-12-08 | `2b8e8be` (main, tag v1.1.1) | 20 since `22a878b`; 10 are this fork's own PR #1 (merge base `df516ac`), 10 are new | **Ported:** `34c59c0` server scan waits 35 s for a video; `f93a1a4` each search result opens its own details (`justwatchMatch.ts`, the result's own kind and IMDb id first; labels kept as Movie/Series); `76bbd94` TV Back puts the highlight on the opened card (`cardFocus.ts`, `useCardFocusRestore`, card attribute on the glass `PosterCard`). **Skipped:** `3febff0` pixel moon logo (pixel look); `3847846`, `2b8e8be` version bumps; `e4b9b1f`, `0c5d34c`, `0c272c4` review notes only (`docs/review-pr1.md`, his `MEMORY.md`). **Acted on from his review notes:** provider title text over the top bar in phone portrait (the bridge now hides layers over the whole frame when the video spans it). Still open from those notes: the token reaches ad frames, the probe clicks in every frame, unused `@fontsource` packages. |
