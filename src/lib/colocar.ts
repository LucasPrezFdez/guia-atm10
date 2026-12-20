// Dónde va cada hueco de una receta dentro de la pantalla de su máquina.
// Lo usan la app y las herramientas de tools/mesas, así que aquí no puede haber nada del navegador.
import type { Hueco, Receta } from './tipos';

/** Esquina de un objeto de 16×16 (`[x, y]`) o zona de un tanque (`[x, y, ancho, alto]`), en píxeles del juego. */
export type Punto = [number, number] | [number, number, number, number];
/** `i`: ese hueco es siempre la entrada o salida número i (-1, la última). Los demás reparten lo que sobre, tenga los que tenga. */
export type Sitio = Punto | { i: number; en: Punto } | { circulo: [number, number, number, number?] } | { fila: [number, number, number] } | { rejilla: [number, number, number, number, number?] };
/** `si` y `no`: texto que debe estar, o no estar, en las notas de la receta para usar esta variante. */
export type Plantilla = { tam: [number, number]; e?: Sitio[]; fe?: Sitio[]; s?: Sitio[]; fs?: Sitio[]; marco?: boolean; columnas?: number; piezas?: unknown[]; si?: string; no?: string };
export type Plantillas = Record<string, Plantilla | Plantilla[] | string>;
export type Colocado = { x: number; y: number; w: number; h: number; hueco: NonNullable<Hueco>; sale: boolean; i: number };
/** `imagen`: fondo ya dibujado en mc/mesas. Sin ella la pantalla es genérica y `flecha` dice dónde va la flecha. */
export type Mesa = { tam: [number, number]; imagen: string | null; marco: boolean; huecos: Colocado[]; flecha: [number, number] | null };
type DeReceta = Pick<Receta, 'tipo' | 'maquina' | 'ancho' | 'alto' | 'entradas' | 'salidas' | 'notas'>;

const CRAFTEO = 'minecraft:crafting_shaped';
export const archivoDe = (tipo: string, n = 0) => tipo.replace(/[:/]/g, '_') + (n ? '_' + n : '');
const esFluido = (h: NonNullable<Hueco>) => !h.o?.length && !!h.f;

/** La base junta los huecos iguales; aquí se devuelve cada uno al sitio en el que estaba. */
export function separar(l: Hueco[]): Hueco[] {
  if (!l.some((h) => h?.v)) return l;
  const r: Hueco[] = [];
  for (const h of l) for (const [sitio, n] of h?.v ?? []) r[sitio] = { ...h!, n, v: undefined };
  let k = 0;
  for (const h of l) if (!h?.v) { while (r[k]) k++; r[k] = h; }
  return r;
}

/** Reparte una lista entre sus sitios. Devuelve null si no caben todos. */
function repartir(lista: Hueco[], deObjeto: Sitio[], deFluido: Sitio[], sale: boolean): Colocado[] | null {
  const r: Colocado[] = [], usados = new Set<number>();
  const pon = (p: Punto, hueco: NonNullable<Hueco>) => r.push({ x: p[0], y: p[1], w: p[2] ?? 16, h: p[3] ?? 16, hueco, sale, i: lista.indexOf(hueco) });
  for (const s of [...deObjeto, ...deFluido]) if ('i' in s) { const i = s.i < 0 ? lista.length + s.i : s.i; usados.add(i); const h = lista[i]; if (h) pon(s.en, h); }
  // Sin tanques (la mesa de crafteo), un fluido ocupa una casilla normal
  const juntos = !deFluido.length;
  for (const fluido of juntos ? [false] : [false, true]) {
    const quedan = lista.filter((h, i): h is NonNullable<Hueco> => !!h && !usados.has(i) && (juntos || esFluido(h) === fluido));
    for (const s of fluido ? deFluido : deObjeto) {
      if (!quedan.length) break;
      if (Array.isArray(s)) pon(s, quedan.shift()!);
      else if ('circulo' in s) {
        const [cx, cy, radio, desde = 0] = s.circulo, n = quedan.length;
        quedan.splice(0).forEach((h, k) => { const a = ((desde - 90 + (360 * k) / n) * Math.PI) / 180; pon([Math.round(cx + radio * Math.cos(a)) - 8, Math.round(cy + radio * Math.sin(a)) - 8], h); });
      } else if ('fila' in s) {
        const [cx, y, paso] = s.fila, x = cx - ((quedan.length - 1) * paso) / 2 - 8;
        quedan.splice(0).forEach((h, k) => pon([Math.round(x + k * paso), y], h));
      } else if ('rejilla' in s) {
        const [x, y, columnas, paso, max = Infinity] = s.rejilla;
        quedan.splice(0, max).forEach((h, k) => pon([x + (k % columnas) * paso, y + Math.floor(k / columnas) * paso], h));
      }
    }
    if (quedan.length) return null;
  }
  return r;
}

/** Con forma: cada casilla a la suya. Las recetas pequeñas se centran igual que en JEI. */
function conForma(p: Plantilla, r: DeReceta): Hueco[] | null {
  const columnas = p.columnas ?? 3, filas = Math.ceil((p.e?.length ?? 0) / columnas), { ancho, alto } = r;
  if (ancho > columnas || alto > filas) return null;
  const dx = ancho === 1 && columnas === 3 ? 1 : 0, dy = columnas === 3 && (alto === 1 || (ancho === 3 && alto === 2)) ? 1 : 0;
  const l: Hueco[] = Array(columnas * filas).fill(null);
  r.entradas.forEach((h, i) => { l[(Math.floor(i / ancho) + dy) * columnas + (i % ancho) + dx] = h; });
  return l;
}

export function enPlantilla(p: Plantilla, r: DeReceta): Colocado[] | null {
  let dentro: Colocado[] | null;
  const l = r.ancho > 0 && !p.e?.some((s) => !Array.isArray(s)) ? conForma(p, r) : null;
  // Una receta con forma que no cabe en esta rejilla no se puede poner seguida: quedaría otra distinta
  if (!l && r.ancho > 0 && (p.columnas || p.e?.length === 9)) return null;
  if (l) dentro = l.flatMap((h, i) => { const s = p.e![i] as Punto; return h ? [{ x: s[0], y: s[1], w: s[2] ?? 16, h: s[3] ?? 16, hueco: h, sale: false, i }] : []; });
  else dentro = repartir(r.entradas, p.e ?? [], p.fe ?? [], false);
  const fuera = dentro && repartir(r.salidas, p.s ?? [], p.fs ?? [], true);
  return dentro && fuera && [...dentro, ...fuera];
}

/** Pantalla sin dibujo propio: entradas a la izquierda, flecha y resultado. */
function generica(r: DeReceta): Mesa {
  const M = 6, dentro = r.ancho > 0 ? r.entradas : r.entradas.filter(Boolean), fuera = r.salidas.filter(Boolean);
  const cols = (n: number) => (n <= 3 ? n : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 36 ? 6 : 9);
  const ce = r.ancho || cols(dentro.length), cs = cols(fuera.length), fe = Math.ceil(dentro.length / (ce || 1)), fs = Math.ceil(fuera.length / (cs || 1));
  const alto = Math.max(fe, fs, 1) * 18 + M * 2, xf = M + ce * 18 + (ce ? 6 : 0), xs = xf + 24 + 7;
  const pon = (l: Hueco[], x: number, c: number, filas: number, sale: boolean) => l.flatMap((hueco, i) => (hueco ? [{ x: x + (i % c) * 18 + 1, y: Math.round((alto - filas * 18) / 2) + Math.floor(i / c) * 18 + 1, w: 16, h: 16, hueco, sale, i }] : []));
  return { tam: [cs ? xs + cs * 18 + M : xf + 24 + M, alto], imagen: null, marco: true, flecha: [xf, Math.round((alto - 17) / 2)], huecos: [...pon(dentro, M, ce, fe, false), ...pon(fuera, xs, cs, fs, true)] };
}

/** La pantalla con la que se enseña una receta: la de su tipo, la mesa de crafteo o una genérica. */
export function mesaDe(todas: Plantillas, r: DeReceta): Mesa {
  const suelta = [...r.entradas, ...r.salidas].some((h) => h?.v) ? { ...r, entradas: r.ancho ? r.entradas : separar(r.entradas), salidas: separar(r.salidas) } : r;
  const intenta = (tipo: string): Mesa | null => {
    let t = todas[tipo];
    if (typeof t === 'string') t = todas[(tipo = t)];
    if (!t || typeof t === 'string') return null;
    const notas = r.notas.join('\n');
    // Primero, en todas las variantes, cada ingrediente en su casilla; solo si en ninguna caben, los iguales juntos
    for (const receta of suelta === r ? [r] : [suelta, r]) for (const [n, p] of (Array.isArray(t) ? t : [t]).entries()) {
      if ((p.si && !notas.includes(p.si)) || (p.no && notas.includes(p.no))) continue;
      const huecos = enPlantilla(p, receta);
      if (huecos) return { tam: p.tam, imagen: archivoDe(tipo, n), marco: !!p.marco, huecos, flecha: null };
    }
    return null;
  };
  return intenta(r.tipo) ?? (!todas[r.tipo] && (r.maquina === 'minecraft:crafting_table' || (r.ancho > 0 && r.ancho < 4 && r.alto < 4)) ? intenta(CRAFTEO) : null) ?? generica(r);
}

const parte = (id: string, n: number) => id.split(/[:/]/).at(n)!;
const palabras = (id: string) => parte(id, -1).split('_').sort().join('_');
/** Para enseñar primero la receta principal: la que se llama como el objeto y usa la máquina de su mod. Las esencias y deshacer un bloque, al final */
export function interes(objeto: string, r: Receta): number {
  const mesa = r.tipo.startsWith('minecraft:crafting'), mod = parte(objeto, 0), llamada = palabras(r.id) === palabras(objeto), suya = parte(r.id, 0) === mod;
  const [uno, otro] = r.entradas.filter((h) => h), deshace = mesa && uno && !otro && uno.n === 1 && (r.salidas[0]?.n ?? 1) >= 4 && /block|storage/.test(uno.o?.[0] ?? '');
  const rodeo = /^mysticalagriculture:essence\/|^hostilenetworks:living_matter\//.test(r.id);
  return (llamada && suya ? 4 : 0) + (!mesa && parte(r.tipo, 0) === mod ? 3 : 0) + (llamada ? 2 : 0) + (suya ? 1 : 0) + (r.tipo === 'minecraft:smelting' ? 1 : 0) - (deshace ? 20 : rodeo ? 10 : 0);
}
