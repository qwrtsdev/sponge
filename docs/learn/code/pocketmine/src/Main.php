<?php
declare(strict_types=1);

namespace me\menus;

use pocketmine\command\Command;
use pocketmine\command\CommandSender;
use pocketmine\event\Listener;
use pocketmine\event\player\PlayerItemUseEvent;
use pocketmine\item\ItemTypeIds;
use pocketmine\player\Player;
use pocketmine\plugin\PluginBase;

final class Main extends PluginBase implements Listener{
	protected function onEnable() : void{
		$this->getServer()->getPluginManager()->registerEvents($this, $this);
	}

	public function onCommand(CommandSender $sender, Command $command, string $label, array $args) : bool{
		if($sender instanceof Player) $this->openMenu($sender);
		return true;
	}

	/** A click with a compass */
	public function onItemUse(PlayerItemUseEvent $event) : void{
		if($event->getItem()->getTypeId() === ItemTypeIds::COMPASS) $this->openMenu($event->getPlayer());
	}

	private function openMenu(Player $player) : void{
		// what is inside "openMenu" in the code from Sponge
	}
}
