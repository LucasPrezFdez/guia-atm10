// Revisa datos/atm10.db: totales, referencias rotas, huecos vacíos, enlaces y piezas de la ATM Star.
// Uso: node tools/datos/comprobar.mjs   (termina con código 1 si hay algún fallo grave)
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BASE, SALIDA, cifra } from './comun.mjs';
import { SIN_IDENTIFICAR } from './recetas.mjs';

const db = new DatabaseSync(BASE, { readOnly: true });
const todas = (s, ...p) => db.prepare(s).all(...p);
const una = (s, ...p) => Object.values(db.prepare(s).get(...p) || { x: undefined })[0];
let graves = 0, leves = 0;
const ver = (nombre, malos, grave = true) => {
  if (malos.length) grave ? graves++ : leves++;
  console.log(`${malos.length ? (grave ? '✗' : '·') : '✓'} ${nombre}: ${cifra(malos.length)}${malos.length ? '  → ' + malos.slice(0, 5).join(' | ') : ''}`);
};

// ───────────────────────── Totales ─────────────────────────
console.log(`Base: ${cifra(Math.round(statSync(BASE).size / 1e6))} MB, pack ${una("SELECT valor FROM meta WHERE clave = 'version_pack'")}, hecha el ${una("SELECT valor FROM meta WHERE clave = 'fecha'")}`);
for (const t of ['categoria', 'tutorial', 'mod', 'objeto', 'receta', 'receta_objeto', 'objeto_grupo', 'grupo_receta', 'capitulo', 'mision']) console.log(`  ${t.padEnd(14)} ${cifra(una(`SELECT COUNT(*) FROM ${t}`)).padStart(9)}`);
console.log('  ' + todas("SELECT CASE estado WHEN '' THEN 'sin tocar' ELSE estado END e, COUNT(*) n FROM receta GROUP BY 1").map((x) => `${x.e}: ${cifra(x.n)}`).join(' · '));
ver('tablas de búsqueda con distinto número de filas', [['tutorial_fts', 'tutorial'], ['objeto_fts', 'objeto'], ['mision_fts', 'mision']].filter(([a, b]) => una(`SELECT COUNT(*) FROM ${a}`) !== una(`SELECT COUNT(*) FROM ${b}`)).map((x) => x[0]));

// ───────────────────────── Objetos ─────────────────────────
const nombres = new Map(todas('SELECT id, nombre FROM objeto').map((o) => [o.id, o.nombre]));
const mods = new Set(todas('SELECT id FROM mod').map((m) => m.id));
ver('objetos sin nombre o con una clave por nombre', [...nombres].filter(([, n]) => !n || /^(item|block)\.|[{}§]|%s/.test(n)).map((x) => x.join(' = ')));
ver('objetos de un mod que no está en la lista (minecraft aparte)', todas("SELECT mod, COUNT(*) n FROM objeto WHERE mod <> 'minecraft' AND mod NOT IN (SELECT id FROM mod) GROUP BY 1").map((x) => `${x.mod} ${x.n}`), false);

// ───────────────────────── Recetas ─────────────────────────
const recetas = todas('SELECT * FROM receta').map((r) => ({ ...r, entradas: JSON.parse(r.entradas), salidas: JSON.parse(r.salidas), notas: JSON.parse(r.notas) }));
const vacio = (h) => h && !h.o?.length && !h.f;
ver('recetas con un hueco sin objeto', recetas.filter((r) => [...r.entradas, ...r.salidas].some(vacio)).map((r) => r.id));
ver('huecos con objetos que no existen', [...new Set(recetas.flatMap((r) => [...r.entradas, ...r.salidas].flatMap((h) => (h?.o || []).filter((o) => !nombres.has(o)))))]);
ver('huecos con más de 12 objetos', recetas.filter((r) => [...r.entradas, ...r.salidas].some((h) => h?.o?.length > 12)).map((r) => r.id));
ver('huecos recortados sin su total (o al revés)', recetas.filter((r) => [...r.entradas, ...r.salidas].some((h) => h?.m !== undefined && !(h.m > 12 && h.o.length === 12))).map((r) => r.id));
ver('ingredientes sin identificar', recetas.filter((r) => r.notas.some((n) => n.startsWith(SIN_IDENTIFICAR))).map((r) => `${r.id} (${r.notas.find((n) => n.startsWith(SIN_IDENTIFICAR)).slice(SIN_IDENTIFICAR.length)})`));
ver('cantidades o probabilidades raras', recetas.filter((r) => [...r.entradas, ...r.salidas].some((h) => h && (!(h.n > 0) || (h.p !== undefined && !(h.p > 0 && h.p <= 1))))).map((r) => r.id));
ver('rejillas que no cuadran', recetas.filter((r) => r.ancho && r.entradas.length !== r.ancho * r.alto).map((r) => r.id));
ver('máquinas que no existen', [...new Set(recetas.filter((r) => r.maquina && !nombres.has(r.maquina)).map((r) => `${r.tipo} → ${r.maquina}`))]);
ver('tipos de receta sin máquina', [...new Set(recetas.filter((r) => !r.maquina).map((r) => r.tipo))], false);
ver('recetas sin título', recetas.filter((r) => !r.titulo).map((r) => r.id));
ver('textos raros en las notas', recetas.filter((r) => r.notas.some((n) => /undefined|NaN|\[object|null/.test(n))).map((r) => r.id));
const sinEntrada = recetas.filter((r) => !r.entradas.some(Boolean)), sinSalida = recetas.filter((r) => !r.salidas.some(Boolean));
ver('recetas sin entradas (solo salida y notas)', sinEntrada.map((r) => r.id), false);
ver('recetas sin salida (solo entradas y notas)', sinSalida.map((r) => r.id), false);
const completas = recetas.length - new Set([...sinEntrada, ...sinSalida]).size;
console.log(`  Con entradas y salidas: ${cifra(completas)} de ${cifra(recetas.length)} (${cifra(Math.round(completas / recetas.length * 1000) / 10)} %)`);
ver('índice: recetas inexistentes', todas('SELECT DISTINCT receta FROM receta_objeto WHERE receta NOT IN (SELECT id FROM receta) LIMIT 5').map((x) => x.receta));
ver('índice: objetos inexistentes', todas('SELECT DISTINCT objeto FROM receta_objeto WHERE objeto NOT IN (SELECT id FROM objeto) LIMIT 5').map((x) => x.objeto));
ver('grupos: recetas u objetos inexistentes', [...todas('SELECT DISTINCT receta x FROM grupo_receta WHERE receta NOT IN (SELECT id FROM receta) LIMIT 5'), ...todas('SELECT DISTINCT objeto x FROM objeto_grupo WHERE objeto NOT IN (SELECT id FROM objeto) LIMIT 5')].map((f) => f.x));
const cultivados = new Set(recetas.filter((r) => /^botanypotsmystical:/.test(r.tipo)).flatMap((r) => r.entradas.flatMap((h) => h?.o || [])));
ver('cultivos de Mystical Agriculture sin Botany Pot', recetas.filter((r) => r.tipo === 'mysticalagriculture:cultivo').map((r) => r.id));
ver('cultivos de Mystical Agriculture sin Garden Cloche', (() => { const c = new Set(recetas.filter((r) => /cloche/.test(r.tipo)).flatMap((r) => r.entradas.flatMap((h) => h?.o || []))); return [...cultivados].filter((x) => !c.has(x)); })());

// ───────────────────────── Tutoriales ─────────────────────────
const tutoriales = todas('SELECT * FROM tutorial');
const ids = new Set(tutoriales.map((t) => t.id)), categorias = new Set(todas('SELECT id FROM categoria').map((c) => c.id));
const citas = (html, campo) => [...html.matchAll(new RegExp(`data-${campo}="([^"]+)"`, 'g'))].map((x) => x[1]);
ver('enlaces data-obj rotos', tutoriales.flatMap((t) => citas(t.html, 'obj').filter((o) => !nombres.has(o)).map((o) => `${t.id}: ${o}`)));
ver('enlaces data-tut rotos', tutoriales.flatMap((t) => citas(t.html, 'tut').filter((o) => !ids.has(o)).map((o) => `${t.id}: ${o}`)));
ver('tutoriales de una categoría que no existe', tutoriales.filter((t) => !categorias.has(t.categoria)).map((t) => t.id));
ver('tutoriales sin frase o que no empieza en mayúscula', tutoriales.filter((t) => !t.frase || /^\p{Ll}/u.test(t.frase)).map((t) => t.id));
ver('tutoriales con una dificultad que no es Fácil, Media o Difícil', tutoriales.filter((t) => !['Fácil', 'Media', 'Difícil'].includes(t.dificultad)).map((t) => `${t.id}: ${t.dificultad}`));
ver('índices que apuntan a un título que no está', tutoriales.flatMap((t) => JSON.parse(t.indice).filter((i) => !t.html.includes(`<h2 id="${i.id}"`)).map((i) => `${t.id}#${i.id}`)));
ver('tutoriales con mods que no existen', tutoriales.flatMap((t) => JSON.parse(t.mods).filter((x) => !mods.has(x)).map((x) => `${t.id}: ${x}`)));
ver('tutoriales con objetos que no existen', tutoriales.flatMap((t) => JSON.parse(t.objetos).filter((x) => !nombres.has(x)).map((x) => `${t.id}: ${x}`)));
ver('Markdown sin convertir', tutoriales.filter((t) => /\*\*|\]\(|^#+ |⚠|\|---/m.test(t.html.replace(/<code>[\s\S]*?<\/code>/g, ''))).map((t) => t.id + ': ' + t.html.replace(/<code>[\s\S]*?<\/code>/g, '').match(/.{0,25}(\*\*|\]\(|⚠|\|---).{0,25}/)?.[0]));
ver('mods con un tutorial que no existe', todas("SELECT id, tutorial FROM mod WHERE tutorial IS NOT NULL").filter((m) => !ids.has(m.tutorial)).map((m) => m.id));
ver('mods sin tutorial', todas('SELECT id FROM mod WHERE tutorial IS NULL').map((m) => m.id), false);
console.log(`  Enlaces a objetos: ${cifra(tutoriales.reduce((n, t) => n + citas(t.html, 'obj').length, 0))} · a tutoriales: ${cifra(tutoriales.reduce((n, t) => n + citas(t.html, 'tut').length, 0))} · negritas sin enlazar: ${cifra(tutoriales.reduce((n, t) => n + (t.html.match(/<strong>/g) || []).length, 0))}`);

// ───────────────────────── Misiones ─────────────────────────
const misiones = todas('SELECT * FROM mision').map((q) => ({ ...q, deps: JSON.parse(q.deps), tareas: JSON.parse(q.tareas), premios: JSON.parse(q.premios) }));
const quests = new Set(misiones.map((q) => q.id));
const capitulos = todas('SELECT * FROM capitulo');
ver('misiones con dependencias que no existen', misiones.filter((q) => q.deps.some((d) => !quests.has(d))).map((q) => q.id));
ver('misiones con un id mal formado', misiones.filter((q) => !/^[0-9A-F]{16}$/.test(q.id)).map((q) => q.id));
ver('misiones sin título', misiones.filter((q) => !q.titulo).map((q) => q.id));
ver('textos de misiones con códigos sin limpiar', misiones.filter((q) => /[&§][0-9a-fk-or](?![a-z]* ?=)|\{[a-z@]|\\n|\{"/.test(q.titulo + '\n' + q.subtitulo + '\n' + q.texto)).map((q) => q.id + ' ' + q.titulo), false);
ver('tareas o premios con objetos que no existen', misiones.flatMap((q) => [...q.tareas, ...q.premios].filter((t) => t.o && !nombres.has(t.o)).map((t) => t.o)));
ver('tareas o premios sin texto', misiones.flatMap((q) => [...q.tareas, ...q.premios].filter((t) => !t.texto).map(() => q.id)));
ver('misiones sin decir si son invisibles', misiones.filter((q) => q.invisible !== 0 && q.invisible !== 1).map((q) => q.id));
ver('totales de capítulo que no cuadran', capitulos.filter((c) => c.total !== misiones.filter((q) => q.capitulo === c.id).length).map((c) => c.titulo));
ver('misiones: total distinto de 4.826', misiones.length === 4826 ? [] : [misiones.length]);

// ───────────────────────── Iconos ─────────────────────────
const rutaIconos = join(SALIDA, 'iconos.db');
if (existsSync(rutaIconos)) {
  const claves = new Set(new DatabaseSync(rutaIconos, { readOnly: true }).prepare('SELECT clave FROM icono').all().map((x) => x.clave));
  const faltan = (l) => [...new Set(l)].filter((k) => !claves.has(k));
  ver('iconos de categorías que faltan', faltan(todas('SELECT icono FROM categoria').map((c) => c.icono)), false);
  ver('iconos de misiones y capítulos que faltan', faltan([...misiones, ...capitulos].map((q) => q.icono)), false);
  ver('imágenes de misiones que faltan', faltan(capitulos.flatMap((c) => JSON.parse(c.imagenes).map((i) => 'q/' + i.i))), false);
  ver('tutoriales sin imagen', faltan(tutoriales.map((t) => 't/' + t.id)), false);
  ver('mods sin imagen', faltan([...mods].map((m) => 'm/' + m)), false);
  ver('objetos sin icono', faltan([...nombres.keys()].map((o) => 'i/' + o)), false);
  ver('fluidos sin icono', faltan(recetas.flatMap((r) => [...r.entradas, ...r.salidas].filter((h) => h?.f).map((h) => 'f/' + h.f))), false);
}

// ───────────────────────── ATM Star ─────────────────────────
const ESTRELLA = {
  'allthemodium:unobtainium_allthemodium_alloy_block': 28, 'allthecompressed:nether_star_block_3x': 15, 'allthemodium:unobtainium_vibranium_alloy_block': 2, 'allthetweaks:oblivion_shard': 1,
  'mysticalagradditions:creative_essence': 1, 'allthetweaks:nexium_emitter': 1, 'allthetweaks:withers_compass': 1, 'allthetweaks:improbable_probability_device': 1, 'allthetweaks:dragon_soul': 1,
  'allthetweaks:philosophers_fuel': 1, 'allthetweaks:pulsating_black_hole': 1, 'allthetweaks:dimensional_seed': 1, 'allthetweaks:patrick_star': 1,
};
const hechas = (o) => todas('SELECT r.* FROM receta r JOIN receta_objeto x ON x.receta = r.id WHERE x.objeto = ? AND x.rol = 0', o).map((r) => ({ ...r, entradas: JSON.parse(r.entradas), salidas: JSON.parse(r.salidas) }));
const sumar = (r) => { const s = {}; for (const h of r.entradas) if (h) { const k = h.o[0] || h.f; s[k] = (s[k] || 0) + h.n; } return s; };
const estrella = hechas('allthetweaks:atm_star').map((r) => [r, sumar(r)]).find(([, s]) => s['allthetweaks:patrick_star']);
ver('ATM Star: no se encuentra su receta', estrella ? [] : ['allthetweaks:atm_star']);
if (estrella) {
  ver('ATM Star: cantidades distintas de las esperadas', Object.entries(ESTRELLA).filter(([o, n]) => estrella[1][o] !== n).map(([o, n]) => `${o}: ${estrella[1][o]} en vez de ${n}`));
  ver('ATM Star: piezas de más', Object.keys(estrella[1]).filter((o) => !ESTRELLA[o]));
  ver('ATM Star: piezas sin receta', Object.keys(ESTRELLA).filter((o) => !hechas(o).some((r) => r.entradas.some(Boolean))));
}
if (process.argv.includes('--estrella')) for (const o of ['allthetweaks:atm_star', ...Object.keys(ESTRELLA)]) for (const r of hechas(o)) console.log(`  ${nombres.get(o)} · ${r.titulo} · ${r.id}\n      ${Object.entries(sumar(r)).map(([k, n]) => `${n} ${nombres.get(k) || k}`).join(', ')}`);

console.log(graves ? `\n${graves} fallos graves y ${leves} avisos` : `\nTodo correcto (${leves} avisos sin importancia)`);
process.exitCode = graves ? 1 : 0;
