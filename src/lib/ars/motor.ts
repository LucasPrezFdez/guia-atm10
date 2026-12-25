// Las reglas de Ars Nouveau, iguales que en su código: qué glifos se pueden juntar, cuánto maná gastan, qué hacen y en
// qué objetos caben. Lo usan la página de hechizos y `node tools/datos/comprobar-ars.mjs`, así que no depende de Svelte.
export type Medida = {
  tipo: string; que: string; base?: number; amp?: number; aoe?: number; extend?: number; reduce?: number; pierce?: number; split?: number; acc?: number; dec?: number;
  /** Dampen aparte de lo que ya resta como −1 Amplify; y ritmo: Accelerate vale 1, Decelerate −0,5, y el juego quita los decimales */
  damp?: number; ritmo?: number;
  /** Aumentos que hay que llevar (uno al menos) o no llevar para que la medida cuente; `solo`: la condición es solo esa, y si no, `resto` dice lo demás */
  con?: string[]; sin?: string[]; solo?: boolean; resto?: string;
  min?: number; max?: number; entero?: boolean; u?: string; si?: string; poder?: boolean; golpes?: number; zona?: boolean; tipoDano?: string; atraviesa?: boolean;
  segundos?: number; porExtend?: number; porReduce?: number; nivel?: number; nivelAmp?: number; nivelMax?: number; tabla?: Record<string, number>; tablaPor?: 'extend';
};
export type Tipo = 'forma' | 'efecto' | 'aumento' | 'filtro' | 'propagador' | 'contingencia';
export type Glifo = {
  id: string; nombre: string; tipo: Tipo; mod: string; nivel: 1 | 2 | 3; coste: number; inicial?: boolean; sinReceta?: boolean; porHechizo?: number;
  limites: Record<string, number>; costes: Record<string, number>; prohibidos: string[]; admite: string[]; escuelas: string[];
  tema: string; resumen: string; criatura?: string; bloque?: string; medidas: Medida[]; aumentos: Record<string, string>; avisos: string[];
};
export type Lanzador = {
  id: string; nombre: string; icono?: string; grupo: 'mano' | 'bloque'; tipo: string; /** Se le puede poner un hechizo tuyo y lo lanza */ guarda: boolean; resumen: string; poner: string[]; usar: string;
  /** Glifo de forma que pone el propio objeto (y los aumentos que le añade): el hechizo se escribe sin forma */
  laPone?: string; gratis?: string[]; admite: string[] | 'todas'; veta?: string[]; cuesta?: { en?: 'Source'; factor?: number; menos?: number; escuela?: string; conEscuela?: number; gratis?: string[]; /** Formas con las que se cobra dos veces */ doble?: string[] }; nivelMax?: number; maxGlifos?: number; huecos?: number;
  mana: string; bonus: string[]; limites: string[]; ideal: string[]; avisos: string[];
};
export type Frase = { glifo: Glifo; pos: number; aumentos: Glifo[] };

const N = 'ars_nouveau:glyph_';
export const AUMENTOS = { amp: N + 'amplify', damp: N + 'dampen', aoe: N + 'aoe', extend: N + 'extend_time', reduce: N + 'duration_down', pierce: N + 'pierce', split: N + 'split', acc: N + 'accelerate', dec: N + 'decelerate' } as const;
const LOGICA: Record<string, number> = { 'ars_controle:glyph_filter_not': 1, 'ars_controle:glyph_filter_or': 2, 'ars_controle:glyph_filter_xor': 2, 'ars_controle:glyph_filter_xnor': 2 };
const RESET = 'ars_nouveau:reset';

/** Cada glifo que no es un aumento, con los aumentos que lleva detrás */
export function frases(l: Glifo[]): Frase[] {
  const f: Frase[] = [];
  l.forEach((glifo, pos) => { if (glifo.tipo !== 'aumento') f.push({ glifo, pos, aumentos: [] }); else f.at(-1)?.aumentos.push(glifo); });
  return f;
}
/** Maná sin descuentos: cada aumento cuesta lo que diga el glifo al que mejora, o su precio normal */
export function coste(l: Glifo[]) {
  let dueno: Glifo | undefined, n = 0;
  for (const g of l) { if (g.tipo !== 'aumento') { dueno = g; n += g.coste; } else n += dueno?.costes[g.id] ?? g.coste; }
  return n;
}
export const nivel = (l: Glifo[]) => Math.max(1, ...l.map((g) => g.nivel));

export type Fallo = { pos: number; texto: string };
/** Lo que impediría escribir el hechizo en un libro. `resetLimits`: los glifos que Reset deja repetir. */
export function valida(l: Glifo[], resetLimits: string[]): Fallo[] {
  const e: Fallo[] = [], F = (pos: number, texto: string) => e.push({ pos, texto });
  if (!l.length) return e;
  if (l[0].tipo !== 'forma') F(0, 'El primer glifo tiene que ser una forma.');
  l.forEach((g, i) => { if (i && g.tipo === 'forma') F(i, `Solo cabe una forma: sobra ${g.nombre}.`); });
  for (const f of frases(l)) {
    const vistos = new Map<string, number>();
    f.aumentos.forEach((a, k) => {
      const n = (vistos.get(a.id) ?? 0) + 1, tope = f.glifo.limites[a.id];
      vistos.set(a.id, n);
      if (!f.glifo.admite.includes(a.id)) F(f.pos + 1 + k, `${f.glifo.nombre} no admite ${a.nombre}.`);
      else if (tope !== undefined && n > tope) F(f.pos + 1 + k, `${f.glifo.nombre} admite como mucho ${tope} de ${a.nombre}.`);
    });
  }
  const cuenta = new Map<string, Glifo>(), veces = new Map<string, number>();
  l.forEach((g, i) => {
    if (g.id === RESET) for (const x of resetLimits) { cuenta.delete(x); veces.delete(x); }
    const n = (veces.get(g.id) ?? 0) + 1;
    veces.set(g.id, n);
    if (g.porHechizo && n > g.porHechizo) F(i, `Solo cabe ${g.porHechizo === 1 ? 'un' : g.porHechizo} ${g.nombre} por hechizo${resetLimits.includes(g.id) ? ', salvo que pongas Reset en medio' : ''}.`);
    for (const otro of cuenta.values()) if (otro.id !== g.id && (otro.prohibidos.includes(g.id) || g.prohibidos.includes(otro.id))) F(i, `${g.nombre} no se puede juntar con ${otro.nombre}${resetLimits.includes(g.id) || resetLimits.includes(otro.id) ? ' sin un Reset en medio' : ''}.`);
    cuenta.set(g.id, g);
  });
  // Ars Controle: detrás de NOT va un filtro; detrás de OR, XOR y XNOR van dos, y ninguno puede ser otro de estos cuatro
  l.forEach((g, i) => {
    const pide = LOGICA[g.id];
    if (!pide) return;
    const l2 = l.slice(i + 1);
    let faltan = pide;
    for (const x of l2) {
      if (faltan && x.tipo === 'filtro' && !LOGICA[x.id]) faltan--;
      else if (!(faltan === 1 && pide === 2 && x.tipo === 'aumento')) break;
    }
    if (faltan) F(i, pide === 1 ? `Detrás de ${g.nombre} tiene que ir un filtro normal.` : `Detrás de ${g.nombre} tienen que ir dos filtros normales.`);
  });
  return e;
}

const G = (l: Glifo[], ...ids: string[]) => l.some((g) => ids.includes(g.id));
const ESPERAS = [N + 'delay', 'ars_nouveau:rewind', 'ars_controle:glyph_precise_delay'], VARIOS = ['arsomega:glyph_missile', 'arsomega:glyph_propagate_missile', 'not_enough_glyphs:glyph_trail'];
// Cada uno de estos sigue con una copia propia del hechizo para cada objetivo
const REPARTEN = [N + 'burst', N + 'linger', N + 'wall', N + 'orbit', 'toomanyglyphs:glyph_chaining'];
const INVOCAN = [...['decoy', 'steed', 'undead', 'vex', 'wolves'].map((x) => N + 'summon_' + x), 'ars_elemental:glyph_summon_bee', 'ars_elemental:glyph_summon_slime'];
// Los que comprueban otra vez el filtro que llevan justo delante al hacer daño (Sauce, BetterFilters)
const PEGAN = /glyph_(cauterize|cavitate|conflagrate|discharge|phantom_grasp|spark|poison_spores|watery_grave|cold_snap|crush|cut|flare|harm|heal|wind_shear|flatten)$/;
/** Combinaciones que el libro deja escribir pero que no hacen lo que parece. Vistas en el código, no en una partida. */
export function consejos(l: Glifo[]): string[] {
  const f = frases(l), t: string[] = [];
  const golpea = (x: Frase) => PEGAN.test(x.glifo.id) && x.glifo.id !== N + 'heal' && x.glifo.medidas.some((m) => m.tipo === 'dano' && cuenta(m, x));
  const entre = (a: number, b: number) => f.slice(a + 1, b).map((x) => x.glifo);
  f.forEach((x, i) => {
    const antes = f[i - 1], id = x.glifo.id;
    if (golpea(x)) {
      const j = f.findLastIndex((y, k) => k < i && golpea(y));
      if (j >= 0 && !G(entre(j, i), ...ESPERAS) && !entre(j, i).some((g) => g.tipo === 'propagador' || g.tipo === 'contingencia' || g.id === RESET || REPARTEN.includes(g.id))) t.push(`${f[j].glifo.nombre} y ${x.glifo.nombre} golpean a la vez: tras un golpe hay medio segundo en que solo cuenta lo que lo supere. Pon Delay en medio para que entren los dos enteros.`);
    }
    if (antes && !antes.aumentos.length && PEGAN.test(id) && (/glyph_not_\w+_filter$/.test(antes.glifo.id) || f[i - 2]?.glifo.id === 'ars_controle:glyph_filter_not')) t.push(`${antes.glifo.nombre} pegado delante de ${x.glifo.nombre} anula su daño. Pon Filter: Entity entre los dos.`);
    if (ESPERAS.includes(id)) {
      const j = f.findLastIndex((y, k) => k < i && (VARIOS.includes(y.glifo.id) || (/projectile|propagator_(arc|homing)/.test(y.glifo.id) && G(y.aumentos, AUMENTOS.split, AUMENTOS.pierce))));
      if (j >= 0 && !G(entre(j, i), ...REPARTEN) && !entre(j, i).some((g) => g.tipo === 'contingencia')) t.push(`Si ${f[j].glifo.nombre} da a varios, lo que va detrás de ${x.glifo.nombre} solo le llega al último. Con Burst, Linger o Wall no pasa.`);
    }
    const salto = f.findLastIndex((y, k) => k < i && y.glifo.id === N + 'launch');
    if (id === N + 'leap' && salto >= 0 && !G(entre(salto, i), ...ESPERAS)) t.push('Leap borra el impulso de Launch: pon Leap primero.');
    const previa = f.findLastIndex((y, k) => k < i && INVOCAN.includes(y.glifo.id));
    if (INVOCAN.includes(id) && previa >= 0 && !G(entre(previa, i), ...ESPERAS)) t.push(`${x.glifo.nombre} no saldrá: la invocación anterior te deja con Summoning Sickness. Hace falta una espera en medio que dure más que ella.`);
    if (id === 'toomanyglyphs:glyph_chaining' && f.slice(i + 1).some((y) => y.glifo.id === RESET)) t.push('Reset detrás de Chaining lo rompe: lo que hay entre los dos no se lanza.');
    if (id === 'not_enough_glyphs:glyph_contingency_time') t.push('Contingency: Expire no llega a dispararse nunca en esta versión.');
    if (/contingency_(health|fire)$/.test(id) && f[i + 1] && !ESPERAS.includes(f[i + 1].glifo.id) && f.slice(i + 1).some((y) => y.glifo.medidas.some((m) => m.tipo === 'efecto' && cuenta(m, y)))) t.push(`Pon Precise Delay (0 de maná) detrás de ${x.glifo.nombre}: si lo guardado te pone o quita efectos justo al recibir el golpe, el juego podría cerrarse.`);
  });
  return [...new Set(t)];
}

/** Cuántos aumentos de cada clase lleva la frase; Amplify y Dampen se restan */
export function cuentas(f: Frase) {
  const n = (id: string) => f.aumentos.filter((a) => a.id === id).length;
  return { amp: n(AUMENTOS.amp) - n(AUMENTOS.damp), aoe: n(AUMENTOS.aoe), extend: n(AUMENTOS.extend), reduce: n(AUMENTOS.reduce), pierce: n(AUMENTOS.pierce), split: n(AUMENTOS.split), acc: n(AUMENTOS.acc), dec: n(AUMENTOS.dec), damp: n(AUMENTOS.damp) };
}
/** ¿Cuenta esta medida con los aumentos que lleva la frase? */
export const cuenta = (m: Medida, f: Frase) => {
  const lleva = (id: string) => f.aumentos.some((a) => a.id === id);
  return (!m.con || m.con.some(lleva)) && !m.sin?.some(lleva);
};
export type Cuentas = ReturnType<typeof cuentas>;
const redondea = (x: number) => Math.round(x * 100) / 100;
/** Valor de una medida con esos aumentos. `poder` es el Spell Power y `foco`, los Amplify de más que da el foco. */
export function valor(m: Medida, c: Cuentas, poder = 0, foco = 0) {
  const amp = c.amp + foco, tope = (x: number) => Math.min(m.max ?? Infinity, Math.max(m.min ?? (m.tipo === 'dano' || m.tipo === 'duracion' || m.tipo === 'efecto' ? 0 : -Infinity), x));
  if (m.tipo === 'efecto') return { n: redondea(tope((m.segundos ?? 0) + (m.porExtend ?? 0) * c.extend + (m.porReduce ?? 0) * c.reduce)), nivel: Math.max(1, Math.min(m.nivelMax ?? 255, Math.trunc((m.nivel ?? 1) + (m.nivelAmp ?? 0) * amp))) };
  let n: number;
  if (m.tabla) { const k = Object.keys(m.tabla).map(Number).sort((a, b) => a - b); n = m.tabla[String(k.filter((x) => x <= (m.tablaPor ? c.extend : amp)).at(-1) ?? k[0])]; }
  else n = (m.base ?? 0) + (m.amp ?? 0) * amp;
  n += (m.aoe ?? 0) * c.aoe + (m.extend ?? 0) * c.extend + (m.reduce ?? 0) * c.reduce + (m.pierce ?? 0) * c.pierce + (m.split ?? 0) * c.split + (m.acc ?? 0) * c.acc + (m.dec ?? 0) * c.dec + (m.damp ?? 0) * c.damp + (m.ritmo ?? 0) * Math.trunc(c.acc - 0.5 * c.dec);
  if (m.entero) n = Math.trunc(n);
  n = tope(n);
  if (m.poder) n = Math.max(0, n + poder);
  return { n: redondea(n), nivel: 0 };
}

export type Cabida = { x: Lanzador; ok: boolean; porque: string };
/** En qué objetos se puede poner un hechizo ya válido. A los que ponen su propia forma se les da sin ella. */
export function dondeCabe(l: Glifo[], lanzadores: Lanzador[]): Cabida[] {
  const forma = l[0]?.tipo === 'forma' ? l[0] : undefined, n = nivel(l);
  return lanzadores.filter((x) => x.guarda).map((x) => {
    const largo = l.length - (x.laPone && forma ? 1 : 0), malo = x.veta && l.find((g) => x.veta!.includes(g.id));
    let porque = '';
    if (!l.some((g) => g.tipo !== 'aumento' && g.tipo !== 'forma')) porque = 'Falta un efecto';
    else if (x.laPone && forma && x.laPone !== forma.id) porque = 'Pone su propia forma, que es otra';
    else if (!x.laPone && !forma) porque = 'Necesita una forma';
    else if (forma && !x.laPone && x.admite !== 'todas' && !x.admite.includes(forma.id)) porque = `No funciona con ${forma.nombre}`;
    else if (malo) porque = `${malo.nombre} necesita que lo lance un jugador`;
    else if (x.nivelMax && n > x.nivelMax) porque = `Lleva glifos de nivel ${n} y este libro llega al ${x.nivelMax}`;
    else if (x.maxGlifos && largo > x.maxGlifos) porque = `Son ${largo} glifos y caben ${x.maxGlifos}`;
    return { x, ok: !porque, porque };
  });
}
/** Lo que cuesta un hechizo puesto en un objeto, con la forma y los aumentos que añade él */
export function costeEn(x: Lanzador, l: Glifo[], porId: Map<string, Glifo>) {
  const cuerpo = x.laPone && l[0]?.tipo === 'forma' ? l.slice(1) : l, c = x.cuesta;
  const entero = [x.laPone, ...(x.gratis ?? [])].map((id) => porId.get(id ?? '')).filter((g) => !!g).concat(cuerpo);
  const gratis = entero.reduce((s, g) => s + (c?.gratis?.includes(g.id) ? g.coste : 0), 0);
  const factor = c?.escuela && entero.some((g) => g.escuelas.includes(c.escuela!)) ? c.conEscuela! : c?.factor ?? 1, total = coste(entero);
  // El guantelete y el espejo quitan la parte entera del 25 %; las torretas redondean hacia abajo lo que cobran
  const n = factor < 1 && c?.en !== 'Source' ? total - Math.floor(total * (1 - factor)) : Math.floor(total * factor) * (c?.doble?.includes(l[0]?.id) ? 2 : 1);
  return { n: Math.max(0, n - (c?.menos ?? 0) - gratis), en: c?.en ?? 'maná' };
}
