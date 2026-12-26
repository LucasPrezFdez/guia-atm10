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

## Fichas

`src/lib/caza/caza.json` (caza de bosses: el orden y la guía de cada uno), `src/lib/bosses.json` (jefes) y `src/lib/conceptos.json` (lo que no es un objeto pero hay que saber hacer) están escritos a mano y van dentro de la app. Las cifras de los jefes salen del código, la configuración y los botines de ATM10 8.7: hay que repasarlas al actualizar el modpack. `node tools/datos/comprobar-fichas.mjs` avisa si citan algo que ya no existe o si dos fichas usan el mismo nombre.

`src/lib/ars/` es la guía de hechizos de Ars Nouveau: `glifos.json` (fichas con sus medidas), `lanzadores.json` (objetos que lanzan hechizos), `mana.json` (reglas, maná y focos), `hechizos.json` (hechizos hechos) y `motor.ts`, con las reglas del mod: qué se puede juntar, cuánto cuesta, qué hace y dónde cabe. Las cifras salen del código y la configuración de ATM10 8.7: hay que repasarlas al actualizar. `npm run comprobar-ars` valida cada hechizo con ese mismo motor.

`src/lib/equipo/` son las armaduras: `conjuntos.json` (piezas con sus atributos, pasivas y bonus), `mejoras.json` (hilos, módulos, augments…), `reglas.json` (gemas, afijos, encantamientos y atributos), `plan.json` (los pasos de la armadura de Unobtainium), `de-serie.json` (equipos con los que se empieza) y `motor.ts`, que lo suma todo. Las cifras salen del código y la configuración de ATM10 8.7: hay que repasarlas al actualizar. Los equipos de cada uno se guardan en `localStorage` con la clave `equipos`. `npm run comprobar-equipo` avisa si falta alguna armadura de las etiquetas del modpack.

- Claves: `b/<jefe>`, `c/<concepto>`, `o/<objeto>`, `t/<tutorial>[#sección]`. Cualquier elemento con `data-ficha` abre la ventana rápida con un clic o con la tecla de crafteo; con `data-obj`, solo con la tecla.
- `alias` vale en todos los tutoriales y `porTutorial` solo en el suyo; los dos mandan sobre el enlace que sale solo del nombre.
- En los tutoriales enlaza `enlazaHoja` al pintarlos (`src/lib/fichas.svelte.ts`); en el resto de textos, el componente `Texto`.

## Preparación

Ni el repositorio ni el instalador llevan material de Minecraft. `tools/preparar.mjs` lanza todos los generadores y, al acabar, escribe `datos/listo.json` con el número de `tools/formato.txt`; sin ese archivo, o con otro número, la app vuelve a preparar los datos.

En la app instalada, Node y los generadores están en `generador/` y los datos van a `%LOCALAPPDATA%/dev.guiaatm10.app/datos`. Se hacen en `datos.nuevos` y solo sustituyen a los anteriores si todo sale bien. Si el cambio se corta o no se puede hacer, los nuevos se conservan y se estrenan al reintentar o al volver a arrancar. Los detalles quedan en `preparacion.log`.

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
  -- id = slug en minúsculas sin tildes; indice = JSON [{id,texto}] con los h2; dificultad = Fácil | Media | Difícil; mods = JSON [modid]; objetos = JSON [itemid] de los más citados (máx. 24)
tutorial_fts  -- FTS5(nombre, frase, buscar, texto), unicode61 remove_diacritics 2, rowid = rowid de tutorial
mod(id TEXT PRIMARY KEY, nombre TEXT, version TEXT, autor TEXT, descripcion TEXT, tutorial TEXT, objetos INT, recetas INT)
objeto(id TEXT PRIMARY KEY, nombre TEXT, mod TEXT, bloque INT, peso INT)   -- peso: cuántas recetas y tutoriales lo citan; ordena las búsquedas
objeto_fts    -- FTS5(nombre, id), tokenize='trigram', rowid = rowid de objeto
receta(id TEXT PRIMARY KEY, tipo TEXT, titulo TEXT, maquina TEXT, mod TEXT, ancho INT, alto INT, entradas TEXT, salidas TEXT, notas TEXT, estado TEXT)
  -- titulo: nombre legible del tipo («Crafting», «Energizing Orb»). maquina: id del objeto donde se hace
  -- ancho/alto: tamaño de la rejilla si tiene forma; 0 si no
  -- entradas: JSON de huecos (null = vacío). salidas: JSON de huecos. notas: JSON de textos («10.000 FE»)
  -- hueco = {o:[ids, máx. 12], n:cantidad, t?:"c:ingots/iron" si es etiqueta, f?:id de fluido o químico, u?:"mB", p?:probabilidad 0-1, c?:1 si no se gasta, m?:total de objetos que acepta si «o» se cortó a 12, v?:[[sitio, cantidad]…] si junta varios iguales o si hay casillas vacías antes}
  -- estado: '' | 'cambiada' | 'anadida' (por ATM10)
receta_objeto(objeto TEXT, receta TEXT, rol INT)   -- rol 0 = sale de la receta, 1 = se gasta en ella. Índice (objeto, rol)
  -- los huecos con más de 64 objetos solo guardan aquí los 12 visibles; el resto, por grupo
origen(objeto TEXT PRIMARY KEY, corto TEXT, lista TEXT)   -- de dónde sale además de sus recetas. corto: una línea; vacío si se fabrica y nada es más claro que la receta
  -- lista = JSON [{t:clase, x:texto, d?:detalle, o?:objeto, e?:entidad, q?:misión, c?:capítulo, mas?:cuántos parecidos no se enseñan}]
  -- t: propio | igual | mundo | bicho | picar | cofre | cepillar | trueque | pesca | esquilar | sniffer | regalo | gato | mision | nota
  -- los textos a mano («propio») están en tools/datos/origenes.json: {objeto: texto}
objeto_grupo(objeto TEXT, grupo INT)   -- miembros de cada grupo grande (tablones, lana…)
grupo_receta(grupo INT, receta TEXT)   -- recetas que lo gastan. Usos = receta_objeto (rol 1) UNION grupos
capitulo(id TEXT PRIMARY KEY, grupo TEXT, orden INT, titulo TEXT, icono TEXT, total INT, imagenes TEXT)  -- imagenes = JSON [{i,x,y,w,h,r}]
mision(id TEXT PRIMARY KEY, capitulo TEXT, x REAL, y REAL, tam REAL, forma TEXT, titulo TEXT, subtitulo TEXT, texto TEXT, icono TEXT, deps TEXT, tareas TEXT, premios TEXT, opcional INT, modo_deps TEXT, invisible INT)
  -- invisible: 1 = no sale en el mapa del juego. No se propone, ni se busca, ni se pinta, pero cuenta en dependencias y totales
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

## Ruta y consejos

`src/lib/ruta.json`, escrito a mano. Etapa: `{id, nombre, icono, resumen, objetivos, consejos, evita, lista}`. Objetivo: `{id, texto, porque, objeto?, misiones?, tutorial?}`; está hecho si lo está **cualquiera** de sus `misiones` o si se marca a mano (`ruta-hechos` en localStorage, por `id`: no cambiarlos). Consejo: `{texto, cuando?: {dimension?, vidaBaja?, hambreBaja?, etapa?}, tutorial?}`. Al cambiarlo o al actualizar ATM10: `node tools/datos/comprobar-ruta.mjs`.

## Órdenes de Tauri (`invoke`)

| Orden | Devuelve |
|---|---|
| `resumen()` | `{version, mods, tutoriales, objetos, recetas, misiones}` |
| `categorias()` | filas de `categoria` con `total` |
| `tutoriales()` | todos, sin `html`; `mods` ya como lista |
| `tutorial({id})` | fila completa con las listas ya convertidas |
| `mods()` | todas las filas de `mod` |
| `buscar({q})` | `{tutoriales:[{id,nombre,frase,categoria}], objetos:[{id,nombre,mod}], misiones:[{id,titulo,capitulo,icono}]}`, máximo 8, 24 y 8. Entiende palabras corrientes en español (`DICCIONARIO` en `datos.rs`), igual que `objetos` |
| `objetos({q, modId, desde, cuantos})` | `{total, filas:[{id,nombre,mod}]}`; `q` y `modId` opcionales. Si `modId` no es un id exacto, vale cualquier mod que lo lleve en el id o en el nombre (`@mek`). Sin `q`, primero los de más `peso` |
| `objeto({id})` | `{id,nombre,mod,modNombre,tutorial,hace:nº,usos:nº}` o `null` |
| `nombres({ids})` | `{id: nombre}` |
| `origen({id})` | `{corto, lista}` o `null`: de dónde sale además de sus recetas |
| `consigue({ids})` | `{id: corto}`, solo los que tienen resumen |
| `llamados({nombres})` | `{nombre: id}` del objeto que se llama así, sin mirar mayúsculas |
| `recetas({id, rol, desde, cuantos})` | `{total, filas:[receta con las listas convertidas]}` |
| `capitulos()` | filas de `capitulo`, con la lista `misiones:[id]` |
| `misiones({capitulo})` | filas de `mision` con las listas convertidas |
| `mision({id})` | una fila, o `null` |
| `siguientes({hechas, cuantas})` | misiones aún sin hacer con las dependencias cumplidas (todas, o una si `modo_deps` es `one_…`). Orden: línea principal (de menos a más avanzadas), continuaciones de algo hecho, el resto (primero lo que más misiones abre) y, al final, los capítulos sin grupo; como mucho 4 seguidas de un capítulo. Mientras quede algo del primer capítulo principal, solo salen la línea principal y las continuaciones |
| `preparacion()` | `{lista:bool, enMarcha:bool, texto, parte, error, instancia, version}`. `lista`: hay datos para usar la guía. `version`: la de ATM10 instalada ahora |
| `preparar()` | nada. Empieza a preparar los datos en segundo plano; si ya está en marcha, no hace nada |
| `conexion()` | `{instancia:ruta o null, instalado:bool, alDia:bool, carpetaElegida:bool}` |
| `instalar_puente()` / `quitar_puente()` | igual que `conexion()`. `quitar_puente` da error si el script no es el nuestro |
| `elegir_instancia({ruta})` | igual que `conexion()`. Sin `ruta` abre el selector de carpetas de Windows (si se cancela, no cambia nada); con `ruta: ""` vuelve a buscarla sola. Quita el script de la instancia anterior; si no puede, lo reintenta más adelante |
| `partida()` | último estado de la partida, o `null` |
| `siempre_encima({activo})` | `bool`: cómo queda. Sin `activo`, solo lo lee |
| `ocultar()` / `salir()` | nada. `ocultar` destruye la ventana y el programa sigue en la bandeja; `salir` lo cierra |
| `lista()` | `{objeto}` o `null`. La interfaz la llama **una vez, después de suscribirse a los eventos**: devuelve el objeto pedido mientras la ventana se creaba. Hasta entonces no se emite `abrir` |
| `atajo({teclas})` | texto: el atajo en uso, o `""` si no hay o si lo tiene ocupado otro programa. Sin `teclas`, solo lo lee. `Ctrl+Alt+G` de fábrica; `teclas: ""` lo quita. Si el nuevo no vale, da error y se queda el anterior |
| `autoarranque({activo})` | `bool`: si se inicia con Windows, oculta en la bandeja. Sin `activo`, solo lo lee |

Todas las órdenes de datos dan error como texto en español (por ejemplo, si falta `atm10.db`); `desde` y `cuantos` son opcionales.

De la API de ventana de Tauri la interfaz tiene permiso para: arrastrar (`data-tauri-drag-region`), `minimize`, `toggleMaximize`, `isMaximized` y escuchar eventos (`onResized`, `listen`). Para cerrar, `ocultar()`.

Evento `partida`: el mismo objeto cada vez que cambia algo más que `t` (`null` si se cambia a una instancia sin partida). Evento `preparacion`: lo mismo que `preparacion()`, con cada avance. Evento `encima`: `bool`, cuando cambia «Siempre encima» (también desde la bandeja). Evento `abrir`: `{objeto}` cuando se pulsa la tecla de la guía dentro del juego.

Imágenes: protocolo propio `icono`, es decir `http://icono.localhost/<clave>`, con `no-cache` para que tras preparar los datos no salgan las de antes (503 mientras se cambian). Los recursos de `datos/mc/` van en `http://icono.localhost/mc/<ruta>`. Si la clave no existe: 404.

Al desinstalar, `guia-atm10.exe --quitar-script` quita el script de Minecraft (solo el nuestro) y termina sin abrir nada.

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
- `misiones`: `null` hasta que llegan del servidor.
- `pedido`: último objeto pedido con la tecla de la guía; `t` cambia en cada pulsación. Se ignora si tiene más de 15 s.
- Se escribe como mucho una vez por segundo si algo cambia, cada 5 s si solo se mueve y cada 10 s si no pasa nada. Si falla, reintenta a los 4 s y, desde el tercer fallo, cada 30 s.
- `jugando:false` al salir del mundo. La app da la partida por cerrada si `t` tiene más de 15 s.
- El archivo puede pillarse a medio escribir: si el JSON no es válido, se ignora y se reintenta.
