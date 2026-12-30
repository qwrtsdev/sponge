package me.menus;

import java.util.UUID;
import org.bukkit.Material;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.plugin.java.JavaPlugin;
import org.geysermc.floodgate.api.FloodgateApi;

public class Main extends JavaPlugin implements Listener {
    @Override
    public void onEnable() {
        getServer().getPluginManager().registerEvents(this, this);
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (sender instanceof Player player) open(player);
        return true;
    }

    /** A click with a compass */
    @EventHandler
    public void onInteract(PlayerInteractEvent event) {
        if (event.getMaterial() == Material.COMPASS) open(event.getPlayer());
    }

    void open(Player player) {
        if (FloodgateApi.getInstance().isFloodgatePlayer(player.getUniqueId())) openMenu(player.getUniqueId());
        else player.sendMessage("Players of Java Edition need another menu, such as a chest");
    }

    void openMenu(UUID player) {
        // the code from Sponge
    }
}
