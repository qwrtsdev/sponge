import { tr } from '../../../i18n/tr.ts'

/**
 * Names of pictures that the game has, with words to find them by. Only names: the pictures belong to Mojang and load on the user's
 * device after the user agreed, see storage/vanilla.ts. One picture is one line: its path after "textures/", then its words.
 */
export const GAME_PICTURES: [string, string][] = [
  [tr('Frames'), `
ui/dialog_background_opaque panel window light classic
ui/dialog_background_hollow_4 window hole inset frame
ui/dialog_background_hollow_3 window title bar inset
ui/dialog_background_hollow_4_thin frame
ui/background_panel light square
ui/background_image panel light
ui/recipe_back_panel dark window background
ui/header_bar_2 title panel
ui/gameTipBorder dark panel frame round
ui/greyBorder dark panel frame round gray
ui/purpleBorder tooltip item dark frame
ui/tooltip_default_background dark panel
ui/tooltip_notification_default_background flat dark panel
ui/hud_tip_text_background black
ui/effect_background dark row strip frame
ui/effect_background_ambient dark row strip teal frame
ui/hud_mob_effect_background dark square slot
ui/hud_mob_ambient_effect_background dark square slot teal
ui/mob_effect_background square slot frame light
ui/Banners dark box black outline panel
ui/banners_no_border dark box flat gray
ui/BannersTransparent outline border black hollow
ui/BannersLight dark box soft
ui/banners_dark glass box half
ui/promo_background dark glass box
ui/mainbanners dark box black outline
ui/text_label_box dark outline
ui/scoreboard_list_background gray box thick black outline
ui/background_with_border gray box black outline
ui/black_border outline hollow
ui/panel_outline border black hollow
ui/focus_border_white selected
ui/focus_border_selected light blue
ui/packs_border pale blue
ui/square_image_border_white picture frame
ui/slider_border white thin
ui/button_border_light bevel hollow raised
ui/clickable_overlay bevel raised hollow
ui/clickable_overlay_inverse bevel pressed hollow
ui/coin_bevel hollow light
ui/default_indent inset sunken field brown gray
ui/classic-button panel raised beige
ui/bubble/bubble-background speech blue panel
ui/dialog_bubble speech light round
ui/imagetaggedcorner black round label
ui/imagetaggedcornergreen round label
ui/invite_number_background red badge count
ui/unread_notifications_background red badge count wide
ui/sidebar_icons/button_panel dark bevel
ui/bundle_item_background dark purple slot
ui/legacybanner dark box violet gray
ui/book_back paper panel brown
ui/book_cover brown leather panel
ui/book_frame paper picture
ui/white_background plain color tint fill
ui/recolorable_background white plain tint fill
ui/Black plain fill
ui/Grey black plain fill
ui/control almost black plain fill
ui/control_gray dark plain fill
ui/dark_bg plain fill
ui/menubackground gray plain fill
ui/slider_background dark gray plain fill
ui/slider_progress gray plain fill
ui/lightgreybars gray plain fill
ui/list_item_divider_line_light gray plain
ui/highlight_slot green plain
ui/underline_focus bright green plain
ui/yellow_banner plain
ui/store_background blue gray plain
ui/realmsparkle1 magenta plain
ui/white_highlight_slot half transparent
ui/background dirt tile old
ui/bg32 dark dirt tile background old
ui/portalBg purple tile background
ui/verticalgradient purple fade
ui/shadow gradient dark vertical fade
ui/realms_gradient_top magenta vertical fade
ui/purple_gradient horizontal fade
ui/csb_filter_gradient gold horizontal
ui/divider line violet gray
ui/divider2 line light teal
ui/divider3 line teal flat
ui/dialog_divider line vertical light bevel
ui/HowToPlayDivider line vertical black gray
ui/horizontal_divider line bevel
ui/vertical_divider line bevel
ui/horizontalbreak line divider light panel
ui/whiteline divider thin
ui/blackline divider thin
ui/sidebar_icons/side_panel_divider line horizontal dark
ui/item_seperator line divider vertical slim soft
ui/toast_divider line vertical long soft
ui/cell_image slot item inventory
ui/cell_image_darkgrey slot item
ui/cell_image_red slot item wrong
ui/cell_image_lock slot dark locked
ui/cell_image_normal slot raised
ui/item_cell slot pocket
ui/recipe_book_item_bg slot raised gray
ui/slots_bg glass transparent
ui/promotion_slot glass transparent
ui/hotbar_0 slot hud
ui/selected_hotbar_slot frame
ui/pocket_ui_highlight_selected_slot frame
ui/pocket_ui_highlight_slot selected frame
ui/equipped_item_border corner frame gold
ui/crafter_item_border frame slot gray big
ui/item_lock_red corner locked slot
ui/item_lock_yellow corner locked slot
ui/greenCorner new slot
ui/empty_armor_slot_helmet outline
ui/empty_armor_slot_chestplate outline
ui/empty_armor_slot_leggings outline
ui/empty_armor_slot_boots outline
ui/empty_armor_slot_shield outline
ui/TabTopFront active light
ui/TabTopBack dark
ui/TabTopFrontHover green
ui/TabTopBackHover green
ui/TabLeftFront active light
ui/TabLeftBack dark
ui/TabLeftFrontHover green
ui/TabLeftBackHover green
ui/TabRightFront active light
ui/TabRightBack dark
ui/TabRightFrontHover green
ui/TabRightBackHover green
ui/topbar_on_middle tab strip active gray
ui/topbar_off_middle tab strip dark
ui/sidebar_icons/side_panel_button_selected tab list green mark
ui/sidebar_icons/side_panel_button_hover_focused tab list green mark`],
  [tr('Buttons'), `
ui/button_borderless_light default classic
ui/button_borderless_lighthover green
ui/button_borderless_lightpressed green
ui/button_borderless_lightpressednohover gray
ui/disabledButtonNoBorder gray locked flat
ui/button_borderless_dark default
ui/button_borderless_darkhover green
ui/button_borderless_darkpressed green
ui/button_borderless_darkpressednohover
ui/normal_normal button outline black light
ui/normal_hover button outline white green
ui/normal_pressed button outline black
ui/disabledButton outline locked
ui/pocket_button_default touch light raised
ui/pocket_button_hover touch light raised
ui/pocket_button_pressed touch
ui/button_red danger delete
ui/button_red_pressed danger
ui/button_trade_red pale
ui/button_trade_red_pressed pale
ui/button_purple
ui/realmsContent button violet
ui/realmsContentHover button violet
ui/realmsContentPressed button violet
ui/csbButtonContent gold yellow shop
ui/csbButtonContentHover gold shop
ui/csbButtonContentPressed gold shop
ui/sale_button_borderless_lighthover yellow
ui/sale_button_borderless_lightpressed yellow
ui/buy_now_normal button purple outline
ui/buy_now_hover button purple outline
ui/buy_now_pressed button purple outline
ui/update_bevel button blue outline
ui/update_bevel_hover button blue outline
ui/update_bevel_pressed button blue outline
ui/unsynced_bevel button red outline
ui/unsynced_bevel_hover button red outline
ui/unsynced_bevel_pressed button red outline
ui/recipe_book_light_button gray small
ui/recipe_book_light_button_pressed gray small
ui/classic-button-hover beige
ui/classic-button-pressed beige
ui/close_button_default x window
ui/close_button_hover x
ui/close_button_pressed x
ui/close_button_default_light x white
ui/back_button_default arrow
ui/back_button_hover arrow
ui/back_button_pressed arrow
ui/how_to_play_button_default help question
ui/how_to_play_button_hover help question
ui/jump touch key button up arrow hud
ui/jump_pressed touch key button up arrow
ui/toggle_off switch
ui/toggle_on switch
ui/toggle_off_hover switch
ui/toggle_on_hover switch
ui/checkbox_space empty
ui/checkbox_check checked
ui/checkbox_spaceHover empty
ui/checkbox_checkHover checked
ui/radio_off empty choice
ui/radio_on filled choice
ui/radio_off_hover empty choice
ui/radio_on_hover filled choice
ui/edit_box_indent text field input
ui/edit_box_indent_hover text field input
ui/slider_button_default knob handle
ui/slider_button_hover knob handle
ui/ScrollRail track
ui/ScrollHandle box
ui/dropdown_background box list
ui/arrow_left_white chevron small
ui/arrow_right_white chevron small
ui/chevron_white_down arrow triangle
ui/chevron_white_up arrow triangle
ui/chevron_new_white_right arrow triangle
ui/arrowLeft triangle white shadow
ui/arrowRight triangle white shadow
ui/arrow_left chevron large white
ui/arrow_right chevron large white
ui/up_arrow white
ui/down_arrow white
ui/arrow_large right gray
ui/undoArrow back return white
ui/refresh_light arrow round reload
ui/refresh_hover arrow round reload white
ui/tooltip_default_chevron arrow point down`],
  [tr('Bars'), `
ui/progress_bar_simple white tint black outline
ui/progress_bar_beveled_empty ground sunken
ui/progress_bar_beveled_overlay gloss
ui/empty_progress_bar gray
ui/filled_progress_bar full white
ui/experiencebarempty level green
ui/experiencebarfull level green
ui/experience_bar_empty_blue
ui/experience_bar_full_blue
ui/experiencenub bar mark segment
ui/stack_progress_bar_fill green flat
ui/container_weight_bar_fill blue round
ui/container_weight_bar_full fill red round
ui/filledBar yellow raised
ui/emptyBar frame black
ui/horse_jump_empty bar long purple
ui/horse_jump_full bar long blue
ui/brewing_arrow_large_empty progress down
ui/brewing_arrow_large_full progress down
ui/arrow_inactive progress right empty
ui/arrow_active progress right full
ui/flame_empty_image fire progress
ui/flame_full_image fire progress
ui/bubbles_empty progress
ui/bubbles_full progress
ui/5stars_empty_new rating five
ui/5stars_full_new rating five gold
ui/first_of_three page dots steps one
ui/second_of_three page dots steps two
ui/third_of_three page dots steps
ui/heart life health red
ui/heart_half life health
ui/heart_background empty life health
ui/absorption_heart gold shield
ui/hunger_full food drumstick
ui/hunger_half food
ui/hunger_background food empty
ui/armor_full shield protection
ui/armor_half protection
ui/armor_empty protection
ui/bubble air breath water`],
  [tr('Icons'), `
ui/FriendsIcon people players faces
ui/FriendsDiversity people players faces
ui/icon_multiplayer players group party
ui/party_glyph_color group players faces
ui/icon_steve player head face profile
ui/icon_alex player head face profile
ui/profile_glyph_color person user
ui/user_icon_white profile person
ui/permissions_op_crown owner admin rank vip
ui/permissions_member_star rank
ui/permissions_visitor_hand wave hello
ui/invite_base letter mail
ui/dressing_room_skins players wardrobe cosmetics
ui/dressing_room_capes cosmetics wardrobe
ui/icon_hangar hanger clothes cosmetics wardrobe
ui/Feedback person speech report
ui/gear settings options
ui/icon_setting settings gear options
ui/settings_pause_menu_icon sliders options
ui/accessibility_glyph_color key unlock
ui/Wrenches1 tools repair maintenance
ui/magnifyingGlass search find magnifier
ui/store_filter_icon funnel sort
ui/store_sort_icon order list
ui/sidebar_icons/menu_threebars list hamburger
ui/more-dots options
ui/icon_trash delete bin remove
ui/pencil_edit_icon write rename
ui/copy paper duplicate
ui/icon_import enter arrow join
ui/external_link open outside
ui/language_glyph_color globe chat translate
ui/sound_glyph_color speaker volume
ui/mute_on silent chat off
ui/servers network list
ui/World globe earth
ui/world_glyph_color globe earth cube
ui/icon_bell notification news
ui/icon_mail letter inbox
ui/comment chat speech bubble message
ui/chat_send message arrow
ui/newOffersIcon speech bubble green flag
ui/previewIcon speech bubble blue flag
ui/feedIcon news paper
ui/check yes ok done green
ui/confirm check yes ok done green
ui/checkmark_white yes ok small
ui/realms_green_check yes ok bright
ui/cancel cross no x close red
ui/redX1 cross no close
ui/crossout no x red thin
ui/listx cross no white
ui/plus add new white
ui/minus remove less white
ui/color_plus add new blue
ui/infobulb lamp help hint
ui/blue_info_glyph help
ui/WarningGlyph attention yellow
ui/ErrorGlyph attention red
ui/UpdateGlyph attention blue
ui/lock_color closed locked padlock
ui/icon_lock closed locked
ui/icon_unlocked open padlock
ui/lock closed white
ui/unLock open white
ui/filledStar full gold favorite rating
ui/emptyStar favorite rating
ui/heart_new like love favorite red
ui/like_default heart empty white
ui/online green dot status
ui/Ping_Offline_Red dot status
ui/offline gray dot status
ui/Ping_Green signal good bars
ui/Ping_Yellow signal middle bars
ui/Ping_Red signal bad bars
ui/red_dot badge new notification
ui/icon_new_item gem green mark
ui/sword fight pvp combat
ui/strength_effect sword fight combat
ui/icon_iron_pickaxe mine tool survival
ui/anvil_icon hammer repair build
ui/icon_armor stand kit equipment
ui/icon_recipe_equipment sword helmet kit
ui/icon_recipe_item bed home bedwars
ui/icon_recipe_construction bricks block build
ui/icon_recipe_nature grass plants farm
ui/icon_crafting table
ui/icon_map world explore
ui/icon_book_writable quill rules write
ui/icon_bookshelf library wiki
ui/creative_icon book open
ui/recipe_book_icon chest
ui/inventory_icon chest bag backpack
ui/trade_icon emerald exchange market
ui/village_hero_effect emerald reward winner
ui/icon_potion magic brew effect
ui/icon_balloon party event
ui/icon_cake birthday event food
ui/icon_random dice head surprise
ui/random_dice game luck
ui/icon_best3 diamond laurel top winner
ui/icon_trending fire hot popular
ui/icon_deals shop villager trader offers
ui/icon_staffpicks favorite villager hearts
ui/achievements_pause_menu_icon book ribbon quests
ui/trophy cup win white
ui/speed_effect boots fast run
ui/haste_effect golden pickaxe fast
ui/jump_boost_effect arrow up blue
ui/regeneration_effect heart heal
ui/resistance_effect shield protection
ui/fire_resistance_effect shield protection
ui/invisibility_effect invisible mirror hidden
ui/night_vision_effect eye
ui/poison_effect green skull
ui/timer clock
ui/icon_timer clock small
ui/clock time white
ui/time_2day sun
ui/time_4sunset evening
ui/time_6midnight moon
ui/weather_clear sun
ui/weather_rain
ui/weather_thunderstorm
ui/icon_winter snow season event
ui/icon_summer sun season event
ui/icon_spring flowers season event
ui/icon_fall autumn leaf season event
ui/MCoin minecoin money gold
ui/icon_minecoin_9x9 money small
ui/sale_banner tag flag offer
ui/gift_square present reward
ui/gift_featured present reward wide
ui/gift_glyph present white
ui/promo_gift_small_blue present daily
ui/promo_gift_small_green present daily
ui/promo_gift_small_pink present daily
ui/promo_gift_small_yellow present daily
ui/marketplace_pause_menu_icon shop store`],
  [tr('Items'), `
items/wood_sword starter fight
items/stone_sword fight
items/iron_sword fight pvp
items/gold_sword fight
items/diamond_sword fight pvp duel
items/netherite_sword fight best
items/iron_axe tool fight
items/diamond_axe tool fight
items/bow_standby shoot archer
items/crossbow_standby shoot archer
items/arrow shoot ammo
items/trident throw water
items/mace hammer fight
items/fishing_rod_uncast
items/stick knockback
items/iron_pickaxe mine tool
items/diamond_pickaxe mine tool
items/diamond_shovel dig spleef tool
items/shears wool cut tool
items/flint_and_steel fire light lighter
items/bucket_water
items/bucket_lava
items/compass_item navigator menu games lobby
items/clock_item time watch hub
items/spyglass look spectate search
items/name_tag rename profile
items/lead rope
items/saddle horse ride
items/iron_chestplate armor kit
items/diamond_chestplate armor kit
items/gold_chestplate armor kit
items/netherite_chestplate armor kit
items/chainmail_chestplate armor kit
items/leather_chestplate armor team
items/diamond_helmet armor
items/diamond_boots armor speed
items/elytra wings fly cosmetics
items/turtle_helmet
items/apple food red
items/apple_golden food heal uhc
items/beef_cooked steak meat food
items/bread food
items/cake party food
items/cookie food
items/carrot_golden food
items/emerald money shop trade
items/diamond money rich gem
items/gold_ingot money
items/iron_ingot money
items/gold_nugget coin money small
items/netherite_ingot
items/copper_ingot
items/amethyst_shard crystal purple
items/redstone_dust technic
items/coal black
items/quartz white
items/ruby red gem unused
items/ender_pearl teleport throw
items/ender_eye portal
items/fireball throw
items/snowball throw winter
items/egg throw
items/wind_charge jump throw
items/totem life save revive
items/nether_star main menu vip
items/end_crystal pvp
items/experience_bottle level
items/fireworks rocket party event
items/potion_bottle_drinkable water blue
items/potion_bottle_heal red
items/potion_bottle_moveSpeed blue
items/potion_bottle_jump yellow green
items/potion_bottle_invisibility invisible gray
items/potion_bottle_splash throw
items/dragons_breath potion pink
items/book_normal rules info
items/book_enchanted magic
items/book_writable quill write report
items/paper note vote ticket
items/map_filled world explore
items/painting art picture
items/sign text board
items/item_frame picture
items/bed_red bedwars team home
items/bed_blue bedwars team home
items/bed_green bedwars team
items/bed_white home spawn
items/door_wood leave exit house
items/door_iron exit
items/trial_key crate
items/ominous_trial_key crate rare
items/goat_horn call announce
items/record_pigstep music disc sound
items/villagebell news announce
items/lantern light
items/campfire survival
items/armor_stand kit cosmetics
items/hopper collect
items/minecart_normal ride
items/boat_oak ride water
items/dye_powder_red color team off
items/dye_powder_lime green color on
items/dye_powder_gray color off
items/dye_powder_blue lapis enchant color
items/bone skeleton pet dog
items/feather light fly
items/slimeball lobby
items/string
items/blaze_rod stick magic
items/gunpowder tnt
items/heartofthesea_closed blue ball
items/spawn_eggs/spawn_egg_creeper mob pet
items/spawn_eggs/spawn_egg_villager npc
items/bundle bag backpack
items/light_block_15 lamp bright idea`],
  [tr('Blocks'), `
blocks/wool_colored_red team block
blocks/wool_colored_blue team block
blocks/wool_colored_lime green team block
blocks/wool_colored_yellow team block
blocks/wool_colored_cyan team block
blocks/wool_colored_white team block
blocks/wool_colored_pink team block
blocks/wool_colored_gray team block
blocks/chest_front crate reward storage
blocks/ender_chest_front storage bank
blocks/crafting_table_top
blocks/crafting_table_front side
blocks/furnace_front_on fire smelt
blocks/enchanting_table_top magic
blocks/bookshelf library
blocks/noteblock music
blocks/tnt_side explode boom
blocks/grass_side_carried block survival creative world
blocks/grass_carried top green
blocks/dirt brown ground
blocks/stone gray ground
blocks/cobblestone generator skyblock
blocks/bedrock admin
blocks/obsidian black strong
blocks/sand desert
blocks/planks_oak wood build
blocks/log_oak wood tree
blocks/glass window see through
blocks/diamond_block rich
blocks/emerald_block rich
blocks/gold_block rich top
blocks/iron_block
blocks/redstone_block
blocks/diamond_ore mine prison
blocks/emerald_ore mine
blocks/gold_ore mine
blocks/beacon light
blocks/mob_spawner cage
blocks/barrier no forbidden stop close
blocks/command_block admin console
blocks/target_side aim practice
blocks/redstone_lamp_on light
blocks/redstone_lamp_off
blocks/glowstone light
blocks/slime green bounce
blocks/sponge yellow lucky
blocks/hay_block_side farm
blocks/pumpkin_face_on halloween event
blocks/melon_side farm
blocks/ladder climb parkour
blocks/rail_normal train
blocks/torch_on light
blocks/web spider
blocks/leaves_oak_carried tree green
blocks/shulker_top_red box storage
blocks/flower_rose red poppy
blocks/sapling_oak tree grow`],
]
