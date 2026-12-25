// Junta las fuentes, decide qué recetas carga el juego y les aplica los scripts del pack.
import { readFileSync } from 'node:fs';
import { INSTANCIA, leerJson, humanizar, recorrer } from './comun.mjs';
import { reunir } from './fuentes.mjs';
import { crearEvaluador } from './condiciones.mjs';
import { crearSimulador } from './kubejs.mjs';
import { alDia, nombresDirectos, crearNombrador } from './objetos.mjs';
import { leerCultivos, piezasCultivo } from './cultivos.mjs';
import { idsDeSalida } from './ingredientes.mjs';

const conf = (n) => leerJson(readFileSync(INSTANCIA + '/config/almostunified/' + n + '.json')) || {};

// BiblioCraft y Dyenamics and Friends traen modelos de muebles para mods ajenos, pero solo los registran si ese mod está
const MUEBLES = /^(?:bibliocraft|dyenamicsandfriends):/;
const AJENOS = `another_furniture biomesoplenty butchercraft clayworks cobblemon deep_aether expandeddelight extradelight furnish garnished gtceu hexerei
 chalk mirthdew_encore mynethersdelight oreganized quark roots sleep_tight suppsquared thaumon tropicraft vampirism werewolves witchery wwizardry`.split(/\s+/);

// Objetos que nadie puede tener en la mano (piezas internas, luces, pruebas) o que su mod abandonó: no tienen receta ni dibujo
const INTERNOS = `ad_astra_giselle_addon:lander_icon ae2:cable_bus ae2:matrix_frame ae2:paint ae2:wrapped_generic_stack ars_nouveau:light_block draconicevolution:placed_item
 envirocore:module envirocore:ram integrateddynamics:invisible_light minecraft:air mininggadgets:minerslight not_enough_glyphs:glyph_propagate_orbit sauce:glyph_test occultism:jei_dummy/none oritech:still_molten_fluxite pamhc2trees:appleitem
 quarryplus:breakerplus quarryplus:laser_plus quarryplus:magicmirror quarryplus:quarrydebug quarryplus:refineryplus quarryplus:remote_controller`.split(/\s+/);

// Not Enough Glyphs heredó los glifos de estos mods, que ya no existen, y los registra con el nombre de antes («toomanyglyphs:glyph_ray»)
export const HEREDADOS = new Map(['toomanyglyphs', 'arsomega', 'ars_trinkets', 'ars_scalaes'].map((x) => [x, 'not_enough_glyphs']));

/** Objetos con modelo y nombre que el juego no llega a registrar. Ante la duda, no se quita nada. */
function buscarFantasmas(f, mods, nombres) {
  const s = new Set([...INTERNOS, 'actuallyadditions:coffee_seeds']);  // del café solo queda el nombre: ahora se plantan los granos
  const faltan = AJENOS.filter((x) => !mods.has(x)).map((x) => new RegExp(`[:_/]${x}[_/]`));
  for (const id of [...f.modelos, ...nombres.keys()]) if (MUEBLES.test(id) && faltan.some((x) => x.test(id))) s.add(id);
  // Generator Galore dice en su configuración qué generadores no tienen versión de 64
  for (const r of recorrer(INSTANCIA + '/config/generatorgalore/generator')) if (leerJson(readFileSync(r))?.has64x === false) s.add(`generatorgalore:${r.split('/').pop().replace('.json', '')}_generator_64x`);
  return s;
}

export async function prepararModelo({ sinSawmill = false } = {}) {
  const f = await reunir();
  const avisos = [...f.errores];

  // ── Mods ──
  const mods = new Set(['minecraft', 'neoforge', 'kubejs', 'java']), versiones = new Map(), modDe = new Map();
  for (const m of f.mods) for (const x of m.mods) {
    mods.add(x.id);
    versiones.set(x.id, x.version.includes('${') ? m.version : x.version);
  }

  // ── Recetas en JSON ──
  const recetas = new Map();
  for (const [id, texto] of f.recetas) {
    if (sinSawmill && id.startsWith('sawmill:') && !/sawmill:sawmill/.test(id)) continue;
    const j = leerJson(alDia(String(texto)));
    if (!j?.type) continue;
    if (!j.type.includes(':')) j.type = 'minecraft:' + j.type;
    recetas.set(id, j);
  }

  // ── Objetos que existen ──
  const { nombres, deBloque } = nombresDirectos(f.lang);
  const objetos = new Set(), citados = new Set();
  for (const l of f.etiquetas.item.values()) for (const v of l) if (v[0] !== '#') citados.add(v);
  for (const j of recetas.values()) for (const s of idsDeSalida(j)) citados.add(s);
  const fantasmas = buscarFantasmas(f, mods, nombres);
  const deModCargado = (id) => { const ns = id.split(':')[0]; return mods.has(ns) || mods.has(HEREDADOS.get(ns)); };
  // Los glifos sin receta también son objetos, aunque nada los cite
  for (const id of f.modelos) if (/:glyph_\w+$/.test(id) && deModCargado(id)) citados.add(id);
  for (const id of f.modelos) if (!fantasmas.has(id) && (nombres.has(id) || (citados.has(id) && deModCargado(id)))) objetos.add(id);
  for (const id of nombres.keys()) if (citados.has(id) && deModCargado(id) && !id.includes('.') && !fantasmas.has(id)) objetos.add(id);

  // ── Unificación: qué objeto queda de cada material ──
  const materiales = conf('unification/materials'), etiquetasExtra = conf('tags').tag_substitutions || {};
  const prioridad = materiales.mod_priorities || [];
  const ignorados = new Set(materiales.ignored_items || []);
  const unificadas = [];
  for (const t of materiales.tags || []) if (t.includes('{material}')) for (const m of conf('placeholders').material || []) unificadas.push(t.replace('{material}', m)); else unificadas.push(t);

  const abejas = new Map();
  const cultivos = leerCultivos(f.clases, mods);
  // Los cultivos del pack registran su esencia y sus semillas al arrancar
  const plantas = new Set();
  for (const [id, c] of cultivos) {
    if (c.apagado) continue;
    const { ns, corto, planta } = piezasCultivo(id), nombre = c.nombre || f.lang['crop.mysticalagriculture.' + corto] || humanizar(corto);
    plantas.add(planta);
    for (const [q, n] of [['essence', 'Essence'], ['seeds', 'Seeds']]) {
      const x = `${ns}:${corto}_${q}`;
      objetos.add(x);
      if (!nombres.has(x)) nombres.set(x, `${nombre} ${n}`);
    }
  }
  let miembros = null;
  const etiquetaVacia = (tipo, id) => {
    const l = miembros(tipo, id);
    return !(tipo === 'item' ? l.some((x) => objetos.has(x)) : l.some(deModCargado));
  };
  const cumple = crearEvaluador({
    mods, etiquetaVacia,
    existeObjeto: (id) => objetos.has(id),
    existeBloque: (id) => objetos.has(id) || deBloque.has(id) || f.estados.has(id) || plantas.has(id),
    existeAbeja: (id) => abejas.has(id),
    cultivo: (id) => (cultivos.has(id) ? !cultivos.get(id).apagado : undefined),
  });
  const preferido = (etiqueta) => {
    const l = miembros('item', etiqueta).filter((x) => objetos.has(x) && !ignorados.has(x));
    for (const m of prioridad) { const x = l.find((i) => i.startsWith(m + ':')); if (x) return x; }
    return l[0] || null;
  };

  const sim = crearSimulador({ recetas, etiquetas: f.etiquetas, mods, versiones, objetos, nombres, preferido, cumple, avisos, cultivos });
  miembros = sim.miembros;
  sim.iniciar();
  for (const de in etiquetasExtra) for (const a of etiquetasExtra[de]) { if (!f.etiquetas.item.has(a)) f.etiquetas.item.set(a, []); f.etiquetas.item.get(a).push('#' + de); }
  sim.prepararDatos();

  // Abejas de Productive Bees: cada una lleva sus propias condiciones
  for (const [clave, texto] of f.extras) {
    if (!clave.startsWith('productivebees|')) continue;
    const j = leerJson(texto), id = 'productivebees:' + clave.split('/').pop().replace(/^.*[|:]/, '');
    if (j && cumple(j)) abejas.set(id, j);
  }

  const antes = recetas.size;
  for (const [id, j] of recetas) if (!cumple(j) || !deModCargado(j.type)) recetas.delete(id);
  const omitidas = antes - recetas.size;
  sim.aplicarRecetas();

  // ── Objeto preferido de cada material y etiqueta que lo agrupa ──
  const unificar = new Map(), etiquetaDe = new Map();
  for (const t of unificadas) {
    if (/^c:ores\//.test(t)) continue;
    const p = preferido(t);
    if (!p) continue;
    const l = miembros('item', t);
    if (l.length < 2) continue;
    for (const x of l) if (!ignorados.has(x)) { unificar.set(x, p); etiquetaDe.set(x, t); }
  }

  // Fuera lo que no es un objeto: ids rotos y fluidos sin modelo (el agua, la lava, los metales fundidos…)
  const fluidos = new Set([...f.etiquetas.fluid.values()].flat());
  for (const id of objetos) if (!/^[a-z0-9_.-]+:[a-z0-9_./-]*[a-z0-9]/.test(id) || (fluidos.has(id) && !f.modelos.has(id))) objetos.delete(id);
  const { nombrar, nombrarFluido } = crearNombrador(f.lang, nombres);
  return { f, fantasmas, mods, versiones, modDe, recetas, objetos, nombres, deBloque, miembros, sim, cumple, abejas, cultivos, unificar, etiquetaDe, preferido, prioridad, nombrar, nombrarFluido, avisos, omitidas, deModCargado };
}
