// Resuelve los modelos de Minecraft (herencia, cargadores de NeoForge y de los mods) y los
// convierte en algo que se pueda dibujar: capas planas o una lista de caras.
import { partir } from './recursos.mjs';
import { leerPng } from './png.mjs';
import { leerObj } from './obj.mjs';

const RAD = Math.PI / 180;
const norma = (id) => { const [n, r] = partir(String(id)); return `${n}:${r}`; };

export class Modelos {
  constructor(recursos) {
    this.R = recursos;
    this.texturas = new Map();
    this.obj = new Map();
  }

  /** Textura por id (`ns:block/x`), primer fotograma si es animada. */
  textura(id) {
    if (!id) return null;
    id = norma(id);
    let t = this.texturas.get(id);
    if (t !== undefined) return t;
    const [ns, ruta] = partir(id);
    t = this.archivoTextura(`assets/${ns}/textures/${ruta}${ruta.endsWith('.png') ? '' : '.png'}`);
    if (t) t.id = id;
    this.texturas.set(id, t);
    return t;
  }
  archivoTextura(archivo) {
    const t = leerPng(this.R.leer(archivo));
    if (!t) return null;
    const meta = this.R.leerJson(`${archivo}.mcmeta`)?.animation;
    if (meta) {
      const lado = Math.min(t.w, t.h), w = meta.width ?? (meta.height ? t.w : lado), h = meta.height ?? (meta.width ? t.h : lado);
      let f = meta.frames?.[0] ?? 0;
      if (typeof f === 'object') f = f.index ?? 0;
      const porFila = Math.max(1, Math.floor(t.w / w));
      return recortar(t, (f % porFila) * w, Math.floor(f / porFila) * h, w, h) ?? recortar(t, 0, 0, w, h);
    }
    return t;
  }

  json(id) {
    const [ns, ruta] = partir(norma(id));
    return this.R.leerJson(`assets/${ns}/models/${ruta}.json`);
  }

  /** Pliega la cadena de `parent` en un solo modelo. `base` son texturas heredadas de fuera. */
  plegar(modelo, base = {}, nivel = 0) {
    const cadena = [];
    const vistos = new Set();
    let m = typeof modelo === 'string' ? this.json(modelo) : modelo;
    let raiz = null;
    while (m && cadena.length < 24) {
      cadena.push(m);
      if (!m.parent) break;
      const p = norma(m.parent);
      if (p.startsWith('minecraft:builtin/') || vistos.has(p)) { raiz = p.slice(18); break; }
      vistos.add(p);
      const sig = this.json(p);
      if (!sig) { raiz = 'perdido'; break; }
      m = sig;
    }
    if (!cadena.length) return null;
    const r = { texturas: { ...base }, elementos: null, display: {}, luz: null, cargador: null, crudo: null, raiz, tipoDibujo: null, padres: [...vistos], nivel };
    for (const c of cadena.toReversed()) {
      for (const k in c.textures ?? {}) { const v = c.textures[k]; r.texturas[k] = typeof v === 'object' && v ? v.sprite ?? v.texture : v; }
      for (const k in c.display ?? {}) r.display[k] = c.display[k];
      if (c.elements) r.elementos = c.elements;
      if (c.overrides) r.variantes = c.overrides;
      if (c.gui_light) r.luz = c.gui_light;
      if (c.render_type) r.tipoDibujo = norma(c.render_type);
      if (c.transform) r.transformacion = c.transform;
      const l = c.loader && (typeof c.loader === 'string' ? c.loader : c.loader.id);
      if (l) { r.cargador = norma(l); r.crudo = c; }
    }
    return r;
  }

  /** `#nombre` → id de textura. */
  resolverTextura(m, ref) {
    for (let i = 0; i < 16 && typeof ref === 'string'; i++) {
      if (!ref.startsWith('#')) return ref in m.texturas && !ref.includes(':') && !ref.includes('/') ? this.resolverTextura(m, `#${ref}`) : ref;
      ref = m.texturas[ref.slice(1)];
    }
    return typeof ref === 'string' ? ref : null;
  }

  /** Caras de los `elements` de un modelo. */
  caras(m, elementos = m.elementos) {
    const salida = [];
    const modo = /solid|cutout/.test(m.tipoDibujo ?? '') ? 'recorte' : null;
    for (const e of elementos ?? []) {
      if (!e.from || !e.to) continue;
      const giro = giroElemento(e.rotation);
      for (const dir in e.faces ?? {}) {
        const f = e.faces[dir];
        const tex = this.textura(this.resolverTextura(m, f.texture));
        const v = VERTICES[dir];
        if (!v || !tex) { if (v) salida.perdidas = (salida.perdidas ?? 0) + 1; continue; }
        const p = new Float64Array(12), c = [e.from, e.to];
        for (let i = 0; i < 4; i++) {
          p[i * 3] = c[v[i][0]][0] / 16; p[i * 3 + 1] = c[v[i][1]][1] / 16; p[i * 3 + 2] = c[v[i][2]][2] / 16;
          if (giro) giro(p, i * 3);
        }
        const b = f.uv ?? uvPorDefecto(dir, e.from, e.to), g = ((f.rotation ?? 0) / 90) & 3, uv = new Float64Array(8);
        for (let i = 0; i < 4; i++) {
          const j = (i + g) & 3;
          uv[i * 2] = b[j === 0 || j === 1 ? 0 : 2] / 16; uv[i * 2 + 1] = b[j === 0 || j === 3 ? 1 : 3] / 16;
        }
        salida.push({ p, uv, tex, indice: f.tintindex ?? -1, modo, brilla: (f.neoforge_data?.block_light ?? e.neoforge_data?.block_light ?? e.light_emission ?? 0) >= 15 });
      }
    }
    if (m.transformacion) transformarRaiz(salida, m.transformacion);
    return salida;
  }

  /**
   * Geometría completa: {caras, capas, display, luz, fiel, especial}.
   * `fiel` es false cuando se ha tenido que improvisar.
   */
  geometria(modelo, base = {}, nivel = 0) {
    const m = this.plegar(modelo, base, nivel);
    if (!m || nivel > 6) return null;
    const r = { caras: [], capas: [], display: m.display, luz: m.luz, fiel: true, especial: null, modelo: m };
    const juntar = (g) => {
      if (!g) { r.fiel = false; return; }
      r.caras.push(...g.caras); r.capas.push(...g.capas);
      r.fiel &&= g.fiel; r.especial ??= g.especial;
    };
    const cargador = m.cargador?.replace(/^forge:/, 'neoforge:');
    const c = m.crudo;
    switch (cargador) {
      case null: case undefined: break;
      case 'neoforge:composite':
        for (const k in c.children ?? {}) if (c.visibility?.[k] !== false) juntar(this.geometria(c.children[k], m.texturas, nivel + 1));
        return r;
      case 'neoforge:separate_transforms': {
        const g = this.geometria(c.perspectives?.gui ?? c.base, m.texturas, nivel + 1);
        return g && { ...g, display: { ...m.display, ...g.display }, luz: g.luz ?? m.luz };
      }
      case 'neoforge:obj': case 'immersiveengineering:ie_obj': case 'modularmachineryreborn:obj': case 'framework:obj': {
        const caras = this.carasObj(m, c);
        if (caras?.length) { r.caras = caras; return r; }
        r.fiel = false; break;
      }
      case 'neoforge:fluid_container': {
        const t = m.texturas, fl = c.fluid ? this.fluido?.(norma(c.fluid)) : null;
        if (t.base) r.capas.push({ tex: this.textura(this.resolverTextura(m, t.base)), indice: -1 });
        const mascara = this.textura(this.resolverTextura(m, t.fluid));
        if (mascara && fl?.tex) r.capas.push({ tex: enmascarar(fl.tex, mascara), tinteFijo: fl.tinte, indice: -1 });
        else if (c.fluid && norma(c.fluid) !== 'minecraft:empty') r.fiel = false;
        if (t.cover) {
          const tapa = this.textura(this.resolverTextura(m, t.cover)), b = this.textura(this.resolverTextura(m, t.base));
          r.capas.push({ tex: c.cover_is_mask !== false && b && tapa ? enmascarar(b, tapa) : tapa, indice: -1 });
        }
        return r;
      }
      case 'neoforge:item_layers': break;
      default: {
        const g = this.otros?.(cargador, m, c, nivel);
        if (g) return g;
        if (!m.elementos && m.raiz !== 'generated') r.fiel = false;
      }
    }
    if (m.elementos) {
      r.caras = this.caras(m);
      if (r.caras.perdidas > r.caras.length) r.fiel = false;
      if (r.caras.length) return r;
    }
    if (m.raiz === 'entity') { r.especial = 'entidad'; return r; }
    for (let i = 0; i < 16; i++) {
      const t = this.resolverTextura(m, `#layer${i}`);
      if (t && !/part_marker/.test(t)) r.capas.push({ tex: this.textura(t), indice: i, id: t });
      else if (i > 4) break;
    }
    if (r.capas.some((x) => x.tex)) { r.capas = r.capas.filter((x) => x.tex); return r; }
    // Modelos vacíos que solo eligen otro según el estado (apagado, encendido…)
    if (m.variantes?.length) {
      const activo = /stored|active|energy|bound|charge/.test(Object.keys(m.variantes[0].predicate ?? {}).join());
      const g = this.geometria(m.variantes.at(activo ? -1 : 0).model, {}, nivel + 1);
      if (g && (g.caras.length || g.capas.length)) return { ...g, display: { ...m.display, ...g.display } };
    }
    r.capas = [];
    r.fiel = false;
    return r;
  }

  carasObj(m, c) {
    const ruta = String(c.model ?? '');
    const [ns, r] = partir(ruta);
    const archivo = `assets/${ns}/${r.startsWith('models/') ? r : `models/${r}`}`;
    let o = this.obj.get(archivo);
    if (o === undefined) {
      const b = this.R.leer(archivo);
      o = b ? leerObj(b.toString('utf8'), (mtl) => {
        const alt = c.mtl_override && partir(c.mtl_override);
        const dir = archivo.slice(0, archivo.lastIndexOf('/') + 1);
        const x = partir(mtl, ns);
        return (alt && this.R.leer(`assets/${alt[0]}/${alt[1]}`) || this.R.leer(dir + mtl) || this.R.leer(`assets/${x[0]}/${x[1]}`))?.toString('utf8') ?? '';
      }) : null;
      this.obj.set(archivo, o);
    }
    if (!o) return null;
    const salida = [];
    const modo = /solid|cutout/.test(m.tipoDibujo ?? '') ? 'recorte' : null;
    const visibles = c.visibility ?? {};
    for (const f of o) {
      if (c.solo && !c.solo.test(f.objeto) && !c.solo.test(f.grupo)) continue;
      if (visibles[f.grupo] === false || visibles[f.objeto] === false) continue;
      let ref = f.material?.textura ?? f.nombreMaterial;
      if (ref && !ref.startsWith('#') && !ref.includes(':') && m.texturas[ref]) ref = `#${ref}`;
      let id = this.resolverTextura(m, ref);
      const tex = c.textura ?? this.textura(id) ?? (id ? this.textura(partir(id, ns).join(':')) : null);
      if (!tex) continue;
      const uv = Float64Array.from(f.uv, (v, i) => (i % 2 && !c.flip_v ? 1 - v : v));
      // Los modelos OBJ llevan la V hacia arriba; `flip_v` la invierte
      for (let i = 1; i < uv.length; i += 2) uv[i] = c.flip_v ? 1 - f.uv[i] : f.uv[i];
      salida.push({ p: f.p, uv, tex, indice: f.material?.indice ?? -1, tinteFijo: f.material?.color, modo });
    }
    if (m.transformacion) transformarRaiz(salida, m.transformacion);
    return salida;
  }

  /** Modelo de bloque a partir de su `blockstates`, para lo que no tiene modelo de objeto. */
  deBlockstate(id) {
    const [ns, ruta] = partir(id);
    const j = this.R.leerJson(`assets/${ns}/blockstates/${ruta}.json`);
    if (!j) return null;
    const uno = (v) => (Array.isArray(v) ? v[0] : v);
    if (j.variants) {
      const claves = Object.keys(j.variants);
      const puntos = (k) => (/facing=north/.test(k) ? 8 : 0) + (/half=lower|half=bottom|part=foot|type=single|axis=y/.test(k) ? 4 : 0) + (/(?:lit|open|powered|waterlogged|active|working)=true/.test(k) ? -2 : 0) + (k === '' ? 1 : 0);
      claves.sort((a, b) => puntos(b) - puntos(a));
      const v = claves.length && uno(j.variants[claves[0]]);
      return v?.model ? [v] : null;
    }
    if (j.multipart) {
      const norte = (w) => w && !w.OR && !w.AND && (w.subfacing ?? w.facing) === 'north' && Object.entries(w).every(([k, v]) => /facing$/.test(k) || v === 'false' || v === false);
      const sin = j.multipart.filter((p) => !p.when || norte(p.when)).map((p) => uno(p.apply)).filter((v) => v?.model);
      return sin.length ? sin : j.multipart.slice(0, 1).map((p) => uno(p.apply)).filter((v) => v?.model);
    }
    return null;
  }
}

// Esquinas de cada cara (0 = from, 1 = to), en el orden del juego
const VERTICES = {
  down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
  up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
  south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
  west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
  east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
};

function uvPorDefecto(dir, a, b) {
  switch (dir) {
    case 'down': return [a[0], 16 - b[2], b[0], 16 - a[2]];
    case 'up': return [a[0], a[2], b[0], b[2]];
    case 'north': return [16 - b[0], 16 - b[1], 16 - a[0], 16 - a[1]];
    case 'south': return [a[0], 16 - b[1], b[0], 16 - a[1]];
    case 'west': return [a[2], 16 - b[1], b[2], 16 - a[1]];
    default: return [16 - b[2], 16 - b[1], 16 - a[2], 16 - a[1]];
  }
}

function giroElemento(r) {
  if (!r || !r.origin) return null;
  if (r.axis && !r.angle) return null;
  const eje = r.axis ? 'xyz'.indexOf(r.axis) : -1;
  if (eje < 0) return null;
  const ang = r.angle * RAD, c = Math.cos(ang), s = Math.sin(ang), o = r.origin.map((v) => v / 16), k = r.rescale ? 1 / Math.cos(ang) : 1;
  const i = (eje + 1) % 3, j = (eje + 2) % 3;
  return (p, q) => {
    const a = p[q + i] - o[i], b = p[q + j] - o[j];
    p[q + i] = (a * c - b * s) * k + o[i];
    p[q + j] = (a * s + b * c) * k + o[j];
  };
}

/** Giros de un blockstate (`x` e `y` en grados). */
export function girarVariante(caras, { x = 0, y = 0 }) {
  if (!x && !y) return caras;
  const cx = Math.cos(-x * RAD), sx = Math.sin(-x * RAD), cy = Math.cos(-y * RAD), sy = Math.sin(-y * RAD);
  return caras.map((f) => {
    const p = Float64Array.from(f.p);
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i] - 0.5, b = p[i + 1] - 0.5, c = p[i + 2] - 0.5;
      const b2 = b * cx - c * sx, c2 = b * sx + c * cx;
      p[i] = a * cy + c2 * sy + 0.5; p[i + 1] = b2 + 0.5; p[i + 2] = -a * sy + c2 * cy + 0.5;
    }
    return { ...f, p };
  });
}

function transformarRaiz(caras, t) {
  const e = typeof t.scale === 'number' ? [t.scale, t.scale, t.scale] : t.scale ?? [1, 1, 1];
  const d = t.translation ?? [0, 0, 0];
  const o = t.origin === 'corner' ? [0, 0, 0] : t.origin === 'opposing-corner' ? [1, 1, 1] : Array.isArray(t.origin) ? t.origin : [0.5, 0.5, 0.5];
  let g = t.rotation ?? t.left_rotation ?? null;
  const giros = [];
  if (Array.isArray(g) && typeof g[0] === 'number' && g.length === 3) g.forEach((v, i) => v && giros.push([i, v]));
  else if (Array.isArray(g)) for (const q of g) for (const k in q) giros.push(['xyz'.indexOf(k), q[k]]);
  else if (g && typeof g === 'object') for (const k in g) giros.push(['xyz'.indexOf(k), g[k]]);
  for (const f of caras) for (let q = 0; q < f.p.length; q += 3) {
    const v = [0, 1, 2].map((i) => (f.p[q + i] - o[i]) * e[i]);
    for (const [eje, ang] of giros.toReversed()) {
      const i = (eje + 1) % 3, j = (eje + 2) % 3, c = Math.cos(ang * RAD), s = Math.sin(ang * RAD), a = v[i], b = v[j];
      v[i] = a * c - b * s; v[j] = a * s + b * c;
    }
    for (let i = 0; i < 3; i++) f.p[q + i] = v[i] + o[i] + d[i];
  }
}

export function recortar(t, x0, y0, w, h) {
  w = Math.round(w); h = Math.round(h);
  if (x0 + w > t.w || y0 + h > t.h || w <= 0 || h <= 0) return null;
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) d.set(t.d.subarray(((y0 + y) * t.w + x0) * 4, ((y0 + y) * t.w + x0 + w) * 4), y * w * 4);
  return { w, h, d };
}

/** Pinta `tex` solo donde `mascara` es opaca (cubos de fluido). */
export function enmascarar(tex, mascara) {
  const { w, h } = mascara, d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = (y * w + x) * 4;
    if (mascara.d[q + 3] < 128) continue;
    const o = ((y * 16 / h | 0) % tex.h * tex.w + (x * 16 / w | 0) % tex.w) * 4;
    d[q] = tex.d[o]; d[q + 1] = tex.d[o + 1]; d[q + 2] = tex.d[o + 2]; d[q + 3] = 255;
  }
  return { w, h, d };
}

/** Cubo completo con una textura por cara (o la misma en todas). */
export function cubo(tex, de = [0, 0, 0], a = [16, 16, 16]) {
  const c = [de, a], una = !tex.up && !tex.north;
  return Object.keys(VERTICES).map((dir) => {
    const t = una ? tex : tex[dir] ?? tex.lado ?? tex.north;
    const p = new Float64Array(12), b = uvPorDefecto(dir, de, a), uv = new Float64Array(8);
    for (let i = 0; i < 4; i++) {
      const v = VERTICES[dir][i];
      for (let k = 0; k < 3; k++) p[i * 3 + k] = c[v[k]][k] / 16;
      uv[i * 2] = b[i < 2 ? 0 : 2] / 16; uv[i * 2 + 1] = b[i === 0 || i === 3 ? 1 : 3] / 16;
    }
    return { p, uv, tex: t, indice: -1 };
  });
}
