// Fichas de jefes (bosses.json) y de lo que no es un objeto pero hay que saber hacer (conceptos.json): multibloques,
// rituales, dimensiones, unidades… Y el enlazador que las encuentra dentro de cualquier texto.
// Los textos están escritos a mano; `node tools/datos/comprobar-fichas.mjs` avisa si citan algo que no existe.
import { SvelteMap } from 'svelte/reactivity';
import { api } from './api';
import { ENCANTAMIENTOS } from './encantamientos';
import crudas from './bosses.json';
import sueltos from './conceptos.json';

export type Ataque = { nombre: string; dano?: string; que: string };
export type Botin = { o: string; n?: string; p?: number };
export type Jefe = {
  id: string; nombre: string; alias: string[]; mod: string; entidad?: string; tipo: 'jefe' | 'minijefe' | 'criatura'; icono: string;
  vida?: number; vidaTexto?: string; armadura?: number; dureza?: number; dano?: number; danoTexto?: string; topeGolpe?: number; topes?: string;
  dimension: string; donde: string; invocar?: string; repetir?: string; ataques: Ataque[]; fases?: string[]; inmune?: string[]; debil?: string[];
  consejos: string[]; necesita?: string[]; suelta: Botin[]; exp?: number; tutorial?: string; seccion?: string;
};
export type Concepto = { id: string; nombre: string; alias: string[]; icono: string; que: string; como: string[]; objetos: string[]; tutorial?: string; seccion?: string };

export const JEFES = crudas.jefes as Jefe[];
/** Lo que cambia la vida y el daño de todos a la vez */
export const NOTAS_JEFES = crudas.notas as string[];
/** Tabla de World Tier; la primera fila son los títulos */
export const MUNDO = crudas.mundo as { titulo: string; filas: string[][] };
export const CONCEPTOS = sueltos.conceptos as Concepto[];
const ALIAS = sueltos.alias as Record<string, string>;
const POR_TUTORIAL = sueltos.porTutorial as Record<string, Record<string, string>>;

const jefes = new Map(JEFES.map((j) => [j.id, j])), conceptos = new Map(CONCEPTOS.map((c) => [c.id, c]));
const porEntidad = new Map(JEFES.filter((j) => j.entidad).map((j) => [j.entidad!, j]));
export const jefeDeEntidad = (e: string) => porEntidad.get(e);

// ---------- Claves: «b/<jefe>», «c/<concepto>», «t/<tutorial>[#sección]» y «o/<objeto>» ----------
export type Ficha = { clave: string; jefe?: Jefe; concepto?: Concepto };
export function ficha(clave: string): Ficha | null {
  const jefe = clave.startsWith('b/') ? jefes.get(clave.slice(2)) : undefined, concepto = clave.startsWith('c/') ? conceptos.get(clave.slice(2)) : undefined;
  return jefe || concepto ? { clave, jefe, concepto } : null;
}
export const nombreFicha = (clave: string) => { const f = ficha(clave); return f?.jefe?.nombre ?? f?.concepto?.nombre ?? ''; };

/** Con punto de millar también en 7.200, que el formato español normal lo deja sin él */
const miles = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' });
const TIPOS = { jefe: 'Jefe', minijefe: 'Minijefe', criatura: 'Criatura peligrosa' };
export const tipoJefe = (j: Jefe) => TIPOS[j.tipo];
export const vidaDe = (j: Jefe) => j.vidaTexto || (j.vida != null ? miles(j.vida) : '');
export const danoDe = (j: Jefe) => j.danoTexto || (j.dano != null ? miles(j.dano) : '');
/** Lo que se ve con solo pasar el ratón */
export function globoFicha(clave: string, tecla: string) {
  const f = ficha(clave);
  if (!f) return null;
  if (f.concepto) return { titulo: f.concepto.nombre, lineas: [f.concepto.que], pista: `Clic o ${tecla}: cómo se hace` };
  const j = f.jefe!, armadura = j.armadura ? `Armadura: ${j.armadura}` : '';
  return {
    titulo: j.nombre, color: 'var(--rojo)',
    lineas: [vidaDe(j) && `Vida: ${vidaDe(j)}`, danoDe(j) && `Daño: ${danoDe(j)}`, armadura, `Sale en: ${j.dimension}`].filter(Boolean),
    pista: `Clic o ${tecla}: ataques, botín y cómo ganarle`,
  };
}

// ---------- Enlazador ----------
const ESCAPA = /[.*+?^${}()|[\]\\]/g;
const claves = new Map<string, string>();
for (const j of JEFES) for (const a of [j.nombre, ...j.alias]) if (!claves.has(a)) claves.set(a, 'b/' + j.id);
// En un texto corrido solo valen los conceptos que no se confunden con una palabra suelta; en negrita valen todos
for (const c of CONCEPTOS) for (const a of [c.nombre, ...c.alias]) if (!claves.has(a) && /\S \S/.test(a) && /[A-Z].*[A-Z]/.test(a)) claves.set(a, 'c/' + c.id);
// Dos mods pueden tener un bicho con el mismo nombre: cada tutorial habla del suyo
const repartidos = Object.values(POR_TUTORIAL).flatMap((l) => Object.keys(l).filter((a) => l[a].startsWith('b/')));
const deEntrada = [...new Set([...claves.keys(), ...repartidos])].sort((a, b) => b.length - a.length).map((a) => a.replace(ESCAPA, '\\$&')).join('|');
const MENCION = deEntrada ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${deEntrada})(?![\\p{L}\\p{N}])`, 'gu') : null;

export type Trozo = { t: string; clave?: string };
/** Parte un texto por las fichas que menciona */
export function trocea(texto: string, tutorial = ''): Trozo[] {
  if (!MENCION) return [{ t: texto }];
  const l: Trozo[] = [];
  let i = 0;
  for (const m of texto.matchAll(MENCION)) {
    const clave = POR_TUTORIAL[tutorial]?.[m[0]] ?? claves.get(m[0]);
    // «Warden Tendril» o «Wild Blaze» son otra cosa; «Wither's Compass», también
    if (!clave || (clave.startsWith('b/') && (/^(?:['’]s)? [A-Z][a-z]/.test(texto.slice(m.index + m[0].length)) || /\b(Guardian|Possessed|Wild|Unbound|Baby|Modern|Shiny|Weak|Strong|Better|YUNG's) $/.test(texto.slice(0, m.index))))) continue;
    if (m.index > i) l.push({ t: texto.slice(i, m.index) });
    l.push({ t: m[0], clave });
    i = m.index + m[0].length;
  }
  if (i < texto.length) l.push({ t: texto.slice(i) });
  return l;
}

const nombrados = new Map<string, string>();
for (const c of CONCEPTOS) for (const a of [c.nombre, ...c.alias]) nombrados.set(a, 'c/' + c.id);
for (const [a, clave] of Object.entries(ALIAS)) nombrados.set(a, clave);
/** Lo que significa un texto en negrita dentro de un tutorial */
export const enNegrita = (texto: string, tutorial: string) => POR_TUTORIAL[tutorial]?.[texto] ?? claves.get(texto) ?? nombrados.get(texto);

/** Lo que significa un nombre en cualquier texto */
export const significado = (texto: string) => claves.get(texto) ?? nombrados.get(texto);

const encantamientos = new Set(ENCANTAMIENTOS.map((x) => x.nombre));
/** Convierte en enlaces lo que un tutorial ya pintado menciona sin enlazar */
export function enlazaHoja(hoja: HTMLElement, tutorial: string) {
  const enlace = (clave: string, texto: string) => {
    const a = document.createElement('a'), id = clave.slice(2);
    if (clave.startsWith('o/')) { a.className = 'obj'; a.dataset.obj = id; }
    else if (clave.startsWith('t/')) { a.className = 'tut'; [a.dataset.tut, a.dataset.seccion] = id.split('#'); }
    else if (clave.startsWith('e/')) { a.className = 'enc'; a.dataset.enc = id; }
    else { a.className = clave.startsWith('b/') ? 'ficha jefe' : 'ficha'; a.dataset.ficha = clave; }
    if (a.dataset.seccion === undefined) delete a.dataset.seccion;
    a.tabIndex = 0; a.setAttribute('role', 'button');
    a.textContent = texto;
    return a;
  };
  // Lo escrito a mano manda sobre el enlace que salió solo del nombre
  for (const a of hoja.querySelectorAll<HTMLElement>('a.obj')) {
    const t = a.textContent!.trim(), clave = POR_TUTORIAL[tutorial]?.[t] ?? ALIAS[t];
    if (clave && clave !== 'o/' + a.dataset.obj && clave !== 't/' + tutorial) a.replaceWith(enlace(clave, a.textContent!));
  }
  for (const b of hoja.querySelectorAll('strong')) {
    if (b.closest('a, h1, h2, h3') || b.children.length) continue;
    const t = b.textContent!.trim(), clave = enNegrita(t, tutorial) ?? enNegrita(t.replace(/[.:,;]$/, ''), tutorial);
    if (clave && clave !== 't/' + tutorial) b.replaceWith(enlace(clave, b.textContent!));
    else {
      // «Fortune III» lleva a lo que da ese encantamiento
      const n = t.match(/^([A-Z][\w' ]+?)(?: [IVX]+(?: o [IVX]+)?)?$/)?.[1];
      if (n && encantamientos.has(n)) b.replaceWith(enlace('e/' + n, b.textContent!));
    }
  }
  const andador = document.createTreeWalker(hoja, NodeFilter.SHOW_TEXT, (n) => (n.parentElement!.closest('a, button, code, pre, kbd, [data-lamina]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  const textos: Text[] = [];
  while (andador.nextNode()) textos.push(andador.currentNode as Text);
  for (const n of textos) {
    const l = trocea(n.data, tutorial);
    if (l.some((x) => x.clave)) n.replaceWith(...l.map((x) => (x.clave ? enlace(x.clave, x.t) : x.t)));
  }
}

// ---------- Nombres de objetos escritos en un texto corrido ----------
const ids = new SvelteMap<string, string>();
const pedidos = new Set<string>();
let tanda: string[] = [];
/** Id del objeto que se llama así, o vacío. La primera vez se pregunta a la base y llega después. */
export function objetoLlamado(n: string) {
  if (!pedidos.has(n)) {
    pedidos.add(n);
    if (!tanda.length) setTimeout(async () => {
      const l = tanda;
      tanda = [];
      const r = await api.llamados(l).catch(() => ({}) as Record<string, string>);
      for (const [k, v] of Object.entries(r)) ids.set(k, v);
    }, 12);
    tanda.push(n);
  }
  return ids.get(n) ?? '';
}
