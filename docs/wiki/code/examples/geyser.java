import java.util.List;
import java.util.UUID;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;
import org.geysermc.cumulus.form.CustomForm;
import org.geysermc.cumulus.form.ModalForm;
import org.geysermc.floodgate.api.FloodgateApi;

// #value
void openProfile(Player player) {
    String text = "Coins: §e" + coinsOf(player)
        + "§r\nHealth: §c" + (int) Math.ceil(player.getHealth())
        + "§r\nPlayers online: §a" + Bukkit.getOnlinePlayers().size();
    Menu menu = new Menu("ui:list:Hello " + player.getName(), text, 0);
    menu.button("Blocks", "textures/ui/icons/chest", () -> openShop(player, BLOCKS));
    menu.button("Tools", "textures/ui/icons/duels", () -> openShop(player, TOOLS));
    menu.show(player.getUniqueId());
}

// #save
/** Kept with the player, also after a restart */
final NamespacedKey coins = new NamespacedKey(this, "coins");

int coinsOf(Player player) {
    return player.getPersistentDataContainer().getOrDefault(coins, PersistentDataType.INTEGER, 0);
}

void setCoins(Player player, int amount) {
    player.getPersistentDataContainer().set(coins, PersistentDataType.INTEGER, amount);
}

// #shops
record Ware(String name, int price, String picture, Material item, int count) {}
record Shop(String title, List<Ware> wares) {}

static final Shop BLOCKS = new Shop("Blocks", List.of(
    new Ware("White wool", 8, "textures/blocks/wool_colored_white", Material.WHITE_WOOL, 16),
    new Ware("Oak planks", 12, "textures/blocks/planks_oak", Material.OAK_PLANKS, 16)));
static final Shop TOOLS = new Shop("Tools", List.of(
    new Ware("Stone pickaxe", 20, "textures/items/stone_pickaxe", Material.STONE_PICKAXE, 1)));

void openShop(Player player, Shop shop) {
    Menu menu = new Menu("ui:list:" + shop.title(), "You have §e" + coinsOf(player) + "§r coins.", 0);
    for (Ware ware : shop.wares()) {
        menu.button(ware.name() + "  §e" + ware.price(), ware.picture(), () -> buy(player, shop, ware));
    }
    menu.show(player.getUniqueId());
}

// #buy
void buy(Player player, Shop shop, Ware ware) {
    ModalForm.Builder question = ModalForm.builder().title("ui:confirm:Buy this?").content(ware.name() + " for §e" + ware.price() + "§r coins");
    question.button1("Buy").button2("Back");
    // back to the main thread, where items may be changed
    question.validResultHandler(answer -> Bukkit.getScheduler().runTask(this, () -> {
        if (!answer.clickedFirst()) {
            openShop(player, shop);
            // look again: the menu may have been open for minutes
        } else if (coinsOf(player) < ware.price()) {
            player.sendMessage("§cNot enough coins");
        } else if (player.getInventory().firstEmpty() < 0) {
            player.sendMessage("§cYour inventory is full");
        } else {
            setCoins(player, coinsOf(player) - ware.price());
            player.getInventory().addItem(new ItemStack(ware.item(), ware.count()));
            player.sendMessage("§aYou bought " + ware.name());
        }
    }));
    FloodgateApi.getInstance().sendForm(player.getUniqueId(), question.build());
}

// #players
void openPlayers(Player player) {
    // players of Java Edition are in this list too
    List<? extends Player> others = Bukkit.getOnlinePlayers().stream().filter(other -> other != player).toList();
    Menu menu = new Menu("ui:list:Players", others.isEmpty() ? "Nobody else is here." : "Who do you want to greet?", 0);
    for (Player other : others) {
        menu.button(other.getName(), "", () -> {
            if (other.isOnline()) other.sendMessage("§e" + player.getName() + "§r says hello");
            else player.sendMessage("This player has left");
        });
    }
    menu.show(player.getUniqueId());
}

// #warps
record Warp(String name, String picture, int x, int y, int z) {}

static final List<Warp> WARPS = List.of(
    new Warp("Spawn", "textures/ui/icons/lobby", 0, 70, 0),
    new Warp("Arena", "textures/ui/icons/duels", 250, 64, -40));

void openWarps(Player player) {
    Menu menu = new Menu("ui:list:Travel", "Where do you want to go?", 0);
    for (Warp to : WARPS) {
        menu.button(to.name(), to.picture(), () -> player.teleportAsync(new Location(Bukkit.getWorlds().getFirst(), to.x(), to.y(), to.z())));
    }
    menu.show(player.getUniqueId());
}

// #settings
final NamespacedKey music = new NamespacedKey(this, "music"), color = new NamespacedKey(this, "color");

void openSettings(Player player) {
    List<String> colors = List.of("Red", "Green", "Blue");
    var saved = player.getPersistentDataContainer();
    CustomForm.Builder form = CustomForm.builder().title("ui:input:Settings");
    // what was chosen last time is chosen again
    form.toggle("Music", saved.getOrDefault(music, PersistentDataType.BOOLEAN, true));
    form.dropdown("Color", colors, saved.getOrDefault(color, PersistentDataType.INTEGER, 0));
    form.validResultHandler(answer -> {
        // read them in this order, each one once
        boolean on = answer.asToggle();
        int chosen = answer.asDropdown();
        Bukkit.getScheduler().runTask(this, () -> {
            saved.set(music, PersistentDataType.BOOLEAN, on);
            saved.set(color, PersistentDataType.INTEGER, chosen);
            player.sendMessage("Saved. Your color is " + colors.get(chosen));
        });
    });
    FloodgateApi.getInstance().sendForm(player.getUniqueId(), form.build());
}

// #hud
// inside of onEnable(): 20 ticks are one second
Bukkit.getScheduler().runTaskTimer(this, () -> {
    for (Player player : Bukkit.getOnlinePlayers()) player.sendActionBar("§e" + coinsOf(player) + " coins");
}, 0, 20);
