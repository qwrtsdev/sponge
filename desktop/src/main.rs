//! Sponge as a program: the editor of the website in a window of its own, with real folders and no network needed.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod browser;
mod discord;
mod folders;
#[cfg(target_os = "linux")]
mod pinch;
mod updates;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{webview::NewWindowResponse, AppHandle, Manager, State, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

/// Pages that are not in the program open here, in the browser of the system.
const SITE: &str = "https://spge.qwrts.dev";

/// Whether an address belongs to the files in the program.
fn inside(url: &Url) -> bool {
    let host = url.host_str().unwrap_or_default();
    (url.scheme() == "tauri" && host == "localhost") || host == "tauri.localhost" || (cfg!(debug_assertions) && host == "localhost")
}

/// Where an address belongs. A browser has tabs for it, the program has two windows: the editor and the wiki.
#[derive(Debug, PartialEq)]
enum Place {
    /// The website begins with a page about Sponge. The program has none, so its address means the editor.
    Home,
    Editor,
    Lesson(String),
    Wiki,
    /// Only addresses of the web: a pack must not be able to start a program.
    Browser(String),
    Nowhere,
}

fn place(url: &Url) -> Place {
    if !inside(url) {
        return if matches!(url.scheme(), "https" | "http") { Place::Browser(url.to_string()) } else { Place::Nowhere };
    }
    if ["/learn", "/th/learn"].iter().any(|p| url.path().starts_with(p)) {
        return Place::Wiki;
    }
    if url.path().starts_with("/app") {
        // it goes into a script, so nothing but the letters of a name
        let lesson = url.query_pairs().find(|(k, _)| k == "lesson").map(|(_, v)| v.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect::<String>());
        return lesson.filter(|l| !l.is_empty()).map_or(Place::Editor, Place::Lesson);
    }
    if matches!(url.path(), "/" | "/th/" | "/index.html" | "/th/index.html") {
        return Place::Home;
    }
    let part = url.fragment().map(|f| format!("#{f}")).unwrap_or_default();
    Place::Browser(format!("{SITE}{}{part}", url.path()))
}

/// Things that are no page, such as a file that was just made.
fn loose(url: &Url) -> bool {
    matches!(url.scheme(), "blob" | "data" | "about")
}

fn front(window: &WebviewWindow) {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

/// Shows an address where it belongs. In a thread of its own, because a window cannot be made while another one waits for an answer.
fn go(app: &AppHandle, url: &Url) {
    let (app, url) = (app.clone(), url.clone());
    std::thread::spawn(move || {
        let editor = app.get_webview_window("main");
        match (place(&url), editor) {
            (Place::Home | Place::Editor, Some(editor)) => front(&editor),
            (Place::Lesson(name), Some(editor)) => {
                let _ = editor.eval(format!("document.dispatchEvent(new CustomEvent('sponge:lesson', {{ detail: '{name}' }}))"));
                front(&editor);
            }
            (Place::Wiki, _) => {
                if let Err(e) = wiki(&app, &url) {
                    eprintln!("The wiki did not open: {e}");
                }
            }
            (Place::Browser(address), _) => browser::open(&address),
            _ => {}
        }
    });
}

/// The wiki in a window of its own, so that it can lie beside the editor.
fn wiki(app: &AppHandle, url: &Url) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("wiki") {
        window.navigate(url.clone())?;
        front(&window);
        return Ok(());
    }
    let (here, there) = (app.clone(), app.clone());
    let mut page = url.path().trim_start_matches('/').to_string();
    for (sign, part) in [('?', url.query()), ('#', url.fragment())] {
        page.extend(part.map(|p| format!("{sign}{p}")));
    }
    WebviewWindowBuilder::new(app, "wiki", WebviewUrl::App(page.into()))
        .title("Learn - Sponge")
        .on_document_title_changed(|window, title| {
            let _ = window.set_title(&title);
        })
        .inner_size(1180.0, 820.0)
        .min_inner_size(400.0, 480.0)
        .on_navigation(move |url| {
            let stay = loose(url) || place(url) == Place::Wiki;
            if !stay {
                go(&here, url);
            }
            stay
        })
        .on_new_window(move |url, _| {
            go(&there, &url);
            NewWindowResponse::Deny
        })
        .build()
        .map(|_| ())
}

/// Whether the editor has answered that it was asked to close.
#[derive(Default)]
struct Closing(AtomicBool);

/// The editor writes down what is not saved yet, and may ask. If it does not answer, it has crashed, and the window must close anyway.
fn closing(app: &AppHandle) {
    app.state::<Closing>().0.store(false, Ordering::SeqCst);
    if let Some(editor) = app.get_webview_window("main") {
        let _ = editor.eval("document.dispatchEvent(new Event('sponge:leave'))");
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(2));
        if !app.state::<Closing>().0.load(Ordering::SeqCst) {
            app.exit(0);
        }
    });
}

#[tauri::command]
fn here(state: State<'_, Closing>) {
    state.0.store(true, Ordering::SeqCst);
}

#[tauri::command]
fn leave(app: AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        // two windows over the same packs would write over each other
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                front(&window);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![here, leave, discord::discord, folders::pick, folders::allowed, folders::list, folders::read, folders::write, folders::remove, folders::save, updates::newest, updates::update])
        // the wiki alone is no reason to stay
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
                api.prevent_close();
                closing(window.app_handle());
            }
            WindowEvent::Destroyed if window.label() == "main" => window.app_handle().exit(0),
            _ => {}
        })
        .setup(|app| {
            app.manage(Closing::default());
            app.manage(discord::Discord::default());
            app.manage(updates::Found::default());
            app.manage(folders::Folders::load(app.path().app_config_dir()?.join("folders.json")));
            let (here, there) = (app.handle().clone(), app.handle().clone());
            let _editor = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("app/index.html".into()))
                .title("Sponge")
                // the name of the pack, with a star while something is not saved
                .on_document_title_changed(|window, title| {
                    let _ = window.set_title(&title);
                })
                .inner_size(1360.0, 860.0)
                .min_inner_size(400.0, 480.0)
                // files that are dropped go to the editor, as in a browser
                .disable_drag_drop_handler()
                .on_navigation(move |url| {
                    // the wiki also lies over the editor, in a frame
                    let stay = loose(url) || matches!(place(url), Place::Editor | Place::Lesson(_) | Place::Wiki);
                    if !stay {
                        go(&here, url);
                    }
                    stay
                })
                .on_new_window(move |url, _| {
                    go(&there, &url);
                    NewWindowResponse::Deny
                })
                .build()?;
            #[cfg(target_os = "linux")]
            pinch::hear(&_editor)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Sponge could not start");
}

#[cfg(test)]
mod tests {
    use super::*;
    fn at(s: &str) -> Place {
        place(&Url::parse(s).unwrap())
    }

    #[test]
    fn every_page_of_the_program_has_its_window() {
        assert_eq!(at("tauri://localhost/app/index.html"), Place::Editor);
        assert_eq!(at("http://tauri.localhost/app/?lesson=data-forms"), Place::Lesson("data-forms".into()));
        // nobody writes a script into the editor this way
        assert_eq!(at("tauri://localhost/app/?lesson=a%27%29%3Balert(1)"), Place::Lesson("aalert1".into()));
        for s in ["tauri://localhost/learn/#forms", "http://tauri.localhost/th/learn/?done=flow#lessons"] {
            assert_eq!(at(s), Place::Wiki, "{s}");
        }
    }

    #[test]
    fn only_addresses_of_the_web_leave_the_program() {
        assert_eq!(at("tauri://localhost/th/#tools"), Place::Home);
        assert_eq!(at("tauri://localhost/licenses.md"), Place::Browser("https://spge.qwrts.dev/licenses.md".into()));
        assert_eq!(at("https://github.com/"), Place::Browser("https://github.com/".into()));
        assert_eq!(at("https://evil.example/app/"), Place::Browser("https://evil.example/app/".into()));
        for s in ["file:///etc/passwd", "javascript:alert(1)", "smb://server/x"] {
            assert_eq!(at(s), Place::Nowhere, "{s}");
        }
    }
}
