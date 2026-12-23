// Ejecuta los scripts de KubeJS del pack en un contexto aislado y aplica sobre las recetas lo mismo que haría el juego:
// quitar, sustituir, cambiar y añadir. Solo se imita la parte de la API que usan los scripts; lo demás se ignora.
import { alDia } from './objetos.mjs';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import { INSTANCIA, recorrer, leerTexto, leerJson, humanizar } from './comun.mjs';
import { piezasCultivo } from './cultivos.mjs';
import { esLista, esRegla, partirPila, idsDeSalida, idsDeIngrediente } from './ingredientes.mjs';

// Objetos del propio lenguaje que ven los scripts
const PROPIOS = vm.runInNewContext('({ JSON, Math, Object, Array, String, Number, Boolean, RegExp, Date, Set, Map, Symbol, Error, parseInt, parseFloat, isNaN, isFinite })');

// Comodín: acepta cualquier llamada o propiedad sin fallar. Sirve para lo que no afecta a las recetas.
const comodin = (v = '') => new Proxy(function () {}, {
  get(_, k) {
    if (k === Symbol.toPrimitive || k === 'toString') return () => v;
    if (k === Symbol.iterator) return function* () {};
    if (k === 'length') return 0;
    if (k === 'forEach') return () => {};
    if (k === 'esComodin') return true;
    return comodin(v);
  },
  apply: () => comodin(v),
  construct: () => comodin(v),
});

/** Pila de objetos («Item.of»). */
class Pila {
  constructor(id, count = 1, components) { this.id = id; this.count = count; if (components) this.components = components; }
  withCount(n) { return new Pila(this.id, n, this.components); }
  getId() { return this.id; }
  getCount() { return this.count; }
  isEmpty() { return !this.id; }
  get idLocation() { const [namespace, path] = this.id.split(':'); return { namespace, path, toString: () => this.id }; }
  toJson() { return { ...(this.components ? { type: 'neoforge:components', items: this.id, components: this.components } : { item: this.id }), ...(this.count > 1 ? { count: this.count } : {}) }; }
  toString() { return (this.count > 1 ? this.count + 'x ' : '') + this.id; }
}

const opcional = (v) => ({ orElse: (x) => (v == null ? x : v), ifPresent: (f) => { if (v != null) f(v); }, isPresent: () => v != null, isEmpty: () => v == null, get: () => v });

/** Listas, conjuntos y flujos de Java. */
class Flujo {
  constructor(l) { this.l = [...l]; }
  stream() { return this; }
  filter(f) { return new Flujo(this.l.filter(f)); }
  map(f) { return new Flujo(this.l.map(f)); }
  forEach(f) { this.l.forEach((x) => f(x)); }
  collect(c) { return c(this.l); }
  toList() { return this; }
  size() { return this.l.length; }
  get length() { return this.l.length; }
  isEmpty() { return !this.l.length; }
  contains(x) { return this.l.includes(x); }
  get(i) { return this.l[i]; }
  getFirst() { return this.l[0]; }
  add(x) { this.l.push(x); return true; }
  findFirst() { return opcional(this.l[0]); }
  [Symbol.iterator]() { return this.l[Symbol.iterator](); }
}
class Conjunto extends Flujo { constructor(l) { super(new Set(l || [])); } }
class Mapa {
  constructor() { this.m = new Map(); }
  putIfAbsent(k, v) { if (!this.m.has(k)) this.m.set(k, v); }
  put(k, v) { this.m.set(k, v); }
  get(k) { return this.m.get(k) ?? null; }
  containsKey(k) { return this.m.has(k); }
  computeIfAbsent(k, f) { if (!this.m.has(k)) this.m.set(k, f(k)); return this.m.get(k); }
  forEach(f) { this.m.forEach((v, k) => f(k, v)); }
  isEmpty() { return !this.m.size; }
}

/**
 * @param o.recetas Map id → JSON (se modifica)       @param o.etiquetas {item, fluid, block}: Map id → valores (se modifica)
 * @param o.objetos Set de objetos que existen        @param o.preferido etiqueta → objeto elegido por Almost Unified
 * @param o.cumple  receta → ¿se cumplen sus condiciones?   @param o.cultivos lo que devuelve leerCultivos
 */
export function crearSimulador({ recetas, etiquetas, mods, versiones, objetos, nombres, preferido, cumple, avisos, cultivos }) {
  const registrados = { item: new Map(), block: new Map(), fluid: new Map() };
  const manejadores = { datos: [], etiquetas: [], antes: [], recetas: [] };
  const estado = new Map(), quitadas = new Set(), extras = [];
  const cuenta = { quitadas: 0, cambiadas: 0, anadidas: 0, sustituidas: 0 };
  let archivo = '', sinNombre = 0, originales = null;

  /** Miembros de una etiqueta, con las etiquetas anidadas resueltas. */
  function miembros(tipo, id, visto = new Set()) {
    if (visto.has(id)) return [];
    visto.add(id);
    return (etiquetas[tipo].get(id) || []).flatMap((v) => (v[0] === '#' ? miembros(tipo, v.slice(1), visto) : [v]));
  }

  class Ingrediente {
    constructor(json) { this.json = json; }
    or(x) { return new Ingrediente([].concat(this.json, aIngrediente(x))); }
    and(x) { return new Ingrediente({ type: 'neoforge:intersection', children: [this.json, aIngrediente(x)] }); }
    except(x) { return new Ingrediente({ type: 'neoforge:difference', base: this.json, subtracted: aIngrediente(x) }); }
    withCount(n) { return new Ingrediente({ ...this.json, count: n }); }
    toJson() { return this.json; }
    get ids() { return idsDeIngrediente(this.json, miembros).filter((i) => objetos.has(i)); }
    get itemIds() { return new Flujo(this.ids); }
    getItemIds() { return this.itemIds; }
    get displayStacks() { return new Flujo(this.ids.map((i) => new Pila(i))); }
    getFirst() { return new Pila(this.ids[0] || ''); }
    isEmpty() { return !this.ids.length; }
    test(x) { return this.ids.includes(aPila(x).id); }
    'matches(dev.latvian.mods.kubejs.recipe.filter.RecipeMatchContext,net.minecraft.world.item.crafting.Ingredient,boolean)'(_, otro) {
      const mios = new Set(this.ids);
      return idsDeIngrediente(aIngrediente(otro), miembros).some((i) => mios.has(i));
    }
  }

  /** Objeto JSON de Gson: get, add, remove, asString… */
  class Gson {
    constructor(v) { this.v = v; }
    get(k) { return envolver(this.v?.[k]); }
    has(k) { return this.v?.[k] !== undefined; }
    add(k, x) { if (esLista(this.v) && x === undefined) this.v.push(desenvolver(k)); else this.v[k] = desenvolver(x); }
    addProperty(k, x) { this.v[k] = desenvolver(x); }
    set(k, x) { this.v[k] = desenvolver(x); }
    remove(k) { const x = this.v?.[k]; if (esLista(this.v)) this.v.splice(k, 1); else if (this.v) delete this.v[k]; return envolver(x); }
    size() { return Object.keys(this.v).length; }
    isEmpty() { return !this.size(); }
    forEach(f) { (esLista(this.v) ? this.v : []).forEach((x) => f(envolver(x))); }
    asMap() {
      const g = this;
      return new Proxy({}, { get: (_, k) => (k === 'values' ? () => Object.values(g.v).map(envolver) : k === 'get' ? (q) => g.get(q) : g.v?.[k] === undefined ? undefined : envolver(g.v[k])) });
    }
    get asString() { return String(this.v); }
    getAsString() { return String(this.v); }
    toString() { return typeof this.v === 'string' ? this.v : JSON.stringify(this.v); }
    [Symbol.iterator]() { return (esLista(this.v) ? this.v : Object.values(this.v || {})).map(envolver)[Symbol.iterator](); }
  }
  Gson.prototype['addProperty(java.lang.String,java.lang.String)'] = Gson.prototype.addProperty;
  function envolver(v) { return v === undefined || v === null ? null : new Gson(v); }

  /** Convierte cualquier valor de un script en JSON normal. */
  function desenvolver(v) {
    if (v instanceof Gson) return v.v;
    if (v instanceof Ingrediente) return v.json;
    if (v instanceof Pila) return { id: v.id, count: v.count, ...(v.components ? { components: v.components } : {}) };
    if (v instanceof Flujo) return v.l.map(desenvolver);
    if (typeof v === 'function') return undefined;
    if (esLista(v)) return [...v].map(desenvolver);
    if (v && typeof v === 'object' && !esRegla(v)) {
      const o = {};
      for (const k in v) { const x = desenvolver(v[k]); if (x !== undefined) o[k] = x; }
      return o;
    }
    return v;
  }
  function aIngrediente(v) {
    if (v instanceof Ingrediente) return v.json;
    if (v instanceof Pila) return v.toJson();
    if (v instanceof Gson) return v.v;
    if (esLista(v)) return [...v].map(aIngrediente);
    if (esRegla(v)) return [...objetos].filter((i) => new RegExp(v.source, v.flags).test(i)).map((item) => ({ item }));
    if (typeof v === 'string') {
      if (v[0] === '@') return [...objetos].filter((i) => i.startsWith(v.slice(1) + ':')).map((item) => ({ item }));
      const p = partirPila(v), n = p.count > 1 ? { count: p.count } : {};
      if (p.id[0] === '#') return { tag: p.id.slice(1), ...n };
      return p.components ? { type: 'neoforge:components', items: p.id, components: p.components, ...n } : { item: p.id, ...n };
    }
    return desenvolver(v);
  }
  function aPila(v) {
    if (v instanceof Pila) return v;
    if (typeof v === 'string') { const p = partirPila(v); return new Pila(p.id, p.count, p.components); }
    const j = desenvolver(v) || {};
    return new Pila(j.id || j.item || '', j.count || 1, j.components);
  }
  function aFluido(v) {
    const enCubos = typeof v === 'string' && v.match(/^\s*([\d.]+)\s*(m?B)\s*x\s*(\S+)\s*$/);  // «1B x agua», «250mB x agua»
    const p = enCubos ? { id: enCubos[3], amount: enCubos[1] * (enCubos[2] === 'B' ? 1000 : 1) } : typeof v === 'string' ? partirPila(v) : desenvolver(v) || {};
    if (p.tag) return { tag: p.tag, amount: p.amount ?? 1000 };
    const id = p.fluid || p.id || '', amount = p.amount ?? p.count ?? 1000;
    return id[0] === '#' ? { tag: id.slice(1), amount } : { fluid: id, amount };
  }

  // ───────────────────────── Filtros ─────────────────────────
  const salidas = new Map(), entradas = new Map();
  const salidasDe = (id, j) => { let s = salidas.get(id); if (!s) salidas.set(id, (s = idsDeSalida(j))); return s; };
  const entradasDe = (id, j) => {
    let s = entradas.get(id);
    if (s) return s;
    s = new Set();
    (function ver(v, k) {
      if (typeof v === 'string') { if (k === 'tag') s.add('#' + v); else if (k !== 'type' && /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(v)) s.add(v); }
      else if (v && typeof v === 'object') for (const q in v) if (!CLAVES_SALIDA.test(q)) ver(v[q], esLista(v) ? k : q);
    })(j, '');
    entradas.set(id, s);
    return s;
  };
  const prueba = (patron, valor) => (esRegla(patron) ? new RegExp(patron.source, patron.flags).test(valor) : esLista(patron) ? [...patron].some((p) => prueba(p, valor)) : patron === valor);
  function coincideObjeto(filtro, ids) {
    if (esRegla(filtro)) { const re = new RegExp(filtro.source, filtro.flags); return [...ids].some((i) => i[0] !== '#' && re.test(i)); }
    if (esLista(filtro)) return [...filtro].some((f) => coincideObjeto(f, ids));
    if (typeof filtro === 'string') {
      const f = partirPila(filtro).id;
      if (ids.has(f)) return true;
      if (f[0] === '@') return [...ids].some((i) => i.startsWith(f.slice(1) + ':'));
      if (f[0] === '#') { const m = new Set(miembros('item', f.slice(1))); return [...ids].some((i) => m.has(i)); }
      return false;
    }
    const j = aIngrediente(filtro);
    return coincideObjeto(j?.tag ? '#' + j.tag : j?.item || '', ids);
  }
  const conEspacio = (t) => (String(t || '').includes(':') ? t : 'minecraft:' + t);
  function coincide(f, id, j) {
    if (f == null) return false;
    if (typeof f === 'string') return f[0] === '@' ? id.startsWith(f.slice(1) + ':') : f === id;
    if (esRegla(f)) return new RegExp(f.source, f.flags).test(id);
    if (esLista(f)) return [...f].some((x) => coincide(x, id, j));
    if (!Object.keys(f).length) return false;
    if (f.not !== undefined && coincide(f.not, id, j)) return false;
    if (f.or && !coincide(f.or, id, j)) return false;
    if (f.id !== undefined && !prueba(f.id, id)) return false;
    if (f.type !== undefined && !prueba(f.type, conEspacio(j.type))) return false;
    if (f.mod !== undefined && !prueba(f.mod, id.split(':')[0])) return false;
    if (f.group !== undefined && !prueba(f.group, j.group)) return false;
    if (f.output !== undefined && !coincideObjeto(f.output, salidasDe(id, j))) return false;
    if (f.input !== undefined && !coincideObjeto(f.input, entradasDe(id, j))) return false;
    return true;
  }
  // Índices para no recorrer todas las recetas en cada búsqueda
  let porTipo = null, porSalida = null, porMod = null;
  function indexar() {
    porTipo = new Map(); porSalida = new Map(); porMod = new Map();
    const anotar = (m, k, id) => { const l = m.get(k); if (l) l.push(id); else m.set(k, [id]); };
    for (const [id, j] of originales) { anotar(porTipo, j.type, id); anotar(porMod, id.split(':')[0], id); for (const s of salidasDe(id, j)) anotar(porSalida, s, id); }
  }
  /** Recetas originales que cumplen el filtro y siguen vivas. */
  function buscar(f) {
    const base = originales || recetas;
    const directo = typeof f === 'string' && f[0] !== '@' ? f : f && typeof f.id === 'string' ? f.id : null;
    if (directo) return base.has(directo) && recetas.has(directo) && coincide(f, directo, recetas.get(directo)) ? [directo] : [];
    if (esLista(f)) return [...new Set([...f].flatMap(buscar))];
    let candidatas = base.keys();
    if (porTipo && f && typeof f === 'object' && !esRegla(f)) {
      const salidasPedidas = typeof f.output === 'string' ? [f.output] : esLista(f.output) ? [...f.output] : null;
      if (salidasPedidas?.every((s) => typeof s === 'string' && !/^[#@]/.test(s))) candidatas = [...new Set(salidasPedidas.flatMap((s) => porSalida.get(partirPila(s).id) || []))];
      else if (typeof f.type === 'string') candidatas = porTipo.get(conEspacio(f.type)) || [];
      else if (typeof f.mod === 'string') candidatas = porMod.get(f.mod) || [];
    }
    const r = [];
    for (const id of candidatas) { const j = recetas.get(id); if (j && coincide(f, id, j)) r.push(id); }
    return r;
  }

  // ───────────────────────── Cambios ─────────────────────────
  const CLAVES_SALIDA = /^(result|results|output|outputs|item_outputs|fluid_outputs|main_output|secondary_output|secondary|byproduct|secondaries|item_output)$/;
  const marcarCambio = (id) => { if (!estado.has(id)) cuenta.cambiadas++; estado.set(id, 'cambiada'); salidas.delete(id); entradas.delete(id); };
  const quitar = (id) => { if (recetas.delete(id)) { cuenta.quitadas++; estado.delete(id); quitadas.add(id); } };

  /** Copia de la receta con `de` cambiado por `a`, o null si no aparece. */
  function sustituir(j, de, a, enSalida) {
    const origen = [].concat(aIngrediente(de)), destino = enSalida ? aPila(a) : aIngrediente(a);
    const casa = (v) => origen.some((o) => (o.tag ? v.tag === o.tag : o.item && (v.item === o.item || v.id === o.item)));
    let cambios = 0;
    const ver = (v) => {
      if (esLista(v)) return v.map(ver);
      if (typeof v === 'string') {
        if (!origen.some((o) => o.item === v || (o.tag && '#' + o.tag === v))) return v;
        cambios++;
        return enSalida ? destino.id : destino.item || (destino.tag ? '#' + destino.tag : destino);
      }
      if (!v || typeof v !== 'object') return v;
      if (casa(v)) {
        cambios++;
        const { item, tag, id, ...resto } = v;
        if (enSalida) return { ...resto, ...(item !== undefined ? { item: destino.id } : { id: destino.id }) };
        if (esLista(destino)) return Object.keys(resto).length ? { ...resto, ingredient: destino } : destino;
        return destino.type && Object.keys(resto).length ? { ...resto, ingredient: destino } : { ...resto, ...destino };
      }
      const r = {};
      for (const k in v) r[k] = k === 'type' ? v[k] : ver(v[k]);
      return r;
    };
    const nuevo = {};
    for (const k in j) nuevo[k] = k === 'type' || /conditions/.test(k) || CLAVES_SALIDA.test(k) !== enSalida ? j[k] : ver(j[k]);
    return cambios ? nuevo : null;
  }

  function recetaJs(id) {
    const r = {
      getId: () => id,
      get json() { return envolver(recetas.get(id)); },
      get type() { return recetas.get(id).type; },
      get(k) {
        const v = recetas.get(id)[k];
        if (k === 'result' || k === 'output') return aPila(v);
        if (k === 'ingredients') return new Flujo(v.map((x) => new Ingrediente(x)));
        if (k === 'ingredient') return new Ingrediente(v);
        return envolver(v);
      },
      set(k, v) { recetas.set(id, { ...recetas.get(id), [k]: desenvolver(v) }); marcarCambio(id); return r; },
      remove() { quitar(id); },
    };
    return r;
  }

  const pendientes = [];
  /** Receta nueva: se traduce al final, cuando el script ya ha encadenado todas las llamadas. */
  function nueva(tipo, args) {
    const r = { tipo, args, llamadas: [], archivo };
    pendientes.push(r);
    const p = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : (...a) => { if (k === 'id') r.id = String(a[0]); else r.llamadas.push([String(k), a]); return p; }) });
    return p;
  }

  /** Pasa a JSON una receta escrita con la API de KubeJS. */
  function aJson({ tipo, args, llamadas }) {
    const t = tipo.replace(/^(minecraft|kubejs):/, '');
    const llamada = (n) => llamadas.find((l) => l[0] === n)?.[1][0];
    const resultado = (v) => { const p = aPila(v); return { id: p.id, count: p.count, ...(p.components ? { components: p.components } : {}) }; };
    switch (t) {
      case 'custom': return desenvolver(args[0]);
      case 'shaped': {
        const key = {};
        for (const k in args[2]) key[k] = aIngrediente(args[2][k]);
        return { type: 'minecraft:crafting_shaped', pattern: desenvolver(args[1]), key, result: resultado(args[0]) };
      }
      case 'shapeless': {
        const lista = esLista(args[1]) ? [...args[1]] : [args[1]];
        const ingredients = lista.flatMap((x) => {
          const j = aIngrediente(x);
          if (!(j?.count > 1)) return [j];
          const { count, ...resto } = j;
          return Array(count).fill(resto);
        });
        return { type: 'minecraft:crafting_shapeless', ingredients, result: resultado(args[0]) };
      }
      case 'smelting': case 'blasting': case 'smoking': case 'campfire_cooking':
        return { type: 'minecraft:' + t, ingredient: aIngrediente(args[1]), result: resultado(args[0]), cookingtime: llamada('cookingTime') ?? args[3] ?? { smelting: 200, campfire_cooking: 600 }[t] ?? 100, experience: llamada('xp') ?? args[2] ?? 0 };
      case 'stonecutting': return { type: 'minecraft:stonecutting', ingredient: aIngrediente(args[1]), result: resultado(args[0]) };
      case 'smithing': return { type: 'minecraft:smithing_transform', result: resultado(args[0]), template: aIngrediente(args[1]), base: aIngrediente(args[2]), addition: aIngrediente(args[3]) };
      case 'industrialforegoing:dissolution_chamber': return { type: tipo, input: [...args[0]].map(aIngrediente), inputFluid: aFluido(args[1]), processingTime: args[2], output: resultado(args[3]), ...(args[4] ? { outputFluid: aFluido(args[4]) } : {}) };
      case 'actuallyadditions:empowering': return { type: tipo, result: resultado(args[0]), base: aIngrediente(args[1]), modifiers: [...args[2]].map(aIngrediente), energy: args[4], time: args[5] };
      case 'irons_spellbooks:alchemist_cauldron_fill': return { type: tipo, input: aIngrediente(args[1]), fluid: aFluido(args[0]), result: resultado(args[2]) };
      case 'irons_spellbooks:alchemist_cauldron_empty': return { type: tipo, result: resultado(args[0]), input: aIngrediente(args[1]), fluid: aFluido(args[2]) };
      case 'irons_spellbooks:alchemist_cauldron_brew': return { type: tipo, input: aIngrediente(args[1]), base_fluid: aFluido(args[2]), byproduct: resultado(args[3]), results: [...args[0]].map(aFluido) };
      case 'occultism:crushing': return { type: tipo, result: resultado(args[0]), ingredient: aIngrediente(args[1]) };
      case 'theurgy:liquefaction': return { type: tipo, result: resultado(args[0]), ingredient: aIngrediente(args[1]), solvent: aFluido(args[2]), time: args[3] };
      case 'modularbees:overclocker_electrode': return { type: tipo, electrode: aIngrediente(args[0]), multiplier: args[1] };
      default: break;
    }
    if (!tipo.startsWith('modern_industrialization:')) { avisos.push('receta de KubeJS sin traducir: ' + tipo + ' (' + archivo + ')'); return null; }
    const j = { type: tipo, eu: args[0], duration: args[1], item_inputs: [], item_outputs: [], fluid_inputs: [], fluid_outputs: [] };
    for (const [k, a] of llamadas) {
      const prob = a.length > 1 ? { probability: a[1] } : {};
      if (k === 'itemIn') {
        const ing = aIngrediente(a[0]);
        if (esLista(ing)) j.item_inputs.push({ amount: 1, ingredient: ing, ...prob });
        else { const { count, ...resto } = ing; j.item_inputs.push({ amount: count || 1, ...resto, ...prob }); }
      } else if (k === 'itemOut') {
        const p = aPila(a[0]);
        j.item_outputs.push({ amount: p.count, item: p.id, ...(p.components ? { components: p.components } : {}), ...prob });
      } else if (k === 'fluidIn' || k === 'fluidOut') {
        const n = a.length > 1 ? (a[1] > 1 ? { amount: a[1] } : prob) : {};
        j[k === 'fluidIn' ? 'fluid_inputs' : 'fluid_outputs'].push({ ...aFluido(a[0]), ...n });
      }
    }
    return j;
  }

  // ───────────────────────── Eventos ─────────────────────────
  const acciones = {
    remove: (f) => buscar(f).forEach(quitar),
    replaceInput: (f, a, b) => buscar(f).forEach((id) => { const n = sustituir(recetas.get(id), a, b, false); if (n) { recetas.set(id, n); marcarCambio(id); } }),
    replaceOutput: (f, a, b) => buscar(f).forEach((id) => { const n = sustituir(recetas.get(id), a, b, true); if (n) { recetas.set(id, n); marcarCambio(id); } }),
    forEachRecipe: (f, hacer) => buscar(f).forEach((id) => hacer(recetaJs(id))),
    findRecipes: (f) => new Flujo(buscar(f).map(recetaJs)),
    findRecipeIds: (f) => new Flujo(buscar(f)),
    countRecipes: (f) => buscar(f).length,
    containsRecipe: (f) => buscar(f).length > 0,
    recipes: new Proxy({}, { get: (_, ns) => new Proxy({}, { get: (__, t) => (...a) => nueva(String(ns) + ':' + String(t), a) }) }),
  };
  const eventoRecetas = new Proxy(acciones, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? (...a) => nueva(k, a) : undefined) });

  // KubeJSTweaks: arreglos que el pack hace a los JSON antes de cargarlos
  const arreglarObjeto = (v) => {
    if (esLista(v)) return v.map(arreglarObjeto);
    if (typeof v === 'string') return { id: v };
    if (v && typeof v === 'object' && typeof v.item === 'string' && v.id === undefined) { const { item, ...resto } = v; return { id: item, ...resto }; }
    return v;
  };
  const arreglarCondicion = (j) => {
    if (j.conditions && !j['neoforge:conditions']) { j['neoforge:conditions'] = JSON.parse(JSON.stringify(j.conditions).replace(/"forge:/g, '"neoforge:')); delete j.conditions; }
  };
  function entrada(id) {
    const j = recetas.get(id);
    const condicionar = (c) => { j['neoforge:conditions'] = [...(j['neoforge:conditions'] || []), ...c]; };
    const e = {
      id: () => id,
      json: () => envolver(j),
      fromPath(ruta) {
        const partes = ruta.split('.');
        let padre = j;
        for (const p of partes.slice(0, -1)) padre = padre?.[p];
        const v = padre?.[partes.at(-1)];
        return opcional(v === undefined ? null : { first: envolver(padre), second: envolver(v) });
      },
      replaceValueAtKey(clave, sub, de, a) { if (j[clave] !== undefined) j[clave] = JSON.parse(JSON.stringify(j[clave]), (k, v) => (k === sub && v === de ? a : v)); return e; },
      renameKey(de, a, lista) { if (j[de] !== undefined && j[a] === undefined) { j[a] = lista && !esLista(j[de]) ? [j[de]] : j[de]; delete j[de]; } return e; },
      fixItemAtKey(k) { if (j[k] !== undefined) j[k] = arreglarObjeto(j[k]); return e; },
      fixCondition() { arreglarCondicion(j); return e; },
      addConditionsFromKey(k) {
        const c = [];
        (function ver(v) {
          if (!v || typeof v !== 'object') return;
          for (const q of ['item', 'id']) if (typeof v[q] === 'string') c.push({ type: 'neoforge:item_exists', item: v[q] });
          if (typeof v.tag === 'string') c.push({ type: 'neoforge:not', value: { type: 'neoforge:tag_empty', tag: v.tag } });
          Object.values(v).forEach(ver);
        })(j[k]);
        condicionar(c);
        return e;
      },
      addModConditionFromType() { condicionar([{ type: 'neoforge:mod_loaded', modid: j.type.split(':')[0] }]); return e; },
      ignoreWarning: () => e,
    };
    return e;
  }
  const elegir = (f) => (typeof f === 'string' && f[0] !== '@' ? (recetas.has(f) ? [f] : []) : [...recetas.keys()].filter((id) => coincide(f, id, recetas.get(id))));
  const eventoAntes = {
    getEntry: (f) => new Flujo(elegir(f).map(entrada)),
    fixCondition: (f) => elegir(f).forEach((id) => arreglarCondicion(recetas.get(id))),
    fixItemAtKey: (f, k) => elegir(f).forEach((id) => entrada(id).fixItemAtKey(k)),
    disable: (f) => elegir(f).forEach((id) => recetas.delete(id)),
    dumpErroringRecipes() {},
  };

  function eventoEtiquetas(tipo) {
    const t = etiquetas[tipo] || new Map();
    const limpia = (id) => String(id).replace(/^#/, '');
    const valores = (l) => l.flat(Infinity).flatMap((v) => {
      if (v instanceof Flujo) return valores(v.l);
      if (esRegla(v)) { const re = new RegExp(v.source, v.flags); return [...objetos].filter((i) => re.test(i)); }
      if (esLista(v)) return valores([...v]);
      const s = String(v);
      return s[0] === '@' ? [...objetos].filter((i) => i.startsWith(s.slice(1) + ':')) : [s];
    });
    const ev = {
      add(id, ...v) { const k = limpia(id); if (!t.has(k)) t.set(k, []); t.get(k).push(...valores(v)); return ev; },
      remove(id, ...v) { const q = new Set(valores(v)), k = limpia(id); if (t.has(k)) t.set(k, t.get(k).filter((x) => !q.has(x))); return ev; },
      removeAll(id) { t.set(limpia(id), []); return ev; },
      removeAllTagsFrom(...v) { const q = new Set(valores(v)); for (const [k, l] of t) t.set(k, l.filter((x) => !q.has(x))); return ev; },
      get: (id) => ({ getObjectIds: () => new Flujo(miembros(tipo, limpia(id))) }),
    };
    return new Proxy(ev, { get: (o, k) => (k in o ? o[k] : comodin()) });
  }

  const eventoDatos = new Proxy({
    json(ruta, j) {
      const r = String(ruta).replace(/\.json$/, ''), m = r.match(/^([^:]+):recipe\/(.+)$/), datos = desenvolver(j);
      if (!m) extras.push([r, datos]);
      else if (!datos?.['neoforge:condition']) recetas.set(m[1] + ':' + m[2], datos);
    },
  }, { get: (o, k) => (k in o ? o[k] : comodin()) });

  // ───────────────────────── Cultivos de Mystical Agriculture ─────────────────────────
  const bloque = (id) => ({ id, getId: () => id, getIdLocation: () => ({ getPath: () => id.split(':')[1], getNamespace: () => id.split(':')[0] }), toString: () => id });
  const nivelesCultivo = new Map();
  for (const c of cultivos.values()) if (c.nivel && !nivelesCultivo.has(c.nivel)) nivelesCultivo.set(c.nivel, { getValue: () => c.nivel, getFarmland: () => bloque(c.tierra), setSecondarySeedDrop() {}, setBaseSecondaryChance() {} });
  const listaCultivos = [...cultivos].filter(([, c]) => c.nivel).map(([id, c]) => {
    const { esencia, semillas, planta, corto } = piezasCultivo(id);
    return { getName: () => corto, isEnabled: () => !c.apagado, getTier: () => nivelesCultivo.get(c.nivel), getEssenceItem: () => bloque(esencia), getSeedsItem: () => semillas, getCruxBlock: () => c.crux || null, getCropBlock: () => bloque(planta) };
  });
  const registroCultivos = { getTiers: () => new Flujo([...nivelesCultivo.values()].sort((a, b) => a.getValue() - b.getValue())), getCrops: () => new Flujo(listaCultivos), getCropByName: (n) => listaCultivos.find((c) => c.getName() === String(n)) || null };

  // ───────────────────────── Contexto de los scripts ─────────────────────────
  /** Objeto, bloque o fluido nuevo: solo interesan el nombre y las etiquetas. */
  const registro = (tipo) => (id) => {
    const s = String(id), completo = s.includes(':') ? s : 'kubejs:' + s;
    const dato = { id: completo, nombre: humanizar(completo.split(':')[1]) };
    registrados[tipo].set(completo, dato);
    const p = new Proxy({}, {
      get: (_, k) => (...a) => {
        if (k === 'displayName' && !a[0]?.esComodin) dato.nombre = String(a[0]).replace(/§./g, '');
        if (k === 'tag' && tipo === 'item') eventoEtiquetas('item').add(a[0], completo);
        return p;
      },
    });
    return p;
  };
  const ganchos = (que) => new Proxy({}, { get: (_, k) => (...a) => que(String(k), a, a[a.length - 1]) });
  const conComodin = (o) => new Proxy(o, { get: (x, k) => (k in x ? x[k] : comodin()) });
  const Ingredient = { of: (x, n) => { const i = new Ingrediente(aIngrediente(x)); return typeof n === 'number' ? i.withCount(n) : i; } };
  const Item = { exists: (x) => objetos.has(String(x)), of: (x, n) => { const p = aPila(x); return typeof n === 'number' ? p.withCount(n) : p; } };
  const base = {
    console: { log() {}, info() {}, warn() {}, error() {}, debug() {} },
    global: {},
    Platform: { isLoaded: (m) => mods.has(String(m)), isClientEnvironment: () => false, getInfo: (m) => ({ version: versiones.get(String(m)) || '' }), mods: {} },
    Ingredient, Item, SizedIngredient: Ingredient, RecipeResult: Item,
    Fluid: { of: (x, n) => { const q = aFluido(x); return { ...q, ...(n ? { amount: n } : {}), get id() { return q.fluid; }, isEmpty: () => false }; }, ingredientOf: (x, n) => ({ ...aFluido(x), ...(n ? { amount: n } : {}) }) },
    Utils: conComodin({ newList: () => new Flujo([]), newMap: () => new Mapa() }),
    JsonIO: { toObject: (x) => x, write() {}, read: (r) => { const ruta = INSTANCIA + '/' + r; return existsSync(ruta) ? leerJson(readFileSync(ruta)) : null; } },
    AlmostUnified: { getTagTargetItem: (t) => new Pila(preferido(String(t)) || '') },
    Java: {
      cast: (_, v) => v,
      loadClass(n) {
        if (n === 'java.util.stream.Collectors') return { toMap: (k, v) => (l) => { const m = new Mapa(); l.forEach((x) => m.put(k(x), v(x))); return m; } };
        if (n === 'java.util.stream.Stream') return { of: (l) => new Flujo(l) };
        if (n === 'java.util.HashSet' || n === 'java.util.ArrayList') return Conjunto;
        if (n === 'java.util.Objects') return { equals: (a, b) => a === b || (a?.id !== undefined && a.id === b?.id) };
        if (n === 'com.blakebr0.mysticalagriculture.registry.CropRegistry') return { getInstance: () => registroCultivos };
        return comodin(n);
      },
    },
    StartupEvents: ganchos((k, a, hacer) => {
      const t = String(a[0]).replace('minecraft:', '');
      if (k === 'registry' && registrados[t]) hacer(new Proxy({}, { get: (_, q) => (/^create/.test(String(q)) ? registro(t) : comodin()) }));
    }),
    ServerEvents: ganchos((k, a, hacer) => {
      if (k === 'recipes') manejadores.recetas.push([archivo, hacer]);
      if (k === 'tags') manejadores.etiquetas.push([archivo, hacer, String(a[0]).replace('minecraft:', '')]);
      if (k === 'generateData') manejadores.datos.push([archivo, hacer]);
    }),
    KubeJSTweaks: ganchos((k, a, hacer) => { if (k === 'beforeRecipes') manejadores.antes.push([archivo, hacer]); }),
  };

  function ejecutar(carpeta) {
    const raiz = INSTANCIA + '/kubejs/' + carpeta;
    const lista = recorrer(raiz).filter((f) => f.endsWith('.js')).map((ruta) => {
      const texto = alDia(leerTexto(ruta));
      return { ruta, texto, prioridad: +(texto.match(/^\/\/\s*priority:?\s*(\d+)/m) || [])[1] || 0 };
    }).sort((a, b) => b.prioridad - a.prioridad || (a.ruta < b.ruta ? -1 : 1));
    for (const { ruta, texto } of lista) {
      archivo = ruta.slice(raiz.length + 1);
      if (archivo === 'banlist_script.js') continue; // solo afecta a servidores con lista de objetos prohibidos
      const ctx = vm.createContext(new Proxy(base, {
        has: (o, k) => typeof k === 'string' && !(k in globalThis && !(k in o)),
        get: (o, k) => (k in o ? o[k] : k in PROPIOS ? PROPIOS[k] : typeof k === 'string' && !(k in globalThis) ? comodin(k) : undefined),
      }));
      try { vm.runInContext(texto, ctx, { timeout: 8000 }); } catch (e) { avisos.push(carpeta + '/' + archivo + ': ' + e.message); }
    }
  }
  const lanzar = (lista, evento) => {
    for (const [de, hacer, dato] of lista) {
      archivo = de;
      try { hacer(typeof evento === 'function' ? evento(dato) : evento); } catch (e) { avisos.push(de + ': ' + e.message); }
    }
  };

  return {
    miembros, registrados, estado, cuenta, extras, quitadas,
    /** Objetos, fluidos y etiquetas que crean los scripts de inicio. */
    iniciar() {
      ejecutar('startup_scripts');
      for (const t of ['item', 'block']) for (const [id, d] of registrados[t]) { objetos.add(id); if (!nombres.has(id)) nombres.set(id, d.nombre); }
    },
    /** Etiquetas, datos generados y arreglos previos de los scripts del servidor. */
    prepararDatos() {
      ejecutar('server_scripts');
      lanzar(manejadores.datos, eventoDatos);
      lanzar(manejadores.etiquetas, eventoEtiquetas);
      lanzar(manejadores.antes, eventoAntes);
    },
    /** Recetas quitadas, cambiadas y añadidas. Antes hay que haber descartado las que no cumplen sus condiciones. */
    aplicarRecetas() {
      originales = new Map(recetas);
      indexar();
      lanzar(manejadores.recetas, eventoRecetas);
      for (const r of pendientes) {
        archivo = r.archivo;
        const j = aJson(r);
        if (!j?.type) continue;
        j.type = conEspacio(j.type);
        if (!cumple(j)) continue;
        let id = r.id || 'kubejs:' + r.tipo.split(':').pop() + '/' + ++sinNombre;
        if (!id.includes(':')) id = 'kubejs:' + id;
        const existia = originales.has(id);
        if (existia) { cuenta.sustituidas++; quitadas.delete(id); } else cuenta.anadidas++;
        recetas.set(id, j);
        estado.set(id, existia ? 'cambiada' : 'anadida');
      }
    },
  };
}
