//! Sponge as a program: the editor of the website in a window of its own, with real folders and no network needed.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discord;
mod folders;

use tauri::{webview::NewWindowResponse, AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

/// Pages that are not in the program open here, in the browser of the system.
const SITE: &str = "https://spge.qwrts.dev";

/// Whether an address belongs to the files in the program.
fn inside(url: &Url) -> bool {
    let host = url.host_str().unwrap_or_default();
    (url.scheme() == "tauri" && host == "localhost") || host == "tauri.localhost" || (cfg!(debug_assertions) && host == "localhost")
}

/// The window shows the editor and the wiki. Everything else goes to the browser.
fn stays(url: &Url) -> bool {
    matches!(url.scheme(), "blob" | "data" | "about") || (inside(url) && ["/app", "/learn", "/th/learn"].iter().any(|p| url.path().starts_with(p)))
}

/// Only addresses of the web: a pack must not be able to start a program.
fn elsewhere(url: &Url) -> Option<String> {
    if inside(url) {
        let part = url.fragment().map(|f| format!("#{f}")).unwrap_or_default();
        return Some(format!("{SITE}{}{part}", url.path()));
    }
    matches!(url.scheme(), "https" | "http").then(|| url.to_string())
}

fn open_elsewhere(app: &AppHandle, url: &Url) {
    if let Some(to) = elsewhere(url) {
        let _ = app.opener().open_url(to, None::<&str>);
    }
}

fn main() {
    tauri::Builder::default()
        // two windows over the same packs would write over each other
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![discord::discord, folders::pick, folders::allowed, folders::list, folders::read, folders::write, folders::remove, folders::save])
        .setup(|app| {
            app.manage(discord::Discord::default());
            app.manage(folders::Folders::load(app.path().app_config_dir()?.join("folders.json")));
            let (here, there) = (app.handle().clone(), app.handle().clone());
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("app/index.html".into()))
                .title("Sponge")
                .inner_size(1360.0, 860.0)
                .min_inner_size(400.0, 480.0)
                // files that are dropped go to the editor, as in a browser
                .disable_drag_drop_handler()
                .on_navigation(move |url| {
                    let stay = stays(url);
                    if !stay {
                        open_elsewhere(&here, url);
                    }
                    stay
                })
                .on_new_window(move |url, _| {
                    open_elsewhere(&there, &url);
                    NewWindowResponse::Deny
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Sponge could not start");
}

#[cfg(test)]
mod tests {
    use super::*;
    fn url(s: &str) -> Url {
        Url::parse(s).unwrap()
    }

    #[test]
    fn the_editor_and_the_wiki_stay_in_the_window() {
        for s in ["tauri://localhost/app/index.html", "http://tauri.localhost/app/?lesson=flow", "tauri://localhost/th/learn/#forms", "blob:tauri://localhost/1"] {
            assert!(stays(&url(s)), "{s}");
        }
        for s in ["tauri://localhost/", "https://github.com/qwrtsdev", "https://evil.example/app/", "file:///etc/passwd"] {
            assert!(!stays(&url(s)), "{s}");
        }
    }

    #[test]
    fn only_addresses_of_the_web_leave_the_program() {
        assert_eq!(elsewhere(&url("tauri://localhost/learn/#menus/chests")).unwrap(), "https://spge.qwrts.dev/learn/#menus/chests");
        assert_eq!(elsewhere(&url("https://github.com/")).unwrap(), "https://github.com/");
        for s in ["file:///etc/passwd", "javascript:alert(1)", "smb://server/x"] {
            assert_eq!(elsewhere(&url(s)), None, "{s}");
        }
    }
}
