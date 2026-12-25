import { js, php, q, type Engine } from './servers.ts'

/** What stands on the screen while playing. Parts without a text are not sent. */
export interface ScreenSample {
  title: string
  subtitle: string
  actionbar: string
  sidebar: { title: string; lines: string[] }
  /** {@link fill} goes from 0 to 100, {@link color} is its place in {@link COLORS}. */
  boss: { text: string; fill: number; color: number }
}

/** The order of the game. The seventh is left out, because Java Edition does not have it. */
const COLORS = ['PINK', 'BLUE', 'RED', 'GREEN', 'YELLOW', 'PURPLE', 'WHITE']
/** The number that the game knows a color by. */
const numberOf = (color: number): number => (color === 6 ? 7 : color)

interface Parts extends ScreenSample {
  /** Whether each part is there. */
  has: { title: boolean; line: boolean; side: boolean; boss: boolean }
  lines: string[]
}
/** Two lines with the same text become one in the game, and an empty one is lost, so they get codes that nobody sees. */
function partsOf(s: ScreenSample): Parts {
  const lines: string[] = []
  for (let line of s.sidebar.lines.slice(0, 15)) {
    while (!line || lines.includes(line)) line += '§r'
    lines.push(line)
  }
  return { ...s, lines, has: { title: Boolean(s.title || s.subtitle), line: Boolean(s.actionbar), side: Boolean(s.sidebar.title && lines.length), boss: Boolean(s.boss.text) } }
}
/** Lines that are only there with a part. */
const only = (there: boolean, ...lines: string[]): string[] => (there ? lines : [])
const TICKS = '80 ticks are 4 seconds'

const SCREENS: Record<Engine, (p: Parts) => string[]> = {
  geyser: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '// Paper. Geyser passes all of this on to Bedrock players',
    ...only(has.side || has.boss, 'import org.bukkit.Bukkit;'),
    ...only(has.boss, 'import org.bukkit.boss.BarColor;', 'import org.bukkit.boss.BarStyle;', 'import org.bukkit.boss.BossBar;'),
    'import org.bukkit.entity.Player;',
    ...only(has.side, 'import org.bukkit.scoreboard.Criteria;', 'import org.bukkit.scoreboard.DisplaySlot;', 'import org.bukkit.scoreboard.Objective;', 'import org.bukkit.scoreboard.Scoreboard;'),
    '',
    'void show(Player player) {',
    ...only(has.title, `    player.sendTitle(${q(title)}, ${q(subtitle)}, 0, 80, 0); // ${TICKS}`),
    ...only(has.line, `    player.sendActionBar(${q(actionbar)});`),
    ...only(has.side,
      '    Scoreboard board = Bukkit.getScoreboardManager().getNewScoreboard();',
      `    Objective side = board.registerNewObjective("side", Criteria.DUMMY, ${q(sidebar.title)});`,
      '    side.setDisplaySlot(DisplaySlot.SIDEBAR);',
      ...lines.map((l, i) => `    side.getScore(${q(l)}).setScore(${lines.length - i});`),
      '    player.setScoreboard(board);'),
    ...only(has.boss, `    BossBar bar = Bukkit.createBossBar(${q(boss.text)}, BarColor.${COLORS[boss.color]}, BarStyle.SOLID);`, `    bar.setProgress(${boss.fill / 100});`, '    bar.addPlayer(player);'),
    '}',
  ],
  js: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '// Script API',
    ...only(has.side, "import { DisplaySlotId, ObjectiveSortOrder, world } from '@minecraft/server'", ''),
    'export function show(player) {',
    ...only(has.title, `  // ${TICKS}`, `  player.onScreenDisplay.setTitle(${js(title)}, { ${subtitle ? `subtitle: ${js(subtitle)}, ` : ''}fadeInDuration: 0, stayDuration: 80, fadeOutDuration: 0 })`),
    ...only(has.line, `  player.onScreenDisplay.setActionBar(${js(actionbar)})`),
    ...only(has.side,
      '  // the scoreboard is the same for all players',
      `  const side = world.scoreboard.getObjective('side') ?? world.scoreboard.addObjective('side', ${js(sidebar.title)})`,
      ...lines.map((l, i) => `  side.setScore(${js(l)}, ${lines.length - i})`),
      '  world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, { objective: side, sortOrder: ObjectiveSortOrder.Descending })'),
    ...only(has.boss, `  // ${boss.text.replace(/§./g, '').replaceAll('\n', ' ')}: scripts cannot send a boss bar, only an entity with "minecraft:boss" has one`),
    '}',
  ],
  php: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '<?php',
    '// PocketMine-MP and Axolotl-PM',
    ...only(has.boss, 'use pocketmine\\network\\mcpe\\protocol\\BossEventPacket;'),
    ...only(has.side, 'use pocketmine\\network\\mcpe\\protocol\\SetDisplayObjectivePacket;', 'use pocketmine\\network\\mcpe\\protocol\\SetScorePacket;'),
    ...only(has.boss, 'use pocketmine\\network\\mcpe\\protocol\\types\\BossBarColor;'),
    ...only(has.side, 'use pocketmine\\network\\mcpe\\protocol\\types\\ScorePacketEntry;'),
    'use pocketmine\\player\\Player;',
    '',
    'function show(Player $player) : void{',
    ...only(has.title, `\t$player->sendTitle(${php(title)}, ${php(subtitle)}, 0, 80, 0); // ${TICKS}`),
    ...only(has.line, `\t$player->sendActionBarMessage(${php(actionbar)});`),
    ...only(has.side,
      '\t// there is no call for the scoreboard, so these are its packets',
      '\t$entries = [];',
      `\tforeach([${lines.map(php).join(', ')}] as $i => $line){`,
      '\t\t$entry = new ScorePacketEntry();',
      '\t\t$entry->scoreboardId = $entry->score = $i;',
      '\t\t$entry->objectiveName = "side";',
      '\t\t$entry->type = ScorePacketEntry::TYPE_FAKE_PLAYER;',
      '\t\t$entry->customName = $line;',
      '\t\t$entries[] = $entry;',
      '\t}',
      '\t$session = $player->getNetworkSession();',
      `\t$session->sendDataPacket(SetDisplayObjectivePacket::create(SetDisplayObjectivePacket::DISPLAY_SLOT_SIDEBAR, "side", ${php(sidebar.title)}, "dummy", SetDisplayObjectivePacket::SORT_ORDER_ASCENDING));`,
      '\t$session->sendDataPacket(SetScorePacket::create(SetScorePacket::TYPE_CHANGE, $entries));'),
    ...only(has.boss, `\t$player->getNetworkSession()->sendDataPacket(BossEventPacket::show($player->getId(), ${php(boss.text)}, ${boss.fill / 100}, BossBarColor::${COLORS[boss.color]}));`),
    '}',
  ],
  java: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '// PowerNukkitX',
    ...only(has.side, 'import java.util.List;'),
    'import org.powernukkitx.Player;',
    ...only(has.side, 'import org.powernukkitx.scoreboard.Scoreboard;', 'import org.powernukkitx.scoreboard.data.DisplaySlot;'),
    ...only(has.boss, 'import org.powernukkitx.utils.BossBarColor;', 'import org.powernukkitx.utils.DummyBossBar;'),
    '',
    'void show(Player player) {',
    ...only(has.title, `    player.sendTitle(${q(title)}, ${q(subtitle)}, 0, 80, 0); // ${TICKS}`),
    ...only(has.line, `    player.sendActionBar(${q(actionbar)});`),
    ...only(has.side, `    Scoreboard side = new Scoreboard("side", ${q(sidebar.title)});`, `    side.setLines(List.of(${lines.map(q).join(', ')}));`, '    side.addViewer(player, DisplaySlot.SIDEBAR);'),
    ...only(has.boss, `    player.createBossBar(new DummyBossBar.Builder(player).text(${q(boss.text)}).length(${boss.fill}).color(BossBarColor.${COLORS[boss.color]}).build());`),
    '}',
  ],
  python: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '# Endstone',
    'from endstone import Player',
    ...only(has.boss, 'from endstone.boss import BarColor, BarStyle'),
    ...only(has.side, 'from endstone.scoreboard import Criteria, DisplaySlot, ObjectiveSortOrder'),
    '',
    '',
    'def show(player: Player) -> None:',
    ...only(has.title, `    player.send_title(${q(title)}, ${q(subtitle)}, 0, 80, 0)  # ${TICKS}`),
    ...only(has.line, '    # there is no call for the line above the hotbar. A tip stands there too, but has another look', `    player.send_tip(${q(actionbar)})`),
    ...only(has.side,
      '    board = player.server.create_scoreboard()',
      `    side = board.add_objective("side", Criteria.Type.DUMMY, ${q(sidebar.title)})`,
      '    side.set_display(DisplaySlot.SIDE_BAR, ObjectiveSortOrder.ASCENDING)',
      `    for i, line in enumerate([${lines.map(q).join(', ')}]):`,
      '        side.get_score(line).value = i',
      '    player.scoreboard = board'),
    ...only(has.boss, `    bar = player.server.create_boss_bar(${q(boss.text)}, BarColor.${COLORS[boss.color]}, BarStyle.SOLID)`, `    bar.progress = ${boss.fill / 100}`, '    bar.add_player(player)'),
    ...only(!Object.values(has).some(Boolean), '    pass'),
  ],
  nukkit: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    `// Nukkit${has.side ? '. Nukkit-MOT has the scoreboard of PowerNukkitX instead' : ' and Nukkit-MOT'}`,
    'import cn.nukkit.Player;',
    ...only(has.side, 'import cn.nukkit.scoreboard.Scoreboard;'),
    ...only(has.boss, 'import cn.nukkit.utils.BossBarColor;', 'import cn.nukkit.utils.DummyBossBar;'),
    '',
    'void show(Player player) {',
    ...only(has.title, `    player.sendTitle(${q(title)}, ${q(subtitle)}, 0, 80, 0); // ${TICKS}`),
    ...only(has.line, `    player.sendActionBar(${q(actionbar)});`),
    ...only(has.side, `    Scoreboard side = new Scoreboard(${q(sidebar.title)}, Scoreboard.SortOrder.ASCENDING, Scoreboard.DisplaySlot.SIDEBAR);`, ...lines.map((l, i) => `    side.setScore(${q(l)}, ${i});`), '    side.showTo(player);'),
    ...only(has.boss, `    player.createBossBar(new DummyBossBar.Builder(player).text(${q(boss.text)}).length(${boss.fill}).color(BossBarColor.${COLORS[boss.color]}).build());`),
    '}',
  ],
  lse: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => [
    '// LeviLamina with LegacyScriptEngine',
    'function show(player) {',
    ...only(has.title, `  // 2 is a title, 3 the line below it. ${TICKS}`, ...only(Boolean(subtitle), `  player.setTitle(${js(subtitle)}, 3, 0, 80, 0)`), `  player.setTitle(${js(title)}, 2, 0, 80, 0)`),
    ...only(has.line, `  player.setTitle(${js(actionbar)}, 4, 0, 80, 0) // 4 is the line above the hotbar`),
    ...only(has.side, `  player.setSidebar(${js(sidebar.title)}, { ${lines.map((l, i) => `${js(l)}: ${lines.length - i}`).join(', ')} })`),
    ...only(has.boss, `  player.setBossBar(1, ${js(boss.text)}, ${boss.fill}, ${numberOf(boss.color)}) // the last number is the color`),
    '}',
  ],
  go: ({ has, title, subtitle, actionbar, sidebar, lines, boss }) => {
    const titled = has.title || has.line, at = 'github.com/df-mc/dragonfly/server/player'
    return [
      '// Dragonfly',
      'package menus',
      '',
      'import (',
      ...only(titled, '\t"time"', ''),
      `\t"${at}"`,
      ...only(has.boss, `\t"${at}/bossbar"`),
      ...only(has.side, `\t"${at}/scoreboard"`),
      ...only(titled, `\t"${at}/title"`),
      ')',
      '',
      'func Show(p *player.Player) {',
      ...only(titled, `\tp.SendTitle(title.New(${title ? q(title) : ''})${subtitle ? `.WithSubtitle(${q(subtitle)})` : ''}${actionbar ? `.WithActionText(${q(actionbar)})` : ''}.WithFadeInDuration(0).WithDuration(4 * time.Second).WithFadeOutDuration(0))`),
      ...only(has.side, `\tside := scoreboard.New(${q(sidebar.title)})`, `\tfor i, line := range []string{${lines.map(q).join(', ')}} {`, '\t\tside.Set(i, line)', '\t}', '\tp.SendScoreboard(side)'),
      ...only(has.boss, `\tp.SendBossBar(bossbar.New(${q(boss.text)}).WithHealthPercentage(${boss.fill / 100}).WithColour(bossbar.${COLORS[boss.color]![0]}${COLORS[boss.color]!.slice(1).toLowerCase()}()))`),
      '}',
    ]
  },
}

const TOASTS: Record<Engine, (title: string, text: string) => string[]> = {
  geyser: () => ['// Geyser has no call for toasts, and passes none on.', '// The piece "Message that slides in" does the same with an ordinary title'],
  js: () => ['// The Script API cannot send toasts.', '// The piece "Message that slides in" does the same with an ordinary title'],
  php: (t, s) => ['<?php', '// PocketMine-MP and Axolotl-PM', 'use pocketmine\\player\\Player;', '', 'function news(Player $player) : void{', `\t$player->sendToastNotification(${php(t)}, ${php(s)});`, '}'],
  java: (t, s) => ['// PowerNukkitX', 'import org.powernukkitx.Player;', '', 'void news(Player player) {', `    player.sendToast(${q(t)}, ${q(s)});`, '}'],
  python: (t, s) => ['# Endstone', 'from endstone import Player', '', '', 'def news(player: Player) -> None:', `    player.send_toast(${q(t)}, ${q(s)})`],
  nukkit: (t, s) => ['// Nukkit and Nukkit-MOT', 'import cn.nukkit.Player;', '', 'void news(Player player) {', `    player.sendToast(${q(t)}, ${q(s)});`, '}'],
  lse: (t, s) => ['// LeviLamina with LegacyScriptEngine', 'function news(player) {', `  player.sendToast(${js(t)}, ${js(s)})`, '}'],
  go: (t, s) => ['// Dragonfly', 'package menus', '', 'import "github.com/df-mc/dragonfly/server/player"', '', 'func News(p *player.Player) {', `\tp.SendToast(${q(t)}, ${q(s)})`, '}'],
}

export const screenCode = (s: ScreenSample, engine: Engine): string => `${SCREENS[engine](partsOf(s)).join('\n')}\n`
export const toastCode = (title: string, text: string, engine: Engine): string => `${TOASTS[engine](title, text).join('\n')}\n`
