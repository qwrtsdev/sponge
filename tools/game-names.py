"""Makes src/core/ui/data/gameNames.ts and public/start/sprites.png, for the list in "New picture".

The names of the files are the ones of Mojang's bedrock-samples. Its pictures are only read to leave out what looks like them: a few in
Pixel Perfection CE are the original ones. What the list shows comes from Pixel Perfection CE (CC BY-SA 4.0, see docs/credits.md), whose files have the names of Java Edition.

    python3 tools/game-names.py bedrock-samples/resource_pack PixelPerfectionCE
"""
import re
import sys
from pathlib import Path

from PIL import Image

GAME, ART = Path(sys.argv[1]) / 'textures', Path(sys.argv[2]) / 'assets/minecraft/textures'
WORD = {'wood': 'wooden', 'gold': 'golden', 'silver': 'light_gray'}
# what the rules below do not find
SAME = dict(pair.split('=') for pair in '''
beef_raw=beef chicken_raw=chicken porkchop_raw=porkchop mutton_raw=mutton rabbit_raw=rabbit fish_raw=cod fish_salmon_raw=salmon fish_cooked=cooked_cod fish_salmon_cooked=cooked_salmon
fish_clownfish_raw=tropical_fish fish_pufferfish_raw=pufferfish bow_standby=bow bucket_empty=bucket bucket_tropical=tropical_fish_bucket door_wood=oak_door sign=oak_sign sign_darkoak=dark_oak_sign
fireball=fire_charge clock_item=clock compass_item=compass melon=melon_slice melon_speckled=glistering_melon_slice minecart_normal=minecart netherbrick=nether_brick redstone_dust=redstone
reeds=sugar_cane slimeball=slime_ball totem=totem_of_undying book_normal=book potion_bottle_empty=glass_bottle dragons_breath=dragon_breath fishing_rod_uncast=fishing_rod fireworks=firework_rocket
fireworks_charge=firework_star map_filled=filled_map map_empty=map nautilus=nautilus_shell heartofthesea_closed=heart_of_the_sea chorus_fruit_popped=popped_chorus_fruit turtle_shell_piece=scute
potion_bottle_drinkable=potion potion_bottle_splash=splash_potion potion_bottle_lingering=lingering_potion seagrass_carried=seagrass boat=oak_boat boat_darkoak=dark_oak_boat dye_powder_black=ink_sac
dye_powder_blue=lapis_lazuli dye_powder_brown=cocoa_beans dye_powder_white=bone_meal netherite_scrap=netherite_scrap brick=bricks web=cobweb deadbush=dead_bush flower_dandelion=dandelion
flower_cornflower=cornflower flower_allium=allium flower_blue_orchid=blue_orchid flower_houstonia=azure_bluet flower_rose=poppy flower_lily_of_the_valley=lily_of_the_valley flower_oxeye_daisy=oxeye_daisy
stone_andesite=andesite stone_andesite_smooth=polished_andesite stone_diorite=diorite stone_diorite_smooth=polished_diorite stone_granite=granite stone_granite_smooth=polished_granite stonebrick=stone_bricks
stonebrick_carved=chiseled_stone_bricks stonebrick_cracked=cracked_stone_bricks stonebrick_mossy=mossy_stone_bricks cobblestone_mossy=mossy_cobblestone sandstone_normal=sandstone sandstone_carved=chiseled_sandstone
sandstone_smooth=cut_sandstone red_sandstone_normal=red_sandstone red_sandstone_carved=chiseled_red_sandstone red_sandstone_smooth=cut_red_sandstone grass_side=grass_block_side grass_top=grass_block_top grass_side_carried=grass_block_side grass_carried=grass_block_top
grass_path_side=dirt_path_side grass_path_top=dirt_path_top farmland_dry=farmland farmland_wet=farmland_moist hardened_clay=terracotta noteblock=note_block pumpkin_face_off=carved_pumpkin
pumpkin_face_on=jack_o_lantern trapdoor=oak_trapdoor torch_on=torch redstone_torch_on=redstone_torch rail_normal=rail rail_normal_turned=rail_corner rail_golden=powered_rail rail_golden_powered=powered_rail_on
rail_detector=detector_rail rail_activator=activator_rail mob_spawner=spawner slime=slime_block snow=snow end_bricks=end_stone_bricks purpur_block=purpur_block red_nether_brick=red_nether_bricks
nether_brick=nether_bricks chain1=chain anvil_base=anvil redstone_lamp_off=redstone_lamp piston_top_normal=piston_top quartz_ore=nether_quartz_ore sea_lantern=sea_lantern waterlily=lily_pad vine=vine
crafting_table_front=crafting_table_front furnace_front_off=furnace_front dispenser_front_horizontal=dispenser_front dropper_front_horizontal=dropper_front mushroom_brown=brown_mushroom mushroom_red=red_mushroom
mushroom_block_skin_brown=brown_mushroom_block mushroom_block_skin_red=red_mushroom_block mushroom_block_skin_stem=mushroom_stem comparator_off=comparator repeater_off=repeater
'''.split())


def picture(path):
    im = Image.open(path).convert('RGBA')
    im = im.crop((0, 0, im.width, min(im.height, im.width)))  # the first picture of an animation
    return im if im.size == (16, 16) else im.resize((16, 16), Image.NEAREST)


def is_mojangs(mine, kind, name):
    """More than half of what is seen has the same color at the same place."""
    path = next(p for e in ('png', 'tga') if (p := GAME / kind / f'{name}.{e}').exists())
    a, b = (list(zip(*[iter(im.tobytes())] * 4)) for im in (mine, picture(path)))
    seen = [(p, q) for p, q in zip(a, b) if p[3] > 20 or q[3] > 20]
    return sum(p[3] > 20 < q[3] and all(abs(p[k] - q[k]) < 6 for k in range(3)) for p, q in seen) * 2 > len(seen)


def java(kind, name, there):
    """The same picture in Java Edition. Its names have the same words in another order."""
    base = name.split('/')[-1]
    if SAME.get(base) in there:
        return SAME[base]
    parts = base.split('_')
    tries = [parts, [WORD.get(p, p) for p in parts], [p for p in parts if p != 'colored']]
    colored = [WORD.get(p, p) if p != 'gold' else p for p in parts]
    if parts[0] == 'glass':
        tries += [colored[1:] + ['stained', 'glass']] if 'pane' not in parts else []
    if base.startswith('hardened_clay_stained_'):
        tries.append(colored[3:] + ['terracotta'])
    if base.startswith('dye_powder_'):
        tries.append([p for p in colored[2:] if p != 'new'] + ['dye'])
    if parts[0] == 'record':
        tries.append(['music', 'disc'] + parts[1:])
    if parts[0] == 'door':
        tries.append(parts[1:-1] + ['door', {'lower': 'bottom', 'upper': 'top'}.get(parts[-1], parts[-1])])
    tries += [[*parts[1:], parts[0]], [*colored[1:], colored[0]], base.replace('stage_', 'stage').split('_')]
    for t in tries:
        if '_'.join(t) in there:
            return '_'.join(t)
    by_words = {tuple(sorted(j.split('_'))): j for j in there}
    return next((by_words[k] for t in tries if (k := tuple(sorted('_'.join(t).split('_')))) in by_words), None)


out, sprites = {}, []
for kind, folder in (('items', 'item'), ('blocks', 'block')):
    names = sorted({str(p.relative_to(GAME / kind).with_suffix('')) for p in (GAME / kind).rglob('*') if p.suffix in ('.png', '.tga')})
    # maps for light, parts of animations and helpers are no pictures to draw
    names = [n for n in names if not re.search(r'_(mers|normal|heightmap|mipmap|placeholder|opaque|open_back|open_front)$', n) or n in ('sandstone_normal', 'red_sandstone_normal', 'rail_normal', 'minecart_normal', 'book_normal', 'piston_top_normal')]
    there = {p.stem for p in (ART / folder).glob('*.png')}
    lines = []
    for n in names:
        j = java(kind, n, there)
        if j and is_mojangs(sprite := picture(ART / folder / f'{j}.png'), kind, n):
            print('  left out, it is the one of the game:', n)
            j = None
        if j:
            sprites.append(sprite)
        lines.append(f'{n}={"" if j == n.split("/")[-1] else j}' if j else n)
    out[kind] = lines
    print(kind, len(names), 'names,', sum('=' in x for x in lines), 'with a picture')

COLUMNS = 40
sheet = Image.new('RGBA', (COLUMNS * 16, -(-len(sprites) // COLUMNS) * 16))
for i, im in enumerate(sprites):
    sheet.paste(im, (i % COLUMNS * 16, i // COLUMNS * 16))
sheet.save('public/start/sprites.png', optimize=True)
Path('src/core/ui/data/gameNames.ts').write_text(f'''/**
 * Names of all item and block pictures of the game, without the pictures. "=" says that public/start/sprites.png shows it, in this order
 * and {COLUMNS} in a row, and gives its name in Java Edition if that is another one. Made by tools/game-names.py.
 */
export const COLUMNS = {COLUMNS}
export const GAME_NAMES = {{
  items: '{' '.join(out['items'])}',
  blocks: '{' '.join(out['blocks'])}',
}}
''')
