// Qué objetos existen de verdad y cómo se llaman en inglés.
import { humanizar, sinColores } from './comun.mjs';

const limpiar = (s) => sinColores(s).replace(/§./g, '').replace(/\s+/g, ' ').trim();

// Eternal Starlight cambió nombres y convierte los antiguos al cargar (su ESRegistryRemapper), pero los scripts del pack aún los usan
const RENOMBRADOS = [['swamp_silver_ore', 'nightfall_mud_deepsilver_ore'], ['swamp_silver', 'deepsilver'], ['trapped_soul', 'soul_dew'], ['starlight_mangrove', 'banyin'], ['atalphaite', 'starcore']];
export const alDia = (texto) => texto.replace(/\beternal_starlight:[a-z0-9_]+/g, (id) => RENOMBRADOS.reduce((x, [de, a]) => x.replace(de, a), id));

/** Nombres que salen directamente de las claves «item.mod.objeto» y «block.mod.bloque». */
export function nombresDirectos(lang) {
  const nombres = new Map(), deBloque = new Set();
  for (const vuelta of ['block', 'item']) for (const k in lang) {
    if (!k.startsWith(vuelta + '.')) continue;
    const p = k.indexOf('.', vuelta.length + 1);
    if (p < 0) continue;
    const ns = k.slice(vuelta.length + 1, p), resto = k.slice(p + 1), valor = lang[k];
    if (!resto || /%[sd]|%\d/.test(valor) || !valor.trim()) continue;
    // Las rutas con carpetas («a/b») se guardan con puntos, igual que las subclaves («a.tooltip»): quedan las dos como candidatas
    for (const ruta of resto.includes('.') ? [resto, resto.replace(/\./g, '/')] : [resto]) {
      const id = ns + ':' + ruta;
      nombres.set(id, limpiar(valor).replace(/^<MISSING> /, ''));
      if (vuelta === 'block') deBloque.add(id);
    }
  }
  return { nombres, deBloque };
}

/** Nombre de un objeto que no tiene clave propia porque su mod lo compone al vuelo. */
export function crearNombrador(lang, nombres) {
  const primera = (...claves) => { for (const k of claves) if (lang[k] && !/%[sd]/.test(lang[k])) return limpiar(lang[k]); return ''; };
  const hechos = new Map();
  function componer(id) {
    const [ns, ruta = ''] = id.split(':'), k = ns + '.' + ruta.replace(/\//g, '.');
    const directo = nombres.get(id);
    if (directo) return directo;
    if (/^glyph_/.test(ruta)) {
      const n = primera(`${ns}.glyph_name.${ruta}`, `ars_nouveau.glyph_name.${ruta}`);
      return 'Glyph of ' + (n || humanizar(ruta.slice(6)));
    }
    if (/^module_/.test(ruta)) { const n = primera(`module.${ns}.${ruta.slice(7)}`, `item.${ns}.${ruta.slice(7)}`); if (n) return n; }
    if (ns === 'stevescarts') { const n = primera(`item.stevescarts.${ruta.replace(/^(component|module)_/, '')}`); return n || humanizar(ruta.replace(/^(component|module)_/, '')); }
    if (/^part_/.test(ruta)) return humanizar(ruta.slice(5));
    if (ns === 'silentgems') {
      const m = ruta.match(/^(.+?)(?:_(block|bricks|ore|glass|lamp|teddy_bear|glowrose|lamp_lit|lamp_inverted))?$/), gema = humanizar(m[1].replace(/^(deepslate|nether|end)_/, ''));
      const plantilla = m[2] && (lang[`block.silentgems.gem_${m[2]}`] || lang[`item.silentgems.gem_${m[2]}`]);
      if (plantilla) return limpiar(plantilla.replace(/%(1\$)?s/, gema));
    }
    if (/cannon_boat_/.test(ruta)) return humanizar(ruta.replace(/^.*cannon_boat_/, '')) + ' Boat with Cannon';
    const n = primera(`block.${k}_horizontal`, `module.${k}`, `fluid_type.${k}`, `fluid.${k}`);
    return n || humanizar(ruta);
  }
  const nombrar = (id) => { let n = hechos.get(id); if (!n) hechos.set(id, (n = componer(id))); return n; };

  const deFluidos = new Map();
  const nombrarFluido = (id) => {
    let n = deFluidos.get(id);
    if (n) return n;
    const [ns, ruta = ''] = id.split(':'), k = ns + '.' + ruta.replace(/\//g, '.');
    const corta = ruta.replace(/^(still|flowing)_/, '').replace(/_(source|still|fluid|fluid_source|fluid_still)$/, '').replace(/_fluid$/, ''), c = ns + '.' + corta;
    n = primera(`fluid_type.${k}`, `fluid.${k}`, `chemical.${k}`, `gas.${k}`, `block.${k}`, `fluid_type.${c}`, `fluid.${c}`, `fluid_type.${c}_type`, `block.${c}`, `fluid_type.${c}_fluid`, `fluid_type.${c}_fluid_type`, `block.${c}_fluid_block`, `block.${c}_block`, `item.${c}_bucket`) || humanizar(corta);
    n = n.replace(/ Bucket$/, '');
    deFluidos.set(id, n);
    return n;
  };
  return { nombrar, nombrarFluido };
}
