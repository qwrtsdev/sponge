Dragonfly is a server written in Go, and it works the other way round: there are no plugins. You write your own program, and Dragonfly is the library in it. That fits people who know Go and want one fast server for exactly one game.

## Start a server

1. Install Go. The page of Dragonfly says which version it needs.
2. Get the example and start it:

```sh
git clone https://github.com/df-mc/dragonfly
cd dragonfly
go run main.go
```

3. Join with the address of the computer and port 19132.

For a project of your own: `go mod init` with a name, then `go get github.com/df-mc/dragonfly`, and copy the example `main.go`.

## Add your resource pack

Put the pack into the folder that `config.toml` names, and start the server again:

{{file dragonfly/config.toml}}

`AutoBuildPack` lets Dragonfly make a second pack by itself for items and blocks that you add in code.

## A command that opens a menu

{{file dragonfly/command.go}}

Call `menus.Register()` in `main.go` before `srv.Listen()`.

## The menu

{{code menu go}}

## Texts on the screen

{{code screen go}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- Dragonfly tells you the button and not its number. Give every button another text, or you cannot tell them apart. A color code at the end is enough: `Play§a` and `Play§b` look the same.
- In `form.NewInput` the default text comes before the hint. Everywhere else it is the other way round.
- `Submit` gets a transaction for the world. Use it for everything you change there, and do not keep it for later.
- `Close` is only called if your type has it.

## References

- [Dragonfly on GitHub](https://github.com/df-mc/dragonfly)
- [Dragonfly: Wiki](https://github.com/df-mc/dragonfly/wiki)
- [Go: The package for forms](https://pkg.go.dev/github.com/df-mc/dragonfly/server/player/form)
