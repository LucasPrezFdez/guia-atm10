// Saca de los .class la forma de los modelos de entidad que algunos objetos usan en el inventario
// (cohetes, mochilas a reacción, armas con volumen…) y la guarda en modelos-entidad.json.
//   node tools/iconos/extraer-modelos.mjs [expresión para listar sin guardar]
// No ejecuta nada de los jar: interpreta solo las llamadas que colocan cajas (CubeListBuilder, PartPose…).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { leerDirectorio } from './lib/recursos.mjs';
import { INSTANCIA, MODELOS } from './lib/rutas.mjs';

// jar → clases de modelo que interesan
const QUE = [
  [/^adastra-/i, /(?:Rocket|Rover|Globe)Model$/],
  [/^Mekanism-/, /Model(?:Armored)?(?:FreeRunners|Jetpack|AtomicDisassembler|Flamethrower|ScubaMask|ScubaTank)$/],
  [/^MekanismGenerators-/, /ModelWindGenerator$/],
  [/^mekmm/, /ModelLargeWindGenerator$/],
  [/Cataclysm/, /^(?:Altar_of\w+|Abyssal_Egg|Boss_Respawn_Spawner|EMP|Goddess_Statue|Mechanical_Anvil|Ancient_Spear|Coral_Spear|Coral_Bardiche|Astrape|Black_Steel_Targe|Azure_Sea_Shield|Brontes|Bulwark_of_the_flame|Ceraunus_Item|Cursed_Bow|Gauntlet_of_\w+|Incinerator|Infernal_Forge|Laser_Gatling|Meat_Shredder|Soul_render|The_Annihilator|The_Immolator|Tidal_Claws|Void_Forge|Wither_Assault_SHoulder_Weapon|Wrath_of_Desert)_Model$|^(?:Aptrgangr|Draugr|Kobolediator)HeadModel$/],
  [/^iceandfire/, /(?:DeathWormGauntlet|PixieHouse|TrollWeapon)Model$/],
  [/^twilightforest/, /(?:Yeti|Minoshroom|KnightPhantom|QuestRam|Brazier|Casket|Cicada|Firefly|Moonworm|Crown)\w*Model$/],
  [/^Powah/, /ReactorModel$/],
  [/^railcraft/, /SteamEngineModel$/],
  [/securitycraft/i, /(?:SecurityCamera|DisplayCase)Model$/],
  [/^supplementaries/, /SkullModel$/],
  [/^stevescarts/, /Model(?:Hull|Wheel|Cartbase)$/],
];
const soloVer = process.argv[2] && new RegExp(process.argv[2]);

const LARGO = new Uint8Array(256);
for (const o of [16, 18, 21, 22, 23, 24, 25, 54, 55, 56, 57, 58, 169, 188]) LARGO[o] = 1;
for (let o = 153; o <= 168; o++) LARGO[o] = 2;
for (const o of [17, 19, 20, 132, 178, 179, 180, 181, 182, 183, 184, 187, 189, 192, 193, 198, 199]) LARGO[o] = 2;
LARGO[197] = 3;
for (const o of [185, 186, 200, 201]) LARGO[o] = 4;

/** {nombre, metodos: Map(nombre+firma → {estatico, codigo}), cp, clase(i), miembro(i)} */
function leerClase(b) {
  let p = 8;
  const u1 = () => b[p++], u2 = () => { p += 2; return b.readUInt16BE(p - 2); }, u4 = () => { p += 4; return b.readUInt32BE(p - 4); };
  const n = u2(), cp = [];
  for (let i = 1; i < n; i++) {
    const t = u1();
    if (t === 1) { const l = u2(); cp[i] = b.toString('utf8', p, p + l); p += l; }
    else if (t === 3) { cp[i] = { k: b.readInt32BE(p) }; p += 4; }
    else if (t === 4) { cp[i] = { k: b.readFloatBE(p) }; p += 4; }
    else if (t === 5) { cp[i++] = { k: Number(b.readBigInt64BE(p)) }; p += 8; }
    else if (t === 6) { cp[i++] = { k: b.readDoubleBE(p) }; p += 8; }
    else if (t === 7 || t === 8 || t === 16 || t === 19 || t === 20) cp[i] = { t, a: u2() };
    else if (t === 15) { p += 3; cp[i] = {}; }
    else { const a = u2(); cp[i] = { t, a, b: u2() }; }
  }
  const clase = (i) => cp[cp[i].a];
  p += 2;
  const nombre = clase(u2());
  p += 2;
  const interfaces = u2();
  p += interfaces * 2;
  const metodos = new Map();
  for (let vuelta = 0; vuelta < 2; vuelta++) for (let i = u2(); i > 0; i--) {
    const acceso = u2(), nom = cp[u2()], firma = cp[u2()];
    for (let j = u2(); j > 0; j--) {
      const an = cp[u2()], l = u4(), fin = p + l;
      if (an === 'Code') { p += 4; const largo = u4(); metodos.set(nom + firma, { estatico: !!(acceso & 8), codigo: b.subarray(p, p + largo) }); }
      p = fin;
    }
  }
  const miembro = (i) => { const c = cp[i], nt = cp[c.b]; return { clase: clase(c.a), nombre: cp[nt.a], firma: cp[nt.b] }; };
  return { nombre, metodos, cp, clase, miembro };
}

const argumentos = (firma) => firma.slice(1, firma.indexOf(')')).match(/\[*(?:L[^;]+;|[A-Z])/g) ?? [];
const pieza = (nombre) => ({ pieza: true, nombre, pos: [0, 0, 0], giro: [0, 0, 0], uv: [0, 0], espejo: false, cajas: [], hijos: [] });
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1e5) / 1e5 : 0);

/** Interpreta un método en línea recta (los saltos se ignoran) y devuelve lo que retorna. */
function correr(C, clave, args, esto, nivel = 0) {
  const m = C.metodos.get(clave);
  if (!m || nivel > 5) return null;
  const c = m.codigo, pila = [], local = [];
  let i = 0, q = 0;
  if (!m.estatico) local[i++] = esto;
  argumentos(clave.slice(clave.indexOf('('))).forEach((t, k) => { local[i] = args[k]; i += t === 'J' || t === 'D' ? 2 : 1; });
  const pop = () => pila.pop(), push = (x) => pila.push(x);
  while (q < c.length) {
    const o = c[q++];
    if (o === 170 || o === 171) { while (q % 4) q++; q += 4; q += o === 170 ? 8 + 4 * (c.readInt32BE(q + 4) - c.readInt32BE(q) + 1) : 4 + 8 * c.readInt32BE(q); pop(); continue; }
    if (o === 196) { q += c[q] === 132 ? 5 : 3; continue; }
    const a = q;
    q += LARGO[o];
    if (o === 1) push(null);
    else if (o >= 2 && o <= 8) push(o - 3);
    else if (o === 9 || o === 10) push(o - 9);
    else if (o >= 11 && o <= 13) push(o - 11);
    else if (o === 14 || o === 15) push(o - 14);
    else if (o === 16) push(c.readInt8(a));
    else if (o === 17) push(c.readInt16BE(a));
    else if (o >= 18 && o <= 20) { const k = C.cp[o === 18 ? c[a] : c.readUInt16BE(a)]; push(k?.k ?? (k?.t === 8 ? C.cp[k.a] : null)); }
    else if (o >= 21 && o <= 25) push(local[c[a]]);
    else if (o >= 26 && o <= 45) push(local[(o - 26) % 4]);
    else if (o >= 46 && o <= 53) { const k = pop(), v = pop(); push(v?.[k]); }
    else if (o >= 54 && o <= 58) local[c[a]] = pop();
    else if (o >= 59 && o <= 78) local[(o - 59) % 4] = pop();
    else if (o >= 79 && o <= 86) { const v = pop(), k = pop(), l = pop(); if (Array.isArray(l)) l[k] = v; }
    else if (o === 87 || o === 88) pop();
    else if (o === 89 || o === 92) push(pila.at(-1));
    else if (o === 90) { const x = pop(), y = pop(); push(x); push(y); push(x); }
    else if (o === 95) { const x = pop(), y = pop(); push(x); push(y); }
    else if (o >= 96 && o <= 115) { const y = pop(), x = pop(), k = (o - 96) >> 2; push(k === 0 ? x + y : k === 1 ? x - y : k === 2 ? x * y : k === 3 ? (o === 108 ? Math.trunc(x / y) : x / y) : x % y); }
    else if (o >= 116 && o <= 119) push(-pop());
    else if (o >= 120 && o <= 131) { pop(); pop(); push(0); }
    else if (o >= 148 && o <= 152) { pop(); pop(); push(0); }
    else if ((o >= 153 && o <= 158) || o === 198 || o === 199) pop();
    else if (o >= 159 && o <= 166) { pop(); pop(); }
    else if (o >= 172 && o <= 176) return pop();
    else if (o === 177) return undefined;
    else if (o === 178) { const f = C.miembro(c.readUInt16BE(a)); push(/PartPose$/.test(f.clase) ? { pos: [0, 0, 0], giro: [0, 0, 0] } : /CubeDeformation$/.test(f.clase) ? 0 : f.clase === C.nombre ? C.campos?.[f.nombre] : null); }
    else if (o === 179) (C.campos ??= {})[C.miembro(c.readUInt16BE(a)).nombre] = pop();
    else if (o === 180) { const f = C.miembro(c.readUInt16BE(a)), x = pop(); push(x && typeof x === 'object' ? x[f.nombre] : undefined); }
    else if (o === 181) { const f = C.miembro(c.readUInt16BE(a)), v = pop(), x = pop(); if (x && typeof x === 'object') { if (x.pieza) ponerCampo(x, f.nombre, v); else x[f.nombre] = v; } }
    else if (o >= 182 && o <= 185) {
      const f = C.miembro(c.readUInt16BE(a)), t = argumentos(f.firma), ar = new Array(t.length);
      for (let k = t.length - 1; k >= 0; k--) ar[k] = pop();
      const x = o === 184 ? null : pop();
      const r = llamar(C, f, t, ar, x, nivel);
      if (!f.firma.endsWith(')V')) push(r);
    } else if (o === 186) { for (const _ of argumentos(C.cp[C.cp[C.cp[c.readUInt16BE(a)].b].b])) pop(); push(null); }
    else if (o === 187) push({ clase: C.clase(c.readUInt16BE(a)) });
    else if (o === 188 || o === 189) push(new Array(Math.max(0, Math.min(999, pop() | 0))));
    else if (o === 190) push(pop()?.length ?? 0);
    else if (o === 193) { pop(); push(0); }
    else if (o === 191) return null;
  }
  return undefined;
}

function ponerCampo(x, n, v) {
  const k = { rotateAngleX: 0, rotateAngleY: 1, rotateAngleZ: 2, xRot: 0, yRot: 1, zRot: 2 }[n], j = { rotationPointX: 0, rotationPointY: 1, rotationPointZ: 2, x: 0, y: 1, z: 2 }[n];
  if (k !== undefined) x.giro[k] = num(v); else if (j !== undefined) x.pos[j] = num(v); else if (n === 'mirror') x.espejo = !!v;
}

/** addBox en todas sus formas: (nombre?) x y z ancho alto fondo [inflar] [espejo] [u v]. */
function ponerCaja(x, t, ar) {
  let l = ar.map((v, k) => [t[k], v]), uv = x.uv;
  if (/String;$/.test(l[0]?.[0])) { l = l.slice(1); if (l.length >= 8 && l.at(-1)[0] === 'I' && l.at(-2)[0] === 'I') { uv = [l.at(-2)[1], l.at(-1)[1]]; l = l.slice(0, -2); } }
  const n = l.map((v) => v[1]), resto = l.slice(6);
  const espejo = resto.find(([k]) => k === 'Z')?.[1] ?? x.espejo, inflar = resto.find(([k]) => k !== 'Z')?.[1];
  x.cajas.push({ uv: [...uv], de: n.slice(0, 3).map(num), tam: n.slice(3, 6).map(num), inflar: num(typeof inflar === 'number' ? inflar : inflar?.[0]), espejo: !!espejo });
}

function llamar(C, f, t, ar, x, nivel) {
  const k = f.clase.split(/[/$]/).at(-1), n = f.nombre;
  if (n === '<init>' && x) {
    if (k === 'MeshDefinition') x.raiz = pieza('root');
    else if (k === 'CubeDeformation') x[0] = ar[0];
    else if (k === 'ModelPartData') {
      const b = ar.find((v) => v?.cajas), o = ar.find((v) => v?.giro && !v.cajas);
      Object.assign(x, pieza(ar[0]), { cajas: b?.cajas ?? [], pos: o?.pos ?? [0, 0, 0], giro: o?.giro ?? [0, 0, 0] });
      for (const h of ar.find(Array.isArray) ?? []) if (h?.pieza) x.hijos.push(h);
    } else if (/(?:Model(?:Box|Part|Renderer|Render)|Box|Cuboid)$/.test(k)) {
      Object.assign(x, pieza(ar.find((v) => typeof v === 'string')));
      const enteros = ar.filter((v, i) => t[i] === 'I');
      if (enteros.length >= 2) x.uv = enteros.slice(-2);
    }
    return undefined;
  }
  if (k === 'CubeListBuilder') {
    if (n === 'create') return pieza();
    if (n === 'texOffs') x.uv = ar; else if (n === 'mirror') x.espejo = ar.length ? !!ar[0] : true; else if (n === 'addBox') ponerCaja(x, t, ar);
    return x;
  }
  if (k === 'PartPose') return n === 'offset' ? { pos: ar.map(num), giro: [0, 0, 0] } : n === 'rotation' ? { pos: [0, 0, 0], giro: ar.map(num) } : n === 'offsetAndRotation' ? { pos: ar.slice(0, 3).map(num), giro: ar.slice(3).map(num) } : null;
  if (k === 'MeshDefinition' && n === 'getRoot') return x?.raiz;
  if (k === 'PartDefinition') {
    if (n === 'getChild') return x?.hijos.find((h) => h.nombre === ar[0]) ?? pieza(ar[0]);
    const h = { ...pieza(ar[0]), cajas: ar[1]?.cajas ?? [], pos: ar[2]?.pos ?? [0, 0, 0], giro: ar[2]?.giro ?? [0, 0, 0] };
    if (x?.hijos) { x.hijos = x.hijos.filter((y) => y.nombre !== ar[0]); x.hijos.push(h); }
    return h;
  }
  if (k === 'LayerDefinition' && n === 'create') return { raiz: ar[0]?.raiz ?? pieza('root'), hoja: [ar[1], ar[2]] };
  if (n === 'createLayerDefinition') return { raiz: { ...pieza('root'), hijos: ar.flat().filter((v) => v?.pieza) }, hoja: [ar[0], ar[1]] };
  if (k === 'CubeDeformation' && n === 'extend') return (x?.[0] ?? x ?? 0) + (ar[0] ?? 0);
  if (x?.pieza) {
    if (n === 'addBox') ponerCaja(x, t, ar);
    else if (/^(?:setTextureOffset|texOffs|setTexOffs)$/.test(n)) x.uv = ar.slice(0, 2);
    else if (/^(?:setRotationPoint|setPos)$/.test(n)) x.pos = ar.map(num);
    else if (n === 'addChild' && ar[0]?.pieza) { x.hijos.push(ar[0]); ar[0].padre = true; }
    else if (/^setRotat\w*$/.test(n)) x.giro = ar.map(num);
    else if (n === 'setTextureSize' || n === 'setTexSize') x.hoja = ar;
    return x;
  }
  if (ar[0]?.pieza && /rotat\w*angle/i.test(n) && ar.length >= 4) { ar[0].giro = ar.slice(1, 4).map(num); return undefined; }
  if (k === 'Math' || k === 'Mth') return n === 'toRadians' ? (ar[0] * Math.PI) / 180 : n === 'cos' ? Math.cos(ar[0]) : n === 'sin' ? Math.sin(ar[0]) : ar[0];
  // Ayudas de la propia clase
  if (f.clase === C.nombre) return correr(C, n + f.firma, ar, x, nivel + 1);
  return null;
}

/** Árbol compacto: n nombre, p posición, g giro, c cajas [u, v, x, y, z, ancho, alto, fondo, inflar, espejo], h hijos. */
const limpia = (p) => {
  const r = {};
  if (p.nombre) r.n = p.nombre;
  if (p.pos.some(Boolean)) r.p = p.pos.map(num);
  if (p.giro.some(Boolean)) r.g = p.giro.map(num);
  if (p.cajas.length) r.c = p.cajas.map((c) => [...c.uv.map(num), ...c.de, ...c.tam, c.inflar, +c.espejo]);
  const h = p.hijos.map(limpia).filter(Boolean);
  if (h.length) r.h = h;
  return r.c || r.h ? r : null;
};
const cuenta = (r) => (r ? (r.c?.length ?? 0) + (r.h ?? []).reduce((s, h) => s + cuenta(h), 0) : 0);

const salida = {}, carpeta = path.join(INSTANCIA, 'mods');
for (const jar of fs.readdirSync(carpeta).sort()) {
  const que = QUE.find(([j]) => j.test(jar));
  if (!que) continue;
  const fd = fs.openSync(path.join(carpeta, jar), 'r');
  const leer = (o, n) => { const b = Buffer.allocUnsafe(n); fs.readSync(fd, b, 0, n, o); return b; };
  for (const [nombre, inicio, tam, metodo] of leerDirectorio(leer, fs.fstatSync(fd).size)) {
    const corto = nombre.endsWith('.class') && nombre.slice(0, -6).split('/').at(-1);
    if (!corto || !que[1].test(corto)) continue;
    const c = leer(inicio, 30), crudo = leer(inicio + 30 + c.readUInt16LE(26) + c.readUInt16LE(28), tam);
    try {
      const C = leerClase(metodo ? zlib.inflateRawSync(crudo) : crudo), hallados = [];
      if (C.metodos.has('<clinit>()V')) correr(C, '<clinit>()V', [], null);
      for (const [m, { estatico }] of C.metodos) {
        if (estatico && /(?:LayerDefinition|MeshDefinition);$/.test(m)) {
          const r = correr(C, m, argumentos(m.slice(m.indexOf('('))).map(() => 0));
          if (r?.raiz) hallados.push([m.slice(0, m.indexOf('(')), r]);
        } else if (m.startsWith('<init>')) {
          const esto = { texWidth: 64, texHeight: 32 };
          correr(C, m, [], esto);
          const raices = Object.entries(esto).filter(([, v]) => v?.pieza && !v.padre);
          if (raices.length) hallados.push(['', { raiz: { ...pieza('root'), hijos: raices.map(([campo, r]) => ({ ...r, nombre: r.nombre ?? campo })) }, hoja: raices[0][1].hoja ?? [esto.texWidth, esto.texHeight] }]);
        }
      }
      for (const [m, r] of hallados) {
        const raiz = limpia(r.raiz), n = cuenta(raiz);
        if (soloVer) { if (soloVer.test(corto)) console.log(corto, m, r.hoja, n, 'cajas', JSON.stringify(raiz).slice(0, +(process.env.N ?? 160))); }
        else if (n) salida[`${corto}${m && hallados.length > 1 ? `.${m}` : ''}`] = { hoja: (r.hoja ?? [64, 64]).map(num), ...raiz };
      }
      if (soloVer && !hallados.length && soloVer.test(corto)) console.log('SIN', corto, [...C.metodos.keys()].join(' ').slice(0, 300));
    } catch (e) { console.log('Fallo en', corto, e.message); }
  }
  fs.closeSync(fd);
}
if (!soloVer) {
  const t = JSON.stringify(salida).replace(/("[A-Za-z_.0-9]+":\{"hoja")/g, '\n$1');
  fs.mkdirSync(path.dirname(MODELOS), { recursive: true });
  fs.writeFileSync(MODELOS, t);
  console.log(Object.keys(salida).length, 'modelos,', (t.length / 1024).toFixed(0), 'KB:', Object.keys(salida).join(' '));
}
