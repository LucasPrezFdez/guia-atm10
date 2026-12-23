// Simulador de la partida, para probar la app «Guía ATM10» sin abrir Minecraft.
//
//   node puente/simulador.mjs <carpeta> [opciones]
//
// Escribe <carpeta>/partida.json cada pocos segundos, con el formato de CONTRATO.md.
// Para la app, la carpeta es <instancia>/local/guia-atm10 (vale una instancia de mentira).
//
//   --cada=3        segundos entre cambios (por defecto 3)
//   --pedido=5      cada cuántos cambios se pulsa la tecla de la guía (0 = nunca)
//   --mundo         partida de un jugador en vez de servidor
//   --cortes        uno de cada cuatro cambios deja antes el archivo a medio escribir
//   --salidas       cada 12 cambios sale del mundo durante 2 cambios y vuelve a entrar
//   --una-vez       escribe una sola vez y termina, sin marcar la salida
//
// Al pararlo con Ctrl+C escribe "jugando": false, igual que el juego al salir del mundo.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const argumentos = process.argv.slice(2)
const carpeta = argumentos.find((a) => !a.startsWith('--'))
const opciones = Object.fromEntries(
  argumentos.filter((a) => a.startsWith('--')).map((a) => {
    const [clave, valor] = a.slice(2).split('=')
    return [clave, valor ?? true]
  }),
)

if (!carpeta) {
  console.error('Falta la carpeta. Ejemplo: node puente/simulador.mjs C:/prueba/local/guia-atm10')
  process.exit(1)
}

const numero = (valor, porDefecto) => (Number.isFinite(Number(valor)) && valor !== true ? Number(valor) : porDefecto)
const cada = Math.max(0.2, numero(opciones.cada, 3)) * 1000
const cadaPedido = Math.max(0, Math.round(numero(opciones.pedido, 5)))

const aqui = path.dirname(fileURLToPath(import.meta.url))
const estado = JSON.parse(fs.readFileSync(path.join(aqui, 'ejemplo-partida.json'), 'utf8'))
const archivo = path.join(carpeta, 'partida.json')
fs.mkdirSync(carpeta, { recursive: true })

// Misiones reales del pack que se van completando, en un orden que respeta las dependencias.
const PROXIMAS_MISIONES = `
  5E090C9BB4DAA5D4 1E1EB7DC19DDCFB7 5E799B92358A8732 0F026D5A17CCCF51 562BD37539EE318E
  7678B5DD1339833E 0FD62827710F0AC6 78202A1CF5D86B94 04F11E192A334E3F 66FA15A92DC655DE
  5A708BF4F5091959 0E3A9D5E1E8AAF89 67DE5F982629BB34 7890A1478121D2CD 09DECE4E7977D852
  029922AB09F8C76A 6ED2F8A8DEED417D 2AE17A935862BCBF 6C8148B3AE0A2222 172B0296F87D6725
  7D7983F39E6E818D 270B5EA3E710A209 61C49BC2B384FB80 25EFC21A3C48E0B6 4F1FFC02F4EAA2E6
  6EE5BE5693E8ACE4 6EDAB29FBD3C60A3 4A4C71C43519D5FE 69A517AB8A801939 6D09511D64DDC282
`.trim().split(/\s+/)

// Objetos que se piden con la tecla de la guía.
const PEDIDOS = [
  'powah:energizing_orb', 'powah:crystal_nitro', 'minecraft:diamond_pickaxe', 'mekanism:basic_control_circuit',
  'sophisticatedbackpacks:iron_backpack', 'ae2:certus_quartz_crystal', 'powah:dielectric_casing', 'minecraft:furnace',
]

// Objetos nuevos que van apareciendo en huecos vacíos.
const HALLAZGOS = [
  ['powah:crystal_blazing', 'Blazing Crystal', 1], ['minecraft:ender_pearl', 'Ender Pearl', 3],
  ['mekanism:alloy_infused', 'Infused Alloy', 6], ['ae2:fluix_crystal', 'Fluix Crystal', 4],
  ['minecraft:gold_ingot', 'Gold Ingot', 11], ['powah:crystal_niotic', 'Niotic Crystal', 1],
  ['alltheores:raw_osmium', 'Raw Osmium', 17], ['minecraft:obsidian', 'Obsidian', 14],
]

const DIMENSIONES = ['minecraft:overworld', 'minecraft:overworld', 'minecraft:the_nether', 'allthemodium:mining']

const azar = (n) => Math.floor(Math.random() * n)
const entre = (minimo, valor, maximo) => Math.min(maximo, Math.max(minimo, valor))
const redondear = (n, cifras) => Number(n.toFixed(cifras))

if (opciones.mundo) estado.mundo = { tipo: 'local', nombre: 'New World' }
delete estado.pedido

let vuelta = 0
let fuera = 0

function cambiarInventario() {
  const { inventario } = estado
  const sueltos = inventario.filter((r) => r.h < 36 && r.n > 1)
  const fila = sueltos[azar(sueltos.length)]
  if (fila) fila.n = entre(1, fila.n + azar(17) - 8, 64)

  if (vuelta % 4 === 0) {
    const ocupados = new Set(inventario.map((r) => r.h))
    const libre = Array.from({ length: 27 }, (_, i) => i + 9).find((h) => !ocupados.has(h))
    const [id, nombre, n] = HALLAZGOS[(vuelta / 4) % HALLAZGOS.length]
    if (libre !== undefined) inventario.push({ h: libre, id, n, nombre })
  }
  if (vuelta % 9 === 0) {
    const i = inventario.findLastIndex((r) => r.h >= 9 && r.h < 36)
    if (i >= 0) inventario.splice(i, 1)
  }
  inventario.sort((a, b) => a.h - b.h)
}

function avanzar() {
  vuelta++
  estado.t = Date.now()

  if (opciones.salidas && vuelta % 12 === 0) fuera = 2
  if (fuera > 0) {
    fuera--
    estado.jugando = false
    return 'fuera del mundo'
  }
  estado.jugando = true

  const notas = []
  estado.vida = entre(1, estado.vida + azar(9) - 4, estado.vidaMax)
  estado.hambre = vuelta % 10 === 0 ? 20 : entre(4, estado.hambre - (vuelta % 3 === 0 ? 1 : 0), 20)
  estado.exp = redondear(estado.exp + 0.07, 3)
  if (estado.exp >= 1) {
    estado.exp = redondear(estado.exp - 1, 3)
    estado.nivel++
  }
  estado.ranura = azar(9)
  estado.pos = [estado.pos[0] + azar(9) - 4, entre(-59, estado.pos[1] + azar(3) - 1, 200), estado.pos[2] + azar(9) - 4]
  if (vuelta % 15 === 0) {
    estado.dimension = DIMENSIONES[(vuelta / 15) % DIMENSIONES.length]
    notas.push('dimensión ' + estado.dimension)
  }
  cambiarInventario()

  if (vuelta % 3 === 0) {
    const id = PROXIMAS_MISIONES.find((m) => !estado.misiones.hechas.includes(m))
    if (id) {
      estado.misiones.hechas.push(id)
      notas.push('misión ' + id)
    }
  }
  if (cadaPedido && vuelta % cadaPedido === 0) {
    estado.pedido = { id: PEDIDOS[(vuelta / cadaPedido - 1) % PEDIDOS.length], t: Date.now() }
    notas.push('pedido ' + estado.pedido.id)
  }
  return notas.join(', ')
}

function escribir() {
  const texto = JSON.stringify(estado)
  if (opciones.cortes && vuelta % 4 === 0) {
    fs.writeFileSync(archivo, texto.slice(0, Math.floor(texto.length / 2)))
    setTimeout(() => fs.writeFileSync(archivo, texto), 150)
  } else {
    fs.writeFileSync(archivo, texto)
  }
}

function paso() {
  const nota = avanzar()
  escribir()
  const hora = new Date().toLocaleTimeString('es-ES')
  console.log(`${hora}  vida ${estado.vida}  nivel ${estado.nivel}  misiones ${estado.misiones.hechas.length}${nota ? '  · ' + nota : ''}`)
}

estado.t = Date.now()
estado.jugando = true
if (opciones['una-vez']) escribir()
else {
  // Como el juego al entrar: las misiones tardan un momento en llegar del servidor
  const { misiones } = estado
  estado.misiones = null
  escribir()
  estado.misiones = misiones
}
console.log('Escribiendo en ' + path.resolve(archivo))

if (!opciones['una-vez']) {
  setInterval(paso, cada)
  for (const aviso of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
    process.on(aviso, () => {
      estado.jugando = false
      estado.t = Date.now()
      fs.writeFileSync(archivo, JSON.stringify(estado))
      process.exit(0)
    })
  }
}
