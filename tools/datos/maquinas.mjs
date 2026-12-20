// Nombre que se enseña y objeto donde se hace cada tipo de receta.
// Con «*» el título es el nombre del propio objeto. Los nombres van en inglés, como en el juego.

const MESA = 'minecraft:crafting_table';

/** tipo → [título, objeto]. Sin espacio de nombres = minecraft. */
const TABLA = {
  // ── Juego base ──
  crafting_shaped: ['Crafting', MESA], crafting_shapeless: ['Crafting', MESA], crafting_decorated_pot: ['Crafting', MESA],
  smelting: ['Smelting', 'minecraft:furnace'], blasting: ['Blasting', 'minecraft:blast_furnace'], smoking: ['Smoking', 'minecraft:smoker'],
  campfire_cooking: ['Campfire Cooking', 'minecraft:campfire'], stonecutting: ['Stonecutting', 'minecraft:stonecutter'],
  smithing_transform: ['Smithing', 'minecraft:smithing_table'], smithing_trim: ['Armor Trim', 'minecraft:smithing_table'],

  // ── Mekanism y añadidos ──
  'mekanism:sawing': ['*', 'mekanism:precision_sawmill'], 'mekanism:crushing': ['*', 'mekanism:crusher'], 'mekanism:enriching': ['*', 'mekanism:enrichment_chamber'],
  'mekanism:pigment_extracting': ['*', 'mekanism:pigment_extractor'], 'mekanism:pigment_mixing': ['*', 'mekanism:pigment_mixer'], 'mekanism:painting': ['*', 'mekanism:painting_machine'],
  'mekanism:injecting': ['*', 'mekanism:chemical_injection_chamber'], 'mekanism:purifying': ['*', 'mekanism:purification_chamber'], 'mekanism:dissolution': ['*', 'mekanism:chemical_dissolution_chamber'],
  'mekanism:combining': ['*', 'mekanism:combiner'], 'mekanism:metallurgic_infusing': ['*', 'mekanism:metallurgic_infuser'], 'mekanism:oxidizing': ['*', 'mekanism:chemical_oxidizer'],
  'mekanism:crystallizing': ['*', 'mekanism:chemical_crystallizer'], 'mekanism:washing': ['*', 'mekanism:chemical_washer'], 'mekanism:chemical_conversion': ['Chemical Conversion', 'mekanism:basic_chemical_tank'],
  'mekanism:rotary': ['*', 'mekanism:rotary_condensentrator'], 'mekanism:nucleosynthesizing': ['*', 'mekanism:antiprotonic_nucleosynthesizer'], 'mekanism:reaction': ['*', 'mekanism:pressurized_reaction_chamber'],
  'mekanism:compressing': ['*', 'mekanism:osmium_compressor'], 'mekanism:chemical_infusing': ['*', 'mekanism:chemical_infuser'], 'mekanism:separating': ['*', 'mekanism:electrolytic_separator'],
  'mekanism:evaporating': ['Thermal Evaporation', 'mekanism:thermal_evaporation_controller'], 'mekanism:centrifuging': ['*', 'mekanism:isotopic_centrifuge'], 'mekanism:activating': ['*', 'mekanism:solar_neutron_activator'],
  'mekanism:energy_conversion': ['Energy Conversion', 'mekanism:basic_energy_cube'], 'mekanism:mek_data': ['Crafting', MESA], 'mekanismtools:paxel': ['Crafting', MESA],
  'mekmm:planting': ['*', 'mekmm:planting_station'], 'mekmm:stamper': ['*', 'mekmm:cnc_stamper'], 'mekmm:lathe': ['*', 'mekmm:cnc_lathe'], 'mekmm:pressing': ['*', 'mekmm:presser'],

  // ── Create y añadidos ──
  'create:crushing': ['Crushing Wheels', 'create:crushing_wheel'], 'create:milling': ['Millstone', 'create:millstone'], 'create:deploying': ['Deployer', 'create:deployer'],
  'create:mixing': ['Mechanical Mixer', 'create:mechanical_mixer'], 'create:filling': ['Spout', 'create:spout'], 'create:emptying': ['Item Drain', 'create:item_drain'],
  'create:splashing': ['Bulk Washing', 'create:encased_fan'], 'create:haunting': ['Bulk Haunting', 'create:encased_fan'], 'create:pressing': ['Mechanical Press', 'create:mechanical_press'],
  'create:compacting': ['Compacting', 'create:mechanical_press'], 'create:cutting': ['Mechanical Saw', 'create:mechanical_saw'], 'create:mechanical_crafting': ['Mechanical Crafting', 'create:mechanical_crafter'],
  'create:item_application': ['Item Application', null], 'create:sequenced_assembly': ['Sequenced Assembly', 'create:mechanical_press'], 'create:sandpaper_polishing': ['Sandpaper Polishing', 'create:sand_paper'],
  'create_dragons_plus:ending': ['Bulk Ending', 'create:encased_fan'], 'create_dragons_plus:freezing': ['Bulk Freezing', 'create:encased_fan'],
  'create_enchantment_industry:grinding': ['Mechanical Grindstone', 'create_enchantment_industry:mechanical_grindstone'], 'create_aquatic_ambitions:channeling': ['Bulk Channeling', 'create:encased_fan'],
  'createaddition:charging': ['*', 'createaddition:tesla_coil'], 'createaddition:rolling': ['*', 'createaddition:rolling_mill'], 'createaddition:liquid_burning': ['Liquid Blaze Burner', 'create:blaze_burner'],

  // ── Modern Industrialization ──
  'modern_industrialization:forge_hammer': ['*', 'modern_industrialization:forge_hammer'], 'modern_industrialization:star_altar': ['Runic Star Altar', 'modern_industrialization:star_altar'],
  'modern_industrialization:blast_furnace': ['*', 'modern_industrialization:electric_blast_furnace'],

  // ── Immersive Engineering ──
  'immersiveengineering:arc_furnace': ['Arc Furnace', 'immersiveengineering:arc_furnace'], 'immersiveengineering:cloche': ['Garden Cloche', 'immersiveengineering:cloche'],
  'immersiveengineering:crusher': ['Crusher', 'immersiveengineering:crusher'], 'immersiveengineering:metal_press': ['Metal Press', 'immersiveengineering:metal_press'],
  'immersiveengineering:sawmill': ['Sawmill', 'immersiveengineering:sawmill'], 'immersiveengineering:blueprint': ["Engineer's Workbench", 'immersiveengineering:workbench'],
  'immersiveengineering:bottling_machine': ['Bottling Machine', 'immersiveengineering:bottling_machine'], 'immersiveengineering:hammer_crushing': ["Engineer's Hammer", 'immersiveengineering:hammer'],
  'immersiveengineering:mineral_mix': ['Excavator', 'immersiveengineering:excavator'], 'immersiveengineering:alloy': ['Alloy Kiln', 'immersiveengineering:alloybrick'],
  'immersiveengineering:squeezer': ['Industrial Squeezer', 'immersiveengineering:squeezer'], 'immersiveengineering:fermenter': ['Industrial Fermenter', 'immersiveengineering:fermenter'],
  'immersiveengineering:refinery': ['Refinery', 'immersiveengineering:refinery'], 'immersiveengineering:coke_oven': ['Coke Oven', 'immersiveengineering:cokebrick'], 'immersiveengineering:mixer': ['Mixer', 'immersiveengineering:mixer'],
  'immersiveengineering:blast_furnace': ['Blast Furnace', 'immersiveengineering:blastbrick'], 'immersiveengineering:blast_furnace_fuel': ['Blast Furnace Fuel', 'immersiveengineering:blastbrick'],
  'immersiveengineering:fertilizer': ['Garden Cloche Fertilizer', 'immersiveengineering:cloche'], 'immersiveengineering:generator_fuel': ['Diesel Generator', 'immersiveengineering:diesel_generator'],
  'immersiveengineering:thermoelectric_source': ['Thermoelectric Generator', 'immersiveengineering:thermoelectric_generator'],

  // ── Productive ──
  'productivebees:advanced_beehive': ['Advanced Beehive', 'productivebees:advanced_oak_beehive'], 'productivebees:centrifuge': ['*', 'productivebees:centrifuge'], 'productivebees:bee_conversion': ['Bee Conversion', null],
  'productivebees:bee_breeding': ['Bee Breeding', 'productivebees:breeding_chamber'], 'productivebees:bee_spawning': ['Bee Nest', null], 'productivebees:block_conversion': ['Bee Block Conversion', null],
  'productivebees:item_conversion': ['Bee Item Conversion', null], 'productivebees:bee_fishing': ['Bee Fishing', 'minecraft:fishing_rod'], 'productivebees:bottler': ['*', 'productivebees:bottler'],
  'productivebees:bee_nbt_changer': ['Bee Treat', null], 'productivebees:bee_cage_bomb': ['Crafting', MESA], 'productivebees:configurable_honeycomb': ['Crafting', MESA], 'productivebees:configurable_comb_block': ['Crafting', MESA],
  'productivemetalworks:item_melting': ['Foundry Melting', 'productivemetalworks:gray_foundry_controller'], 'productivemetalworks:item_casting': ['*', 'productivemetalworks:casting_table'],
  'productivemetalworks:block_casting': ['*', 'productivemetalworks:casting_basin'], 'productivemetalworks:fluid_alloying': ['Foundry Alloying', 'productivemetalworks:gray_foundry_controller'], 'sgearmetalworks:sg_gear_casting': ['Casting Table', 'productivemetalworks:casting_table'],
  'productivetrees:sawmill': ['*', 'productivetrees:sawmill'], 'productivetrees:tree_pollination': ['Tree Pollination', 'productivetrees:pollen'], 'modularbees:treater_food': ['*', 'modularbees:modular_treater'],

  // ── Magia ──
  'ars_nouveau:enchanting_apparatus': ['*', 'ars_nouveau:enchanting_apparatus'], 'ars_nouveau:enchantment': ['*', 'ars_nouveau:enchanting_apparatus'], 'sauce:armor_upgrade': ['*', 'ars_nouveau:enchanting_apparatus'],
  'ars_nouveau:armor_upgrade': ['*', 'ars_nouveau:enchanting_apparatus'], 'ars_nouveau:reactive_enchantment': ['*', 'ars_nouveau:enchanting_apparatus'], 'ars_nouveau:spell_write': ['*', 'ars_nouveau:enchanting_apparatus'],
  'ars_elemental:netherite_upgrade': ['*', 'ars_nouveau:enchanting_apparatus'], 'ars_elemancy:armor_upgrade': ['*', 'ars_nouveau:enchanting_apparatus'], 'ars_nouveau:prestidigitation': ['*', 'ars_nouveau:enchanting_apparatus'],
  'ars_nouveau:glyph': ["Scribe's Table", 'ars_nouveau:scribes_table'], 'ars_nouveau:imbuement': ['*', 'ars_nouveau:imbuement_chamber'], 'ars_nouveau:crush': ['Crush Spell', 'ars_nouveau:glyph_crush'],
  'ars_nouveau:caster_tome': ["Caster's Tome", 'ars_nouveau:caster_tome'], 'ars_nouveau:dye': ['Crafting', MESA], 'ars_nouveau:potion_flask': ['Crafting', MESA], 'ars_nouveau:book_upgrade': ['Crafting', MESA],
  'ars_nouveau:summon_ritual': ['Ritual', 'ars_nouveau:ritual_brazier'], 'ars_nouveau:alakarkinos_conversion': ['Alakarkinos', 'ars_nouveau:alakarkinos_charm'], 'ars_nouveau:budding_conversion': ['Ritual', 'ars_nouveau:ritual_brazier'],
  'ars_additions:charm_charging': ['*', 'ars_nouveau:imbuement_chamber'], 'ars_elemental:head_cut': ['Cut Spell', 'ars_nouveau:glyph_cut'], 'starbunclemania:fluid_sourcelink': ['*', 'starbunclemania:fluid_sourcelink'],
  'occultism:crushing': ['Spirit Crushing', 'occultism:ritual_dummy/summon_foliot_crusher'], 'occultism:miner': ['Dimensional Mineshaft', 'occultism:dimensional_mineshaft'], 'occultism:ritual': ['Ritual', 'occultism:golden_sacrificial_bowl'],
  'occultism:spirit_fire': ['Spirit Fire', 'occultism:spirit_fire'], 'occultism:crystallize': ['Spirit Crystallizing', 'occultism:ritual_dummy/summon_foliot_crystallizer'], 'occultism:spirit_trade': ['Spirit Trade', null],
  'theurgy:reformation': ['Reformation', 'theurgy:sulfuric_flux_emitter'], 'theurgy:liquefaction': ['*', 'theurgy:liquefaction_cauldron'], 'theurgy:fermentation': ['*', 'theurgy:fermentation_vat'],
  'theurgy:incubation': ['*', 'theurgy:incubator'], 'theurgy:calcination': ['*', 'theurgy:calcination_oven'], 'theurgy:distillation': ['*', 'theurgy:distiller'], 'theurgy:digestion': ['*', 'theurgy:digestion_vat'],
  'theurgy:accumulation': ['*', 'theurgy:sal_ammoniac_accumulator'], 'theurgy:catalysation': ['*', 'theurgy:mercury_catalyst'], 'theurgy:divination_rod': ['Crafting', MESA],
  'neovitae:alchemytable': ['*', 'neovitae:tabula_vitae'], 'neovitae:hellfire_forge': ['*', 'neovitae:hellfire_forge'], 'neovitae:hellfire_forge_transform': ['*', 'neovitae:hellfire_forge'], 'neovitae:hellfire_forge_upgrade': ['*', 'neovitae:hellfire_forge'],
  'neovitae:athanor': ['*', 'neovitae:athanor'], 'neovitae:athanor_potion': ['*', 'neovitae:athanor'], 'neovitae:array': ['Alchemy Array', 'neovitae:arcane_scribe_tool'], 'neovitae:ara_vitae_recipe': ['*', 'neovitae:ara_vitae'],
  'neovitae:flask_length': ['*', 'neovitae:tabula_vitae'], 'neovitae:flask_potency': ['*', 'neovitae:tabula_vitae'], 'neovitae:flask_effect': ['*', 'neovitae:tabula_vitae'], 'neovitae:flask_effect_transform': ['*', 'neovitae:tabula_vitae'],
  'neovitae:flask_cycle': ['*', 'neovitae:tabula_vitae'], 'neovitae:flask_fill': ['*', 'neovitae:tabula_vitae'], 'neovitae:flask_item_transform': ['*', 'neovitae:tabula_vitae'],
  'neovitae:meteor': ['Ritual of the Falling Tower', 'neovitae:master_ritual_stone'],
  'naturesaura:animal_spawner': ['*', 'naturesaura:animal_spawner'], 'naturesaura:altar': ['*', 'naturesaura:nature_altar'], 'naturesaura:tree_ritual': ['Ritual of the Forest', 'naturesaura:wood_stand'], 'naturesaura:offering': ['*', 'naturesaura:offering_table'],
  'astralsorcery:altar_crafting': ['Luminous Crafting', 'astralsorcery:altar_luminance'], 'astralsorcery:infusion': ['*', 'astralsorcery:infuser'], 'astralsorcery:lumen_crystallization': ['*', 'astralsorcery:lumen_crystallizer'],
  'astralsorcery:lumen_generation': ['Lumen Generation', null], 'astralsorcery:liquid_starlight': ['Liquid Starlight', 'astralsorcery:liquid_starlight_bucket'], 'astralsorcery:lightwell': ['*', 'astralsorcery:lightwell'],
  'astralsorcery:focal_transmutation': ['Focal Transmutation', null], 'astralsorcery:focal_combine': ['Focal Combination', null], 'astralsorcery:liquid_interaction': ['*', 'astralsorcery:chalice'],
  'irons_spellbooks:alchemist_cauldron_empty': ['*', 'irons_spellbooks:alchemist_cauldron'], 'irons_spellbooks:alchemist_cauldron_fill': ['*', 'irons_spellbooks:alchemist_cauldron'], 'irons_spellbooks:alchemist_cauldron_brew': ['*', 'irons_spellbooks:alchemist_cauldron'],
  'forbidden_arcanus:clibano_combustion': ['Clibano', 'forbidden_arcanus:clibano_core'], 'forbidden_arcanus:apply_modifier': ['Smithing', 'minecraft:smithing_table'], 'forbidden_arcanus:hephaestus_forge_ritual': ['Hephaestus Forge', 'forbidden_arcanus:hephaestus_forge_tier_1'],
  'evilcraft:blood_infuser': ['*', 'evilcraft:blood_infuser'], 'evilcraft:environmental_accumulator': ['*', 'evilcraft:environmental_accumulator'], 'rootsclassic:ritual': ['Ritual', 'rootsclassic:altar'], 'rootsclassic:component': ['*', 'rootsclassic:mortar'],
  'reliquary:infernal_tear_value': ['*', 'reliquary:infernal_tear'], 'reliquary:potion_effects': ['Crafting', MESA], 'reliquary:alkahestry_crafting': ['Crafting', MESA], 'reliquary:alkahestry_charging': ['Crafting', MESA],
  'mahoutsukai:william_bookcloning': ['Crafting', MESA], 'auroral:basin_infusion': ['*', 'auroral:glacial_basin'],
  'apotheosis:salvaging': ['*', 'apotheosis:salvaging_table'], 'apotheosis:sized_upgrade_recipe': ['Smithing', 'minecraft:smithing_table'], 'apotheosis:purity_upgrade': ['*', 'apotheosis:gem_cutting_table'],
  'apotheosis:reforging': ['*', 'apotheosis:reforging_table'], 'apotheosis:potion_charm_crafting': ['Crafting', MESA], 'apotheosis:potion_charm_infusion': ['Enchanting Table Infusion', 'minecraft:enchanting_table'],
  'apothic_enchanting:infusion': ['Enchanting Table Infusion', 'minecraft:enchanting_table'], 'apothic_enchanting:keep_nbt_infusion': ['Enchanting Table Infusion', 'minecraft:enchanting_table'], 'apothic_spawners:spawner_modifier': ['Spawner Modifier', 'minecraft:spawner'],

  // ── Agricultura y comida ──
  'mysticalagriculture:cultivo': ['Cultivo', 'mysticalagriculture:inferium_farmland'],
  'botanypots:block_derived_crop': ['Botany Pot', 'botanypots:terracotta_botany_pot'], 'botanypots:crop': ['Botany Pot', 'botanypots:terracotta_botany_pot'], 'botanypotsmystical:mystical_crop': ['Botany Pot', 'botanypots:terracotta_botany_pot'],
  'botanypots:block_derived_soil': ['Botany Pot Soil', 'botanypots:terracotta_botany_pot'], 'botanypots:soil': ['Botany Pot Soil', 'botanypots:terracotta_botany_pot'], 'botanypots:pot_interaction': ['Botany Pot', 'botanypots:terracotta_botany_pot'], 'botanypots:fertilizer': ['Botany Pot Fertilizer', 'botanypots:terracotta_botany_pot'],
  'mysticalagriculture:infusion': ['*', 'mysticalagriculture:infusion_altar'], 'mysticalagriculture:awakening': ['*', 'mysticalagriculture:awakening_altar'], 'mysticalagriculture:reprocessor': ['Seed Reprocessor', 'mysticalagriculture:seed_reprocessor'],
  'mysticalagriculture:enchanter': ['*', 'mysticalagriculture:enchanter'], 'mysticalagriculture:soul_extraction': ['*', 'mysticalagriculture:soul_extractor'], 'mysticalagriculture:soulium_spawner': ['*', 'mysticalagriculture:soulium_spawner'],
  'mysticalagriculture:farmland_till': ['Crafting', MESA], 'mysticalagriculture:soul_jar_empty': ['Crafting', MESA],
  'farmersdelight:cutting': ['*', 'farmersdelight:cutting_board'], 'farmersdelight:cooking': ['*', 'farmersdelight:cooking_pot'], 'farmersdelight:dough': ['Crafting', MESA], 'farmersdelight:food_serving': ['Crafting', MESA],
  'farmingforblockheads:market': ['Market', 'farmingforblockheads:market'], 'cookingforblockheads:toaster': ['*', 'cookingforblockheads:toaster'],
  'justenoughbreeding:breeding': ['Breeding', null], 'justenoughbreeding:transformation': ['Entity Interaction', null], 'justenoughbreeding:taming': ['Taming', null], 'justenoughbreeding:temper': ['Temper', null], 'justenoughbreeding:trusting': ['Trusting', null], 'justenoughbreeding:allay_duplication': ['Allay Duplication', null],
  'refurbished_furniture:workbench_constructing': ['*', 'refurbished_furniture:workbench'], 'refurbished_furniture:cutting_board_slicing': ['Cutting Board', 'refurbished_furniture:oak_cutting_board'], 'refurbished_furniture:cutting_board_combining': ['Cutting Board', 'refurbished_furniture:oak_cutting_board'],
  'refurbished_furniture:oven_baking': ['Oven', 'refurbished_furniture:light_stove'], 'refurbished_furniture:freezer_solidifying': ['Freezer', 'refurbished_furniture:light_fridge'], 'refurbished_furniture:frying_pan_cooking': ['*', 'refurbished_furniture:frying_pan'],
  'refurbished_furniture:toaster_heating': ['Toaster', 'refurbished_furniture:light_toaster'], 'refurbished_furniture:microwave_heating': ['Microwave', 'refurbished_furniture:light_microwave'],
  'sushigocrafting:cutting_board': ['*', 'sushigocrafting:cutting_board'], 'sushigocrafting:fermenting_barrel': ['*', 'sushigocrafting:fermentation_barrel'], 'twilightforest:drying': ['Drying Rack', 'twilightforest:oak_drying_rack'], 'treetap:tap_extract': ['*', 'treetap:tap'],
  'minecolonies:composting': ['*', 'minecolonies:barrel_block'], 'hostilenetworks:loot_fabricator': ['*', 'hostilenetworks:loot_fabricator'], 'hostilenetworks:sim_chamber': ['*', 'hostilenetworks:sim_chamber'],

  // ── Energía, máquinas y almacenamiento ──
  'powah:energizing': ['*', 'powah:energizing_orb'],
  'ae2:storage_cell_upgrade': ['Crafting', MESA], 'ae2:storage_cell_disassembly': ['Disassembly', null], 'ae2:inscriber': ['*', 'ae2:inscriber'], 'ae2:charger': ['*', 'ae2:charger'], 'ae2:transform': ['In-World Transformation', null],
  'ae2:matter_cannon': ['*', 'ae2:matter_cannon'], 'ae2:entropy': ['*', 'ae2:entropy_manipulator'], 'ae2:crafting_unit_transform': ['Crafting', MESA], 'ae2:quartz_cutting': ['Crafting', MESA], 'ae2:add_item_upgrade': ['Crafting', MESA],
  'ae2wtlib:combine': ['Crafting', MESA], 'ae2wtlib:upgrade': ['Crafting', MESA], 'extendedae:crystal_assembler': ['*', 'extendedae:crystal_assembler'], 'extendedae:circuit_cutter': ['*', 'extendedae:circuit_cutter'], 'extendedae:crystal_fixer': ['*', 'extendedae:crystal_fixer'],
  'advanced_ae:reaction': ['*', 'advanced_ae:reaction_chamber'],
  'enderio:sag_milling': ['*', 'enderio:sag_mill'], 'enderio:alloy_smelting': ['*', 'enderio:alloy_smelter'], 'enderio:enchanting': ['*', 'enderio:enchanter'], 'enderio:painting': ['*', 'enderio:painting_machine'], 'enderio:soul_binding': ['*', 'enderio:soul_binder'],
  'enderio:tank': ['Fluid Tank', 'enderio:fluid_tank'], 'enderio:vat_fermenting': ['*', 'enderio:vat'], 'enderio:slicing': ['*', 'enderio:slice_and_splice'], 'enderio:weather_change': ['*', 'enderio:weather_obelisk'], 'enderio:fire_crafting': ['Fire Crafting', 'minecraft:flint_and_steel'], 'enderio:shaped_entity_storage': ['Crafting', MESA],
  'draconicevolution:fusion_crafting': ['Fusion Crafting', 'draconicevolution:crafting_core'], 'industrialforegoing:dissolution_chamber': ['*', 'industrialforegoing:dissolution_chamber'], 'industrialforegoing:laser_drill_ore': ['*', 'industrialforegoing:ore_laser_base'],
  'industrialforegoing:laser_drill_fluid': ['*', 'industrialforegoing:fluid_laser_base'], 'industrialforegoing:fluid_extractor': ['*', 'industrialforegoing:fluid_extractor'], 'industrialforegoing:stonework_generate': ['*', 'industrialforegoing:material_stonework_factory'], 'industrialforegoing:crusher': ['Material StoneWork Factory', 'industrialforegoing:material_stonework_factory'],
  'actuallyadditions:crushing': ['*', 'actuallyadditions:crusher'], 'actuallyadditions:color_change': ['Color Changing Lens', 'actuallyadditions:lens_of_color'], 'actuallyadditions:mining_lens': ['Lens of the Miner', 'actuallyadditions:lens_of_the_miner'], 'actuallyadditions:laser': ['*', 'actuallyadditions:atomic_reconstructor'],
  'actuallyadditions:empowering': ['*', 'actuallyadditions:empowerer'], 'actuallyadditions:coffee_ingredient': ['*', 'actuallyadditions:coffee_machine'], 'actuallyadditions:liquid_fuel': ['*', 'actuallyadditions:oil_generator'], 'actuallyadditions:pressing': ['*', 'actuallyadditions:canola_press'], 'actuallyadditions:fermenting': ['*', 'actuallyadditions:fermenting_barrel'],
  'integrateddynamics:mechanical_squeezer': ['*', 'integrateddynamics:mechanical_squeezer'], 'integrateddynamics:squeezer': ['*', 'integrateddynamics:squeezer'], 'integrateddynamics:mechanical_drying_basin': ['*', 'integrateddynamics:mechanical_drying_basin'], 'integrateddynamics:drying_basin': ['*', 'integrateddynamics:drying_basin'],
  'envirotech:void_miner_drops': ['Void Miner', 'envirotech:litherite_void_miner_ccu'], 'envirocore:assembler': ['*', 'envirocore:assembler'], 'envirocore:lens_grinder': ['*', 'envirocore:lens_grinder'], 'envirocore:memory_programmer': ['*', 'envirocore:memory_programmer'], 'envirocore:crusher': ['*', 'envirocore:crusher'],
  'framedblocks:frame': ['Framing Saw', 'framedblocks:framing_saw'], 'framedblocks:rotate_shape': ['Crafting', MESA], 'chipped:workbench': ['Chipped Workbench', 'chipped:mason_table'], 'rechiseled:chiseling': ['Chisel', 'rechiseled:chisel'],
  'domum_ornamentum:architects_cutter': ['*', 'domum_ornamentum:architectscutter'], 'xycraft_machines:extractor': ['*', 'xycraft_machines:extractor'],
  'oritech:pulverizer': ['*', 'oritech:pulverizer_block'], 'oritech:grinder': ['*', 'oritech:fragment_forge_block'], 'oritech:centrifuge_fluid': ['*', 'oritech:centrifuge_block'], 'oritech:centrifuge': ['*', 'oritech:centrifuge_block'], 'oritech:foundry': ['*', 'oritech:foundry_block'],
  'oritech:assembler': ['*', 'oritech:assembler_block'], 'oritech:atomic_forge': ['*', 'oritech:atomic_forge_block'], 'oritech:refinery': ['*', 'oritech:refinery_block'], 'oritech:deep_drill': ['*', 'oritech:deep_drill_block'], 'oritech:fuel_generator': ['*', 'oritech:fuel_generator_block'],
  'oritech:bio_generator': ['*', 'oritech:bio_generator_block'], 'oritech:lava_generator': ['*', 'oritech:lava_generator_block'], 'oritech:steam_engine': ['*', 'oritech:steam_engine_block'], 'oritech:particle_collision': ['Particle Accelerator', 'oritech:accelerator_controller'],
  'oritech:cooler': ['*', 'oritech:cooler_block'], 'oritech:laser': ['*', 'oritech:laser_arm_block'], 'oritech:reactor': ['*', 'oritech:reactor_controller'], 'oritech:augment_data': ['Augmentation Station', 'oritech:simple_augment_station'],
  'railcraft:crusher': ['*', 'railcraft:crusher'], 'railcraft:rolling': ['*', 'railcraft:manual_rolling_machine'], 'railcraft:blasting': ['Blast Furnace', 'railcraft:blast_furnace_bricks'], 'railcraft:coking': ['Coke Oven', 'railcraft:coke_oven_bricks'],
  'pneumaticcraft:thermo_plant': ['*', 'pneumaticcraft:thermopneumatic_processing_plant'], 'pneumaticcraft:pressure_chamber': ['Pressure Chamber', 'pneumaticcraft:pressure_chamber_valve'], 'pneumaticcraft:amadron': ['*', 'pneumaticcraft:amadron_tablet'],
  'pneumaticcraft:assembly_laser': ['*', 'pneumaticcraft:assembly_laser'], 'pneumaticcraft:assembly_drill': ['*', 'pneumaticcraft:assembly_drill'], 'pneumaticcraft:refinery': ['*', 'pneumaticcraft:refinery'], 'pneumaticcraft:explosion_crafting': ['Explosion Crafting', 'minecraft:tnt'],
  'pneumaticcraft:heat_frame_cooling': ['*', 'pneumaticcraft:heat_frame'], 'pneumaticcraft:fluid_mixer': ['*', 'pneumaticcraft:fluid_mixer'], 'pneumaticcraft:fuel_quality': ['*', 'pneumaticcraft:liquid_compressor'], 'pneumaticcraft:crafting_shaped_pressurizable': ['Crafting', MESA], 'pneumaticcraft:compressor_upgrade_crafting': ['Crafting', MESA],
  'ad_astra:compressing': ['*', 'ad_astra:compressor'], 'ad_astra:nasa_workbench': ['*', 'ad_astra:nasa_workbench'], 'ad_astra:space_station_recipe': ['Space Station', null], 'ad_astra:cryo_freezing': ['*', 'ad_astra:cryo_freezer'], 'ad_astra:oxygen_loading': ['*', 'ad_astra:oxygen_loader'], 'ad_astra:alloying': ['*', 'ad_astra:etrionic_blast_furnace'], 'ad_astra:refining': ['*', 'ad_astra:fuel_refinery'],
  'bigreactors:fluidizersolid': ['Fluidizer', 'bigreactors:fluidizercontroller'], 'bigreactors:fluidizersolidmixing': ['Fluidizer', 'bigreactors:fluidizercontroller'], 'bigreactors:fluidizerfluidmixing': ['Fluidizer', 'bigreactors:fluidizercontroller'], 'bigreactors:reprocessor': ['Reprocessor', 'bigreactors:reprocessorcontroller'],
  'justdirethings:ability': ['Smithing', 'minecraft:smithing_table'], 'justdirethings:paxel': ['Smithing', 'minecraft:smithing_table'], 'justdirethings:goospread': ['Goo Spread', 'justdirethings:gooblock_tier1'], 'justdirethings:goospread_tag': ['Goo Spread', 'justdirethings:gooblock_tier1'], 'justdirethings:fluiddrop': ['Fluid Drop', null],
  'cobblegengalore:blockgen': ['Block Generator', 'cobblegengalore:block_gen_stone'], 'ironfurnaces:generator_blasting': ['*', 'ironfurnaces:augment_generator'], 'rftoolsutility:spawner': ['*', 'rftoolsutility:spawner'], 'mob_grinding_utils:beheading': ['Beheading', null],
  'functionalstorage:custom_compacting': ['*', 'functionalstorage:compacting_drawer'], 'extradisks:upgrade_recipe': ['Crafting', MESA], 'morered:soldering': ['*', 'morered:soldering_table'], 'sfm:printing_press': ['*', 'sfm:printing_press'], 'mob_grinding_utils:solidify': ['*', 'mob_grinding_utils:xpsolidifier'],
  'silentgear:salvaging': ['*', 'silentgear:salvager'], 'silentgear:alloy_making/metal': ['*', 'silentgear:alloy_forge'], 'silentgear:alloy_making/gem': ['Recrystallizer', 'silentgear:recrystallizer'], 'silentgear:tool_action': ['Stone Anvil', 'silentgear:stone_anvil'], 'silentgear:pressing/material': ['*', 'silentgear:metal_press'],
  'iceandfire:dragonforge': ['Dragonforge', 'iceandfire:dragonforge_fire_core'], 'aether:repairing': ['*', 'aether:altar'], 'aether:enchanting': ['*', 'aether:altar'], 'aether:freezing': ['*', 'aether:freezer'], 'aether:incubation': ['*', 'aether:incubator'], 'aether:swet_ball_conversion': ['*', 'aether:swet_ball'],
  'aether:ambrosium_enchanting': ['*', 'aether:ambrosium_shard'], 'aether:icestone_freezable': ['*', 'aether:icestone'], 'aether:accessory_freezable': ['*', 'aether:ice_ring'],
  'eternal_starlight:alloy': ['*', 'eternal_starlight:alloy_furnace'], 'eternal_starlight:ether_conversion': ['Ether Conversion', null], 'eternal_starlight:drying': ['*', 'eternal_starlight:drying_rack'], 'eternal_starlight:geyser_smoking': ['Geyser Smoking', 'eternal_starlight:abyssal_geyser'],
  'cataclysm:weapon_fusion': ['*', 'cataclysm:mechanical_fusion_anvil'], 'undergarden:infuser_conversion': ['*', 'undergarden:infuser'], 'constructionstick:smithing_upgrade': ['Smithing', 'minecraft:smithing_table'], 'bibliocraft:printing_table_merging': ['*', 'bibliocraft:printing_table'], 'bibliocraft:printing_table_cloning': ['*', 'bibliocraft:printing_table'],
  'twilightforest:uncrafting': ['*', 'twilightforest:uncrafting_table'], 'twilightforest:no_template_smithing': ['Smithing', 'minecraft:smithing_table'], 'supplementaries:sus_crafting': ['Crafting', MESA], 'pylons:harvesting': ['*', 'pylons:harvester_pylon'],
  'immersiveengineering:rgb': ['Crafting', MESA], 'sophisticatedbackpacks:smithing_backpack_upgrade': ['Smithing', 'minecraft:smithing_table'], 'tempad:upgrade': ['Upgrade', null],
};

/** Espacios de nombres de las máquinas de Modern Industrialization: el tipo se llama igual que la máquina. */
const ES_DE_MI = /^(modern_industrialization|extended_industrialization|industrialization_overdrive):/;

export function crearMaquinas({ objetos, nombrar, mods, humanizar }) {
  const hechos = new Map(), fallos = [];
  const buscar = (tipo) => {
    const corto = tipo.replace(/^minecraft:/, ''), fijo = TABLA[corto];
    if (fijo) {
      const [titulo, id] = fijo;
      if (id && !objetos.has(id)) fallos.push(tipo + ' → ' + id);
      const maquina = id && objetos.has(id) ? id : '';
      return { titulo: titulo === '*' ? (maquina ? nombrar(maquina) : humanizar(corto.split(':').pop())) : titulo, maquina };
    }
    const [ns, ruta] = tipo.split(':');
    if (ES_DE_MI.test(tipo)) {
      for (const p of ['electric_', '', 'large_', 'steel_', 'bronze_']) if (objetos.has(`${ns}:${p}${ruta}`)) return { titulo: nombrar(`${ns}:${p}${ruta}`).replace(/^Electric /, ''), maquina: `${ns}:${p}${ruta}` };
    }
    for (const id of [tipo, `${ns}:${ruta.replace(/ing$/, 'er')}`, `${ns}:${ruta}_block`, `${ns}:${ruta}_controller`]) if (objetos.has(id)) return { titulo: nombrar(id), maquina: id };
    if (/crafting|shaped|shapeless|copy|upgrade|dye|clear|recolou?r|recipe|clone|cloning/.test(ruta)) return { titulo: 'Crafting', maquina: MESA };
    return { titulo: humanizar(ruta), maquina: '', generico: true };
  };
  return {
    fallos,
    /** @param rejilla si la receta tiene forma, lo normal es que se haga en la mesa */
    maquinaDe(tipo, rejilla) {
      let m = hechos.get(tipo);
      if (!m) hechos.set(tipo, (m = buscar(tipo)));
      return m.generico && rejilla ? { titulo: 'Crafting', maquina: MESA } : m;
    },
  };
}
