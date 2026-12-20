// Evalúa las condiciones de carga de una receta («neoforge:conditions») como lo haría el juego.

// Opciones que el pack trae apagadas (comprobado con el registro de KubeJS del juego)
const APAGADAS = new Set([
  'mob_drops_craftable', 'alkahestry_enabled', 'flint_block', 'sus_recipes', 'uncrafting_table_enabled', 'enable_sewing_crafting',
  'ritual_enabled', 'frame_skip_recipe', 'create_enchantment_industry:processing/classic_blaze_enchanter', 'create_dragons_plus:fluid/fragile_fluid_tank',
]);

/**
 * @param ctx {mods:Set, existeObjeto:(id)=>bool, existeBloque:(id)=>bool, etiquetaVacia:(tipo,id)=>bool, existeAbeja:(id)=>bool, cultivos:Map}
 */
export function crearEvaluador(ctx) {
  const limpio = (t) => String(t || '').replace(/^.*:/, '');
  function cumple(c) {
    if (Array.isArray(c)) return c.every(cumple);
    if (!c || typeof c !== 'object') return true;
    const tipo = c.type || c.condition || '';
    switch (limpio(tipo)) {
      case 'mod_loaded': return ctx.mods.has(c.modid);
      case 'not_loaded': return !ctx.mods.has(c.modid);
      case 'mod_version_loaded': return ctx.mods.has(c.modid);
      case 'all_mods_loaded': return (c.values || []).every((m) => ctx.mods.has(m));
      case 'any_mods_loaded': return (c.values || []).some((m) => ctx.mods.has(m));
      case 'not': return !cumple(c.value);
      case 'and': return (c.values || c.children || []).every(cumple);
      case 'or': return (c.values || c.children || []).some(cumple);
      case 'lazy': return cumple(c.value);
      case 'false': case 'never': return false;
      case 'tag_empty': return ctx.etiquetaVacia('item', c.tag);
      case 'fluid_tag_empty': return ctx.etiquetaVacia('fluid', c.tag);
      case 'fluid_tag_present': return !ctx.etiquetaVacia('fluid', c.tag);
      case 'has_fluid_tag': return !ctx.etiquetaVacia('fluid', c.fluidTag);
      case 'item_exists': return (c.values || [c.item]).every(ctx.existeObjeto);
      case 'block_exists': return (c.values || [c.block]).every(ctx.existeBloque);
      case 'registry_contains': return c.registry && c.registry !== 'minecraft:item' ? true : (c.values || []).every(ctx.existeObjeto);
      case 'bee_exists': return ctx.existeAbeja(c.bee);
      case 'crop_enabled': return ctx.cultivo(c.crop) !== false;
      case 'crop_has_material': return ctx.cultivo(c.crop) !== false;
      case 'seed_crafting_recipes_enabled': return false;  // config/mysticalagriculture-common.toml
      case 'drop_packed_disabled': return true;
      case 'alkahestry_enabled': case 'handgun_enabled': case 'mob_drops_craftable': return !APAGADAS.has(limpio(tipo));
      case 'flag': return !APAGADAS.has(c.flag);
      case 'config_feature': return !APAGADAS.has(c.feature);
      case 'item_enabled': return !/stack_upgrade_omega_tier$/.test(c.itemRegistryName || '');
      case 'config': case 'ae_config': return !APAGADAS.has(c.config);
      default: return !APAGADAS.has(limpio(tipo));
    }
  }
  return (receta) => {
    for (const k of ['neoforge:conditions', 'neoforge:load_conditions', 'bookshelf:load_conditions', 'conditions']) {
      if (receta[k] && typeof receta[k] === 'object' && !cumple(receta[k])) return false;
    }
    return true;
  };
}
