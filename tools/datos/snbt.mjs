// Analizador de SNBT: el formato de FTB Quests (sin comas) y el de los componentes de objetos (con comas).

export function leerSnbt(texto, desde = 0) {
  let p = desde;
  const error = (m) => { throw new Error(`SNBT: ${m} en ${p}: «${texto.slice(Math.max(0, p - 20), p + 30)}»`); };
  const saltar = () => {
    for (;;) {
      const c = texto.charCodeAt(p);
      if (c <= 32 || c === 44 || c === 0xfeff) p++;
      else if (c === 35 || (c === 47 && texto[p + 1] === '/')) { while (p < texto.length && texto[p] !== '\n') p++; }
      else return;
    }
  };
  const cadena = (cierre) => {
    let s = '';
    p++;
    for (;;) {
      const c = texto[p];
      if (c === undefined) error('cadena sin cerrar');
      if (c === cierre) { p++; return s; }
      if (c === '\\') {
        const e = texto[p + 1];
        if (e === 'u') { s += String.fromCharCode(parseInt(texto.substr(p + 2, 4), 16)); p += 6; continue; }
        s += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '' : e === '"' || e === "'" || e === '\\' ? e : '\\' + e;
        p += 2;
        continue;
      }
      s += c;
      p++;
    }
  };
  const suelta = () => { const i = p; while (p < texto.length && /[A-Za-z0-9_.+\-:/]/.test(texto[p])) p++; if (i === p) error('valor vacío'); return texto.slice(i, p); };
  function valor() {
    saltar();
    const c = texto[p];
    if (c === '{') {
      const o = {};
      p++;
      for (;;) {
        saltar();
        if (texto[p] === '}') { p++; return o; }
        let k;
        if (texto[p] === '"' || texto[p] === "'") k = cadena(texto[p]);
        else { const i = p; while (p < texto.length && /[^\s:={}]/.test(texto[p])) p++; k = texto.slice(i, p); }
        // Los componentes llevan espacio de nombres en la clave: productivebees:bee_type=…
        const resto = texto.slice(p, p + 90).match(/^:[a-z0-9_./-]+(?==)/);
        if (resto) { k += resto[0]; p += resto[0].length; }
        saltar();
        if (texto[p] !== ':' && texto[p] !== '=') error('faltan los dos puntos tras «' + k + '»');
        p++;
        o[k] = valor();
      }
    }
    if (c === '[') {
      const l = [];
      p++;
      saltar();
      if (/[BIL]/.test(texto[p]) && texto[p + 1] === ';') p += 2;
      for (;;) { saltar(); if (texto[p] === ']') { p++; return l; } l.push(valor()); }
    }
    if (c === '"' || c === "'") return cadena(c);
    const t = suelta();
    if (t === 'true') return true;
    if (t === 'false') return false;
    const m = t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[bBsSlLfFdD]?$/);
    if (!m) return t;
    // Los enteros de 64 bits no caben en un número de JavaScript: se quedan como texto
    return /^-?\d{16,}$/.test(m[1]) ? m[1] : Number(m[1]);
  }
  return valor();
}

/** «[enchantments={levels:{…}},custom_name='…']» → objeto. Si no se entiende, devuelve {}. */
export function leerComponentes(texto) {
  if (!texto || typeof texto !== 'string') return texto || {};
  try { return leerSnbt('{' + texto.trim().replace(/^\[|\]$/g, '') + '}'); } catch { return {}; }
}
