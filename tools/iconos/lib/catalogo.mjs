// Lista de todo lo que hay que dibujar.
import { partir } from './recursos.mjs';

/** Ids de objeto: modelos, nombres en inglés y añadidos de KubeJS. */
export function listaObjetos(R) {
  const ids = new Map(); // id → de dónde sale
  for (const m of R.buscar(/^assets\/([^/]+)\/lang\/en_us\.json$/)) {
    const j = R.leerJson(m[0]);
    for (const k in j ?? {}) {
      const q = /^(item|block)\.([a-z0-9_.-]+)\.([a-z0-9_/-]+)$/.exec(k);
      if (q && !q[2].includes('.')) ids.set(`${q[2]}:${q[3]}`, 'nombre');
    }
  }
  for (const m of R.buscar(/^assets\/([^/]+)\/models\/item\/(.+)\.json$/)) {
    const id = `${m[1]}:${m[2]}`;
    ids.set(id, ids.has(id) ? 'ambos' : 'modelo');
  }
  for (const [id, de] of ids) {
    const [ns, ruta] = partir(id);
    // Submodelos que no son objetos: solo estorban
    if (de === 'modelo' && (ruta.includes('/') || /^(?:template_|handheld|generated)/.test(ruta))) ids.delete(id);
    if (ns === 'forge' || ns === 'neoforge') ids.delete(id);
  }
  return [...ids.keys()];
}
