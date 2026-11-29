//! Keeps the embedded players from taking over the app (the desktop twin of
//! NavigationPolicy.java): only the app itself can be the full page, popups
//! are dropped, and nothing is downloaded.

use url::Url;

/// Hosts the bundled app is served from (Windows, macOS/Linux).
const APP_ORIGINS: &[(&str, &str)] = &[
    ("http", "tauri.localhost"),
    ("https", "tauri.localhost"),
    ("tauri", "localhost"),
];

pub fn is_app(url: &Url) -> bool {
    let host = url.host_str().unwrap_or("");
    // `tauri dev` serves from the Vite dev server; a release build has no
    // reason to show any other local page
    if cfg!(debug_assertions) && url.scheme() == "http" && host == "localhost" {
        return true;
    }
    APP_ORIGINS.iter().any(|(scheme, h)| url.scheme() == *scheme && host == *h)
}

/// The app's start page, to go back to if a player replaced it.
pub fn app_home() -> &'static str {
    if cfg!(windows) {
        "http://tauri.localhost/"
    } else {
        "tauri://localhost/"
    }
}

/// Whether a page now loading as the WHOLE window is a player taking it over
/// (an ad redirect let through by a frame-level navigation check).
pub fn replaces_app(url: &Url) -> bool {
    !is_app(url) && matches!(url.scheme(), "http" | "https")
}

/// Whether a navigation may go ahead.
///
/// `main_frame_only` is true where the webview reports only full-page
/// navigations to this hook (WebView2 on Windows). There, any other web host
/// is a player trying to replace the app, and is refused. Where frame loads
/// may arrive here too (macOS, Linux), web hosts must pass or players break;
/// the app's own "Leave site?" guard covers full-page redirects there.
pub fn allow_navigation(url: &Url, main_frame_only: bool) -> bool {
    if is_app(url) {
        return true;
    }
    match url.scheme() {
        "about" | "blob" | "data" => true,
        "http" | "https" => !main_frame_only,
        // intent:, market:, file:, mailto: and every other app hand-off
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u(s: &str) -> Url {
        Url::parse(s).unwrap()
    }

    #[test]
    fn the_app_can_always_load() {
        assert!(allow_navigation(&u("http://tauri.localhost/watch/movie/1"), true));
        assert!(allow_navigation(&u("tauri://localhost/"), false));
        assert!(allow_navigation(&u("http://localhost:5173/"), true));
    }

    #[test]
    fn players_cannot_replace_the_app_on_windows() {
        assert!(!allow_navigation(&u("https://ads.example.com/landing"), true));
        assert!(!allow_navigation(&u("https://videasy.xyz/"), true));
    }

    #[test]
    fn frames_load_where_the_webview_cannot_tell_them_apart() {
        assert!(allow_navigation(&u("https://videasy.xyz/embed/movie/1"), false));
        assert!(allow_navigation(&u("about:blank"), true));
    }

    #[test]
    fn a_player_taking_over_the_window_is_noticed() {
        assert!(replaces_app(&u("https://ads.example.com/landing")));
        assert!(!replaces_app(&u("tauri://localhost/watch/movie/1")));
        assert!(!replaces_app(&u("http://tauri.localhost/")));
        assert!(!replaces_app(&u("about:blank")));
        assert!(app_home().parse::<Url>().is_ok());
    }

    #[test]
    fn hand_offs_to_other_apps_are_refused() {
        assert!(!allow_navigation(&u("intent://scan/#Intent;scheme=zxing;end"), false));
        assert!(!allow_navigation(&u("market://details?id=x"), false));
        assert!(!allow_navigation(&u("file:///C:/Windows/"), false));
        assert!(!allow_navigation(&u("mailto:a@example.com"), true));
    }
}
