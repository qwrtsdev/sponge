//! Looks for a newer Sponge among the releases on GitHub, and puts it in the place of this one. Only a file that was signed with
//! our key is installed, whatever the address delivers.

use std::sync::Mutex;

use tauri::{AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

/// What was found last, until somebody wants it.
#[derive(Default)]
pub struct Found(Mutex<Option<Update>>);

/// The number of a newer version, or nothing.
#[tauri::command]
pub async fn newest(app: AppHandle, found: State<'_, Found>) -> Result<Option<String>, String> {
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    let version = update.as_ref().map(|u| u.version.clone());
    *found.0.lock().unwrap() = update;
    Ok(version)
}

/// Loads the version that was found, installs it, and starts again as that one. The packs lie elsewhere and stay.
#[tauri::command]
pub async fn update(app: AppHandle, found: State<'_, Found>) -> Result<(), String> {
    let update = found.0.lock().unwrap().clone().ok_or("nothing was found")?;
    let (mut have, mut told) = (0, 0);
    let loaded = |more: usize, all: Option<u64>| {
        have += more as u64;
        // without a size nobody knows how far it is
        let done = all.map_or(0, |all| have * 100 / all.max(1));
        if done > told {
            told = done;
            if let Some(editor) = app.get_webview_window("main") {
                let _ = editor.eval(format!("document.dispatchEvent(new CustomEvent('sponge:update', {{ detail: {done} }}))"));
            }
        }
    };
    update.download_and_install(loaded, || {}).await.map_err(|e| e.to_string())?;
    app.restart()
}
