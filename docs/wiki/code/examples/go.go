package menus

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"sync"
	"time"

	"github.com/df-mc/dragonfly/server"
	"github.com/df-mc/dragonfly/server/block"
	"github.com/df-mc/dragonfly/server/item"
	"github.com/df-mc/dragonfly/server/player"
	"github.com/df-mc/dragonfly/server/player/form"
	"github.com/df-mc/dragonfly/server/world"
	"github.com/go-gl/mathgl/mgl64"
)

// #value
// srv is your server. Set it once at the start.
var srv *server.Server

func OpenProfile(p *player.Player) {
	text := fmt.Sprintf("Coins: §e%d§r\nHealth: §c%.0f of %.0f§r\nPlayers online: §a%d",
		coins.Of(p), math.Ceil(p.Health()), p.MaxHealth(), srv.PlayerCount())
	menu := &Menu{title: "ui:list:Hello " + p.Name(), text: text}
	menu.button("Blocks", "textures/ui/icons/chest", func(p *player.Player) { OpenShop(p, blocks) })
	menu.button("Tools", "textures/ui/icons/duels", func(p *player.Player) { OpenShop(p, tools) })
	menu.show(p)
}

// #save
// Saved is a file with one value for each player, so it is still there after a restart.
type Saved[T any] struct {
	file   string
	mu     sync.Mutex // worlds run at the same time
	values map[string]T
}

func Load[T any](file string) *Saved[T] {
	s := &Saved[T]{file: file, values: map[string]T{}}
	if data, err := os.ReadFile(file); err == nil {
		_ = json.Unmarshal(data, &s.values)
	}
	return s
}

func (s *Saved[T]) Of(p *player.Player) T {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.values[p.UUID().String()]
}

func (s *Saved[T]) Set(p *player.Player, value T) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.values[p.UUID().String()] = value
	data, _ := json.Marshal(s.values)
	_ = os.WriteFile(s.file, data, 0o644)
}

var coins = Load[int]("coins.json")

// #shops
type Ware struct {
	name    string
	price   int
	picture string
	item    item.Stack
}
type Shop struct {
	title string
	wares []Ware
}

var blocks = Shop{"Blocks", []Ware{
	{"White wool", 8, "textures/blocks/wool_colored_white", item.NewStack(block.Wool{Colour: item.ColourWhite()}, 16)},
	{"Oak planks", 12, "textures/blocks/planks_oak", item.NewStack(block.Planks{Wood: block.OakWood()}, 16)},
}}
var tools = Shop{"Tools", []Ware{
	{"Stone pickaxe", 20, "textures/items/stone_pickaxe", item.NewStack(item.Pickaxe{Tier: item.ToolTierStone}, 1)},
}}

func OpenShop(p *player.Player, shop Shop) {
	menu := &Menu{title: "ui:list:" + shop.title, text: fmt.Sprintf("You have §e%d§r coins.", coins.Of(p))}
	for _, ware := range shop.wares {
		menu.button(fmt.Sprintf("%s  §e%d", ware.name, ware.price), ware.picture, func(p *player.Player) { Buy(p, shop, ware) })
	}
	menu.show(p)
}

// #buy
type question struct {
	Yes, No form.Button
	shop    Shop
	ware    Ware
}

func Buy(p *player.Player, shop Shop, ware Ware) {
	q := question{Yes: form.NewButton("Buy", ""), No: form.NewButton("Back", ""), shop: shop, ware: ware}
	p.SendForm(form.NewModal(q, "ui:confirm:Buy this?").WithBody(fmt.Sprintf("%s for §e%d§r coins", ware.name, ware.price)))
}

func (q question) Submit(s form.Submitter, pressed form.Button, _ *world.Tx) {
	p := s.(*player.Player)
	if pressed != q.Yes {
		OpenShop(p, q.shop)
		return
	}
	// look again: the menu may have been open for minutes
	if coins.Of(p) < q.ware.price {
		p.Message("§cNot enough coins")
		return
	}
	if n, err := p.Inventory().AddItem(q.ware.item); err != nil {
		_ = p.Inventory().RemoveItem(q.ware.item.Grow(n - q.ware.item.Count())) // not all of it had room
		p.Message("§cYour inventory is full")
		return
	}
	coins.Set(p, coins.Of(p)-q.ware.price)
	p.Message("§aYou bought " + q.ware.name)
}

// #players
func OpenPlayers(p *player.Player) {
	menu := &Menu{title: "ui:list:Players", text: "Who do you want to greet?"}
	for e := range p.Tx().Players() { // everybody in this world
		other := e.(*player.Player)
		if other.UUID() == p.UUID() {
			continue
		}
		// the handle stays good, also when the other player changes the world
		handle := other.H()
		menu.button(other.Name(), "", func(p *player.Player) {
			name := p.Name()
			player.Do(handle, func(_ *world.Tx, other *player.Player) { other.Message("§e" + name + "§r says hello") })
		})
	}
	if len(menu.buttons) == 0 {
		menu.text = "Nobody else is here."
	}
	menu.show(p)
}

// #warps
var warps = []struct {
	name, picture string
	at            mgl64.Vec3
}{
	{"Spawn", "textures/ui/icons/lobby", mgl64.Vec3{0, 70, 0}},
	{"Arena", "textures/ui/icons/duels", mgl64.Vec3{250, 64, -40}},
}

func OpenWarps(p *player.Player) {
	menu := &Menu{title: "ui:list:Travel", text: "Where do you want to go?"}
	for _, to := range warps {
		menu.button(to.name, to.picture, func(p *player.Player) { p.Teleport(to.at) })
	}
	menu.show(p)
}

// #settings
type choice struct {
	NoMusic bool // so that a new player begins with music
	Color   int
}

var settings, colors = Load[choice]("settings.json"), []string{"Red", "Green", "Blue"}

type settingsForm struct {
	Music form.Toggle
	Color form.Dropdown
}

func OpenSettings(p *player.Player) {
	// what was chosen last time is chosen again
	last := settings.Of(p)
	p.SendForm(form.New(settingsForm{Music: form.NewToggle("Music", !last.NoMusic), Color: form.NewDropdown("Color", colors, last.Color)}, "ui:input:Settings"))
}

func (f settingsForm) Submit(s form.Submitter, _ *world.Tx) {
	p := s.(*player.Player)
	settings.Set(p, choice{NoMusic: !f.Music.Value(), Color: f.Color.Value()})
	p.Message("Saved. Your color is " + colors[f.Color.Value()])
}

// #hud
// ShowCoins runs beside the game. Call it once with "go ShowCoins()", after srv.Listen().
func ShowCoins() {
	for range time.Tick(time.Second) {
		for p := range srv.Players(nil) {
			p.SendTip(fmt.Sprintf("§e%d coins", coins.Of(p)))
		}
	}
}
