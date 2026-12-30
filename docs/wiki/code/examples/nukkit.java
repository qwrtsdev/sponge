import java.util.List;
import cn.nukkit.Player;
import cn.nukkit.form.element.ElementDropdown;
import cn.nukkit.form.element.ElementToggle;
import cn.nukkit.form.response.FormResponseCustom;
import cn.nukkit.form.window.FormWindowCustom;
import cn.nukkit.form.window.FormWindowModal;
import cn.nukkit.item.Item;
import cn.nukkit.level.Position;
import cn.nukkit.utils.Config;

// #value
void openProfile(Player player) {
    String text = "Coins: §e" + coinsOf(player)
        + "§r\nHealth: §c" + (int) Math.ceil(player.getHealth()) + " of " + player.getMaxHealth()
        + "§r\nPlayers online: §a" + getServer().getOnlinePlayers().size();
    Menu menu = new Menu("ui:list:Hello " + player.getName(), text, 0);
    menu.button("Blocks", "textures/ui/icons/chest", () -> openShop(player, BLOCKS));
    menu.button("Tools", "textures/ui/icons/duels", () -> openShop(player, TOOLS));
    menu.show(player);
}

// #save
/** A file in the folder of the plugin, so it is still there after a restart */
Config coins = new Config(getDataFolder() + "/coins.yml", Config.YAML);

int coinsOf(Player player) {
    return coins.getInt(player.getName(), 0);
}

void setCoins(Player player, int amount) {
    coins.set(player.getName(), amount);
    coins.save();
}

// #shops
record Ware(String name, int price, String picture, int item, int count) {}
record Shop(String title, List<Ware> wares) {}

static final Shop BLOCKS = new Shop("Blocks", List.of(
    new Ware("White wool", 8, "textures/blocks/wool_colored_white", Item.WOOL, 16),
    new Ware("Oak planks", 12, "textures/blocks/planks_oak", Item.PLANKS, 16)));
static final Shop TOOLS = new Shop("Tools", List.of(
    new Ware("Stone pickaxe", 20, "textures/items/stone_pickaxe", Item.STONE_PICKAXE, 1)));

void openShop(Player player, Shop shop) {
    Menu menu = new Menu("ui:list:" + shop.title(), "You have §e" + coinsOf(player) + "§r coins.", 0);
    for (Ware ware : shop.wares()) {
        menu.button(ware.name() + "  §e" + ware.price(), ware.picture(), () -> buy(player, shop, ware));
    }
    menu.show(player);
}

// #buy
void buy(Player player, Shop shop, Ware ware) {
    FormWindowModal question = new FormWindowModal("ui:confirm:Buy this?", ware.name() + " for §e" + ware.price() + "§r coins", "Buy", "Back");
    question.addHandler((p, id) -> {
        if (question.wasClosed() || question.getResponse().getClickedButtonId() != 0) {
            openShop(player, shop);
            return;
        }
        // look again: the menu may have been open for minutes
        Item item = Item.get(ware.item(), 0, ware.count());
        if (coinsOf(player) < ware.price()) {
            player.sendMessage("§cNot enough coins");
        } else if (!player.getInventory().canAddItem(item)) {
            player.sendMessage("§cYour inventory is full");
        } else {
            setCoins(player, coinsOf(player) - ware.price());
            player.getInventory().addItem(item);
            player.sendMessage("§aYou bought " + ware.name());
        }
    });
    player.showFormWindow(question);
}

// #players
void openPlayers(Player player) {
    List<Player> others = getServer().getOnlinePlayers().values().stream().filter(other -> other != player).toList();
    Menu menu = new Menu("ui:list:Players", others.isEmpty() ? "Nobody else is here." : "Who do you want to greet?", 0);
    for (Player other : others) {
        menu.button(other.getName(), "", () -> {
            if (other.isOnline()) other.sendMessage("§e" + player.getName() + "§r says hello");
            else player.sendMessage("This player has left");
        });
    }
    menu.show(player);
}

// #warps
record Warp(String name, String picture, int x, int y, int z) {}

static final List<Warp> WARPS = List.of(
    new Warp("Spawn", "textures/ui/icons/lobby", 0, 70, 0),
    new Warp("Arena", "textures/ui/icons/duels", 250, 64, -40));

void openWarps(Player player) {
    Menu menu = new Menu("ui:list:Travel", "Where do you want to go?", 0);
    for (Warp to : WARPS) {
        menu.button(to.name(), to.picture(), () -> player.teleport(new Position(to.x(), to.y(), to.z(), getServer().getDefaultLevel())));
    }
    menu.show(player);
}

// #settings
Config settings = new Config(getDataFolder() + "/settings.yml", Config.YAML);

void openSettings(Player player) {
    List<String> colors = List.of("Red", "Green", "Blue");
    String name = player.getName();
    FormWindowCustom form = new FormWindowCustom("ui:input:Settings");
    // what was chosen last time is chosen again
    form.addElement(new ElementToggle("Music", settings.getBoolean(name + ".music", true)));
    form.addElement(new ElementDropdown("Color", colors, settings.getInt(name + ".color", 0)));
    form.addHandler((p, id) -> {
        if (form.wasClosed()) return;
        FormResponseCustom answer = form.getResponse();
        settings.set(name + ".music", answer.getToggleResponse(0));
        settings.set(name + ".color", answer.getDropdownResponse(1).getElementID());
        settings.save();
        player.sendMessage("Saved. Your color is " + answer.getDropdownResponse(1).getElementContent());
    });
    player.showFormWindow(form);
}

// #hud
// inside of onEnable(): 20 ticks are one second
getServer().getScheduler().scheduleRepeatingTask(this, () -> {
    for (Player player : getServer().getOnlinePlayers().values()) player.sendActionBar("§e" + coinsOf(player) + " coins");
}, 20);
