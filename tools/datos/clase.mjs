// Lector mínimo de clases de Java: devuelve las instrucciones de un método con sus constantes.
const LARGOS = {};
for (const o of [16, 18, 21, 22, 23, 24, 25, 54, 55, 56, 57, 58, 169, 188]) LARGOS[o] = 1;
for (const o of [17, 19, 20, 132, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 178, 179, 180, 181, 182, 183, 184, 187, 189, 192, 193, 198, 199]) LARGOS[o] = 2;
LARGOS[197] = 3;
for (const o of [185, 186, 200, 201]) LARGOS[o] = 4;

/** Instrucciones de `metodo`: [{op, valor}]. `valor` es el texto, el número o «clase.miembro». */
export function instrucciones(datos, metodo = '<clinit>') {
  const b = Buffer.from(datos);
  let p = 8;
  const u1 = () => b[p++], u2 = () => { p += 2; return b.readUInt16BE(p - 2); }, u4 = () => { p += 4; return b.readUInt32BE(p - 4); };
  const cuantas = u2(), cp = [];
  for (let i = 1; i < cuantas; i++) {
    const t = u1(); let v;
    if (t === 1) { const l = u2(); v = b.toString('utf8', p, p + l); p += l; }
    else if (t === 3) { v = b.readInt32BE(p); p += 4; }
    else if (t === 4) { v = b.readFloatBE(p); p += 4; }
    else if (t === 5 || t === 6) { v = t === 6 ? b.readDoubleBE(p) : Number(b.readBigInt64BE(p)); p += 8; }
    else if ([7, 8, 16, 19, 20].includes(t)) v = [u2()];
    else if (t === 15) { u1(); v = [u2()]; } else v = [u2(), u2()];
    cp[i] = { t, v };
    if (t === 5 || t === 6) i++;
  }
  const texto = (i) => {
    const c = cp[i];
    if (!c) return '?';
    if (c.t <= 6) return c.v;
    if (c.t === 12) return texto(c.v[0]);
    if (c.t === 17 || c.t === 18) return 'dinamico ' + texto(c.v[1]);
    return c.v.length === 1 ? texto(c.v[0]) : c.v.map(texto).join('.');
  };
  p += 6;
  const interfaces = u2();
  p += 2 * interfaces;
  const salida = [];
  for (let vuelta = 0; vuelta < 2; vuelta++) for (let n = u2(); n > 0; n--) {
    u2(); const nombre = texto(u2()); u2();
    for (let a = u2(); a > 0; a--) {
      const atributo = texto(u2()), largo = u4(), fin = p + largo;
      if (atributo === 'Code' && nombre === metodo) {
        p += 4; const bytes = u4(), ini = p, final = p + bytes;
        while (p < final) {
          const op = u1(); let valor;
          if (op === 170 || op === 171) {
            while ((p - ini) % 4) p++;
            u4();
            if (op === 170) { const desde = u4(), hasta = u4(); p += 4 * (hasta - desde + 1); } else { const pares = u4(); p += 8 * pares; }
          } else if (op === 196) { const ancho = u1(); p += ancho === 132 ? 4 : 2; }
          else {
            const l = LARGOS[op] || 0;
            if (op === 18) valor = texto(b[p]); else if ([19, 20, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187].includes(op)) valor = texto(b.readUInt16BE(p));
            p += l;
          }
          if (valor !== undefined) salida.push({ op, valor });
        }
      }
      p = fin;
    }
  }
  return salida;
}
