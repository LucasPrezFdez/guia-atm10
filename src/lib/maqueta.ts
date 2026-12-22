// Dibuja en 3D (proyección isométrica) lo que hay alrededor de la mesa, con las texturas del juego
import { icono } from './api';
import { HUECOS, PIEZAS, type Puesto } from './laminas';

type XY = [number, number];
type Cara = [img: HTMLImageElement, u: number, v: number, an: number, al: number];
const cargadas = new Map<string, Promise<HTMLImageElement>>();
const carga = (n: string) => {
  let p = cargadas.get(n);
  if (!p) { const im = new Image(); im.src = icono('mc/bloques/' + n + '.png'); cargadas.set(n, (p = im.decode().then(() => im))); }
  return p;
};
export type Opciones = { lado: number; piso?: 0 | 1; resalta?: string; numeros?: string[]; huecos?: boolean };

/** Ancho y alto del dibujo para bloques de `a` píxeles, con `pisos` de altura */
export const medidas = (a: number, pisos = 2) => ({ ancho: 10 * a + 8, alto: Math.round((5.35 + 1.18 * pisos) * a) + 8 });

export async function dibuja(c: HTMLCanvasElement, puestos: Puesto[], o: Opciones, sigue: () => boolean, pisos = 2) {
  const nombres = new Set(['suelo', 'mesa-arriba', 'mesa-lado']);
  for (const p of puestos) { const z = PIEZAS[p.pieza]; for (const n of [z.lado, z.arriba, z.otro]) if (n) nombres.add(n); }
  const lista = await Promise.all([...nombres].map(async (n) => [n, await carga(n)] as const));
  if (!sigue()) return;
  const I = Object.fromEntries(lista), a = o.lado, H = a * 1.18, { ancho, alto } = medidas(a, pisos), k = Math.max(2, devicePixelRatio);
  c.width = ancho * k; c.height = alto * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  g.imageSmoothingEnabled = false;
  const cx = ancho / 2, cy = alto - 4 - 2.8 * a;
  const pr = (x: number, y: number, z: number): XY => [cx + (x - z) * a, cy + ((x + z) * a) / 2 - y * H];
  const forma = (pts: XY[]) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  const cara = ([im, u, v, an, al]: Cara, p: XY, q: XY, r: XY, sombra: number) => {
    g.save();
    g.transform(q[0] - p[0], q[1] - p[1], r[0] - p[0], r[1] - p[1], p[0], p[1]);
    g.drawImage(im, u, v, an, al, -.006, -.006, 1.012, 1.012);
    if (sombra) { g.fillStyle = `rgb(0 0 0 / ${sombra})`; g.fillRect(-.006, -.006, 1.012, 1.012); }
    g.restore();
  };
  const caja = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, arriba: Cara, sur: Cara, este: Cara) => {
    cara(arriba, pr(x0, y1, z0), pr(x1, y1, z0), pr(x0, y1, z1), 0);
    cara(sur, pr(x0, y1, z1), pr(x1, y1, z1), pr(x0, y0, z1), .2);
    cara(este, pr(x1, y1, z1), pr(x1, y1, z0), pr(x1, y0, z1), .36);
  };
  const entera = (n: string): Cara => [I[n], 0, 0, 16, 16];

  // Suelo: azul donde tiene que haber aire, verde donde cuentan las estanterías
  const canto: Cara = [I.suelo, 0, 0, 16, 4];
  for (let s = -4; s <= 4; s++) for (let x = -2; x <= 2; x++) {
    const z = s - x, m = Math.max(Math.abs(x), Math.abs(z));
    if (m > 2) continue;
    caja(x - .5, -.25, z - .5, x + .5, 0, z + .5, entera('suelo'), canto, canto);
    if (!m) continue;
    g.fillStyle = m === 2 ? 'rgb(60 230 90 / .42)' : 'rgb(70 170 255 / .5)';
    forma([pr(x - .47, 0, z - .47), pr(x + .47, 0, z - .47), pr(x + .47, 0, z + .47), pr(x - .47, 0, z + .47)]);
    g.fill();
  }

  const marcas: { p: XY; t: string; color: string; suelta?: boolean }[] = [];
  const cosas = [
    ...puestos.map((p) => ({ x: p.x, y: p.y as number, z: p.z, pinta: () => {
      const z = PIEZAS[p.pieza], este = p.x === -2;
      const floja = (o.resalta && o.resalta !== p.pieza) || (o.piso !== undefined && o.piso !== p.y);
      g.globalAlpha = floja ? .22 : 1;
      if (z.calavera) {
        const frente: Cara = [I.wither, 8, 8, 8, 8], lado: Cara = [I.wither, 0, 8, 8, 8];
        caja(p.x - .25, p.y, p.z - .25, p.x + .25, p.y + .5, p.z + .25, [I.wither, 8, 0, 8, 8], este ? lado : frente, este ? frente : lado);
      } else {
        const frente = entera(z.lado), lado = entera(z.otro ?? z.lado);
        caja(p.x - .5, p.y, p.z - .5, p.x + .5, p.y + 1, p.z + .5, entera(z.arriba), este ? lado : frente, este ? frente : lado);
      }
      g.globalAlpha = 1;
      if (p.marca) marcas.push({ p: pr(p.x, p.y + .5, p.z), t: p.marca, color: p.marca === '✔' ? '#6dff7f' : '#ff5555', suelta: true });
      else if (o.numeros && !floja) marcas.push({ p: z.calavera ? pr(p.x, p.y + .88, p.z) : este ? pr(p.x + .5, p.y + .5, p.z) : pr(p.x, p.y + .5, p.z + .5), t: String(o.numeros.indexOf(p.pieza) + 1), color: z.color });
    } })),
    ...(o.huecos ? HUECOS.filter((h) => o.piso === undefined || o.piso === h.y).map((h) => ({ ...h, pinta: () => {
      const e = (i: number, j: number, l: number) => pr(h.x + i * .46, h.y + j * .92, h.z + l * .46), centro = e(1, 1, 1);
      g.fillStyle = 'rgb(70 240 100 / .2)'; g.strokeStyle = '#5dff7d'; g.lineWidth = 2;
      forma([e(-1, 0, 1), e(1, 0, 1), e(1, 0, -1), e(1, 1, -1), e(-1, 1, -1), e(-1, 1, 1)]);
      g.fill(); g.stroke();
      g.beginPath();
      for (const q of [e(-1, 1, 1), e(1, 1, -1), e(1, 0, 1)]) { g.moveTo(...centro); g.lineTo(...q); }
      g.stroke();
    } })) : []),
    { x: 0, y: 0, z: 0, pinta: () => { const l: Cara = [I['mesa-lado'], 0, 4, 16, 12]; caja(-.5, 0, -.5, .5, .75, .5, entera('mesa-arriba'), l, l); } },
  ];
  // De atrás hacia delante, y en la misma línea, de abajo arriba
  cosas.sort((p, q) => p.x + p.z + p.y - (q.x + q.z + q.y) || p.y - q.y);
  for (const x of cosas) x.pinta();

  const letra = getComputedStyle(document.body).fontFamily;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const { p: [x, y], t, color, suelta } of marcas) {
    if (suelta) { g.font = `32px ${letra}`; g.lineWidth = 8; g.strokeStyle = '#111'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); continue; }
    g.fillStyle = '#111'; g.fillRect(x - 13, y - 13, 26, 26);
    g.fillStyle = color; g.fillRect(x - 11, y - 11, 22, 22);
    g.fillStyle = '#111'; g.font = `16px ${letra}`; g.fillText(t, x + 1, y + 1);
  }
}
