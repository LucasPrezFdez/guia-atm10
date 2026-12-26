// Los equipos que se ha montado cada uno, guardados en su PC. Los datos de las armaduras pesan, así que no se
// cargan hasta que hacen falta (la página de equipo o el buscador).
import { juego, legible, nombre } from '../estado.svelte';
import { mago } from '../ars/ars.svelte';
import { ENCANTAMIENTOS } from '../encantamientos';
import { calcula, HUECOS, indexa, sitios, type Conjunto, type Datos, type Equipo, type Hueco, type Indice, type Pieza, type Puesta } from './motor';

export type Paso = { id: string; texto: string; detalle: string; objeto?: string; lleva?: [id: string, n: number][] };
export type Fase = { id: string; nombre: string; icono: string; seccion: string; ruta?: 'normal' | 'arcanist'; pasos: Paso[] };

let indice = $state.raw<Indice | null>(null), listaDatos = $state.raw<Datos | null>(null), cargando: Promise<void> | null = null;
export const equipoDatos = () => listaDatos;
export const equipoIndice = () => indice;
export function cargarEquipo() {
  return (cargando ??= Promise.all([import('./conjuntos.json'), import('./mejoras.json'), import('./reglas.json')]).then(([c, m, r]) => {
    const d = { conjuntos: c.default, mejoras: m.default, ...r.default } as unknown as Datos;
    listaDatos = d; indice = indexa(d);
  }).catch((e) => { cargando = null; throw e; }));
}

export const NOMBRE_HUECO: Record<Hueco, string> = { helmet: 'Casco', chestplate: 'Pechera', leggings: 'Pantalones', boots: 'Botas' };
export const CLASES = [
  { id: 'combate', nombre: 'Combate', icono: 'i/minecraft:diamond_chestplate' }, { id: 'magia', nombre: 'Magia', icono: 'i/ars_nouveau:sorcerer_robes' },
  { id: 'energia', nombre: 'Con energía', icono: 'i/mekanism:mekasuit_bodyarmor' }, { id: 'utilidad', nombre: 'Utilidad', icono: 'i/create:copper_diving_helmet' }, { id: 'adorno', nombre: 'Adorno', icono: 'i/minecraft:carved_pumpkin' },
] as const;

// ---------- Guardado ----------
const leer = <T>(k: string, def: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T | null) ?? def; } catch { return def; } };
const guardar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('No se ha podido guardar', k, e); } };
type Guardado = { lista: Equipo[]; actual: string; pasos: string[]; ruta: 'normal' | 'arcanist'; estrenado: boolean };
const def: Guardado = { lista: [], actual: '', pasos: [], ruta: 'normal', estrenado: false };
export const mio = $state<Guardado>({ ...def, ...leer('equipos', def) });
export const guardarEquipos = () => guardar('equipos', mio);
/** La primera vez se empieza con los dos conjuntos de Unobtainium al máximo; si se borran, no vuelven solos */
export async function estrenar() {
  if (mio.estrenado) return;
  const { default: l } = await import('./de-serie.json');
  if (mio.estrenado) return;
  mio.lista.push(...(l as unknown as Equipo[]));
  mio.actual ||= mio.lista[0]?.id ?? ''; mio.estrenado = true;
  guardarEquipos();
}
export const equipoActual = () => mio.lista.find((e) => e.id === mio.actual) ?? mio.lista[0];
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function crearEquipo(nombreNuevo: string, piezas: Equipo['piezas'] = {}, nota = '') {
  const e: Equipo = { id: nuevoId(), nombre: nombreNuevo, nota, piezas };
  mio.lista.push(e); mio.actual = e.id;
  guardarEquipos();
  return e.id;
}
export const copiarEquipo = (e: Equipo) => crearEquipo(e.nombre + ' (copia)', $state.snapshot(e.piezas) as Equipo['piezas'], e.nota);
export function borrarEquipo(id: string) {
  mio.lista = mio.lista.filter((e) => e.id !== id);
  if (mio.actual === id) mio.actual = mio.lista[0]?.id ?? '';
  guardarEquipos();
}
export function alternarPaso(id: string) { mio.pasos = mio.pasos.includes(id) ? mio.pasos.filter((x) => x !== id) : [...mio.pasos, id]; guardarEquipos(); }

// ---------- Piezas ----------
export const nombrePieza = (id: string) => nombre(id) || legible(id);
/** Las de Silent Gear son todas el mismo objeto (las distingue el material), y los jetpacks de Iron Jetpacks también */
export const nombreDe = (z: Pieza, c: Conjunto) => (z.material ? `${c.nombre.replace(/ \(Silent Gear\)$/, '')} ${nombrePieza(z.id)}` : z.id === 'ironjetpacks:jetpack' ? c.nombre : nombrePieza(z.id));
/** Una pieza recién puesta: sin nada metido, con los sitios que tiene */
export function vacia(c: Conjunto, z: Pieza): Puesta {
  return { c: c.id, id: z.id, ench: {}, mejoras: Object.fromEntries(Object.entries(z.huecos ?? {}).map(([t, x]) => [t, sitios(x).slice(0, 6).map(() => null)])), gemas: [null, null, null, null] };
}
/** Al cambiar de pieza se conservan los encantamientos, las gemas y las mejoras que sigan cabiendo */
export function cambia(c: Conjunto, z: Pieza, antes?: Puesta): Puesta {
  const p = vacia(c, z);
  if (!antes) return p;
  for (const [t, l] of Object.entries(p.mejoras)) (antes.mejoras[t] ?? []).forEach((x, i) => { if (i < l.length) l[i] = x && { ...x }; });
  return { ...p, ench: { ...antes.ench }, gemas: antes.gemas.map((g) => g && { ...g }) };
}
export const conjuntoEntero = (c: Conjunto): Equipo['piezas'] => Object.fromEntries(HUECOS.flatMap((h) => { const z = c.piezas.find((x) => x.h === h); return z ? [[h, vacia(c, z)]] : []; }));

const DE_HUECO: Record<number, Hueco> = { 103: 'helmet', 102: 'chestplate', 101: 'leggings', 100: 'boots' };
/** Lo que el jugador lleva puesto ahora. El juego solo manda qué piezas son: ni encantamientos ni mejoras. */
export function puestoAhora(): { piezas: Equipo['piezas']; dudas: string[] } {
  const r: Equipo['piezas'] = {}, dudas: string[] = [];
  for (const o of juego.partida?.inventario ?? []) {
    const h = DE_HUECO[o.h], c = h && listaDatos?.conjuntos.find((x) => x.piezas.some((z) => z.id === o.id && z.h === h));
    if (!h || !c) continue;
    // El mismo objeto en varios conjuntos (los tiers de Ars, los materiales de Silent Gear): el juego no dice cuál es
    if (listaDatos!.conjuntos.some((x) => x !== c && x.piezas.some((z) => z.id === o.id))) dudas.push(nombrePieza(o.id));
    r[h] = vacia(c, c.piezas.find((z) => z.id === o.id && z.h === h)!);
  }
  return { piezas: r, dudas };
}

// ---------- Cuentas ----------
/** El maná de partida depende de lo que ya se ha dicho en «Maná y daño»: libro y glifos aprendidos */
export const basesDelMago = () => ({ 'ars_nouveau:ars_nouveau.perk.max_mana': 100 + 15 * mago.glifos + 50 * mago.libro, 'ars_nouveau:ars_nouveau.perk.mana_regen': 5 + 0.33 * mago.glifos + mago.libro });
export const cuentas = (e: Equipo) => (indice ? calcula(indice, e, nombreDe, basesDelMago()) : null);

// Las que se excluyen entre sí en la misma pieza
const ESPECIALES = ['fire', 'blast', 'projectile'].map((x) => `minecraft:${x}_protection`);
const GRUPOS_CHOCAN = [ESPECIALES, ['minecraft:thorns', 'twilightforest:fire_react', 'twilightforest:chill_aura', 'apothic_enchanting:icy_thorns'], ['minecraft:depth_strider', 'minecraft:frost_walker'], ['minecraft:mending', 'apothic_enchanting:life_mending']];
/** El encantamiento ya puesto que impide poner este */
export const chocaCon = (id: string, puestos: Record<string, number>) => { for (const g of GRUPOS_CHOCAN) if (g.includes(id)) { const o = g.find((x) => x !== id && puestos[x]); if (o) return ENCANTAMIENTOS.find((e) => e.id === o)?.nombre ?? o; } return ''; };
