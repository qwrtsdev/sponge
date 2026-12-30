package menus

import (
	"github.com/df-mc/dragonfly/server/cmd"
	"github.com/df-mc/dragonfly/server/player"
	"github.com/df-mc/dragonfly/server/world"
)

type menuCommand struct{}

func (menuCommand) Run(src cmd.Source, _ *cmd.Output, _ *world.Tx) {
	if p, ok := src.(*player.Player); ok {
		OpenMenu(p) // the code from Sponge
	}
}

// Register makes /menu known. Call it once, before the server starts to listen.
func Register() {
	cmd.Register(cmd.New("menu", "Opens the menu", nil, menuCommand{}))
}
