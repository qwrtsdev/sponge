# Sponge as a program

The same editor in a window of its own, for Windows, macOS and Linux. It is built with [Tauri](https://tauri.app): the pages come along in the program, and the web view of the system shows them. That keeps it at a few megabytes.

What is different from the browser:

- **Open pack folder** works everywhere, also where the browser cannot do it (Safari, Firefox)
- It starts without a network
- It has no tabs. What the website opens in one goes to a second window (the wiki), into the editor (a lesson), or to the browser of the system (everything else)
- Exports ask where the file should go
- It looks for a newer version when it opens, and installs it after a click. See [updates](#updates)
- Two fingers on a touchpad zoom what lies below them. The web view of Linux would make the whole page bigger and not tell it, so the window takes them first
- Discord, if it runs on the same computer, shows what is being done. **Settings**, **Discord** turns it off. The name of the pack is only sent after it was allowed there
- Packs that are kept "in this browser" are kept in the program instead. Both do not know of each other: export a pack to take it along

## Where everything is

```
desktop/
  tauri.conf.json      name, icons, packages. The version comes from package.json
  src/main.rs          the window, and which addresses open in the browser instead
  src/browser.rs       opens the browser, without the libraries of the AppImage
  src/folders.rs       reads and writes in the folders that were chosen, and nowhere else
  src/discord.rs       the status on Discord. Its texts are in src/editor/discord.ts
  src/pinch.rs         two fingers on a touchpad, only for Linux. The other half is src/editor/pinch.ts
  src/updates.rs       finds and installs a newer version. The other half is src/editor/updates.ts
  signed.json          for the workflow: every file gets a signature
  icons/
  linux.Dockerfile     what it takes to build for Linux
  build-linux.sh
  web/                 the pages, made by "npm run desktop:web"   (not in git)
  target/              what Rust compiles                         (not in git)
  release/             the finished packages for Linux            (not in git)
src/storage/desktop.ts the other half, in the editor
tools/latest.ts        puts the files of a release together, with latest.json
.github/workflows/desktop.yml  builds all three systems on GitHub
```

## Build it

**For Linux, on any computer with Docker or Podman.** Nothing else is installed on it:

    npm ci
    desktop/build-linux.sh

The packages are in `desktop/release`. `CPUS=2` in front keeps a laptop cool, `CHECK=1` also runs the tests of the Rust part.

**For the system you are on,** with [Rust and what Tauri needs](https://tauri.app/start/prerequisites/): `npm run desktop`. While you work on it, `npm run desktop:dev`.

**For Windows, macOS and Linux together,** on GitHub: **Actions**, **Desktop app**, **Run workflow**. When it is done, `sponge-release` at the bottom of the run has every file of the release. Nothing is published by it.

## Release it

1. Raise the version in `package.json`, write down what is new in `CHANGELOG.md`, commit and push.
2. Run the workflow, wait for the green tick, and download `sponge-release` at the bottom of the run. Unpack it.
3. On the page of the project: **Releases**, **Draft a new release**.
4. **Choose a tag**: type `v` and the version, such as `v1.9.0`, then **Create new tag on publish**. The title is the same. The label is **Latest**.
5. Drag all seven files into the box **Attach binaries**: the `.exe`, the `.dmg`, the `.AppImage`, the `.deb`, the `.rpm`, `Sponge.app.tar.gz` and `latest.json`. The last two are for updates.
6. Copy the part of `CHANGELOG.md` for this version into the text, and the three notes below.
7. **Publish release**.

Or with the command line, from the folder with the unpacked files:

    gh release create v1.9.0 --title v1.9.0 --notes-file notes.md --latest sponge-release/*

The download button of the website needs nothing: it asks GitHub for the newest release and finds the files by their ending. Until then it offers the release before, so publish with all files.

Not every version needs a release. The website is always up to date, and every release is a download for people. New features, serious mistakes and security are a reason.

## Updates

When the program opens, it reads `latest.json` of the newest release. If the version there is higher than its own, the start page and **Settings**, **Help** offer it. After **Update** it loads the file for this system, checks its signature, installs it and opens again:

| Installed as | How it is replaced |
|---|---|
| Windows | The installer runs by itself |
| macOS | The app is replaced where it is |
| AppImage | The file is replaced where it is |
| `.deb`, `.rpm` | The system asks for the password, then `dpkg -i` or `rpm -U` |

Packs and settings lie in the folder of the user, not in the program, so they stay.

The signature is made with a key that only the maker has, and the program knows its public half (`pubkey` in `tauri.conf.json`). It installs nothing without the right signature, even if somebody changes the release. The key is made once:

    npx tauri signer generate --ci -w ~/.tauri/sponge.key
    gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/sponge.key

**Keep a copy of `~/.tauri/sponge.key` in a safe place, and never put it into the project.** Without it, no installed program accepts an update any more, and everybody has to install the next version by hand.

A certificate for Windows changes the `.exe`. It has to be signed with that first, and with this key afterwards.

Building without the key works too, on a computer with `desktop/build-linux.sh`. Those files have no signature for updates.

## The icon on Linux

The packages bring it in four sizes for the icon theme, and once more in `/usr/share/pixmaps`. A launcher that was running before the installation remembers what the theme had then, and only looks into the second place anew. After the next login it finds both.

## Media on Linux

The AppImage brings what plays sound and video, because the web view stops without it (`bundleMediaFramework`, and the `gstreamer1.0` packages in `linux.Dockerfile`). It has no H.264, so each video of the wiki is there as `.webm` too. The web view also reads videos only from memory, see `src/wiki/main.ts`.

## What to tell people

The program is not signed with a paid certificate, so each system asks once:

- **Windows:** "Windows protected your PC". Choose **More info**, then **Run anyway**
- **macOS:** open it once, then **System Settings**, **Privacy & Security**, **Open Anyway**
- **Linux:** the `.AppImage` has to be made executable: right click, Properties, or `chmod +x Sponge*.AppImage`

A certificate takes the question away. For macOS that is the Apple Developer Program, for Windows a code signing certificate. Both cost money every year, and [Tauri explains](https://tauri.app/distribute/sign/) where to put them.
