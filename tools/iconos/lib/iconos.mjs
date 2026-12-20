// De un id de objeto a su imagen, con todas las salidas de emergencia.
import { partir } from './recursos.mjs';
import { Modelos, cubo, girarVariante } from './modelos.mjs';
import { dibujar, matrizDisplay, superponer } from './dibujo.mjs';
import { crearTintes, gris } from './tintes.mjs';
import { crearEspeciales } from './especiales.mjs';
import { crearFluidos } from './fluidos.mjs';

const GUI_BLOQUE = { rotation: [30, 225, 0], translation: [0, 0, 0], scale: [0.625, 0.625, 0.625] };
const esIdentidad = (d) => !d || ((d.rotation ?? [0, 0, 0]).every((v) => v % 360 === 0) && (d.scale ?? [1, 1, 1]).every((v) => Math.abs(v - 1) < 0.02) && (d.translation ?? [0, 0, 0]).every((v) => Math.abs(v) < 0.01));

export class Iconos {
  constructor(recursos) {
    this.R = recursos;
    this.M = new Modelos(recursos);
    this.fluidos = crearFluidos(this);
    this.M.fluido = (id) => this.fluidos.aspecto(id);
    this.tinte = crearTintes(this);
    this.especiales = crearEspeciales(this);
    this.fallos = []; // reglas especiales que han lanzado un error
    this.M.otros = (cargador, m, c, nivel) => this.especiales.cargador(cargador, m, c, nivel);
  }

  /** {img, calidad: 'fiel' | 'alternativa'} o null. `grande` fuerza el tamaño de salida (portadas). */
  objeto(id, opciones = {}) {
    const [ns, ruta] = partir(id);
    const esp = this.especiales.objeto(id, opciones);
    if (esp?.img) return { img: esp.img, plano: !!esp.plano, calidad: esp.fiel === false ? 'alternativa' : 'fiel' };
    if (esp) {
      const img = this.pintar(id, esp, opciones);
      if (img) return { img, plano: img.plano, calidad: esp.fiel === false ? 'alternativa' : 'fiel' };
    }
    const g = this.M.geometria(`${ns}:item/${ruta}`);
    if (g && !g.especial && (g.caras.length || g.capas.length)) {
      const img = this.pintar(id, g, opciones);
      if (img) return { img, plano: img.plano, calidad: g.fiel ? 'fiel' : 'alternativa' };
    }
    // Lo que el juego dibuja por código
    const ent = g?.especial && this.especiales.entidad(id, g);
    if (ent) {
      const img = this.pintar(id, ent, opciones);
      if (img) return { img, plano: img.plano, calidad: ent.fiel ? 'fiel' : 'alternativa' };
    }
    // Sin modelo de objeto dibujable: el del bloque
    const b = this.bloque(id);
    if (b) {
      const img = this.pintar(id, b, opciones);
      if (img) return { img, plano: img.plano, calidad: 'alternativa' };
    }
    // Un modelo de bloque con su nombre, aunque no tenga blockstate que lo cite
    const suelto = !b && this.M.geometria(`${ns}:block/${ruta}`);
    if (suelto && suelto.caras.length) {
      const img = this.pintar(id, { ...suelto, display: suelto.display?.gui ? suelto.display : { gui: GUI_BLOQUE } }, opciones);
      if (img) return { img, plano: img.plano, calidad: 'alternativa' };
    }
    // Una textura con su nombre
    const nombre = ruta.split('/').at(-1);
    for (const t of [`item/${ruta}`, `item/${nombre}`, `items/${nombre}`, `block/${ruta}`, `blocks/${nombre}`]) {
      const tex = this.M.textura(`${ns}:${t}`);
      if (tex) return this.sencillo(tex, t.startsWith('block') && !g?.capas.length, id, opciones);
    }
    const otra = this.texturaPorNombre(ns, nombre);
    if (otra) return this.sencillo(otra, false, id, opciones);
    // Bloques y objetos de un fluido: su líquido
    const fl = /fluid|^molten_|_oil$/.test(ruta) && this.fluidos.aspecto(`${ns}:${ruta.replace(/_block$/, '')}`);
    if (fl?.tex) {
      const img = this.pintar(id, { caras: cubo(fl.tex).map((c) => ({ ...c, tinteFijo: fl.tinte })), capas: [], display: { gui: GUI_BLOQUE } }, opciones);
      if (img) return { img, plano: false, calidad: 'alternativa' };
    }
    // La primera que aparezca en el modelo
    if (g?.modelo) {
      const t = g.modelo.texturas;
      for (const k of ['particle', 'all', 'texture', 'side', 'front', 'top', ...Object.keys(t)]) {
        const tex = t[k] && this.M.textura(this.M.resolverTextura(g.modelo, t[k]));
        if (tex && !/missingno/.test(tex.id)) return this.sencillo(tex, /block/.test(tex.id), id, opciones);
      }
    }
    const h = this.especiales.hermano(ns, ruta, opciones);
    if (h) return { img: h.img, plano: h.plano, calidad: 'alternativa' };
    return null;
  }

  /** Textura de objeto con ese nombre en cualquier subcarpeta del mod. */
  texturaPorNombre(ns, nombre) {
    if (!this.porNombre) {
      this.porNombre = new Map();
      for (const m of this.R.buscar(/^assets\/([^/]+)\/textures\/(items?\/.*?)([^/]+)\.png$/)) { const k = `${m[1]}:${m[3]}`; if (!this.porNombre.has(k)) this.porNombre.set(k, `${m[1]}:${m[2]}${m[3]}`); }
    }
    const r = this.porNombre.get(`${ns}:${nombre}`);
    return r && this.M.textura(r);
  }

  sencillo(tex, comoCubo, id, opciones) {
    const g = comoCubo && tex.w === tex.h ? { caras: cubo(tex), capas: [], display: { gui: GUI_BLOQUE } } : { caras: [], capas: [{ tex, indice: -1 }], display: {} };
    const img = this.pintar(id, g, opciones);
    return img && { img, plano: img.plano, calidad: 'alternativa' };
  }

  cuboDe(tex) { return { caras: cubo(tex), capas: [], display: { gui: GUI_BLOQUE }, luz: null }; }

  esGris(tex) { return gris(tex); }

  /** Color medio de una textura (para teñir a juego). */
  colorMedio(id) {
    const t = typeof id === 'string' ? this.M.textura(id) : id;
    if (!t) return null;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < t.d.length; i += 4) if (t.d[i + 3] > 128) { r += t.d[i]; g += t.d[i + 1]; b += t.d[i + 2]; n++; }
    return n ? [r / n, g / n, b / n] : null;
  }

  /** Geometría del bloque según su blockstate, colocada como en el inventario. */
  bloque(id) {
    const vs = this.M.deBlockstate(id);
    if (!vs) return null;
    const r = { caras: [], capas: [], display: { gui: GUI_BLOQUE }, fiel: false };
    for (const v of vs) {
      const g = this.M.geometria(v.model);
      if (!g) continue;
      if (g.display?.gui) r.display = g.display;
      r.caras.push(...girarVariante(g.caras, v));
    }
    return r.caras.length ? r : null;
  }

  pintar(id, g, { tam, lado = 64, encajar, margen } = {}) {
    const gui = g.display?.gui;
    const color = (c) => c.tinteFijo ?? (c.indice >= 0 || c.forzar ? this.tinte(id, c.indice, c.tex) : null);
    if (!g.caras.length) {
      const capas = g.capas.map((c) => ({ tex: c.tex, tinte: color(c), alfa: c.alfa }));
      if (esIdentidad(gui)) { const r = superponer(capas, 64); if (r) r.plano = true; return r; }
    }
    const caras = g.caras.map((c) => ({ ...c, tinte: color(c) }));
    // Capas planas dentro de un modelo con volumen o con `display` propio
    g.capas.forEach((c, i) => {
      const z = 0.53 + i * 0.0005, uv = [0, 0, 0, 1, 1, 1, 1, 0], tinte = color(c);
      caras.push({ p: [0, 1, z, 0, 0, z, 1, 0, z, 1, 1, z], uv, tex: c.tex, tinte, brilla: true, doble: !g.caras.length });
    });
    const plano = g.luz === 'front';
    if (plano) for (const c of caras) c.brilla = true;
    const mayor = Math.max(...caras.map((c) => (c.tex ? c.tex.w : 0)));
    return dibujar(caras, g.matriz ?? matrizDisplay(gui), { tam: tam ?? lado, muestras: tam > 64 ? 4 : mayor > 128 ? 5 : 4, encajar: encajar ?? g.encajar, margen: margen ?? g.margen });
  }
}
