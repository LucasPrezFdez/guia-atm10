// Suma lo que da un equipo: piezas, bonus de conjunto, encantamientos, mejoras y gemas. Son cuentas puras, sin nada de
// la interfaz, para que `npm run comprobar-equipo` pueda repasar los datos con el mismo motor que usa la app.
export type Hueco = 'helmet' | 'chestplate' | 'leggings' | 'boots';
export const HUECOS: Hueco[] = ['helmet', 'chestplate', 'leggings', 'boots'];
/** Como en el juego: `suma` va primero, `base` multiplica lo sumado y `total` multiplica el resultado */
export type Atributo = { a: string; n: number; op: 'suma' | 'base' | 'total' };
export type Pasiva = { k: string; n: string; t: string; desde?: number };
export type Pieza = { id: string; h: Hueco; arm: number | null; dur: number | null; emp: number | null; uso: number | null; enc: number | null; atr: Atributo[]; pas: Pasiva[]; huecos?: Record<string, number | number[]>; material?: string; puntos?: [number, number] };
export type Junta = { piezas: number; k: string; n: string; t: string; atr?: Atributo[] };
export type Clase = 'combate' | 'magia' | 'energia' | 'utilidad' | 'adorno';
export type Conjunto = { id: string; nombre: string; mod: string; clase: Clase; piezas: Pieza[]; juntas: Junta[]; como: string; avisos: string[] };
export type Mejora = { id: string; tipo: string; nombre: string; h: Hueco[]; max: number; minimo?: number; unica?: boolean; t: string; porNivel: Atributo[][]; pas: Pasiva[]; en: string[]; como: string; choca: string[]; hilosPorNivel?: number[][]; casillas?: number; maxPorPieza?: number; coste?: number[]; requiere?: string };
export type Reduccion = { tipo: string; n: number };
export type EfectoGema = { atr?: Atributo[]; t?: string; ench?: Record<string, number>; red?: Reduccion };
export type Gema = { id: string; nombre: string; unica: boolean; por: Partial<Record<Hueco, Record<string, EfectoGema>>> };
/** Lo que sale en la Reforging Table. Las cifras van por rareza, con lo peor y lo mejor que puede tocar */
export type Afijo = { id: string; nombre: string; piezas: Hueco[]; tipo: 'stat' | 'basic_effect' | 'ability'; por: Record<string, { atr?: { a: string; min: number; max: number; op: Atributo['op'] }[]; t?: string; red?: { tipo: string; n?: number; min?: number; max?: number } }>; choca: string[] };
export type Rareza = { nombre: string; afijos: Record<Afijo['tipo'], { min: number; max: number }>; engarces: { min: number; max: number } };
export type Proteccion = 'todo' | 'fuego' | 'explosion' | 'proyectiles' | 'caida';
export type ReglaEncantamiento = { id: string; atrPorNivel?: Atributo[][]; proteccion?: { tipo: Proteccion; porNivel: number } };
export type FichaAtributo = { nombre: string; base: number; min: number | null; max: number | null; formato: 'numero' | 'porcentaje' | 'corazones' | 'sino'; t: string; escala?: number };
/** Lo que llevan de más los enemigos en cada World Tier */
export type Mundo = { penetracion: number; penetracionProteccion: number };
export type Datos = { conjuntos: Conjunto[]; mejoras: Mejora[]; gemas: Gema[]; afijos: Afijo[]; rarezas: Record<string, Rareza>; mundos: Record<string, Mundo>; encantamientos: ReglaEncantamiento[]; atributos: Record<string, FichaAtributo> };

/** Una pieza elegida: de qué conjunto sale (el mismo objeto puede estar en varios, uno por tier) y lo que lleva metido */
export type Puesta = { c: string; id: string; ench: Record<string, number>; mejoras: Record<string, ({ id: string; n: number } | null)[]>; gemas: ({ id: string; p: string } | null)[]; rareza?: string; afijos?: string[] };
export type Equipo = { id: string; nombre: string; nota: string; piezas: Partial<Record<Hueco, Puesta>> };

export const ARM = 'minecraft:generic.armor', DUR = 'minecraft:generic.armor_toughness', EMP = 'minecraft:generic.knockback_resistance';
/** Lo que cabe en un hueco de mejoras: el nivel de cada sitio */
export const sitios = (x: number | number[] | undefined): number[] => (Array.isArray(x) ? x : Array.from({ length: x ?? 0 }, () => 0));

export type Indice = { conjunto: Map<string, Conjunto>; mejora: Map<string, Mejora>; gema: Map<string, Gema>; afijo: Map<string, Afijo>; ench: Map<string, ReglaEncantamiento>; atributos: Datos['atributos'] };
export const indexa = (d: Datos): Indice => ({ conjunto: new Map(d.conjuntos.map((c) => [c.id, c])), mejora: new Map(d.mejoras.map((m) => [m.id, m])), gema: new Map(d.gemas.map((g) => [g.id, g])), afijo: new Map(d.afijos.map((a) => [a.id, a])), ench: new Map(d.encantamientos.map((e) => [e.id, e])), atributos: d.atributos });
export const piezaDe = (i: Indice, p?: Puesta) => (p ? i.conjunto.get(p.c)?.piezas.find((x) => x.id === p.id) : undefined);

/** Nivel de cada encantamiento de una pieza, con lo que suben las gemas. Las gemas solo suben lo que la pieza ya lleva. */
export function nivelesReales(i: Indice, h: Hueco, p: Puesta): Record<string, number> {
  const r = { ...p.ench };
  for (const g of p.gemas) {
    const sube = g && i.gema.get(g.id)?.por[h]?.[g.p]?.ench;
    if (sube) for (const id in r) if (r[id] > 0) r[id] += (sube.todos ?? 0) + (sube[id] ?? 0);
  }
  return r;
}

export const SPELLWEAVE = 'ars_additions:spellweave';
/** Los sitios para mejoras de una pieza. Spellweave abre un hueco de hilo en las que no son de Ars; con gemas no sube, porque el hueco lo da el encantamiento de verdad. */
export function huecosDe(i: Indice, z: Pieza, p?: Puesta): Record<string, number | number[]> {
  const n = p?.ench[SPELLWEAVE] ?? 0, l = i.mejora.get(SPELLWEAVE)?.hilosPorNivel;
  return n && l && !z.huecos?.hilos ? { hilos: l[Math.min(n, l.length) - 1], ...z.huecos } : z.huecos ?? {};
}

/** Cuánto sitio hay para un tipo de mejora y cuánto está gastado: en casillas (Draconic), en puntos (Neo Vitae) o en huecos */
export function espacio(i: Indice, z: Pieza, p: Puesta, tipo: string): { hay: number; usado: number; que: string } {
  const l = (p.mejoras[tipo] ?? []).flatMap((x) => { const m = x && i.mejora.get(x.id); return x && m ? [{ m, n: x.n }] : []; }), n = sitios(huecosDe(i, z, p)[tipo]).length;
  if (l.some(({ m }) => m.coste) || (z.puntos && tipo === 'mejoras-nv')) return { hay: z.puntos?.[1] ?? 0, usado: l.reduce((s, { m, n: k }) => s + (m.coste?.[k - 1] ?? 0), 0), que: 'puntos' };
  if (l.some(({ m }) => m.casillas) || tipo === 'modulos-de') return { hay: n, usado: l.reduce((s, { m }) => s + (m.casillas ?? 1), 0), que: 'casillas' };
  return { hay: n, usado: l.length, que: 'huecos' };
}
/** Mejoras que no hacen nada si falta alguna pieza del conjunto */
const CONJUNTO_ENTERO = ['mejoras-nv'];

export type Parte = { de: string; n: number; op: Atributo['op'] };
export type Total = { id: string; n: number; base: number; partes: Parte[]; tope: boolean };
export type Efecto = { k: string; n: string; t: string; de: string[] };
export type Resultado = { atr: Map<string, Total>; efectos: Efecto[]; prot: Record<Proteccion, number>; red: Reduccion[]; puestas: { conjunto: Conjunto; n: number }[]; faltan: { conjunto: Conjunto; junta: Junta; n: number }[]; avisos: string[] };

/** `nombra` pone nombre a las piezas; `bases` cambia el valor de partida de un atributo (el maná sube con los glifos y el libro) */
export function calcula(i: Indice, eq: Equipo, nombra: (z: Pieza, c: Conjunto) => string = (z) => z.id, bases: Record<string, number> = {}): Resultado {
  const partes = new Map<string, Parte[]>(), efectos = new Map<string, Efecto>(), cuantas = new Map<string, number>(), avisos = new Set<string>();
  const red: Reduccion[] = [];
  const prot: Resultado['prot'] = { todo: 0, fuego: 0, explosion: 0, proyectiles: 0, caida: 0 };
  const suma = (l: Atributo[] | undefined, de: string) => { for (const x of l ?? []) if (x.n) partes.set(x.a, [...(partes.get(x.a) ?? []), { de, n: x.n, op: x.op }]); };
  const efecto = (x: { k: string; n: string; t: string }, de: string) => {
    const clave = x.n + '|' + x.t, e = efectos.get(clave);
    if (!e) efectos.set(clave, { k: x.k, n: x.n, t: x.t, de: [de] }); else if (!e.de.includes(de)) e.de.push(de);
  };
  // De las mejoras que no se acumulan solo cuenta la de más nivel de todo el equipo
  const unicas = new Map<string, { m: Mejora; n: number; de: string }>();
  const mejora = (m: Mejora, n: number, de: string) => {
    suma(m.porNivel[Math.min(n, m.porNivel.length) - 1], de);
    for (const x of m.pas) if (n >= (x.desde ?? 1)) efecto(x, de);
    if (!m.pas.length && !m.porNivel.length) efecto({ k: 'mejora', n: m.nombre, t: m.t }, de);
  };
  for (const h of HUECOS) {
    const p = eq.piezas[h], z = piezaDe(i, p);
    if (!p || !z) continue;
    const c = i.conjunto.get(p.c)!, de = nombra(z, c);
    cuantas.set(c.id, (cuantas.get(c.id) ?? 0) + 1);
    suma([{ a: ARM, n: z.arm ?? 0, op: 'suma' }, { a: DUR, n: z.dur ?? 0, op: 'suma' }, { a: EMP, n: z.emp ?? 0, op: 'suma' }, ...z.atr], de);
    for (const x of z.pas) efecto(x, de);
    for (const a of c.avisos) avisos.add(a);
    for (const [id, n] of Object.entries(nivelesReales(i, h, p))) {
      const r = i.ench.get(id);
      if (!r || n <= 0) continue;
      const l = r.atrPorNivel;
      // Por encima de la tabla (gemas), se sigue con el mismo paso
      if (l?.length) suma(n <= l.length ? l[n - 1] : l[l.length - 1].map((x, j) => ({ ...x, n: x.n + (n - l.length) * (l.length > 1 ? x.n - (l[l.length - 2][j]?.n ?? 0) : x.n) })), 'Encantamientos');
      if (r.proteccion) prot[r.proteccion.tipo] += r.proteccion.porNivel * n;
    }
    const caben = huecosDe(i, z, p);
    for (const [tipo, l] of Object.entries(p.mejoras)) {
      const s = sitios(caben[tipo]);
      if (CONJUNTO_ENTERO.includes(tipo) && l.some(Boolean) && !HUECOS.every((x) => eq.piezas[x]?.c === p.c)) { avisos.add(`Las mejoras de ${de} solo actúan con las 4 piezas de ${c.nombre}.`); continue; }
      const e = espacio(i, z, p, tipo);
      if (e.usado > e.hay) avisos.add(`En ${de} no caben tantas mejoras: ${e.usado} de ${e.hay} ${e.que}.`);
      l.forEach((x, j) => {
        const m = x && i.mejora.get(x.id);
        if (!x || !m || j >= s.length) return;
        const n = s[j] || x.n || 1;
        if (n < (m.minimo ?? 1)) { avisos.add(`${m.nombre} pide un hueco de nivel ${m.minimo}: en ${de} no hace nada.`); return; }
        if (!m.unica) return mejora(m, n, m.nombre);
        const ya = unicas.get(m.id);
        if (ya) avisos.add(`${m.nombre} está repetido: solo cuenta el de más nivel.`);
        if (!ya || ya.n < n) unicas.set(m.id, { m, n, de: m.nombre });
      });
    }
    const vistas = new Set<string>();
    for (const g of p.gemas) {
      const f = g && i.gema.get(g.id);
      if (!g || !f) continue;
      if (f.unica && vistas.has(f.id)) { avisos.add(`${f.nombre} es única: solo cabe una por pieza.`); continue; }
      vistas.add(f.id);
      const x = f.por[h]?.[g.p];
      if (!x) { avisos.add(`${f.nombre} no sirve en ${de}.`); continue; }
      suma(x.atr, f.nombre);
      if (x.red) red.push(x.red);
      if (x.t) efecto({ k: 'gema', n: f.nombre, t: x.t }, de);
    }
    for (const id of p.afijos ?? []) {
      const f = i.afijo.get(id), x = f?.por[p.rareza ?? 'mythic'];
      if (!f || !x || !f.piezas.includes(h)) continue;
      suma(x.atr?.map((a) => ({ a: a.a, n: a.max, op: a.op })), f.nombre);
      if (x.red) red.push({ tipo: x.red.tipo, n: x.red.n ?? x.red.max ?? 0 });
      if (x.t) efecto({ k: 'gema', n: f.nombre, t: x.t }, de);
    }
  }
  for (const { m, n, de } of unicas.values()) mejora(m, n, de);
  const puestas: Resultado['puestas'] = [], faltan: Resultado['faltan'] = [];
  for (const [id, n] of cuantas) {
    const c = i.conjunto.get(id)!;
    puestas.push({ conjunto: c, n });
    // Un bonus que crece con las piezas (−10 %, −30 %…) viene repetido con la misma clave: solo vale el último alcanzado
    const vale = c.juntas.filter((j) => n >= j.piezas && !c.juntas.some((o) => o.k === j.k && o.piezas > j.piezas && o.piezas <= n));
    for (const j of vale) { const de = `${c.nombre}, ${j.piezas} piezas`; suma(j.atr, de); efecto(j, de); }
    for (const j of c.juntas) if (n < j.piezas) faltan.push({ conjunto: c, junta: j, n: j.piezas - n });
  }
  const atr = new Map<string, Total>();
  for (const id of new Set([ARM, DUR, EMP, ...Object.keys(bases), ...partes.keys()])) {
    const f = i.atributos[id], l = partes.get(id) ?? [], base = bases[id] ?? f?.base ?? 0;
    const de = (op: Parte['op']) => l.filter((x) => x.op === op);
    let n = base + de('suma').reduce((s, x) => s + x.n, 0);
    n *= 1 + de('base').reduce((s, x) => s + x.n, 0);
    for (const x of de('total')) n *= 1 + x.n;
    const max = f?.max ?? Infinity, min = f?.min ?? -Infinity, r = Math.max(min, Math.min(max, n));
    atr.set(id, { id, n: Math.round(r * 1e4) / 1e4, base, partes: l, tope: n > max + 1e-9 });
  }
  return { atr, efectos: [...efectos.values()], prot, red, puestas, faltan, avisos: [...avisos] };
}

// ---------- Cuánto te hace un golpe ----------
export type Golpe = { golpe: number; armadura: number; dureza: number; proteccion: number; reducciones?: number[]; pierce?: number; protPierce?: number; resistance?: number };
/** La fórmula de Apothic Attributes, que en ATM10 sustituye a la del juego. Un golpe que ignora la armadura se pasa con `armadura` a 0. */
export function recibe(g: Golpe): number {
  let d = g.golpe;
  for (const r of g.reducciones ?? []) d *= 1 - r;
  const A = Math.floor(g.armadura) - (g.pierce ?? 0) * (1 - Math.min(0.02 * g.dureza, 0.6));
  if (A <= 0) d += d * 0.015 * -A;
  else { const a = d < 20 ? 10 : 10 + (d - 20) / 2; d *= a / (a + A); }
  d *= Math.max(0, 25 - 5 * (g.resistance ?? 0)) / 25;
  const P = g.proteccion - (g.protPierce ?? 0);
  return Math.max(0, P > 0 ? d * (1 - Math.min(0.025 * P, 0.85)) : d);
}
export const DANOS = [
  { id: 'cuerpo', nombre: 'Golpe cuerpo a cuerpo', armadura: true, vivo: true, red: ['physical'], prot: null, k: '' },
  { id: 'flecha', nombre: 'Flecha', armadura: true, vivo: true, red: ['physical', 'projectile'], prot: 'proyectiles', k: 'proyectiles' },
  { id: 'explosion', nombre: 'Explosión de un mob', armadura: true, vivo: true, red: ['explosion'], prot: 'explosion', k: 'explosion' },
  { id: 'fuego', nombre: 'Arder', armadura: false, vivo: false, red: ['fire'], prot: 'fuego', k: 'fuego' },
  { id: 'magia', nombre: 'Magia (pociones)', armadura: false, vivo: false, red: ['magic'], prot: null, k: 'magia' },
  { id: 'caida', nombre: 'Caída', armadura: false, vivo: false, red: ['physical', 'fall'], prot: 'caida', k: 'caida' },
] as const;
/** Lo que recibes con un equipo puesto. Las pasivas solo cuentan si anulan ese daño o dicen en cuánto lo dejan. */
export function golpeCon(r: Resultado, tipo: string, golpe: number, mundo?: Mundo): { n: number; porque: string } {
  const t = DANOS.find((x) => x.id === tipo) ?? DANOS[0], pasivas = t.k ? r.efectos.filter((e) => e.k === t.k) : [];
  const inmune = pasivas.find((e) => /^(Inmune|Sin daño)/i.test(e.n));
  if (inmune) return { n: 0, porque: inmune.n };
  const todo = r.efectos.find((e) => e.k === 'invulnerable' && e.n === 'Inmune a todo') ?? (t.armadura ? r.efectos.find((e) => e.k === 'absorcion' && e.n === 'Daño a cero') : undefined);
  if (todo) return { n: 0, porque: todo.n };
  // Lo que absorben con energía: cada pieza su parte, y el bonus de conjunto repite el total
  const absorbe = r.efectos.filter((e) => e.k === 'absorcion').map((e) => ({ x: Number(e.n.match(/^Absorbe el (\d+(?:,\d+)?) %/)?.[1].replace(',', '.') ?? 0) / 100, e }));
  const parte = Math.min(1, Math.max(0, ...absorbe.map(({ x }) => x), absorbe.filter(({ e }) => !e.de[0].endsWith(' piezas')).reduce((s, { x, e }) => s + x * e.de.length, 0)));
  if (parte >= 1) return { n: 0, porque: 'Lo absorbe todo mientras tenga energía' };
  const queda = pasivas.map((e) => e.n.match(/ al (\d+(?:,\d+)?) %/)?.[1]).find(Boolean), reducciones = r.red.filter((x) => (t.red as readonly string[]).includes(x.tipo)).map((x) => x.n);
  if (parte) reducciones.push(parte);
  if (queda) reducciones.push(1 - Number(queda.replace(',', '.')) / 100);
  const n = recibe({
    golpe, reducciones, armadura: t.armadura ? r.atr.get(ARM)?.n ?? 0 : 0, dureza: r.atr.get(DUR)?.n ?? 0,
    proteccion: r.prot.todo + (t.prot ? r.prot[t.prot] : 0), pierce: t.vivo ? mundo?.penetracion : 0, protPierce: t.vivo ? mundo?.penetracionProteccion : 0,
  });
  return { n, porque: '' };
}
