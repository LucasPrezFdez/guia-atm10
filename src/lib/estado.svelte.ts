import { api } from './api';
import type { Grupo } from './encantamientos';
import type { Mod, Capitulo, Categoria, Conexion, Partida, Resumen, Tutorial } from './tipos';

// ---------- Guardado entre sesiones: al cerrar, la ventana se destruye ----------
const leer = <T>(k: string, def: T): T => { try { const v = localStorage.getItem(k); return v ? { ...def, ...JSON.parse(v) } : def; } catch { return def; } };
const leerLista = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) ?? '[]'); } catch { return []; } };
const guardar = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

export const ajustes = $state(leer('ajustes', { sonido: true, letraClara: false, ordenGuardados: 'recientes' as 'recientes' | 'nombre' | 'tema', tecla: 'Shift', teclaNombre: 'Shift' }));
export const guardarAjustes = () => guardar('ajustes', ajustes);

// ---------- Navegación ----------
export type Ruta =
  | { p: 'inicio' }
  | { p: 'mods'; categoria?: string; vista?: 'tutoriales' | 'todos' }
  | { p: 'tutorial'; id: string; seccion?: string }
  | { p: 'recetas'; id?: string; rol?: 0 | 1 }
  | { p: 'misiones'; capitulo?: string; mision?: string }
  | { p: 'estrella' }
  | { p: 'encantamientos'; grupo?: Grupo; busca?: string }
  | { p: 'jugador' }
  | { p: 'ajustes' };

const rutaInicial = (() => { try { return JSON.parse(localStorage.getItem('ruta') ?? 'null') as Ruta | null; } catch { return null; } })();
export const nav = $state<{ ruta: Ruta; atras: Ruta[]; buscador: boolean; guardados: boolean }>({ ruta: rutaInicial ?? { p: 'inicio' }, atras: [], buscador: false, guardados: false });

export function ir(r: Ruta) {
  nav.buscador = nav.guardados = false;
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

// ---------- Guardados, barra y vistos ----------
// Cada guardado es la clave de su imagen: «t/<tutorial>», o «m/<mod>» si comparte tutorial con otros mods.
// La barra («fijados» en el disco) son dos huecos con una de esas claves o vacíos. Hasta la 0.2.0 no había
// guardados, solo como mucho dos tutoriales fijados sin el «t/»: esos pasan a la lista.
const barraGuardada = leerLista('fijados').map((x) => (!x || x.includes('/') ? x : 't/' + x));
if (localStorage.getItem('guardados') === null) guardar('guardados', barraGuardada.filter(Boolean));
export const marcas = $state({ guardados: leerLista('guardados'), barra: [barraGuardada[0] ?? '', barraGuardada[1] ?? ''], vistos: leerLista('vistos'), obtenidos: leerLista('obtenidos') });
const guardadosSet = $derived(new Set(marcas.guardados));
export const estaGuardado = (clave: string) => guardadosSet.has(clave);
/** Guarda un mod, o lo quita si ya estaba. Nunca echa a otro: la lista no tiene límite. */
export function guardarMod(clave: string) {
  if (estaGuardado(clave)) {
    marcas.guardados = marcas.guardados.filter((x) => x !== clave);
    const h = marcas.barra.indexOf(clave);
    if (h >= 0) ponerEnBarra(h, '');
  } else {
    marcas.guardados = [clave, ...marcas.guardados];
    const libre = marcas.barra.indexOf('');
    if (libre >= 0) ponerEnBarra(libre, clave);
  }
  guardar('guardados', marcas.guardados);
}
/** Pone un guardado en el hueco 0 o 1 de la barra (teclas 7 y 8); con una clave vacía, lo deja libre. */
export function ponerEnBarra(hueco: number, clave: string) {
  marcas.barra = marcas.barra.map((x, i) => (i === hueco ? clave : x === clave ? '' : x));
  if (clave && !estaGuardado(clave)) { marcas.guardados = [clave, ...marcas.guardados]; guardar('guardados', marcas.guardados); }
  guardar('fijados', marcas.barra);
}

export type Ficha = { clave: string; nombre: string; detalle: string; tema: string; orden: number; ruta: Ruta | null };
/** Lo que se enseña de un guardado. Si una versión nueva del modpack ya no lo trae, se conserva igualmente. */
export function fichaDe(clave: string): Ficha {
  const id = clave.slice(2), mod = clave.startsWith('m/') ? datos.mods.find((m) => m.id === id) : undefined;
  const t = tutorialDe(mod ? mod.tutorial ?? '' : clave.startsWith('t/') ? id : '');
  const c = datos.categorias.find((x) => x.id === t?.categoria);
  if (!t) return { clave, nombre: mod?.nombre ?? legible(id.replace(/-/g, '_')), detalle: 'Ya no está en tu ATM10', tema: 'Ya no están', orden: 999, ruta: null };
  return { clave, nombre: mod?.nombre ?? t.nombre, detalle: mod ? `En el tutorial ${t.nombre}` : c?.nombre ?? '', tema: c?.nombre ?? '', orden: c?.orden ?? 998, ruta: { p: 'tutorial', id: t.id } };
}
/** Clave con la que se guarda un mod de la lista: la de su tutorial si es solo suyo */
export function claveDeMod(m: Mod) {
  const t = tutorialDe(m.tutorial ?? ''), igual = (a: string) => a.toLowerCase().replace(/[^a-z0-9]/g, '');
  return t && ((t.mods.length === 1 && t.mods[0] === m.id) || igual(t.nombre) === igual(m.nombre)) ? 't/' + t.id : 'm/' + m.id;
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

/** Lo que se puede hacer sobre cualquier objeto */
export const pistaObjeto = () => `${ajustes.teclaNombre}: ver el crafteo · Clic: recetas · Clic derecho: para qué sirve`;
/** Ventana de crafteo. Con ella abierta, el globo solo sale para lo que tiene dentro */
export const crafteo = $state({ abierto: false, dentro: false });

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
