// Misiones de FTB Quests: capítulos, posiciones, tareas, premios y textos en español.
import { readFileSync, existsSync } from 'node:fs';
import { INSTANCIA, recorrer, humanizar, sinColores, cifra } from './comun.mjs';
import { leerSnbt } from './snbt.mjs';

const RAIZ = INSTANCIA + '/config/ftbquests/quests';
const leer = (ruta) => leerSnbt(readFileSync(ruta, 'utf8'));
const esAviso = (q) => (q.tags || []).includes('arr');
const sinNs = (s) => String(s || '').replace(/^#?[a-z0-9_.-]+:/, '');

/** Todos los textos de un idioma: el archivo suelto y la carpeta. La carpeta manda. */
function textosDe(idioma, avisos) {
  const t = {};
  const archivos = [RAIZ + `/lang/${idioma}.snbt`, ...recorrer(RAIZ + '/lang/' + idioma)].filter((f) => existsSync(f) && /snbt/.test(f));
  for (const f of archivos) try { Object.assign(t, leer(f)); } catch (e) { avisos.push(f.split('/').slice(-2).join('/') + ': ' + e.message); }
  return t;
}

export function leerMisiones(m, traductor) {
  const { objetos, nombrar, nombrarFluido, miembros, avisos } = m, lang = m.f.lang;
  const es = textosDe('es_es', avisos), en = textosDe('en_us', avisos);

  // ───────────────────────── Textos ─────────────────────────
  /** Texto con formato JSON del juego: {"text":…,"extra":[…]}, listas y claves de traducción. */
  const deJson = (v) => {
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(deJson).join('');
    if (!v || typeof v !== 'object') return '';
    return (v.text ?? (v.translate ? lang[v.translate] || v.fallback || '' : '')) + (v.extra ? deJson(v.extra) : '');
  };
  function limpiar(s) {
    s = String(s ?? '');
    if (/^\s*[[{]"?/.test(s) && /"(text|translate)"/.test(s)) { try { s = deJson(JSON.parse(s)); } catch { /* era texto normal */ } }
    s = s.replace(/\\n/g, '\n').replace(/\{image:[^}]*\}/g, '').replace(/\{@pagebreak\}/g, '\n').replace(/\{([a-z0-9_]+(?:\.[a-z0-9_]+)+)\}/gi, (_, k) => lang[k] || '');
    return sinColores(s).replace(/\{(s|optional)[})]/g, (_, x) => `(${x})`).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  }
  const texto = (clave) => {
    for (const t of [es, en]) {
      const v = t[clave];
      const r = limpiar(Array.isArray(v) ? v.map((l) => limpiar(l)).join('\n') : v);
      if (r) return r;
    }
    return '';
  };
  const entidad = (id) => traductor.nombreEntidad(id);

  // ───────────────────────── Objetos ─────────────────────────
  /** «or(item(a:b)item_tag(c:d))» → primer objeto que exista. */
  function deFiltro(filtro) {
    for (const [, tipo, id] of String(filtro).matchAll(/(item|item_tag|tag|mod|components?)\(([^()]*)\)/g)) {
      if (tipo === 'item' && objetos.has(id)) return id;
      if (tipo.endsWith('tag')) { const x = miembros('item', id.replace(/^#/, '')).find((i) => objetos.has(i)); if (x) return x; }
      if (tipo === 'mod') { for (const x of objetos) if (x.startsWith(id + ':')) return x; }
    }
    return '';
  }
  function objetoDe(item) {
    if (!item) return '';
    if (typeof item === 'string') return objetos.has(item) ? item : '';
    const c = item.components || {}, filtro = c['ftbfiltersystem:filter'];
    if (filtro) return deFiltro(filtro);
    return objetos.has(item.id) ? item.id : '';
  }
  function claveIcono(item) {
    if (!item) return '';
    const propio = typeof item === 'object' && (item.components?.['ftbquests:icon'] || item.components?.['ftbquests:icon_name'] || item.tag?.Icon);
    if (propio) {
      const s = String(propio), o = s.match(/^item:([a-z0-9_.-]+:[^ \[]+)/);
      if (o) return 'i/' + o[1];
      return /\.png$/.test(s) ? 'q/' + s : objetos.has(s) ? 'i/' + s : '';
    }
    const id = objetoDe(item);
    return id ? 'i/' + id : '';
  }
  const nombreCon = (item, id) => {
    const extra = item?.components ? traductor.describir(item.components, id) : [];
    const propio = item?.components?.['minecraft:custom_name'] || item?.components?.['minecraft:item_name'];
    return (propio && limpiar(typeof propio === 'string' ? propio.replace(/^"|"$/g, '') : deJson(propio))) || nombrar(id) + (extra.length ? ` (${extra.join(', ')})` : '');
  };

  // ───────────────────────── Premios al azar ─────────────────────────
  const tablas = new Map();
  for (const f of recorrer(RAIZ + '/reward_tables')) try { const j = leer(f); tablas.set(String(j.id).toUpperCase(), j); } catch (e) { avisos.push(e.message); }
  const idDeTabla = (v) => (typeof v === 'string' && /^[0-9A-Fa-f]{16}$/.test(v) ? v.toUpperCase() : BigInt.asUintN(64, BigInt(String(v).replace(/L$/, ''))).toString(16).toUpperCase().padStart(16, '0'));

  function tarea(t) {
    const r = { id: t.id, tipo: t.type }, propio = texto(`task.${t.id}.title`);
    const numero = Number(t.value ?? t.count ?? 1);
    switch (t.type) {
      case 'item': {
        const o = objetoDe(t.item), n = Number(t.count ?? (typeof t.item === 'object' ? t.item?.count : 1) ?? 1);
        if (o) r.o = o;
        r.n = n;
        r.texto = propio || (o ? nombreCon(t.item, o) : humanizar(sinNs(t.item?.id || t.item)));
        if (/smart_filter/.test(t.item?.id || '') && !propio) r.texto += ' o parecido';
        break;
      }
      case 'checkmark': r.texto = propio || 'Marcar como leída'; break;
      case 'kill': { r.n = numero; const e = t.entity || t.entity_type_tag || ''; const h = traductor.huevo(e); if (h) r.o = h; r.texto = propio || `Mata ${numero > 1 ? cifra(numero) + ' ' : ''}${t.entity ? entidad(e) : humanizar(sinNs(e))}`; break; }
      case 'structure': r.texto = propio || 'Encuentra: ' + humanizar(sinNs(t.structure)); break;
      case 'biome': r.texto = propio || 'Visita el bioma ' + (lang['biome.' + String(t.biome).replace(/^#/, '').replace(':', '.').replace(/\//g, '.')] || humanizar(sinNs(t.biome))); break;
      case 'dimension': r.texto = propio || 'Viaja a ' + (lang['dimension.' + String(t.dimension).replace(':', '.')] || humanizar(sinNs(t.dimension))); break;
      case 'advancement': { const a = 'advancements.' + sinNs(t.advancement).replace(/\//g, '.') + '.title'; r.texto = propio || 'Consigue el logro: ' + (lang[a] || lang[String(t.advancement).replace(':', '.').replace(/\//g, '.') + '.title'] || humanizar(sinNs(t.advancement))); break; }
      case 'observation': r.texto = propio || 'Mira de cerca: ' + humanizar(sinNs(String(t.to_observe || '').replace(/^#/, ''))); break;
      case 'location': r.texto = propio || 'Llega al lugar indicado'; break;
      case 'xp': r.n = numero; r.texto = propio || `Entrega ${cifra(numero)} ${t.points ? 'puntos de experiencia' : 'niveles'}`; break;
      case 'forge_energy': r.n = numero; r.texto = propio || `Entrega ${cifra(numero)} FE`; break;
      case 'fluid': r.n = Number(t.amount || 1000); r.texto = propio || `${cifra(r.n)} mB de ${nombrarFluido(String(t.fluid?.id || t.fluid))}`; break;
      default: r.texto = propio || humanizar(t.type);
    }
    return r;
  }
  function premio(p) {
    const r = { id: p.id, tipo: p.type }, propio = texto(`reward.${p.id}.title`);
    switch (p.type) {
      case 'item': { const o = objetoDe(p.item), n = Number(p.count ?? (typeof p.item === 'object' ? p.item?.count : 1) ?? 1) || 1; if (o) r.o = o; r.n = n; r.texto = propio || (o ? nombreCon(p.item, o) : humanizar(sinNs(p.item?.id || p.item))); break; }
      case 'xp': r.n = Number(p.xp || 0); r.texto = propio || cifra(r.n) + ' puntos de experiencia'; break;
      case 'xp_levels': r.n = Number(p.xp_levels || 0); r.texto = propio || cifra(r.n) + (r.n === 1 ? ' nivel' : ' niveles'); break;
      case 'random': case 'loot': case 'choice': {
        const id = p.table_id !== undefined ? idDeTabla(p.table_id) : '', tabla = tablas.get(id) || p.table_data;
        const nombre = texto(`reward_table.${id}.title`);
        r.texto = propio || { random: 'Premio al azar', loot: 'Caja de botín', choice: 'Elige un premio' }[p.type] + (nombre ? ': ' + nombre : '');
        const icono = claveIcono(tabla?.icon) || claveIcono(tabla?.rewards?.[0]?.item);
        if (icono.startsWith('i/')) r.o = icono.slice(2);
        break;
      }
      case 'command': if (!propio) return null; r.texto = propio; break;
      case 'toast': return null;
      case 'advancement': r.texto = propio || 'Un logro: ' + humanizar(sinNs(p.advancement)); break;
      default: r.texto = propio || humanizar(p.type);
    }
    return r;
  }

  // ───────────────────────── Capítulos ─────────────────────────
  const datos = leer(RAIZ + '/data.snbt');
  const grupos = (leer(RAIZ + '/chapter_groups.snbt').chapter_groups || []).map((g) => g.id);
  const archivos = recorrer(RAIZ + '/chapters').map((f) => { try { return leer(f); } catch (e) { avisos.push(f.split('/').pop() + ': ' + e.message); return null; } }).filter(Boolean);
  // Como en el juego: primero los capítulos sin grupo y luego cada grupo en su orden
  const puesto = (c) => (c.group ? grupos.indexOf(c.group) + 1 : 0) * 1000 + (c.order_index || 0);
  archivos.sort((a, b) => puesto(a) - puesto(b));
  // Las que llevan la etiqueta «arr» solo son avisos de derechos y el juego no las enseña
  const ocultas = new Set(archivos.flatMap((c) => (c.quests || []).filter(esAviso).map((q) => q.id)));
  const visibles = new Set(archivos.flatMap((c) => (c.quests || []).map((q) => q.id)).filter((i) => !ocultas.has(i)));
  const depsDe = new Map(archivos.flatMap((c) => (c.quests || []).map((q) => [q.id, q.dependencies || []])));
  /** Una dependencia que no se guarda se cambia por las suyas, para no cortar el camino. */
  const resolver = (ids, visto = new Set()) => ids.flatMap((i) => (visto.has(i) ? [] : (visto.add(i), visibles.has(i) ? [i] : ocultas.has(i) ? resolver(depsDe.get(i), visto) : [])));
  const deTarea = new Map(archivos.flatMap((c) => (c.quests || []).flatMap((q) => (q.tasks || []).map((t) => [t.id, q.id]))));

  const capitulos = [], misiones = [];
  archivos.forEach((c, orden) => {
    const quests = (c.quests || []).filter((q) => !esAviso(q));
    if (!quests.length) return;
    const imagenes = (c.images || []).filter((i) => i.image).map((i) => {
      const s = String(i.image), o = s.match(/^item:(.+)$/);
      return { i: o ? 'i/' + o[1] : s.includes('.png') ? s : objetos.has(s) ? 'i/' + s : s, x: i.x ?? 0, y: i.y ?? 0, w: i.width ?? 1, h: i.height ?? 1, ...(i.rotation ? { r: i.rotation } : {}) };
    }).filter((i) => /^(i\/|[a-z0-9_.-]+:.+\.png$)/.test(i.i));
    const filas = quests.map((q) => {
      const tareas = (q.tasks || []).map(tarea), premios = (q.rewards || []).map(premio).filter(Boolean);
      const primera = q.tasks?.[0], forma = q.shape || c.default_quest_shape || datos.default_quest_shape || 'circle';
      const titulo = texto(`quest.${q.id}.title`) || tareas[0]?.texto || 'Misión';
      const icono = claveIcono(q.icon) || claveIcono(primera?.icon) || (primera?.type === 'item' ? claveIcono(primera.item) : '') || (tareas.find((t) => t.o) ? 'i/' + tareas.find((t) => t.o).o : '')
        || { checkmark: 'i/minecraft:writable_book', kill: 'i/minecraft:iron_sword', structure: 'i/minecraft:filled_map', biome: 'i/minecraft:filled_map', dimension: 'i/minecraft:ender_eye', xp: 'i/minecraft:experience_bottle', advancement: 'i/minecraft:golden_apple' }[primera?.type] || claveIcono(c.icon) || 'i/ftbquests:book';
      const modo = q.min_required_dependencies > 0 && (q.dependencies?.length || 0) > q.min_required_dependencies ? 'one_completed' : q.dependency_requirement || 'all_completed';
      return {
        id: q.id, capitulo: c.id, x: q.x ?? 0, y: q.y ?? 0, tam: q.size || c.default_quest_size || 1, forma: forma === 'none' ? 'none' : forma, titulo, subtitulo: texto(`quest.${q.id}.quest_subtitle`), texto: texto(`quest.${q.id}.quest_desc`),
        icono, deps: [...new Set(resolver((q.dependencies || []).map((d) => deTarea.get(d) || d)))].filter((d) => d !== q.id), tareas, premios, opcional: q.optional ? 1 : 0, modo_deps: modo, invisible: q.invisible ? 1 : 0,
      };
    });
    misiones.push(...filas);
    capitulos.push({ id: c.id, grupo: c.group ? texto(`chapter_group.${c.group}.title`) : '', orden, titulo: texto(`chapter.${c.id}.title`) || humanizar(c.filename || ''), icono: claveIcono(c.icon) || filas[0].icono, total: filas.length, imagenes });
  });
  return { capitulos, misiones, ocultas: ocultas.size };
}
