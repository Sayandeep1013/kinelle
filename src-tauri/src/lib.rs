mod guard;

use tauri::webview::{NewWindowResponse, PageLoadEvent};
use tauri::{WebviewUrl, WebviewWindowBuilder};

/// WebView2 reports only full-page navigations to the navigation hook.
const MAIN_FRAME_ONLY: bool = cfg!(windows);

/// Runs in every frame, players included: the app's player controls and the
/// server scan talk to it (see public/player-bridge.js).
const PLAYER_BRIDGE: &str = include_str!("../../public/player-bridge.js");

/// Tells the app's bridge messages apart from anything a player posts.
fn bridge_token() -> String {
    use std::collections::hash_map::RandomState;
    use std::hash::{BuildHasher, Hasher};
    let mut h = RandomState::new().build_hasher();
    h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
    format!("{:016x}{:08x}", h.finish(), std::process::id())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        // In-app updates: signed installers listed in the latest release's latest.json
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            // Built here rather than in tauri.conf.json so the guards are attached
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Kinelle")
                .inner_size(1280.0, 800.0)
                .min_inner_size(800.0, 520.0)
                .initialization_script_for_all_frames(PLAYER_BRIDGE.replace("__KINELLE_TOKEN__", &bridge_token()))
                .on_navigation(|url| {
                    let ok = guard::allow_navigation(url, MAIN_FRAME_ONLY);
                    if !ok {
                        eprintln!("[guard] blocked navigation to {}://{}", url.scheme(), url.host_str().unwrap_or(""));
                    }
                    ok
                })
                // macOS and Linux report frame navigations to the hook above too,
                // so it can't refuse web hosts there; a page that takes over the
                // whole window (a player's ad redirect) is sent back to the app.
                // Page loads are reported for the main frame only.
                .on_page_load(|window, payload| {
                    if payload.event() == PageLoadEvent::Started && guard::replaces_app(payload.url()) {
                        eprintln!("[guard] a player replaced the app with {}; going back", payload.url().host_str().unwrap_or(""));
                        if let Ok(home) = guard::app_home().parse() {
                            let _ = window.navigate(home);
                        }
                    }
                })
                // Ad popups: window.open and target=_blank from players go nowhere
                .on_new_window(|url, _| {
                    eprintln!("[guard] blocked popup to {}", url.host_str().unwrap_or(""));
                    NewWindowResponse::Deny
                })
                .on_download(|_, _| false)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Kinelle");
}
