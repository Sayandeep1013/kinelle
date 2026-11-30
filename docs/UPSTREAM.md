# Upstream review log

The fork (Sayandeep1013/kinelle) takes **backend and system logic** from the original app (Raito03/kinelle, remote `upstream`) and does its **own UI** (the `modern` branch, see `docs/UI.md`). At the start of every working session, check whether upstream has new work, weigh it, and port what makes the app better after the owner approves.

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

Report the list with a recommendation for each item. Port only after approval, onto `ux-overhaul` when it is shared logic (then merge `ux-overhaul` into `modern`), or straight onto `modern` when it only matters there. Then add a row below.

## Log

| Date | Upstream head reviewed | New commits | Outcome |
|---|---|---|---|
| 2026-11-30 | `22a878b` (main, tag v1.0.0) | none since the fork's base | Nothing to import. PR #1 (ux-overhaul) is still open upstream. |
