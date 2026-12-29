# Sponge as a program

The same editor in a window of its own, for Windows, macOS and Linux. It is built with [Tauri](https://tauri.app): the pages come along in the program, and the web view of the system shows them. That keeps it at a few megabytes.

What is different from the browser:

- **Open pack folder** works everywhere, also where the browser cannot do it (Safari, Firefox)
- It starts without a network
- It has no tabs. What the website opens in one goes to a second window (the wiki), into the editor (a lesson), or to the browser of the system (everything else)
- Exports ask where the file should go
- Discord, if it runs on the same computer, shows what is being done. **Settings**, **Discord** turns it off. The name of the pack is only sent after it was allowed there
- Packs that are kept "in this browser" are kept in the program instead. Both do not know of each other: export a pack to take it along

## Where everything is

```
desktop/
  tauri.conf.json      name, icons, packages. The version comes from package.json
  src/main.rs          the window, and which addresses open in the browser instead
  src/browser.rs       opens the browser, without the libraries of the AppImage
  src/folders.rs       reads and writes in the folders that were chosen, and nowhere else
  src/discord.rs       the status on Discord. Its texts are in src/app/discord.ts
  icons/
  linux.Dockerfile     what it takes to build for Linux
  build-linux.sh
  web/                 the pages, made by "npm run desktop:web"   (not in git)
  target/              what Rust compiles                         (not in git)
  release/             the finished packages for Linux            (not in git)
src/storage/desktop.ts the other half, in the editor
.github/workflows/desktop.yml  builds all three systems on GitHub
```

## Build it

**For Linux, on any computer with Docker or Podman.** Nothing else is installed on it:

    npm ci
    desktop/build-linux.sh

The packages are in `desktop/release`. `CPUS=2` in front keeps a laptop cool, `CHECK=1` also runs the tests of the Rust part.

**For the system you are on,** with [Rust and what Tauri needs](https://tauri.app/start/prerequisites/): `npm run desktop`. While you work on it, `npm run desktop:dev`.

**For Windows, macOS and Linux together,** on GitHub: **Actions**, **Desktop app**, **Run workflow**. When it is done, the files are at the bottom of the run. Nothing is published by it.

## Release it

1. Raise the version in `package.json`, write down what is new in `CHANGELOG.md`, commit and push.
2. Run the workflow, wait for the green tick, and download the three files at the bottom of the run: `sponge-windows`, `sponge-macos`, `sponge-linux`. Unpack them.
3. On the page of the project: **Releases**, **Draft a new release**.
4. **Choose a tag**: type `v` and the version, such as `v1.9.0`, then **Create new tag on publish**. The title is the same.
5. Drag the files into the box **Attach binaries**: the `.exe`, the `.dmg`, the `.AppImage`, the `.deb` and the `.rpm`.
6. Copy the part of `CHANGELOG.md` for this version into the text, and the three notes below.
7. **Publish release**.

Or with the command line, from the folder with the unpacked files:

    gh release create v1.9.0 --title v1.9.0 --notes-file notes.md *.exe *.dmg *.AppImage *.deb *.rpm

The download button of the website needs nothing: it asks GitHub for the newest release and finds the files by their ending. Until then it offers the release before, so publish with all five files.

Not every version needs a release. The website is always up to date, and every release is a download for people. New features, serious mistakes and security are a reason.

## Media on Linux

The AppImage brings what plays sound and video, because the web view stops without it (`bundleMediaFramework`, and the `gstreamer1.0` packages in `linux.Dockerfile`). It has no H.264, so each video of the wiki is there as `.webm` too. The web view also reads videos only from memory, see `src/learn/main.ts`.

## What to tell people

The program is not signed with a paid certificate, so each system asks once:

- **Windows:** "Windows protected your PC". Choose **More info**, then **Run anyway**
- **macOS:** open it once, then **System Settings**, **Privacy & Security**, **Open Anyway**
- **Linux:** the `.AppImage` has to be made executable: right click, Properties, or `chmod +x Sponge*.AppImage`

A certificate takes the question away. For macOS that is the Apple Developer Program, for Windows a code signing certificate. Both cost money every year, and [Tauri explains](https://tauri.app/distribute/sign/) where to put them.
