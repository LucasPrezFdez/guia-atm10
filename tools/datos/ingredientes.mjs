// Utilidades para entender objetos e ingredientes escritos en cualquiera de los formatos de los mods.

export const clase = (v) => Object.prototype.toString.call(v).slice(8, -1);
export const esLista = (v) => clase(v) === 'Array';
export const esRegla = (v) => clase(v) === 'RegExp';

/** «4x minecraft:book[componentes]» → {id, count, components}. */
export function partirPila(texto) {
  const m = String(texto).trim().match(/^(?:(\d+)x\s*)?(#?[^\s[]+)\s*(\[[\s\S]*\])?$/);
  if (!m) return { id: String(texto), count: 1 };
  return { id: m[2], count: m[1] ? +m[1] : 1, ...(m[3] ? { components: m[3] } : {}) };
}

/** Identificadores de objeto que salen de una receta cualquiera. */
export function idsDeSalida(j) {
  const s = new Set();
  const ver = (v) => {
    if (!v) return;
    if (typeof v === 'string') { if (/^[a-z0-9_.-]+:[a-z0-9_./-]+/.test(v)) s.add(v.replace(/\[.*/s, '')); return; }
    if (esLista(v)) { v.forEach(ver); return; }
    if (typeof v === 'object') for (const q of ['id', 'item', 'result', 'output', 'ingredient', 'basePredicate', 'stack', 'items']) ver(v[q]);
  };
  for (const k of ['result', 'results', 'output', 'outputs', 'item_outputs', 'main_output', 'item_output', 'result_item']) ver(j[k]);
  return s;
}

/** Objetos que acepta un ingrediente, sea cual sea su forma. `miembros(tipo, etiqueta)` resuelve las etiquetas. */
export function idsDeIngrediente(v, miembros, hondo = 0) {
  if (!v || hondo > 8) return [];
  if (typeof v === 'string') return v[0] === '#' ? miembros('item', v.slice(1)) : [v.replace(/\[.*/s, '')];
  if (esLista(v)) return v.flatMap((x) => idsDeIngrediente(x, miembros, hondo + 1));
  const tipo = String(v.type || v['neoforge:type'] || '').replace(/^.*:/, '');
  if (tipo === 'difference') {
    const fuera = new Set(idsDeIngrediente(v.subtracted, miembros, hondo + 1));
    return idsDeIngrediente(v.base, miembros, hondo + 1).filter((i) => !fuera.has(i));
  }
  if (tipo === 'intersection') {
    const listas = (v.children || []).map((c) => idsDeIngrediente(c, miembros, hondo + 1));
    return (listas[0] || []).filter((i) => listas.every((l) => l.includes(i)));
  }
  if (v.children) return idsDeIngrediente(v.children, miembros, hondo + 1);
  if (esLista(v.ingredients)) return idsDeIngrediente(v.ingredients, miembros, hondo + 1);
  if (v.tag) return miembros('item', String(v.tag).replace(/^#/, ''));
  if (typeof v.item === 'string') return [v.item.replace(/\[.*/s, '')];
  for (const k of ['items', 'ingredient', 'base', 'basePredicate', 'id', 'item', 'value']) if (v[k]) return idsDeIngrediente(v[k], miembros, hondo + 1);
  return [];
}
