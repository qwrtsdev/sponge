import json
import math
from pathlib import Path

from endstone import Player
from endstone.form import Dropdown, MessageForm, ModalForm, Toggle
from endstone.inventory import ItemStack
from endstone.level import Location


# #value
def open_profile(player: Player) -> None:
    text = (
        f"Coins: §e{coins_of(player)}§r\n"
        f"Health: §c{math.ceil(player.health)} of {player.max_health}§r\n"
        f"Players online: §a{len(player.server.online_players)}"
    )
    menu = Menu("ui:list:Hello " + player.name, text, 0)
    menu.button("Blocks", "textures/ui/icons/chest", lambda: open_shop(player, SHOPS["blocks"]))
    menu.button("Tools", "textures/ui/icons/duels", lambda: open_shop(player, SHOPS["tools"]))
    menu.show(player)


# #save
class Saved:
    """A file with one value for each player, so it is still there after a restart."""

    def __init__(self, name: str) -> None:
        self.file = Path("plugins/my_menus") / name
        self.values = json.loads(self.file.read_text()) if self.file.exists() else {}

    def get(self, player: Player, default):
        return self.values.get(str(player.unique_id), default)

    def set(self, player: Player, value) -> None:
        self.values[str(player.unique_id)] = value
        self.file.parent.mkdir(parents=True, exist_ok=True)
        self.file.write_text(json.dumps(self.values))


coins = Saved("coins.json")


def coins_of(player: Player) -> int:
    return coins.get(player, 0)


# #shops
SHOPS = {
    "blocks": {"title": "Blocks", "wares": [
        {"name": "White wool", "price": 8, "picture": "textures/blocks/wool_colored_white", "item": "minecraft:white_wool", "count": 16},
        {"name": "Oak planks", "price": 12, "picture": "textures/blocks/planks_oak", "item": "minecraft:oak_planks", "count": 16},
    ]},
    "tools": {"title": "Tools", "wares": [
        {"name": "Stone pickaxe", "price": 20, "picture": "textures/items/stone_pickaxe", "item": "minecraft:stone_pickaxe", "count": 1},
    ]},
}


def open_shop(player: Player, shop: dict) -> None:
    menu = Menu("ui:list:" + shop["title"], f"You have §e{coins_of(player)}§r coins.", 0)
    for ware in shop["wares"]:
        # "ware=ware" keeps this one. Without it, every button would sell the last
        menu.button(f"{ware['name']}  §e{ware['price']}", ware["picture"], lambda ware=ware: buy(player, shop, ware))
    menu.show(player)


# #buy
def buy(player: Player, shop: dict, ware: dict) -> None:
    def answered(player: Player, button: int) -> None:
        if button != 0:
            open_shop(player, shop)
        # look again: the menu may have been open for minutes
        elif coins_of(player) < ware["price"]:
            player.send_message("§cNot enough coins")
        elif player.inventory.first_empty < 0:
            player.send_message("§cYour inventory is full")
        else:
            coins.set(player, coins_of(player) - ware["price"])
            player.inventory.add_item(ItemStack(ware["item"], ware["count"]))
            player.send_message("§aYou bought " + ware["name"])

    question = f"{ware['name']} for §e{ware['price']}§r coins"
    player.send_form(MessageForm(title="ui:confirm:Buy this?", content=question, button1="Buy", button2="Back", on_submit=answered))


# #players
def open_players(player: Player) -> None:
    others = [other for other in player.server.online_players if other.unique_id != player.unique_id]
    menu = Menu("ui:list:Players", "Who do you want to greet?" if others else "Nobody else is here.", 0)

    def greet(unique_id) -> None:
        other = player.server.get_player(unique_id)
        if other:
            other.send_message(f"§e{player.name}§r says hello")
        else:
            player.send_message("This player has left")

    for other in others:
        menu.button(other.name, "", lambda unique_id=other.unique_id: greet(unique_id))
    menu.show(player)


# #warps
WARPS = [
    {"name": "Spawn", "picture": "textures/ui/icons/lobby", "at": (0, 70, 0)},
    {"name": "Arena", "picture": "textures/ui/icons/duels", "at": (250, 64, -40)},
]


def open_warps(player: Player) -> None:
    world = player.server.level.get_dimension("Overworld")
    menu = Menu("ui:list:Travel", "Where do you want to go?", 0)
    for warp in WARPS:
        menu.button(warp["name"], warp["picture"], lambda warp=warp: player.teleport(Location(world, *warp["at"])))
    menu.show(player)


# #settings
settings = Saved("settings.json")


def open_settings(player: Player) -> None:
    colors = ["Red", "Green", "Blue"]
    last_music, last_color = settings.get(player, [True, 0])

    def answered(player: Player, answer: str) -> None:
        music, color = json.loads(answer)
        settings.set(player, [music, color])
        player.send_message("Saved. Your color is " + colors[color])

    # what was chosen last time is chosen again
    controls = [Toggle("Music", last_music), Dropdown("Color", colors, last_color)]
    player.send_form(ModalForm(title="ui:input:Settings", controls=controls, on_submit=answered))


# #hud
    # in the class of the plugin
    def on_enable(self) -> None:
        self.server.scheduler.run_task(self, self.show_coins, delay=0, period=20)  # 20 ticks are one second

    def show_coins(self) -> None:
        for player in self.server.online_players:
            player.send_tip(f"§e{coins_of(player)} coins")
