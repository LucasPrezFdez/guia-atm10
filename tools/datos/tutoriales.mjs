// Tutoriales en Markdown → HTML limpio, con los objetos y los demás tutoriales enlazados.
import { readdirSync } from 'node:fs';
import { Marked } from 'marked';
import { TUTORIALES, leerTexto, slug, sinTildes } from './comun.mjs';

const ICONOS = {
  'progresion-y-atm-star': 'i/allthetweaks:atm_star', 'almacenamiento-digital': 'i/ae2:controller', 'logistica-cofres-y-redstone': 'i/sophisticatedstorage:diamond_chest',
  'tecnologia-mekanism-energia-y-reactores': 'i/mekanism:ultimate_control_circuit', 'tecnologia-industrial-y-espacio': 'i/immersiveengineering:hammer', create: 'i/create:large_cogwheel',
  'magia-ars-iron-y-mahou': 'i/ars_nouveau:source_gem', 'magia-rituales-y-reliquias': 'i/occultism:dictionary_of_spirits', 'dimensiones-y-jefes': 'i/minecraft:ender_eye',
  'granja-comida-y-mobs': 'i/minecraft:wheat', 'herramientas-armas-y-transporte': 'i/minecraft:diamond_pickaxe', 'decoracion-y-construccion': 'i/minecraft:bricks',
  'utilidades-rendimiento-y-librerias': 'i/minecraft:compass', especiales: 'i/minecraft:tnt',
};
const escapar = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plano = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const base = (ruta) => ruta.split('/').pop().replace(/\.md$/, '');

/** Uno de los tres niveles (el primero que se nombra) y, si el texto dice algo más, ese texto. */
function dificultad(texto) {
  const nivel = { f: 'Fácil', m: 'Media', d: 'Difícil' }[/f[aá]cil|media|dif[ií]cil/i.exec(texto)?.[0][0].toLowerCase()] || 'Media';
  return { nivel, matiz: texto && texto.replace(/\.$/, '') !== nivel ? texto : '' };
}

/** Lista de tutoriales con su categoría, en el orden de las carpetas. */
function leerArchivos() {
  const lista = [], carpeta = TUTORIALES + '/Mods';
  const categorias = readdirSync(carpeta, { withFileTypes: true }).filter((e) => e.isDirectory() && /^\d/.test(e.name)).map((e) => e.name).sort();
  categorias.forEach((c, orden) => {
    const nombre = c.replace(/^\d+\s*/, '');
    for (const f of readdirSync(`${carpeta}/${c}`).filter((f) => f.endsWith('.md')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }))) lista.push({ ruta: `${carpeta}/${c}/${f}`, categoria: slug(nombre), nombreCategoria: nombre, orden });
  });
  for (const f of readdirSync(TUTORIALES).filter((f) => /^\d+ - .*\.md$/.test(f) && !/notas técnicas/i.test(f.normalize('NFC'))).sort()) lista.push({ ruta: `${TUTORIALES}/${f}`, categoria: 'especiales', nombreCategoria: 'Especiales', orden: categorias.length });
  return lista;
}

/** `modsReales`: los que tienen fila en la tabla mod. `pesos`: cuántas recetas citan cada objeto. */
export function leerTutoriales(m, pesos, modsReales, hechos) {
  const { objetos, nombrar, unificar } = m;

  // ───────────────────────── Nombres de objetos ─────────────────────────
  const clave = (s) => sinTildes(String(s)).toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  const apretado = (s) => s.replace(/[\s'-]/g, '');  // «Slime Ball» = «Slimeball», «Withers Compass» = «Wither's Compass»
  const porNombre = new Map(), sinNivel = new Map(), porApretado = new Map(), porId = new Map();
  const anotar = (q, k, id) => { const l = q.get(k); if (l) l.push(id); else q.set(k, [id]); };
  for (const id of objetos) {
    const n = clave(nombrar(id));
    if (n.length < 3) continue;
    anotar(porNombre, n, id);
    anotar(porApretado, apretado(n), id);
    const corto = id.split(':')[1].replace(/_/g, ' ');
    if (corto !== n && !corto.includes('/')) anotar(porId, corto, id);
    const p = n.match(/^(.+?) \(.+\)$/);
    if (p) anotar(sinNivel, p[1], id);
  }
  /** Formas en que puede aparecer un nombre: tal cual, en singular y sin el paréntesis o la cantidad. */
  function variantes(texto) {
    const t = clave(texto).replace(/^(?:x\s*)?\d[\d.]*\s*x?\s+/, '').replace(/\s*x\s?\d[\d.]*$/, '').replace(/[:.,;]+$/, '');
    const r = [t];
    const singular = (s) => {
      if (/ies$/.test(s)) r.push(s.replace(/ies$/, 'y'));
      if (/(ch|sh|x|ss|s)es$/.test(s)) r.push(s.replace(/es$/, ''));
      if (/ves$/.test(s)) r.push(s.replace(/ves$/, 'f'));
      if (/[^s]s$/.test(s)) r.push(s.slice(0, -1));
    };
    singular(t);
    const sin = t.replace(/\s*\([^)]*\)$/, '');
    if (sin !== t && sin.length > 2) { r.push(sin); singular(sin); }
    const bloque = t.match(/^(.+) block$/);
    if (bloque) r.push('block of ' + bloque[1]);
    return [...new Set(r)];
  }
  const mejor = (l) => [...l].sort((a, b) => (pesos.get(b) || 0) - (pesos.get(a) || 0) || a.length - b.length)[0];
  /** Palabras corrientes que también son objetos del juego: casi nunca se refieren a él. */
  const CORRIENTES = /^(light|fire|air|item|items|block|blocks|water|lava|logic|upgrade|upgrades|ghost|meat|structure|jigsaw)$/;
  /** El acero de cualquier mod es el mismo: se enlaza el que se puede hacer en ATM10, no uno que ya no tiene receta. */
  const vigente = (id) => { const o = unificar.get(id); return id && o && !hechos.has(id) && hechos.has(o) ? o : id; };
  const buscarObjeto = (...x) => vigente(buscarNombre(...x));
  function buscarNombre(texto, propios, citado) {
    if (!/[A-Za-z]{3}/.test(texto) || texto.length > 60) return '';
    const formas = variantes(texto);
    if (CORRIENTES.test(formas[0])) return '';
    const palabra = !formas[0].includes(' ');
    for (const v of formas) {
      const l = porNombre.get(v)?.filter((id) => !id.includes(':fake_')); // los bloques falsos de Twilight Forest se llaman igual
      if (!l?.length) continue;
      const suyos = l.filter((id) => propios.has(id.split(':')[0]));
      if (suyos.length) return mejor(suyos);
      const juego = l.filter((id) => id.startsWith('minecraft:'));
      if (juego.length) return mejor(juego);
      // Una sola palabra de un mod del que el tutorial no habla puede ser otra cosa: «Steel», «Tablet», «Seat»…
      if (palabra && !l.some((id) => citado(id.split(':')[0]))) {
        const p = [...new Set(l.map((id) => unificar.get(id) || id))];
        if (p.length === 1 && /^(alltheores|allthemodium|allthetweaks|kubejs):/.test(p[0])) return p[0];
        continue;
      }
      if (l.length === 1) return l[0];
      const unicos = new Set(l.map((id) => unificar.get(id) || id));
      if (unicos.size === 1) return [...unicos][0];
      const pack = l.filter((id) => /^(alltheores|allthemodium|allthetweaks|kubejs):/.test(id));
      if (pack.length === 1) return pack[0];
      if (new Set(l.map((id) => id.split(':')[0])).size === 1) return mejor(l);
    }
    // «Solar Panel» cuando el objeto es «Solar Panel (Starter)»: solo dentro de su propio tutorial
    for (const v of formas) {
      const l = (sinNivel.get(v) || []).filter((id) => propios.has(id.split(':')[0]));
      if (l.length) return l.find((id) => /starter|basic|tier_?1|_1$/.test(id)) || mejor(l);
    }
    // Nombres casi iguales o escritos como el id («Ender Eye», «Lapis Block»): solo del propio mod o de minecraft
    for (const v of formas) for (const l of [porApretado.get(apretado(v)), porId.get(v)]) {
      const suyos = (l || []).filter((id) => propios.has(id.split(':')[0])), juego = (l || []).filter((id) => id.startsWith('minecraft:'));
      if (suyos.length) return mejor(suyos);
      if (juego.length === 1) return juego[0];
      if (l?.length === 1 && !palabra && l === porApretado.get(apretado(v))) return l[0];
    }
    return '';
  }

  // ───────────────────────── Archivos y cabeceras ─────────────────────────
  const archivos = leerArchivos();
  const porArchivo = new Map();
  for (const a of archivos) { a.id = slug(base(a.ruta)); porArchivo.set(clave(base(a.ruta)), a.id); }
  const tutorialDe = (ruta) => { let r = ruta; try { r = decodeURIComponent(ruta); } catch { /* sin codificar */ } return porArchivo.get(clave(base(r.replace(/[#?].*$/, '')))) || ''; };

  // Nombre visible de cada mod, para los tutoriales sueltos que no dicen sus ID
  const modPorNombre = new Map();
  for (const x of m.f.mods) if (x.nivel === 0) for (const y of x.mods.slice(0, 1)) if (modsReales.has(y.id)) modPorNombre.set(clave(y.nombre), y.id);

  const TECLA = /^(Ctrl|Control|Shift|Alt|AltGr|Esc|Escape|Tab|Enter|Intro|Espacio|Space|Supr|Inicio|Fin|F\d{1,2}|[A-Z]|[0-9])$/;
  const teclas = (texto) => {
    const partes = texto.split(/\s*\+\s*/);
    if (!partes.some((p) => TECLA.test(p)) || !partes.every((p) => TECLA.test(p) || /^(clic|click|rueda|ratón|arrastrar)(\s|$)/i.test(p))) return '';
    if (partes.length === 1 && /^[0-9]$/.test(texto)) return '';
    return partes.map((p) => (TECLA.test(p) ? `<kbd>${escapar(p)}</kbd>` : escapar(p))).join(' + ');
  };
  const tutoriales = [], puestos = new Map();

  for (const a of archivos) {
    const original = leerTexto(a.ruta).replace(/\r/g, '');
    const campo = (n) => (original.match(new RegExp(`^\\*\\*${n}:\\*\\*\\s*(.*)$`, 'm')) || [])[1]?.trim() || '';
    const titulo = (original.match(/^# (.+)$/m) || [])[1] || base(a.ruta);
    const nombre = titulo.replace(/^\d+\s*[·-]\s*/, '').replace(/[*`]/g, '').trim();
    const lista = [...new Set([...campo('ID').matchAll(/`([a-z0-9_]+)`/g)].map((x) => x[1]).filter((x) => modsReales.has(x)))];
    const cuerpo = original.replace(/^# .+$/m, '').replace(/^>\s*\*\*En una frase:\*\*.*(?:\n>.*)*$/m, '').replace(/^\*\*(ID|Versión|Dificultad|Buscar):\*\*.*$/gm, '').replace(/^\s*(---\s*)?/, '');
    if (a.categoria === 'especiales') { const todo = clave(original); for (const [n, id] of modPorNombre) if (n.length > 4 && todo.split(n).length > (/ .{4}/.test(n) ? 1 : 3) && lista.length < 8) lista.push(id); }
    const claveTexto = clave(original), nombraMod = new Map();
    const citado = (ns) => { let r = nombraMod.get(ns); if (r === undefined) { const n = clave(modsReales.get(ns)?.nombre || ns).replace(/[:(].*$/, '').trim(); nombraMod.set(ns, (r = claveTexto.includes(n) || claveTexto.includes(ns) || claveTexto.includes(ns.replace(/_/g, ' ')))); } return r; };
    const propios = new Set(lista), citas = new Map(), indice = [], ids = new Set();

    const enlaceObjeto = (id, html) => { citas.set(id, (citas.get(id) || 0) + 1); return `<a class="obj" data-obj="${escapar(id)}">${html}</a>`; };
    const enlaceTutorial = (id, html) => (id === a.id ? `<strong>${html}</strong>` : `<a class="tut" data-tut="${id}">${html}</a>`);
    let dentroDeEnlace = false;
    const marcado = new Marked({ gfm: true });
    marcado.use({
      renderer: {
        strong({ tokens }) {
          const html = this.parser.parseInline(tokens);
          if (dentroDeEnlace || /<(a|kbd)\b/.test(html)) return `<strong>${html}</strong>`;
          const limpio = plano(html), t = teclas(limpio);
          if (t) return t;
          const id = buscarObjeto(limpio, propios, citado);
          return id ? enlaceObjeto(id, html) : `<strong>${html}</strong>`;
        },
        codespan({ text }) {
          if (/\.md$/i.test(text)) { const t = tutorialDe(text); if (t) return enlaceTutorial(t, escapar(base(text))); }
          const t = teclas(text);
          if (t) return t;
          if (!dentroDeEnlace && /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(text) && objetos.has(text)) return enlaceObjeto(text, escapar(nombrar(text)));
          return `<code>${escapar(text)}</code>`;
        },
        link({ href, tokens }) {
          dentroDeEnlace = true;
          const html = this.parser.parseInline(tokens).replace(/<\/?strong>/g, '');
          dentroDeEnlace = false;
          if (/^https?:/.test(href)) return `<a href="${escapar(href)}" target="_blank" rel="noopener">${html}</a>`;
          const t = /\.md/i.test(href) ? tutorialDe(href) : '';
          return t ? enlaceTutorial(t, html) : html;
        },
        heading({ tokens, depth }) {
          const html = this.parser.parseInline(tokens), texto = plano(html);
          const raiz = slug(texto) || 'seccion';
          let id = raiz;
          for (let n = 2; ids.has(id); n++) id = `${raiz}-${n}`;
          ids.add(id);
          if (depth === 2) indice.push({ id, texto });
          return `<h${depth} id="${id}">${html}</h${depth}>\n`;
        },
        // Una imagen con el texto «lamina:<nombre>» es una maqueta que dibuja la propia app
        image: ({ text }) => { const m = /^lamina:([a-z-]+)$/.exec(text || ''); return m ? `<span class="lamina" data-lamina="${m[1]}"></span>` : escapar(text || ''); },
        html: ({ text }) => escapar(text),
      },
    });
    let html = marcado.parse(cuerpo).trim();
    const sinConfirmar = (html.match(/⚠️?/gu) || []).length;
    // Avisos «⚠️ Sin confirmar…»: se marcan hasta el final de la frase, sin cortar etiquetas
    html = html.replace(/⚠\uFE0F?\s*((?:<(strong|a|em|code|kbd)\b[^>]*>(?:(?!<\/\2>)[\s\S])*<\/\2>|\([^<>()]*\)|[^<.()]|\.(?=\S))*\.?)/gu, (_, frase) => `<span class="duda">${frase.trim() || 'Sin confirmar'}</span>${/\s$/.test(frase) ? ' ' : ''}`);
    html = html.replace(/<table>/g, '<div class="tabla"><table>').replace(/<\/table>/g, '</table></div>');

    const { nivel, matiz } = dificultad(campo('Dificultad').replace(/[*`]/g, '').trim());
    if (matiz) html = `<p><strong>Dificultad:</strong> ${escapar(matiz.replace(/\.$/, ''))}.</p>\n${html}`;

    const frase = (original.match(/^>\s*\*\*En una frase:\*\*\s*(.+(?:\n>.*)*)$/m) || [])[1] || cuerpo.trim().split('\n\n').find((p) => /^[\p{L}*¿¡«]/u.test(p.trim())) || '';
    const limpia = plano(frase.replace(/\n>?\s*/g, ' ').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')).replace(/^\p{L}/u, (c) => c.toUpperCase());
    const orden = puestos.get(a.categoria) || 0;
    puestos.set(a.categoria, orden + 1);
    tutoriales.push({
      id: a.id, categoria: a.categoria, nombreCategoria: a.nombreCategoria, ordenCategoria: a.orden, orden, nombre, frase: limpia,
      dificultad: nivel, version: campo('Versión').replace(/[*`]/g, ''),
      html, indice, mods: lista, citas, objetos: [...citas].sort((x, y) => y[1] - x[1]).slice(0, 24).map((x) => x[0]), sinConfirmar, buscar: campo('Buscar'), texto: plano(html),
    });
  }

  // ───────────────────────── Categorías y tutorial de cada mod ─────────────────────────
  const categorias = [...new Map(tutoriales.map((t) => [t.categoria, { id: t.categoria, orden: t.ordenCategoria, nombre: t.nombreCategoria, icono: ICONOS[t.categoria] || 'i/minecraft:book' }])).values()];
  const tutorialDeMod = new Map();
  for (const t of tutoriales) if (t.categoria !== 'especiales') for (const x of t.mods) if (!tutorialDeMod.has(x)) tutorialDeMod.set(x, t.id);
  // El índice general dice en qué archivo sale cada mod, y manda sobre lo anterior
  for (const [, id, ruta] of leerTexto(TUTORIALES + '/Mods/ÍNDICE.md').matchAll(/^\|[^|\n]*\|\s*`([a-z0-9_]+)`\s*\|\s*\[[^\]\n]*\]\(([^\n]+?\.md)\)\s*\|/gm)) { const t = tutorialDe(ruta); if (t) tutorialDeMod.set(id, t); }
  return { tutoriales, categorias, tutorialDeMod };
}
