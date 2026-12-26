The bridge is a small program on your computer. It connects Sponge with a folder, so that **Save** writes into it, and with your server, so that one click sends the pack there. You need it only if you test on a server often.

## Start it

It is part of the source code of Sponge and needs Node.js 24.

```sh
git clone https://github.com/qwrtsdev/sponge
cd sponge
npm install
npm run build
npm run bridge -- ../my-pack
```

It prints an address. Open that, and Sponge shows the pack from the folder.

## Send it to the server

Behind `--deploy` stands the command that brings your pack to the server, and behind `--in` the folder in which it runs:

```sh
npm run bridge -- ../my-pack --deploy "./send-pack.sh" --in ../my-server
```

**Send to server** then saves and runs it. What the command does is up to you. This one packs the folder and restarts a server in Docker:

```sh send-pack.sh
cd ../my-pack && zip -qr ../my-server/resource_packs/my-pack.mcpack . && cd ../my-server
docker compose restart
```

## Two programs, one folder

If another program changes a file in the folder, Sponge shows it at once. So you can write scripts in Visual Studio Code and draw menus here, at the same time.

## Is it safe?

- It answers only this computer, and only with the secret in its address. So do not pass the address on.
- It reaches the one folder and nothing around it.
- The page can start your command, but never choose another one.

## References

- [Test an add-on](#testing)
- [The source code of the bridge](https://github.com/qwrtsdev/sponge/tree/main/bridge)
