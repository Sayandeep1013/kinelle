# Releasing Kinelle

Nothing here runs until the project is on GitHub.

## This fork (Sayandeep1013/kinelle)

The fork has its own permanent key, created 2026-11-30. It is kept on the owner's PC outside the repo and stored in the fork's Actions secrets under the names in the table below. Every APK for the owner's phone is signed with it, so each one installs as an update over the last.

- **Signed APK, no public release:**
  - Run Actions → CI → Run workflow on `modern` with **signed_release** checked, or from the command line: `gh workflow run ci.yml --ref modern -f signed_release=true`.
  - Download the `kinelle-release-apk` artifact. It is `com.kinelle.app`, and its update check reads this fork's releases.
- **Standalone test build beside the real app:** check **side_by_side** instead. That gives `com.kinelle.app.dev`, signed with a throwaway debug key, so uninstall the previous one first.
- **Public release:** the tag flow below uses the same secrets.

The key is PKCS12 (`.p12`). Android's build reads it like a `.keystore`, and the store and key passwords are the same.

## One-time setup

1. Create the repository and push `main`.
2. Create a signing key **once** and keep a safe backup. Android only installs an update over the old app if both are signed with the same key. If the key is lost, users must uninstall and reinstall.

   ```bash
   keytool -genkeypair -v -keystore kinelle-release.keystore -alias kinelle -keyalg RSA -keysize 4096 -validity 10000
   ```

   `*.keystore` is in `.gitignore`. Never commit it.
3. In the repository, open Settings, then Secrets and variables, then Actions, and add:

   | Secret | Value |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | The keystore file, base64 encoded (`base64 -w0 kinelle-release.keystore`) |
   | `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
   | `ANDROID_KEY_ALIAS` | `kinelle` |
   | `ANDROID_KEY_PASSWORD` | Key password |

4. The in-app update check reads the public GitHub releases API without signing in. It only works if the **repository (or its releases) is public**. For a private repository the app stays quiet.

## Each release

1. Set the new version in `package.json` (and run `npm install` so the lock file matches). The Android `versionName` and `versionCode` come from it.
2. Commit, then tag and push:

   ```bash
   git tag v1.1.0
   git push origin main v1.1.0
   ```

3. The Release workflow tests, builds and publishes the signed APK, a zip of the web build, and the desktop installers for Windows (.msi, .exe), macOS (.dmg, Apple Silicon and Intel) and Linux (.AppImage, .deb).

The first release replaces any debug build on a device only after uninstalling it, because the signing keys differ.

## The update prompt

`VITE_GITHUB_REPO=owner/name` at build time turns the check on. Production builds read it from `.env.production` (`Raito03/kinelle`), and the workflows set it to the repository they run in. To point a local build elsewhere:

```bash
VITE_GITHUB_REPO=owner/name npm run build
```

Without it, the app never contacts GitHub. The web build only gets a new version once the new files are deployed to wherever the site is hosted.

## Desktop app (Tauri)

The desktop app wraps the same web build in the system web view: WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux. Its code is in `src-tauri/`.

- Run it locally: `npm run tauri:dev`. Build installers: `npm run tauri:build`. Guard tests: `npm run test:desktop`.
- Needs Rust (rustup) and, on Linux, `libwebkit2gtk-4.1-dev`. On Windows, Tauri recommends the MSVC toolchain; the GNU toolchain also works for a local build.
- CI builds all three on every push to `main` and launches the Linux build under a virtual display. macOS and Linux builds are **beta** until someone tests them on a real machine.
- The ad guard on desktop: players can't replace the app or open popups, and nothing is downloaded. Ad requests inside a player are not filtered (the system web views offer no hook for that).

Signing, both optional for a first release:

- **macOS:** unsigned apps open with right-click → Open the first time. Signing and notarising need an Apple Developer account ($99 a year) and the `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_PASSWORD` and `APPLE_TEAM_ID` secrets.
- **Windows:** unsigned installers show a SmartScreen warning until a code-signing certificate is bought and configured in `src-tauri/tauri.conf.json` (`bundle.windows.certificateThumbprint`).

Desktop updates open the release page in the browser for now. Tauri's own updater (signed update files) can replace that later.

## Download page

`site/index.html` is published to GitHub Pages (raito03.github.io/kinelle) by `.github/workflows/pages.yml` whenever `site/` changes. It reads the latest release from the GitHub API in the visitor's browser, so a new release shows up without redeploying. Pages must be set to deploy from GitHub Actions once (repository Settings → Pages → Source: GitHub Actions). The page's icon is written by `node scripts/pixel-icons/build.mjs`.
