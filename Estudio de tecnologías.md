# App de consulta para ATM10: estudio de tecnologías

Fecha: 20/12/2026. Pack: ATM10 8.7 (Minecraft 1.21.1, NeoForge).

## Conclusión

**Tauri 2 + Svelte 5 + SQLite, conectada al juego con un script de KubeJS.**

| Pieza | Elección | Por qué |
|---|---|---|
| Programa | **Tauri 2** (Rust) | En segundo plano baja a 4 MB. |
| Interfaz | **Svelte 5** + Vite + TypeScript | Animaciones y transiciones incluidas. Preact también valdría |
| Datos y buscador | **SQLite con FTS5** | Busca en 48.019 recetas en 1,4 ms o menos sin cargarlas en la ventana |
| Mapa de misiones | **Canvas 2D**; PixiJS solo si va lento | Son unas 4.900 misiones: demasiadas para un elemento HTML por cada una |
| Árbol de recetas | **SVG** | Pocos nodos, fácil de animar y de pulsar |
| Conexión con la partida | **Script de cliente de KubeJS** que escribe un JSON | Sin compilar ningún mod y sin abrir puertos |

## Consumo medido

Prototipos con los datos reales (222 tutoriales y 48.019 recetas) y 300 tarjetas en pantalla. Es RAM privada en uso, sumando todos los procesos de cada programa.

| Prototipo | Ventana abierta | En segundo plano | Tamaño |
|---|---|---|---|
| **Tauri + SQLite** | **79-88 MB** | **4 MB** | 8,6 MB + 28,5 MB de base de datos |
| Tauri con los datos en la página | 108-110 MB | 3-4 MB | 7,8 MB + 9,1 MB de datos |
| Electron 45 | 129 MB | 57 MB | 358 MB |
| Nativa (egui) | 123 MB | no medido | 4,2 MB |

- «En segundo plano» significa destruir la ventana y dejar vivo solo el programa. Minimizar no ahorra nada.
- Reabrir la ventana con 300 tarjetas pintadas tarda 0,45-0,49 s.
- CPU en reposo: 0 % en Tauri y Electron. egui marcó 5,6 %, en un prototipo sin optimizar.
- La app real gastará más que estos prototipos: no llevan iconos ni diseño.
- Son una o dos pasadas por prototipo, sin el juego abierto.

**Lección:** con la ventana abierta, Tauri y Electron se parecen bastante. El ahorro viene de cerrar la ventana de verdad y de dejar los datos fuera de la página.

## Cómo se vincula con la partida

Tiene que funcionar también en un **servidor**. Por eso no sirve leer la carpeta de guardado: en un servidor, ese mundo no está en el PC del jugador.

| Vía | ¿En servidor? | Qué da | Veredicto |
|---|---|---|---|
| **Script de cliente de KubeJS** | Sí | Misiones, inventario, objeto en la mano, dimensión, posición, recetas y teclas propias | **Elegida** |
| Mod propio de NeoForge | Sí | Todo lo anterior y más integración con JEI | Fase posterior, si el script se queda corto |
| Servidor web de KubeJS (ya incluido, apagado) | Sí | Iconos ya dibujados, traducciones y etiquetas. Nada del jugador | Útil una vez, para sacar los iconos |
| Leer la carpeta de guardado | No | Misiones, estadísticas e inventario, solo al guardar | Descartada |
| Leer los registros | Sí | Casi nada | Descartada |

**Por qué me fío del script:** el propio pack trae `kubejs/client_scripts/att_rpc.js`, que lee en directo las misiones completadas a través de `ClientQuestFile` para enseñarlas en Discord.

**Cómo funcionaría:**
1. El script escribe un JSON pequeño cuando algo cambia, como mucho una vez por segundo.
2. La app vigila ese archivo y actualiza la ventana.
3. El JSON lleva jugador y servidor o mundo, así que la app cambia sola de perfil según quién juegue y dónde.

**Recetas reales:** en la 1.21.1 el servidor envía todas las recetas al cliente (se dejó de hacer en la 1.21.2). El script podría exportarlas y sustituir a las simuladas de `Mods/_recetas`.

## Alternativa sin app: GuideME

GuideME ya está en el pack. Permite crear una guía completa con un resource pack, en Markdown, con recetas, escenas 3D, buscador y la tecla `G` sobre un objeto.

- **A favor:** no abre ningún programa aparte y los tutoriales ya están en Markdown.
- **En contra:** aspecto de libro, sin progreso de la partida ni diseño libre.

Es un buen complemento, pero no da la app visual que se busca.

## Descartadas

- **Electron:** 358 MB de programa y 57 MB en segundo plano.
- **Nativa (egui):** no gastó menos y cuesta mucho más que quede bonita.
- **Navegador incrustado en Minecraft:** metería un Chromium dentro del juego, que ya va justo de memoria.
- **Web en internet:** no puede leer la partida sin un programa local que haga de puente.

## Riesgos

1. **Nada se ha probado dentro del juego.** Lo primero es probar el script en el servidor.
2. **Actualizar el pack puede borrar el script:** CurseForge descarta los cambios propios al cambiar de versión. La app debería detectarlo y volver a ponerlo.
3. **Compartir la app:** las texturas y los scripts del pack tienen derechos de autor. Cada usuario debe generar los iconos desde su propia instalación, y el script se escribe de cero, sin copiar `att_rpc.js`.
4. **Ventana encima del juego:** debería funcionar porque está el mod Borderless, pero no está comprobado.
5. **No se ve todo:** el contenido de cofres o de la red de AE2 solo llega al cliente al abrirlos.

## Orden propuesto

1. **Puente:** script mínimo, probado en el servidor. Si falla, se pasa a un mod propio.
2. **App base:** buscador, fichas de mods y recetas con iconos.
3. **Vinculación:** misiones hechas, qué toca ahora y qué falta para fabricar algo.
4. **Lo más visual:** mapa de misiones y árbol de recetas hasta la ATM Star.
5. **Opcional:** la misma interfaz en el móvil por la Wi-Fi, como segunda pantalla.

## Fuentes

- Archivos del pack instalado: KubeJS 2101.7.2, FTB Quests 2101.1.40, GuideME 21.1.22 y `att_rpc.js`.
- [Código del servidor web de KubeJS](https://raw.githubusercontent.com/KubeJS-Mods/KubeJS/2101/src/main/java/dev/latvian/mods/kubejs/web/local/client/KubeJSClientWeb.java)
- [NeoForge 21.2: las recetas dejan de enviarse al cliente](https://neoforged.net/news/21.2release/)
- [GuideME: guías con resource packs](https://guideme.appliedenergistics.org/data-driven-guides) y [tecla G](https://guideme.appliedenergistics.org/open-guide-hotkey)
- [CurseForge: cambiar la versión de un modpack](https://support.curseforge.com/support/solutions/articles/9000206622)
- Comparativas publicadas de Tauri y Electron, que se contradicen: [42 frente a 168 MB](https://tech-insider.org/tauri-vs-electron-2026/) y [109 frente a 128 MB](https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/)
