//! What friends see on Discord while Sponge is open. Discord runs on the same computer and is asked there, nothing else is contacted.

use std::{
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

use discord_rich_presence::{
    activity::{Activity, Assets, Button, StatusDisplayType, Timestamps},
    error::Error,
    DiscordIpc, DiscordIpcClient,
};
use serde::Deserialize;
use tauri::State;

/// The application "Sponge" in Discord's Developer Portal. It is public. Its pictures are "sponge" and one for each sign.
const APP: &str = "1587422571257929740";

/// Sent by the editor, see src/editor/discord.ts.
#[derive(Deserialize)]
pub struct Doing {
    details: String,
    pack: String,
    sign: String,
    version: String,
}

pub struct Discord {
    since: i64,
    client: Mutex<Option<DiscordIpcClient>>,
}

impl Default for Discord {
    fn default() -> Self {
        let since = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |t| t.as_millis() as i64);
        Self { since, client: Mutex::new(None) }
    }
}

/// Discord takes texts of 2 to 128 characters and refuses everything when one of them is not.
fn fitting(text: &str) -> Option<String> {
    let text: String = text.trim().chars().take(128).collect();
    (text.chars().count() > 1).then_some(text)
}

impl Discord {
    /// Whether Discord has it now. Without something to show, it takes the status away.
    fn show(&self, doing: Option<&Doing>) -> bool {
        let Ok(mut client) = self.client.lock() else { return false };
        let Some(doing) = doing else {
            if let Some(mut old) = client.take() {
                let _ = old.clear_activity();
                let _ = old.close();
            }
            return false;
        };
        // it may have been closed since the last time, so there is a second try with a new connection
        for _ in 0..2 {
            if client.is_none() {
                let mut new = DiscordIpcClient::new(APP);
                if new.connect().is_err() {
                    return false;
                }
                *client = Some(new);
            }
            if client.as_mut().is_some_and(|c| self.send(c, doing).is_ok()) {
                return true;
            }
            *client = None;
        }
        false
    }

    fn send(&self, client: &mut DiscordIpcClient, doing: &Doing) -> Result<(), Error> {
        let mut activity = Activity::new()
            .status_display_type(StatusDisplayType::Name)
            .timestamps(Timestamps::new().start(self.since))
            .assets(Assets::new().large_image("sponge").large_text(format!("Sponge v{}", doing.version)).small_image(doing.sign.as_str()))
            .buttons(vec![Button::new("Visit Sponge", "https://spge.qwrts.dev")]);
        if let Some(details) = fitting(&doing.details) {
            activity = activity.details(details);
        }
        if let Some(pack) = fitting(&doing.pack) {
            activity = activity.state(pack);
        }
        client.set_activity(activity)?;
        // the answer has to be taken, or they pile up. It also tells whether somebody is still there
        client.recv().map(|_| ())
    }
}

#[tauri::command(async)]
pub fn discord(state: State<'_, Discord>, doing: Option<Doing>) -> bool {
    state.show(doing.as_ref())
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use std::{
        io::{Read, Write},
        os::unix::net::{UnixListener, UnixStream},
        sync::mpsc,
        thread,
    };

    /// One message as Discord sends and gets it: a kind, a length, and JSON.
    fn take(s: &mut UnixStream) -> Option<serde_json::Value> {
        let mut head = [0; 8];
        s.read_exact(&mut head).ok()?;
        let mut body = vec![0; u32::from_le_bytes(head[4..].try_into().unwrap()) as usize];
        s.read_exact(&mut body).ok()?;
        serde_json::from_slice(&body).ok()
    }
    fn give(s: &mut UnixStream, body: &str) {
        s.write_all(&[1u32.to_le_bytes(), (body.len() as u32).to_le_bytes()].concat()).unwrap();
        s.write_all(body.as_bytes()).unwrap();
    }

    #[test]
    fn discord_gets_the_status_also_after_it_was_closed_in_between() {
        let place = std::env::temp_dir().join(format!("sponge-discord-{}", std::process::id()));
        std::fs::create_dir_all(&place).unwrap();
        std::env::set_var("XDG_RUNTIME_DIR", &place);
        let discord = Discord::default();
        let doing = |pack: &str| Doing { details: "Drawing pixels".into(), pack: pack.into(), sign: "draw".into(), version: "1.0.0".into() };
        // nobody is there
        for key in ["TMPDIR", "TMP", "TEMP"] {
            std::env::remove_var(key);
        }
        assert!(!discord.show(Some(&doing(""))));

        let door = UnixListener::bind(place.join("discord-ipc-0")).unwrap();
        let (told, heard) = mpsc::channel();
        let friend = thread::spawn(move || {
            // each visitor may say hello and one more thing, then the line is cut
            for _ in 0..2 {
                let (mut s, _) = door.accept().unwrap();
                told.send(take(&mut s).unwrap()).unwrap();
                give(&mut s, "{}");
                told.send(take(&mut s).unwrap()).unwrap();
                give(&mut s, "{}");
            }
        });
        assert!(discord.show(Some(&doing("x"))));
        assert_eq!(heard.recv().unwrap()["client_id"], APP);
        let first = heard.recv().unwrap()["args"]["activity"].clone();
        assert_eq!(first["details"], "Drawing pixels");
        assert_eq!(first["assets"]["large_text"], "Sponge v1.0.0");
        assert_eq!(first["assets"]["small_image"], "draw");
        assert_eq!(first["buttons"][0]["label"], "Visit Sponge");
        // one character is too short for Discord
        assert!(first.get("state").is_none());

        assert!(discord.show(Some(&doing(&"long ".repeat(60)))));
        heard.recv().unwrap();
        let second = heard.recv().unwrap()["args"]["activity"].clone();
        assert_eq!(second["state"].as_str().unwrap().chars().count(), 128);
        assert_eq!(second["timestamps"], first["timestamps"]);
        friend.join().unwrap();
        assert!(!discord.show(None));
        let _ = std::fs::remove_dir_all(place);
    }
}
