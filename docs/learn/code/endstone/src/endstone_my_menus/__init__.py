from endstone import Player
from endstone.command import Command, CommandSender
from endstone.event import PlayerInteractEvent, event_handler
from endstone.plugin import Plugin

from .menu import open_menu  # the code from Sponge


class MyMenus(Plugin):
    api_version = "0.11"
    commands = {"menu": {"description": "Opens the menu", "usages": ["/menu"], "permissions": ["my_menus.open"]}}
    permissions = {"my_menus.open": {"description": "Use /menu", "default": True}}

    def on_enable(self) -> None:
        self.register_events(self)

    def on_command(self, sender: CommandSender, command: Command, args: list[str]) -> bool:
        if isinstance(sender, Player):
            open_menu(sender)
        return True

    @event_handler
    def on_interact(self, event: PlayerInteractEvent) -> None:
        """A click with a compass"""
        if event.item is not None and event.item.type == "minecraft:compass":
            open_menu(event.player)
