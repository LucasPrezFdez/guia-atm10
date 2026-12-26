import { onDestroy } from 'svelte';
import { api } from './api';
import type { Grupo } from './encantamientos';
import type { Mod, Capitulo, Categoria, Conexion, Partida, Resumen, Tutorial } from './tipos';

// ---------- Guardado entre sesiones: al cerrar, la ventana se destruye ----------
const leer = <T>(k: string, def: T): T => { try { const v = localStorage.getItem(k); return v ? { ...def, ...JSON.parse(v) } : def; } catch { return def; } };
const leerLista = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : '')) : []; } catch { return []; } };
// Si el disco está lleno la guía sigue funcionando; solo no se acuerda de lo último
const guardar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('No se ha podido guardar', k, e); } };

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
  | { p: 'ruta'; etapa?: string }
  | { p: 'encantamientos'; grupo?: Grupo; busca?: string }
  | { p: 'hechizos'; vista?: 'hechizos' | 'crear' | 'glifos' | 'objetos' | 'mana'; tema?: string; id?: string; busca?: string; glifos?: string[] }
  | { p: 'equipo'; vista?: 'armar' | 'mia' | 'todas' | 'mejoras'; id?: string; busca?: string }
  | { p: 'bosses'; id?: string }
  | { p: 'caza'; id?: string }
  | { p: 'glosario' }
  | { p: 'jugador' }
  | { p: 'ajustes' };

const rutaInicial = (() => { try { return JSON.parse(localStorage.getItem('ruta') ?? 'null') as Ruta | null; } catch { return null; } })();
export const nav = $state<{ ruta: Ruta; buscador: boolean; guardados: boolean }>({ ruta: rutaInicial?.p ? rutaInicial : { p: 'inicio' }, buscador: false, guardados: false });

/** Página a la que se puede volver: por dónde iba y lo que ella misma quiso recordar */
type Anterior = { ruta: Ruta; sitios: { x: number; y: number }[]; memoria: unknown };
let atras = $state.raw<Anterior[]>([]);
export const hayAtras = () => atras.length > 0;
let saca: (() => unknown) | null = null, recuperada: unknown;
/** La llama una página al crearse. `f` da lo que hay que recordar al salir; devuelve lo recordado si se ha vuelto a ella. */
export function recordar<T>(f: () => T): T | undefined {
  const m = recuperada as T | undefined;
  recuperada = undefined; saca = f;
  onDestroy(() => { if (saca === f) saca = null; });
  return m;
}
// Lo que se desplaza en cada página lleva `data-sitio`
const conSitio = () => [...document.querySelectorAll<HTMLElement>('main [data-sitio]')];
let recolocando = 0;
/** El contenido llega poco a poco: se insiste hasta que el sitio se mantiene, o hasta que el usuario se mueve */
function recoloca(sitios: Anterior['sitios']) {
  const mio = ++recolocando, t0 = performance.now(), para = () => { if (mio === recolocando) recolocando++; };
  if (!sitios.some((s) => s.x || s.y)) return;
  const avisos = ['wheel', 'pointerdown', 'keydown'] as const;
  for (const a of avisos) addEventListener(a, para, { capture: true, passive: true });
  let bien = 0;
  const paso = () => {
    const l = conSitio(), ya = mio === recolocando && l.length === sitios.length && l.every((e, i) => { e.scrollTo({ left: sitios[i].x, top: sitios[i].y, behavior: 'instant' }); return Math.abs(e.scrollTop - sitios[i].y) < 2 && Math.abs(e.scrollLeft - sitios[i].x) < 2; });
    bien = ya ? bien + 1 : 0;
    if (mio !== recolocando || bien > 24 || performance.now() - t0 > 2500) { for (const a of avisos) removeEventListener(a, para, { capture: true }); return; }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

export function ir(r: Ruta) {
  nav.buscador = nav.guardados = false;
  globo.dato = null;
  if (JSON.stringify(r) === JSON.stringify(nav.ruta)) return;
  recolocando++; recuperada = undefined;
  atras = [...atras.slice(-40), { ruta: $state.snapshot(nav.ruta) as Ruta, sitios: conSitio().map((e) => ({ x: e.scrollLeft, y: e.scrollTop })), memoria: saca?.() }];
  nav.ruta = r;
  guardar('ruta', r);
}
/** Cambia detalles de la página actual sin añadir un paso al historial */
export function ajustarRuta(r: Ruta) { nav.ruta = r; guardar('ruta', r); }
export function volver() {
  const a = atras.at(-1);
  if (!a) return false;
  atras = atras.slice(0, -1);
  globo.dato = null;
  recuperada = a.memoria;
  nav.ruta = a.ruta;
  guardar('ruta', a.ruta);
  recoloca(a.sitios);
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
  return m === 'minecraft' ? 'Minecraft' : nombresMod.get(m)?.replace(/ 1\.\d+(\.\d+)?$/, '') ?? legible(m);
}
export const tutorialDe = (id: string) => datos.tutoriales.find((t) => t.id === id);

// ---------- Guardados, barra y vistos ----------
// Cada guardado es la clave de su imagen: «t/<tutorial>», o «m/<mod>» si comparte tutorial con otros mods.
// La barra («fijados» en el disco) son dos huecos con una de esas claves o vacíos. Hasta la 0.2.0 no había
// guardados, solo como mucho dos tutoriales fijados sin el «t/»: esos pasan a la lista.
const barraGuardada = leerLista('fijados').map((x) => (!x || x.includes('/') ? x : 't/' + x));
if (localStorage.getItem('guardados') === null) guardar('guardados', barraGuardada.filter(Boolean));
export const marcas = $state({ guardados: leerLista('guardados'), barra: [barraGuardada[0] ?? '', barraGuardada[1] ?? ''], vistos: leerLista('vistos'), obtenidos: leerLista('obtenidos'), ruta: leerLista('ruta-hechos'), caza: leerLista('caza-hechos') });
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
/** Marca un boss como cazado, o lo quita */
export function alternarBoss(id: string) {
  marcas.caza = marcas.caza.includes(id) ? marcas.caza.filter((x) => x !== id) : [...marcas.caza, id];
  guardar('caza-hechos', marcas.caza);
}
/** Objetivos de la ruta marcados a mano; los que demuestra una misión no se guardan */
export function alternarObjetivo(id: string) {
  marcas.ruta = marcas.ruta.includes(id) ? marcas.ruta.filter((x) => x !== id) : [...marcas.ruta, id];
  guardar('ruta-hechos', marcas.ruta);
}
export function marcarObjetivos(ids: string[]) { marcas.ruta = [...new Set([...marcas.ruta, ...ids])]; guardar('ruta-hechos', marcas.ruta); }

// ---------- Partida ----------
// El juego manda novedades cada segundo. Las misiones y el inventario se conservan si no cambian, para no repintar sin motivo
let partida = $state.raw<Partida | null>(null);
const otros = $state<{ conexion: Conexion | null; encima: boolean }>({ conexion: null, encima: false });
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const juego = {
  get partida() { return partida; },
  set partida(p: Partida | null) {
    if (p && partida) p = { ...p, misiones: igual(p.misiones, partida.misiones) ? partida.misiones : p.misiones, inventario: igual(p.inventario, partida.inventario) ? partida.inventario : p.inventario };
    partida = p;
  },
  get conexion() { return otros.conexion; }, set conexion(c: Conexion | null) { otros.conexion = c; },
  get encima() { return otros.encima; }, set encima(e: boolean) { otros.encima = e; },
};
const jugando = $derived(!!partida?.jugando), misiones = $derived(partida?.misiones), inventario = $derived(partida?.inventario);
export const enPartida = () => jugando;
const hechasSet = $derived(new Set(misiones?.hechas ?? []));
export const hechas = () => hechasSet;
const cantidades = $derived.by(() => {
  const m = new Map<string, number>();
  for (const o of inventario ?? []) m.set(o.id, (m.get(o.id) ?? 0) + o.n);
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
/** Con una función, el globo se pone al día solo si cambia lo que enseña */
export const globo = $state<{ dato: Globo | (() => Globo | null) | null; x: number; y: number }>({ dato: null, x: 0, y: 0 });

/** Lo que se puede hacer sobre cualquier objeto */
export const pistaObjeto = () => `${ajustes.teclaNombre}: ver el crafteo · Clic: recetas · Clic derecho: para qué sirve`;
/** Ventana de crafteo. Con ella abierta, el globo solo sale para lo que tiene dentro */
export const crafteo = $state({ abierto: false, dentro: false });
/** Globo de cualquier objeto: con su nombre y, si no basta con una receta, cómo se consigue */
export function globoObjeto(id: string, titulo = '', lineas: string[] = []): Globo {
  const c = consigue(id);
  return { titulo: titulo || nombre(id) || '…', lineas: c ? [...lineas, c] : lineas, mod: id.split(':')[0], pista: pistaObjeto() };
}

// ---------- Nombres de objetos, pedidos en grupo ----------
const nombresCache = $state<Record<string, string>>({});
const comoCache = $state<Record<string, string>>({});
let pendientes = new Set<string>(), sinSaber = new Set<string>();
/** Cómo se consigue un objeto en una línea; vacío si basta con mirar su receta */
export function consigue(id: string): string {
  const c = comoCache[id];
  if (c !== undefined) return c;
  if (!sinSaber.size) setTimeout(pedirComo, 12);
  sinSaber.add(id);
  return '';
}
async function pedirComo() {
  const ids = [...sinSaber];
  sinSaber = new Set();
  const r = await api.consigue(ids).catch(() => ({}) as Record<string, string>);
  for (const id of ids) comoCache[id] = r[id] ?? '';
}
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
