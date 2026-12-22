# Contrato entre piezas

App de escritorio para consultar ATM10. Tauri 2 + Svelte 5 + SQLite. Todo en español, con tildes, incluidos nombres de funciones y comentarios. Los nombres de objetos del juego van en inglés, como se ven en el juego.

| Carpeta | Qué es |
|---|---|
| `src/`, `index.html` | Interfaz (Svelte) |
| `tools/interfaz/` → `datos/mc/` | Letra, marcos, sonidos, fondos y bloques (los de las maquetas) del juego |
| `tools/iconos/` → `datos/iconos.db` | Imágenes de objetos y de mods |
| `tools/datos/` → `datos/atm10.db` | Tutoriales, objetos, recetas y misiones |
| `tools/mesas/` → `datos/mc/mesas/` | Pantallas de las máquinas, para ver las recetas |
| `src-tauri/` | Programa (Rust) |
| `puente/` | Script de KubeJS que pasa los datos de la partida |

Orígenes, **solo lectura** (`<CurseForge>` es la carpeta `curseforge/minecraft` del usuario):
- Instancia: `<CurseForge>/Instances/All the Mods 10 - ATM10`
- Juego base: `<CurseForge>/Install/versions/1.21.1/1.21.1.jar`
- Tutoriales: la carpeta de `ATM10_TUTORIALES`, o `tutoriales/` si no se indica (carpeta `Mods` y los `.md` de la raíz)

## Preparación

Ni el repositorio ni el instalador llevan material de Minecraft. `tools/preparar.mjs` lanza todos los generadores y, al acabar, escribe `datos/listo.json` con el número de `tools/formato.txt`; sin ese archivo, o con otro número, la app vuelve a preparar los datos.

En la app instalada, Node y los generadores están en `generador/` y los datos van a `%LOCALAPPDATA%/dev.guiaatm10.app/datos`. Se hacen en `datos.nuevos` y solo sustituyen a los anteriores si todo sale bien. Los detalles quedan en `preparacion.log`.

`preparar.mjs` escribe una línea JSON por novedad: `{texto, parte}` mientras trabaja (`parte` de 0 a 1) y al final `{listo: true}` o `{error}`. Con `ATM10_DESDE_APP`, se para si se cierra su entrada.

## datos/iconos.db

`icono(clave TEXT PRIMARY KEY, tipo TEXT, datos BLOB)`; `tipo` es `image/webp` o `image/png`.

| Clave | Qué es |
|---|---|
| `i/<ns>:<ruta>` | Objeto, como se ve en el inventario. Planos: textura original (16x16 normalmente, primer fotograma si es animada). Bloques: dibujo isométrico de 64x64 |
| `f/<ns>:<ruta>` | Fluido o químico (16x16, con su color) |
| `m/<modid>` | Imagen cuadrada del mod: **existe siempre para los 495 mods** |
| `l/<modid>` | Logo original del mod, máximo 512 px de ancho; solo si lo tiene |
| `t/<slug>` | Imagen del tutorial: **existe siempre para todos los tutoriales** |
| `q/<ns>:<ruta>` | Imagen usada en las misiones (`atm:textures/questpics/...png`) |

## datos/atm10.db

```sql
meta(clave TEXT PRIMARY KEY, valor TEXT)           -- version_pack, fecha, totales
categoria(id TEXT PRIMARY KEY, orden INT, nombre TEXT, icono TEXT)   -- icono = clave de iconos.db
tutorial(id TEXT PRIMARY KEY, categoria TEXT, orden INT, nombre TEXT, frase TEXT, dificultad TEXT, version TEXT, html TEXT, indice TEXT, mods TEXT, objetos TEXT, sin_confirmar INT)
  -- id = slug en minúsculas sin tildes; indice = JSON [{id,texto}] con los h2; mods = JSON [modid]; objetos = JSON [itemid] de los más citados (máx. 24)
tutorial_fts  -- FTS5(nombre, frase, buscar, texto), unicode61 remove_diacritics 2, rowid = rowid de tutorial
mod(id TEXT PRIMARY KEY, nombre TEXT, version TEXT, autor TEXT, descripcion TEXT, tutorial TEXT, objetos INT, recetas INT)
objeto(id TEXT PRIMARY KEY, nombre TEXT, mod TEXT, bloque INT, peso INT)   -- peso: cuántas recetas y tutoriales lo citan; ordena las búsquedas
objeto_fts    -- FTS5(nombre, id), tokenize='trigram', rowid = rowid de objeto
receta(id TEXT PRIMARY KEY, tipo TEXT, titulo TEXT, maquina TEXT, mod TEXT, ancho INT, alto INT, entradas TEXT, salidas TEXT, notas TEXT, estado TEXT)
  -- titulo: nombre legible del tipo («Crafting», «Energizing Orb»). maquina: id del objeto donde se hace
  -- ancho/alto: tamaño de la rejilla si tiene forma; 0 si no
  -- entradas: JSON de huecos (null = vacío). salidas: JSON de huecos. notas: JSON de textos («10.000 FE»)
  -- hueco = {o:[ids, máx. 12], n:cantidad, t?:"c:ingots/iron" si es etiqueta, f?:id de fluido o químico, u?:"mB", p?:probabilidad 0-1, c?:1 si no se gasta, v?:[[sitio, cantidad]…] si junta varios iguales o si hay casillas vacías antes}
  -- estado: '' | 'cambiada' | 'anadida' (por ATM10)
receta_objeto(objeto TEXT, receta TEXT, rol INT)   -- rol 0 = sale de la receta, 1 = se gasta en ella. Índice (objeto, rol)
capitulo(id TEXT PRIMARY KEY, grupo TEXT, orden INT, titulo TEXT, icono TEXT, total INT, imagenes TEXT)  -- imagenes = JSON [{i,x,y,w,h,r}]
mision(id TEXT PRIMARY KEY, capitulo TEXT, x REAL, y REAL, tam REAL, forma TEXT, titulo TEXT, subtitulo TEXT, texto TEXT, icono TEXT, deps TEXT, tareas TEXT, premios TEXT, opcional INT, modo_deps TEXT)
  -- id en hexadecimal de 16 cifras en mayúsculas, como en FTB Quests. tareas/premios = JSON [{id, tipo, o?, n?, texto}]
mision_fts    -- FTS5(titulo, subtitulo, texto), unicode61 remove_diacritics 2
```

En el `html` de los tutoriales:
- Objeto citado: `<a class="obj" data-obj="powah:crystal_nitro">Nitro Crystal</a>`
- Enlace a otro tutorial: `<a class="tut" data-tut="slug">…</a>`
- Aviso ⚠️: `<span class="duda">…</span>`. Tecla: `<kbd>G</kbd>`

## Pantallas de las máquinas

`tools/mesas/plantillas/<mod>.json` dice, para cada tipo de receta, qué trozos de qué texturas forman el fondo y dónde va cada hueco, en píxeles del juego. Solo lleva coordenadas, sacadas de lo que cada mod le cuenta a JEI. `generar.mjs` dibuja los fondos al doble de tamaño con las texturas del ATM10 instalado; las posiciones van dentro de la app (`src/lib/mesas.ts`) y las reparte `src/lib/colocar.ts`, donde está explicado el formato.

```
"powah:energizing": { "tam": [160, 39], "piezas": [{ "t": "powah:textures/gui/jei/energizing.png", "u": 0, "v": 0, "w": 160, "h": 38, "x": 0, "y": 1 }],
                      "e": [[4, 5], [24, 5]], "s": [[137, 5]] }
```

- `e` y `s`: objetos que entran y salen, en el orden de la base. `fe` y `fs`: tanques. Un texto en vez de un objeto es «igual que este otro tipo»; una lista, variantes: se usa la primera en la que cabe todo.
- Sin plantilla, o si algo no cabe, se usa la mesa de crafteo o una pantalla genérica.
- `node tools/mesas/ver.mjs <mod> --foto a.png` comprueba todas sus recetas y hace una foto. Al cambiar una plantilla hay que subir `tools/formato.txt`.

En la interfaz, cualquier elemento con `data-obj="mod:objeto"` responde a la tecla de ver el crafteo (`Crafteo.svelte`).

## Órdenes de Tauri (`invoke`)

| Orden | Devuelve |
|---|---|
| `resumen()` | `{version, mods, tutoriales, objetos, recetas, misiones}` |
| `categorias()` | filas de `categoria` con `total` |
| `tutoriales()` | todos, sin `html`; `mods` ya como lista |
| `tutorial({id})` | fila completa con las listas ya convertidas |
| `mods()` | todas las filas de `mod` |
| `buscar({q})` | `{tutoriales:[{id,nombre,frase,categoria}], objetos:[{id,nombre,mod}], misiones:[{id,titulo,capitulo,icono}]}`, máximo 8, 24 y 8 |
| `objetos({q, modId, desde, cuantos})` | `{total, filas:[{id,nombre,mod}]}`; `q` y `modId` opcionales. Si `modId` no es un id exacto, vale cualquier mod que lo lleve en el id o en el nombre (`@mek`). Sin `q`, primero los de más `peso` |
| `objeto({id})` | `{id,nombre,mod,modNombre,tutorial,hace:nº,usos:nº}` o `null` |
| `nombres({ids})` | `{id: nombre}` |
| `recetas({id, rol, desde, cuantos})` | `{total, filas:[receta con las listas convertidas]}` |
| `capitulos()` | filas de `capitulo`, con la lista `misiones:[id]` |
| `misiones({capitulo})` | filas de `mision` con las listas convertidas |
| `mision({id})` | una fila, o `null` |
| `siguientes({hechas, cuantas})` | misiones aún sin hacer con las dependencias cumplidas (todas, o una si `modo_deps` es `one_…`). Orden: línea principal, continuaciones de algo hecho, el resto y, al final, los capítulos sin grupo; como mucho 4 seguidas de un capítulo |
| `preparacion()` | `{lista:bool, enMarcha:bool, texto, parte, error, instancia, version}`. `lista`: hay datos para usar la guía. `version`: la de ATM10 instalada ahora |
| `preparar()` | nada. Empieza a preparar los datos en segundo plano; si ya está en marcha, no hace nada |
| `conexion()` | `{instancia:ruta o null, instalado:bool, alDia:bool, carpetaElegida:bool}` |
| `instalar_puente()` / `quitar_puente()` | igual que `conexion()` |
| `elegir_instancia({ruta})` | igual que `conexion()`. Sin `ruta` abre el selector de carpetas de Windows (si se cancela, no cambia nada); con `ruta: ""` vuelve a buscarla sola |
| `partida()` | último estado de la partida, o `null` |
| `siempre_encima({activo})` | `bool`: cómo queda. Sin `activo`, solo lo lee |
| `ocultar()` / `salir()` | nada. `ocultar` destruye la ventana y el programa sigue en la bandeja; `salir` lo cierra |
| `lista()` | `{objeto}` o `null`. La interfaz la llama **una vez, después de suscribirse a los eventos**: devuelve el objeto pedido mientras la ventana se creaba. Hasta entonces no se emite `abrir` |
| `atajo({teclas})` | texto: el atajo en uso, o `""` si no hay o si lo tiene ocupado otro programa. Sin `teclas`, solo lo lee. `Ctrl+Alt+G` de fábrica; `teclas: ""` lo quita. Si el nuevo no vale, da error y se queda el anterior |
| `autoarranque({activo})` | `bool`: si se inicia con Windows, oculta en la bandeja. Sin `activo`, solo lo lee |

Todas las órdenes de datos dan error como texto en español (por ejemplo, si falta `atm10.db`); `desde` y `cuantos` son opcionales.

De la API de ventana de Tauri la interfaz tiene permiso para: arrastrar (`data-tauri-drag-region`), `minimize`, `toggleMaximize`, `isMaximized` y escuchar eventos (`onResized`, `listen`). Para cerrar, `ocultar()`.

Evento `partida`: el mismo objeto cada vez que cambia algo más que `t` (`null` si se cambia a una instancia sin partida). Evento `preparacion`: lo mismo que `preparacion()`, con cada avance. Evento `encima`: `bool`, cuando cambia «Siempre encima» (también desde la bandeja). Evento `abrir`: `{objeto}` cuando se pulsa la tecla de la guía dentro del juego.

Imágenes: protocolo propio `icono`, es decir `http://icono.localhost/<clave>`, con caché larga. Los recursos de `datos/mc/` van en `http://icono.localhost/mc/<ruta>`. Si la clave no existe: 404.

## Estado de la partida

El script escribe `<instancia>/local/guia-atm10/partida.json`:

```json
{"v":1,"t":1766190000000,"jugando":true,
 "jugador":{"nombre":"…","uuid":"…"},
 "mundo":{"tipo":"servidor","nombre":"nombre de la lista de servidores, nunca la IP"},
 "dimension":"minecraft:overworld","pos":[0,64,0],
 "vida":20,"vidaMax":20,"hambre":20,"armadura":0,"nivel":12,"exp":0.4,
 "ranura":0,
 "inventario":[{"h":0,"id":"minecraft:stone","n":64,"nombre":"Stone"}],
 "misiones":{"hechas":["05850541675B2493"],"total":4000},
 "pedido":{"id":"powah:crystal_nitro","t":1766190000000}}
```

- `h`: 0-8 barra rápida, 9-35 inventario, 100-103 armadura (botas a casco), 150 segunda mano.
- `vida` y `exp` como en el juego (20 = 10 corazones; `exp` de 0 a 1).
- `pedido`: último objeto pedido con la tecla de la guía; `t` cambia en cada pulsación.
- `jugando:false` al salir del mundo. La app da la partida por cerrada si `t` tiene más de 15 s.
- El archivo puede pillarse a medio escribir: si el JSON no es válido, se ignora y se reintenta.
