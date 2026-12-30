<?php
use pocketmine\form\Form;
use pocketmine\item\StringToItemParser;
use pocketmine\player\Player;
use pocketmine\scheduler\ClosureTask;
use pocketmine\Server;
use pocketmine\utils\Config;
use pocketmine\world\Position;

// #value
function openProfile(Player $player) : void{
	$text = "Coins: §e" . coinsOf($player) . "§r\n"
		. "Health: §c" . ceil($player->getHealth()) . " of " . $player->getMaxHealth() . "§r\n"
		. "Players online: §a" . count(Server::getInstance()->getOnlinePlayers());
	$menu = new Menu("ui:list:Hello " . $player->getName(), $text, 0);
	$menu->button("Blocks", "textures/ui/icons/chest", fn() => openShop($player, SHOPS["blocks"]));
	$menu->button("Tools", "textures/ui/icons/duels", fn() => openShop($player, SHOPS["tools"]));
	$player->sendForm($menu);
}

// #save
/** A file, so it is still there after a restart */
function saved(string $name) : Config{
	static $files = [];
	return $files[$name] ??= new Config(Server::getInstance()->getDataPath() . "plugin_data/MyMenus/$name.yml", Config::YAML);
}

function coinsOf(Player $player) : int{
	return (int) saved("coins")->get($player->getName(), 0);
}

function setCoins(Player $player, int $coins) : void{
	saved("coins")->set($player->getName(), $coins);
	saved("coins")->save();
}

// #shops
const SHOPS = [
	"blocks" => ["title" => "Blocks", "wares" => [
		["name" => "White wool", "price" => 8, "picture" => "textures/blocks/wool_colored_white", "item" => "white_wool", "count" => 16],
		["name" => "Oak planks", "price" => 12, "picture" => "textures/blocks/planks_oak", "item" => "oak_planks", "count" => 16],
	]],
	"tools" => ["title" => "Tools", "wares" => [
		["name" => "Stone pickaxe", "price" => 20, "picture" => "textures/items/stone_pickaxe", "item" => "stone_pickaxe", "count" => 1],
	]],
];

function openShop(Player $player, array $shop) : void{
	$menu = new Menu("ui:list:" . $shop["title"], "You have §e" . coinsOf($player) . "§r coins.", 0);
	foreach($shop["wares"] as $ware){
		$menu->button($ware["name"] . "  §e" . $ware["price"], $ware["picture"], fn() => buy($player, $shop, $ware));
	}
	$player->sendForm($menu);
}

// #buy
function buy(Player $player, array $shop, array $ware) : void{
	$player->sendForm(new class($shop, $ware) implements Form{
		public function __construct(private array $shop, private array $ware){}

		public function jsonSerialize() : array{
			return ["type" => "modal", "title" => "ui:confirm:Buy this?", "content" => $this->ware["name"] . " for §e" . $this->ware["price"] . "§r coins", "button1" => "Buy", "button2" => "Back"];
		}

		public function handleResponse(Player $player, $data) : void{
			if($data !== true){
				openShop($player, $this->shop);
				return;
			}
			// look again: the menu may have been open for minutes
			$item = StringToItemParser::getInstance()->parse($this->ware["item"])->setCount($this->ware["count"]);
			if(coinsOf($player) < $this->ware["price"]) $player->sendMessage("§cNot enough coins");
			elseif(!$player->getInventory()->canAddItem($item)) $player->sendMessage("§cYour inventory is full");
			else{
				setCoins($player, coinsOf($player) - $this->ware["price"]);
				$player->getInventory()->addItem($item);
				$player->sendMessage("§aYou bought " . $this->ware["name"]);
			}
		}
	});
}

// #players
function openPlayers(Player $player) : void{
	$others = array_filter(Server::getInstance()->getOnlinePlayers(), fn(Player $other) => $other !== $player);
	$menu = new Menu("ui:list:Players", $others ? "Who do you want to greet?" : "Nobody else is here.", 0);
	foreach($others as $other){
		$menu->button($other->getName(), "", function() use ($player, $other) : void{
			if($other->isConnected()) $other->sendMessage("§e" . $player->getName() . "§r says hello");
			else $player->sendMessage("This player has left");
		});
	}
	$player->sendForm($menu);
}

// #warps
const WARPS = [
	["name" => "Spawn", "picture" => "textures/ui/icons/lobby", "at" => [0, 70, 0]],
	["name" => "Arena", "picture" => "textures/ui/icons/duels", "at" => [250, 64, -40]],
];

function openWarps(Player $player) : void{
	$world = Server::getInstance()->getWorldManager()->getDefaultWorld();
	$menu = new Menu("ui:list:Travel", "Where do you want to go?", 0);
	foreach(WARPS as $warp){
		$menu->button($warp["name"], $warp["picture"], fn() => $player->teleport(new Position(...[...$warp["at"], $world])));
	}
	$player->sendForm($menu);
}

// #settings
function openSettings(Player $player) : void{
	$player->sendForm(new class(saved("settings")->get($player->getName(), [true, 0])) implements Form{
		private const COLORS = ["Red", "Green", "Blue"];

		public function __construct(private array $last){}

		public function jsonSerialize() : array{
			// what was chosen last time is chosen again
			return ["type" => "custom_form", "title" => "ui:input:Settings", "content" => [
				["type" => "toggle", "text" => "Music", "default" => $this->last[0]],
				["type" => "dropdown", "text" => "Color", "options" => self::COLORS, "default" => $this->last[1]],
			]];
		}

		public function handleResponse(Player $player, $data) : void{
			// closed, or not one of the colors
			if(!is_array($data) || !is_bool($data[0] ?? null) || !is_int($data[1] ?? null) || !isset(self::COLORS[$data[1]])) return;
			saved("settings")->set($player->getName(), [$data[0], $data[1]]);
			saved("settings")->save();
			$player->sendMessage("Saved. Your color is " . self::COLORS[$data[1]]);
		}
	});
}

// #hud
// inside of onEnable(): 20 ticks are one second
$this->getScheduler()->scheduleRepeatingTask(new ClosureTask(function() : void{
	foreach($this->getServer()->getOnlinePlayers() as $player) $player->sendActionBarMessage("§e" . coinsOf($player) . " coins");
}), 20);
