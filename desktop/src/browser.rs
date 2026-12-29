//! Opens an address in the browser of the system.

use std::{
    process::{Command, Stdio},
    thread::sleep,
    time::Duration,
};

/// Blocks as long as the browser runs, if it was not open before. So it belongs into a thread of its own.
pub fn open(address: &str) {
    for mut way in open::commands(address) {
        as_outside(&mut way);
        let Ok(mut child) = way.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn() else { continue };
        // what fails does so at once. Later it is only a browser that was closed, and no reason to open the page again
        for _ in 0..20 {
            sleep(Duration::from_millis(150));
            match child.try_wait() {
                Ok(Some(end)) if end.success() => return,
                Ok(Some(_)) => break,
                _ => {}
            }
        }
        if matches!(child.try_wait(), Ok(None)) {
            let _ = child.wait();
            return;
        }
    }
}

#[cfg(not(target_os = "linux"))]
fn as_outside(_: &mut Command) {}

/// An AppImage brings its own libraries and tells every program it starts to use them. A browser does not survive that.
#[cfg(target_os = "linux")]
fn as_outside(command: &mut Command) {
    let Some(home) = std::env::var("APPDIR").ok().filter(|d| !d.is_empty()) else { return };
    for (name, value) in std::env::vars_os() {
        if let Some(rest) = without(&home, &value.to_string_lossy()) {
            if rest.is_empty() {
                command.env_remove(name);
            } else {
                command.env(name, rest);
            }
        }
    }
    // its start script sets this one too, and nobody knows what it was before
    command.env_remove("GTK_THEME");
}

/// A list of folders without those of the AppImage. None: there are none of it in the value.
#[cfg(target_os = "linux")]
fn without(home: &str, value: &str) -> Option<String> {
    value.contains(home).then(|| value.split(':').filter(|part| !part.is_empty() && !part.starts_with(home)).collect::<Vec<_>>().join(":"))
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::*;

    #[test]
    fn the_browser_gets_nothing_of_the_appimage() {
        let home = "/tmp/.mount_SpongeAbc";
        assert_eq!(without(home, "/tmp/.mount_SpongeAbc/usr/lib/:/tmp/.mount_SpongeAbc/lib/:").unwrap(), "");
        assert_eq!(without(home, "/tmp/.mount_SpongeAbc/usr/bin:/usr/local/bin:/usr/bin").unwrap(), "/usr/local/bin:/usr/bin");
        assert_eq!(without(home, "/usr/bin:/bin"), None);
    }
}
