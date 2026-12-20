// Qué se hace con cada tipo de encargo. Cada uno devuelve {clave, datos, calidad} o null.
import sharp from 'sharp';
import { aWebp, comprimir, encuadrar, reducirPaleta } from './imagen.mjs';

const PORTADA = 128;

// Mods de decoración con miles de variantes casi iguales: dibujo algo más pequeño para que la base no engorde
const MASIVOS = new Set(['bibliocraft', 'chipped', 'rechiseled', 'rechiseledcreate', 'productivetrees', 'allthecompressed', 'dyenamicsandfriends', 'chisel', 'xtonesreworked', 'connectedglass', 'everythingcopper', 'mcwroofs', 'botanypots']);

/** Baja una imagen a 512 px de ancho. */
const limitar = (b) => sharp(b).resize({ width: 512, withoutEnlargement: true });

/** Imagen grande y cuadrada de un objeto, para portadas. */
async function portada(I, id) {
  const r = I.objeto(id, { tam: PORTADA, encajar: 'siempre', margen: 0.02 });
  if (!r) return null;
  const img = r.plano ? encuadrar(r.img, PORTADA) : r.img;
  return { datos: await aWebp(img, 5), calidad: r.calidad };
}

async function portadaLogo(I, entrada) {
  const b = I.R.leerEntrada(entrada), m = await sharp(b).metadata();
  const s = sharp(b).resize(PORTADA, PORTADA, { fit: 'contain', background: '#0000', kernel: Math.max(m.width, m.height) <= 64 ? 'nearest' : 'lanczos3' });
  return { datos: await comprimir(s, 40_000), calidad: 'fiel' };
}

export const encargos = {
  async objeto(I, { clave, id }) {
    const masivo = MASIVOS.has(id.slice(0, id.indexOf(':')));
    const r = I.objeto(id, masivo ? { lado: 48 } : {});
    if (!r) return null;
    const img = r.plano ? r.img : reducirPaleta(r.img, masivo ? 40 : 96);
    return { clave, datos: await aWebp(img), calidad: r.calidad };
  },

  async fluido(I, { clave, id }) {
    const r = I.fluidos.imagen(id);
    return r && { clave, datos: await aWebp(r.img), calidad: r.calidad };
  },

  /** Portada de un mod o de un tutorial: se prueban las `fuentes` en orden. */
  async portada(I, { clave, alias = [], fuentes }) {
    for (let i = 0; i < fuentes.length; i++) {
      const f = fuentes[i];
      const r = f.logo ? await portadaLogo(I, f.logo).catch(() => null) : await portada(I, f.objeto);
      if (r) return [clave, ...alias].map((c) => ({ clave: c, datos: r.datos, calidad: i ? 'alternativa' : r.calidad, nota: i ? `no sale ${fuentes[0].objeto ?? 'el logo'}` : fuentes[0].objeto }));
    }
    return null;
  },

  async logo(I, { clave, entrada }) {
    return { clave, datos: await comprimir(limitar(I.R.leerEntrada(entrada))), calidad: 'fiel' };
  },

  async mision(I, { clave, id }) {
    const i = id.indexOf(':'), ns = i < 0 ? 'minecraft' : id.slice(0, i), r = id.slice(i + 1);
    const archivo = r.endsWith('.png') ? `assets/${ns}/${r}` : `assets/${ns}/textures/${r}.png`;
    const real = I.R.tiene(archivo) ? archivo : I.R.sinMayusculas(archivo);
    if (!real) return null;
    if (I.R.tiene(`${real}.mcmeta`)) {
      const t = I.M.archivoTextura(real);
      if (t) return { clave, datos: await aWebp(t), calidad: 'fiel' };
    }
    return { clave, datos: await comprimir(limitar(I.R.leer(real))), calidad: 'fiel' };
  },
};
