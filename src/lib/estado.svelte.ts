import { api } from './api';
import type { Mod, Capitulo, Categoria, Conexion, Partida, Resumen, Tutorial } from './tipos';

// ---------- Guardado entre sesiones: al cerrar, la ventana se destruye ----------
const leer = <T>(k: string, def: T): T => { try { const v = localStorage.getItem(k); return v ? { ...def, ...JSON.parse(v) } : def; } catch { return def; } };
const leerLista = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) ?? '[]'); } catch { return []; } };
const guardar = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

export const ajustes = $state(leer('ajustes', { sonido: true, letraClara: false }));
export const guardarAjustes = () => guardar('ajustes', ajustes);

// ---------- Navegación ----------
export type Ruta =
  | { p: 'inicio' }
  | { p: 'mods'; categoria?: string; vista?: 'tutoriales' | 'todos' }
  | { p: 'tutorial'; id: string; seccion?: string }
  | { p: 'recetas'; id?: string; rol?: 0 | 1 }
  | { p: 'misiones'; capitulo?: string; mision?: string }
  | { p: 'estrella' }
  | { p: 'jugador' }
  | { p: 'ajustes' };

const rutaInicial = (() => { try { return JSON.parse(localStorage.getItem('ruta') ?? 'null') as Ruta | null; } catch { return null; } })();
export const nav = $state<{ ruta: Ruta; atras: Ruta[]; buscador: boolean }>({ ruta: rutaInicial ?? { p: 'inicio' }, atras: [], buscador: false });

export function ir(r: Ruta) {
  nav.buscador = false;
  if (JSON.stringify(r) === JSON.stringify(nav.ruta)) return;
  nav.atras = [...nav.atras.slice(-40), $state.snapshot(nav.ruta) as Ruta];
  nav.ruta = r;
  guardar('ruta', r);
}
/** Cambia detalles de la página actual sin añadir un paso al historial */
export function ajustarRuta(r: Ruta) { nav.ruta = r; guardar('ruta', r); }
export function volver() {
  const r = nav.atras.at(-1);
  if (!r) return false;
  nav.atras = nav.atras.slice(0, -1);
  nav.ruta = r;
  guardar('ruta', r);
  return true;
}

// ---------- Datos que se cargan una vez ----------
export const datos = $state<{ resumen: Resumen | null; categorias: Categoria[]; tutoriales: Tutorial[]; capitulos: Capitulo[]; mods: Mod[]; error: string }>({ resumen: null, categorias: [], tutoriales: [], capitulos: [], mods: [], error: '' });
export async function cargarDatos() {
  try {
    const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    [datos.resumen, datos.categorias, datos.tutoriales, datos.capitulos, datos.mods] = await Promise.all([api.resumen(), api.categorias(), api.tutoriales(), api.capitulos(), api.mods()]);
    datos.tutoriales = datos.tutoriales.map((t) => ({ ...t, frase: mayus(t.frase) }));
  } catch (e) { datos.error = String(e); }
}
const nombresMod = $derived(new Map(datos.mods.map((m) => [m.id, m.nombre])));
/** Nombre legible del mod de un objeto (`powah:…`) o de un id de mod */
export function nombreMod(id: string) {
  const m = id.split(':')[0];
  return m === 'minecraft' ? 'Minecraft' : nombresMod.get(m) ?? legible(m);
}
export const tutorialDe = (id: string) => datos.tutoriales.find((t) => t.id === id);

// ---------- Fijados y vistos ----------
export const marcas = $state({ fijados: leerLista('fijados'), vistos: leerLista('vistos'), obtenidos: leerLista('obtenidos') });
export function fijar(id: string) {
  marcas.fijados = marcas.fijados.includes(id) ? marcas.fijados.filter((x) => x !== id) : [...marcas.fijados, id].slice(-2);
  guardar('fijados', marcas.fijados);
}
export function marcarVisto(id: string) { marcas.vistos = [id, ...marcas.vistos.filter((x) => x !== id)].slice(0, 9); guardar('vistos', marcas.vistos); }
export function alternarObtenido(id: string) {
  marcas.obtenidos = marcas.obtenidos.includes(id) ? marcas.obtenidos.filter((x) => x !== id) : [...marcas.obtenidos, id];
  guardar('obtenidos', marcas.obtenidos);
}

// ---------- Partida ----------
export const juego = $state<{ partida: Partida | null; conexion: Conexion | null; encima: boolean }>({ partida: null, conexion: null, encima: false });
export const enPartida = () => !!juego.partida?.jugando;
const hechasSet = $derived(new Set(juego.partida?.misiones?.hechas ?? []));
export const hechas = () => hechasSet;
const cantidades = $derived.by(() => {
  const m = new Map<string, number>();
  for (const o of juego.partida?.inventario ?? []) m.set(o.id, (m.get(o.id) ?? 0) + o.n);
  return m;
});
/** Cuántas unidades lleva encima el jugador */
export const tengo = (id: string) => cantidades.get(id) ?? 0;

// ---------- Avisos con forma de logro ----------
export type Aviso = { id: number; titulo: string; texto: string; icono: string; color?: string };
export const avisos = $state<Aviso[]>([]);
let siguienteAviso = 1;
export function avisar(a: Omit<Aviso, 'id'>) {
  const id = siguienteAviso++;
  avisos.push({ ...a, id });
  if (avisos.length > 4) avisos.shift();
  setTimeout(() => { const i = avisos.findIndex((x) => x.id === id); if (i >= 0) avisos.splice(i, 1); }, 5200);
}

// ---------- Globo de ayuda que sigue al ratón ----------
export type Globo = { titulo: string; color?: string; lineas?: string[]; mod?: string; pista?: string };
export const globo = $state<{ dato: Globo | null; x: number; y: number }>({ dato: null, x: 0, y: 0 });

// ---------- Nombres de objetos, pedidos en grupo ----------
const nombresCache = $state<Record<string, string>>({});
let pendientes = new Set<string>();
export function nombre(id: string): string {
  const n = nombresCache[id];
  if (n !== undefined) return n;
  if (!pendientes.size) setTimeout(pedirNombres, 12);
  pendientes.add(id);
  return '';
}
async function pedirNombres() {
  const ids = [...pendientes];
  pendientes = new Set();
  const r = await api.nombres(ids).catch(() => ({}) as Record<string, string>);
  for (const id of ids) nombresCache[id] = r[id] ?? legible(id);
}
/** «powah:crystal_nitro» → «Crystal Nitro», para lo que no tiene nombre en la base */
export const legible = (id: string) => (id.split(':')[1] ?? id).split('/').pop()!.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
