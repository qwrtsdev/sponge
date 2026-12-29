//! Folders on the disk for the editor. It only reaches those that somebody has chosen in the dialog of the system, now or before.

use std::{
    fs,
    path::{Component, Path, PathBuf},
    sync::Mutex,
    time::UNIX_EPOCH,
};

use percent_encoding::percent_decode_str;
use serde::Serialize;
use tauri::{
    ipc::{InvokeBody, Request, Response},
    AppHandle, Manager, State,
};
use tauri_plugin_dialog::DialogExt;

type Answer<T> = Result<T, String>;
fn said(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// The chosen folders, with links resolved. They are written down, so that a pack can be opened again tomorrow.
pub struct Folders {
    file: PathBuf,
    all: Mutex<Vec<PathBuf>>,
}

impl Folders {
    pub fn load(file: PathBuf) -> Self {
        let all = fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
        Self { file, all: Mutex::new(all) }
    }

    fn add(&self, folder: &Path) -> Answer<()> {
        let real = folder.canonicalize().map_err(said)?;
        let mut all = self.all.lock().map_err(said)?;
        if !all.contains(&real) {
            all.push(real);
            if let Some(parent) = self.file.parent() {
                fs::create_dir_all(parent).map_err(said)?;
            }
            fs::write(&self.file, serde_json::to_vec(&*all).map_err(said)?).map_err(said)?;
        }
        Ok(())
    }

    /// The path, if it lies in one of the folders. Neither ".." nor a link leads out of them.
    fn within(&self, path: &str) -> Answer<PathBuf> {
        let path = PathBuf::from(path);
        if !path.is_absolute() || path.components().any(|c| matches!(c, Component::ParentDir)) {
            return Err("Not a path in a chosen folder".into());
        }
        // a new file is not there yet, so what counts is the nearest folder that is
        let there = path.ancestors().find(|p| p.symlink_metadata().is_ok()).ok_or("No such folder")?;
        let real = there.canonicalize().map_err(said)?;
        if self.all.lock().map_err(said)?.iter().any(|f| real.starts_with(f)) {
            Ok(path)
        } else {
            Err("This folder was not chosen".into())
        }
    }
}

#[derive(Serialize)]
pub struct Entry {
    name: String,
    dir: bool,
    modified: f64,
}

/// In milliseconds, as JavaScript counts.
fn modified(meta: &fs::Metadata) -> f64 {
    meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0.0, |d| d.as_secs_f64() * 1000.0)
}

fn header(request: &Request<'_>, name: &str) -> Answer<String> {
    let text = request.headers().get(name).and_then(|v| v.to_str().ok()).ok_or("A header is missing")?;
    Ok(percent_decode_str(text).decode_utf8().map_err(said)?.into_owned())
}
fn body<'a>(request: &'a Request<'_>) -> Answer<&'a [u8]> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(bytes),
        InvokeBody::Json(_) => Err("Bytes were expected".into()),
    }
}

/// Where a dialog begins: beside the file that was saved last, or in the downloads. Not where the program runs, which is a temporary folder for an AppImage.
fn begin(app: &AppHandle) -> Option<PathBuf> {
    let last = fs::read_to_string(app.path().app_config_dir().ok()?.join(LAST)).ok().map(PathBuf::from).filter(|p| p.is_dir());
    last.or_else(|| app.path().download_dir().ok().filter(|p| p.is_dir())).or_else(|| app.path().home_dir().ok())
}
const LAST: &str = "saved-in.txt";

/// Lets somebody choose a folder. None: closed without one.
#[tauri::command]
pub async fn pick(app: AppHandle, folders: State<'_, Folders>) -> Answer<Option<String>> {
    let mut dialog = app.dialog().file();
    if let Some(at) = begin(&app) {
        dialog = dialog.set_directory(at);
    }
    let Some(folder) = dialog.blocking_pick_folder() else { return Ok(None) };
    let path = folder.into_path().map_err(said)?;
    folders.add(&path)?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

/// Whether a folder from another day was chosen here, and is still there.
#[tauri::command]
pub async fn allowed(path: String, folders: State<'_, Folders>) -> Answer<bool> {
    Ok(folders.within(&path).is_ok_and(|p| p.is_dir()))
}

#[tauri::command]
pub async fn list(path: String, folders: State<'_, Folders>) -> Answer<Vec<Entry>> {
    let mut out = Vec::new();
    for entry in fs::read_dir(folders.within(&path)?).map_err(said)?.flatten() {
        // names that are no text cannot be in a pack, and what cannot be read is left out
        if let (Ok(name), Ok(meta)) = (entry.file_name().into_string(), fs::metadata(entry.path())) {
            out.push(Entry { name, dir: meta.is_dir(), modified: modified(&meta) });
        }
    }
    Ok(out)
}

#[tauri::command]
pub async fn read(path: String, folders: State<'_, Folders>) -> Answer<Response> {
    Ok(Response::new(fs::read(folders.within(&path)?).map_err(said)?))
}

/// Writes beside the file and swaps, so that a crash never leaves half a file. Makes the folders on the way.
fn put(path: &Path, bytes: &[u8]) -> Answer<f64> {
    let (Some(parent), Some(name)) = (path.parent(), path.file_name()) else { return Err("Not a file".into()) };
    fs::create_dir_all(parent).map_err(said)?;
    let beside = parent.join(format!(".{}.sponge", name.to_string_lossy()));
    fs::write(&beside, bytes).and_then(|()| fs::rename(&beside, path)).map_err(|e| {
        let _ = fs::remove_file(&beside);
        said(e)
    })?;
    Ok(modified(&fs::metadata(path).map_err(said)?))
}

#[tauri::command]
pub async fn write(request: Request<'_>, folders: State<'_, Folders>) -> Answer<f64> {
    put(&folders.within(&header(&request, "path")?)?, body(&request)?)
}

#[tauri::command]
pub async fn remove(path: String, folders: State<'_, Folders>) -> Answer<()> {
    match fs::remove_file(folders.within(&path)?) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(said(e)),
        _ => Ok(()),
    }
}

/// An exported pack, where somebody wants it. Gives that place, or none when it was closed without saving.
#[tauri::command]
pub async fn save(app: AppHandle, request: Request<'_>) -> Answer<Option<String>> {
    let name = header(&request, "name")?;
    let mut dialog = app.dialog().file().set_file_name(&name);
    if let Some(end) = Path::new(&name).extension().and_then(|e| e.to_str()) {
        dialog = dialog.add_filter(end, &[end]);
    }
    if let Some(at) = begin(&app) {
        dialog = dialog.set_directory(at);
    }
    let Some(to) = dialog.blocking_save_file() else { return Ok(None) };
    let to = to.into_path().map_err(said)?;
    put(&to, body(&request)?)?;
    // only for the next dialog, so it may fail
    if let (Some(folder), Ok(kept)) = (to.parent(), app.path().app_config_dir()) {
        let _ = put(&kept.join(LAST), folder.to_string_lossy().as_bytes());
    }
    Ok(Some(to.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_outside_of_the_chosen_folders() {
        let base = std::env::temp_dir().join(format!("sponge-test-{}", std::process::id()));
        let (mine, other) = (base.join("mine"), base.join("other"));
        fs::create_dir_all(mine.join("ui")).unwrap();
        fs::create_dir_all(&other).unwrap();
        let folders = Folders::load(base.join("config/folders.json"));
        let ask = |p: &Path| folders.within(&p.to_string_lossy()).is_ok();
        assert!(!ask(&mine), "nothing before it was chosen");
        folders.add(&mine).unwrap();
        assert!(ask(&mine) && ask(&mine.join("ui/new/deep.json")));
        assert!(!ask(&other) && !ask(&mine.join("../other/x")) && !ask(Path::new("ui/x.json")));
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&other, mine.join("link")).unwrap();
            assert!(!ask(&mine.join("link/x")), "a link leads out");
        }
        // it is remembered
        assert!(Folders::load(base.join("config/folders.json")).within(&mine.to_string_lossy()).is_ok());

        put(&mine.join("a/b.txt"), b"one").unwrap();
        put(&mine.join("a/b.txt"), b"two").unwrap();
        assert_eq!(fs::read(mine.join("a/b.txt")).unwrap(), b"two");
        assert_eq!(fs::read_dir(mine.join("a")).unwrap().count(), 1, "nothing is left beside it");
        fs::remove_dir_all(base).unwrap();
    }
}
