// Modelos Wavefront OBJ (Immersive Engineering y otros).

export function leerObj(texto, leerMtl) {
  const v = [], vt = [], caras = [];
  let mats = {}, mat = null, nombre = null, grupo = '', objeto = '';
  for (const linea of texto.replace(/\\\r?\n/g, ' ').split(/\r?\n/)) {
    const p = linea.trim().split(/\s+/);
    switch (p[0]) {
      case 'mtllib': mats = { ...mats, ...leerMateriales(leerMtl(p.slice(1).join(' '))) }; break;
      case 'usemtl': nombre = p.slice(1).join(' '); mat = mats[nombre] ?? null; break;
      case 'g': grupo = p[1] ?? ''; break;
      case 'o': objeto = p[1] ?? ''; grupo = ''; break;
      case 'v': v.push([+p[1], +p[2], +p[3]]); break;
      case 'vt': vt.push([+p[1], +p[2]]); break;
      case 'f': {
        const pos = [], uv = [];
        for (const e of p.slice(1)) {
          const [a, b] = e.split('/');
          const i = +a < 0 ? v.length + +a : +a - 1, j = b ? (+b < 0 ? vt.length + +b : +b - 1) : -1;
          if (!v[i]) continue;
          pos.push(...v[i]); uv.push(...(vt[j] ?? [0, 0]));
        }
        if (pos.length >= 9) caras.push({ p: Float64Array.from(pos), uv, material: mat, nombreMaterial: nombre, grupo: grupo || objeto, objeto });
      }
    }
  }
  return caras;
}

function leerMateriales(texto) {
  const r = {};
  let m = null;
  for (const linea of texto.split(/\r?\n/)) {
    const p = linea.trim().split(/\s+/);
    if (p[0] === 'newmtl') m = r[p.slice(1).join(' ')] = { textura: null, color: null, indice: -1 };
    else if (!m) continue;
    else if (p[0] === 'map_Kd') m.textura = p.at(-1);
    else if (p[0] === 'Kd') { const c = p.slice(1, 4).map((x) => Math.round(+x * 255)); m.color = c.every((x) => x >= 250) ? null : c; }
    else if (p[0] === 'forge_TintIndex' || p[0] === 'neoforge_TintIndex') m.indice = +p[1];
  }
  return r;
}
