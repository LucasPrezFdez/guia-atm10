// Mods instalados y su logo.
import { leerDirectorio } from './recursos.mjs';

const campo = (texto, k) => {
  const m = texto.match(new RegExp(`^\\s*${k}\\s*=\\s*(?:'''([\\s\\S]*?)'''|"""([\\s\\S]*?)"""|"([^"\\n]*)"|'([^'\\n]*)')`, 'm'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4]).trim() : '';
};

/** [{id, nombre, jar, ns, logo: entrada|null, rutaLogo, anidado}] — un jar puede declarar varios mods. */
export function listaMods(R) {
  const salida = [];
  for (const j of R.jares) {
    const toml = j.raiz['META-INF/neoforge.mods.toml'];
    if (!toml) { salida.push({ id: null, jar: j.nombre, ns: j.ns, anidado: j.anidado, logo: logoDe(j, []) }); continue; }
    const texto = R.leerEntrada(toml).toString('utf8').replace(/^\s*#.*$/gm, '');
    let [cabeza, ...cuerpos] = texto.split(/\[\[\s*mods\s*\]\]/);
    // Algún mod escribe la lista en una línea: mods = [ { modId = 'x', … } ]
    if (!cuerpos.length) cuerpos = [...texto.matchAll(/^\s*\{\s*(modId\s*=.*)\}/gm)].map((m) => m[1].replace(/,\s*(?=\w+\s*=)/g, '\n'));
    cuerpos.forEach((c, i) => {
      const cuerpo = c.split(/^\s*\[\[/m)[0];
      const [logo, rutaLogo] = logoDe(j, [campo(cuerpo, 'logoFile'), i === 0 ? campo(cabeza, 'logoFile') : '']);
      salida.push({ id: campo(cuerpo, 'modId'), nombre: campo(cuerpo, 'displayName'), jar: j.nombre, ns: j.ns, anidado: j.anidado, logo, rutaLogo, principal: i === 0 });
    });
  }
  return salida;
}

function logoDe(j, candidatos) {
  for (const c of candidatos) {
    if (!c) continue;
    const r = c.replace(/^\/+/, '');
    if (j.raiz[r]) return [j.raiz[r], r];
    const k = Object.keys(j.raiz).find((x) => x.toLowerCase() === r.toLowerCase() || x.endsWith(`/${r.split('/').at(-1)}`));
    if (k) return [j.raiz[k], k];
  }
  for (const r of ['pack.png', 'logo.png', 'icon.png']) if (j.raiz[r]) return [j.raiz[r], r];
  return [null, null];
}
