# Guía ATM10

Programa de Windows para consultar All the Mods 10 con aspecto de Minecraft: 228 tutoriales en español, qué hace cada encantamiento, todas las recetas, las misiones y el árbol de la ATM Star. Se conecta con tu partida, también en servidores.

## [⬇ Descargar el instalador](https://github.com/LucasPrezFdez/guia-atm10/releases/latest/download/Guia-ATM10-Instalador.exe)

Necesitas Windows 10 u 11 (64 bits) y **All the Mods 10 instalado** y abierto al menos una vez.

1. Descarga el instalador y ábrelo. Windows puede avisar de «editor desconocido» porque el programa no está firmado: «Más información» y «Ejecutar de todas formas».
2. Abre **Guía ATM10**. La primera vez saca las recetas, las misiones y las imágenes de tu propio ATM10. Tarda unos minutos y no cambia nada del juego.
3. Pulsa **Conectar con Minecraft** para ver tu vida, tu inventario y tus misiones en directo. Añade un archivo a tu ATM10, `kubejs/client_scripts/guia_atm10.js`, que se quita en Ajustes. Si Minecraft estaba abierto, reinícialo.

Está probado con ATM10 8.7 instalado desde CurseForge. Con otro lanzador, elige tú la carpeta del modpack cuando la pida.

## Usarlo

| Tecla | Dónde | Qué hace |
|---|---|---|
| F6 | Minecraft | Abre en la guía el objeto que tienes bajo el ratón o en la mano (se cambia en Opciones > Controles) |
| Ctrl+Alt+G | En cualquier sitio | Abre o esconde la guía (se cambia en Ajustes) |
| 1-9 | Guía | Cambia de sección, como la barra rápida |
| 0 | Guía | Abre Guardados |
| Shift | Guía, con el ratón sobre un objeto | Enseña cómo se hace (se cambia en Ajustes) |
| Escribir o Ctrl+K | Guía | Buscar |
| Retroceso | Guía | Volver |

Cerrar la ventana no cierra el programa: se queda en la bandeja esperando. Para cerrarlo del todo, «Salir» en la bandeja.

**Ruta a la ATM Star:** desde el inicio. Diez etapas con qué hacer, por qué, qué evitar y cuándo seguir. Con la partida conectada, los objetivos se marcan solos según tus misiones; también puedes marcarlos a mano. El inicio enseña tu siguiente paso y un consejo según tu etapa, la dimensión en la que estás, tu vida y tu hambre.

**Guardados:** pulsa la estrella de los mods que te interesen. No hay límite. El cofre de abajo a la izquierda los enseña todos, y ahí eliges cuáles van en las teclas 7 y 8 de la barra.

**Ver el crafteo:** pon el ratón sobre cualquier objeto y pulsa Shift. Sale la mesa de crafteo, o la pantalla de la máquina del mod, con cada cosa en su casilla. Mantén la tecla para echar un vistazo, o dale un toque para dejarlo abierto y seguir con los ingredientes. La rueda del ratón pasa de una receta a otra.

**Bosses:** desde el inicio. Vida, daño, armadura, ataques, fases, botín y cómo ganar a cada jefe. En los tutoriales, las misiones y la ruta sus nombres salen en rojo: pasa el ratón para ver las cifras y pulsa para abrir la ficha.

**Caza de bosses:** desde el inicio. Los bosses del modpack en el orden en que conviene matarlos, cada uno con su guía: qué llevar, cómo encontrarlo, un plano con el camino hasta su sala, cómo invocarlo, qué hacer en la pelea y qué ganas.

**¿Cómo se hace?:** desde el inicio. Lo que no tiene receta: máquinas que se montan, rituales, dimensiones, estructuras y unidades. En los tutoriales sale subrayado con puntos y se abre con un clic. Y cada objeto dice también qué bicho lo suelta, en qué cofres sale o a qué altura está su mena.

**Hechizos de Ars Nouveau:** desde el inicio. Hechizos ya hechos por temas, con su maná, su daño, lo que hace cada glifo y en qué libros, bastones, armas y torretas caben. **Crea el tuyo** comprueba cualquier combinación con las reglas del juego y calcula lo mismo con tu equipo. También tienen ficha los 188 glifos y todos los objetos que lanzan hechizos.

**Armaduras y equipo:** desde el inicio. **Configurar** monta un equipo pieza a pieza, con sus encantamientos, hilos, módulos, gemas y afijos, y enseña al momento las estadísticas, las pasivas y cuánto te hace un golpe; se guardan todos los que quieras y se comparan entre sí. **Mi armadura** es la de Unobtainium por pasos. También están todas las armaduras del modpack y todo lo que se les puede poner. Con la partida conectada, trae las piezas que llevas puestas.

**Encantamientos:** desde el inicio. Elige qué quieres encantar (espada, pico, casco…) y pulsa los niveles de cada uno para ver cuánto da. El botón **Mesa al 100** enseña en una maqueta dónde va cada estantería.

**Cuando actualices ATM10**, entra en Ajustes y pulsa «Preparar otra vez».

**Privacidad:** no usa internet, no manda nada al servidor y no apunta su dirección. Todo se queda en tu PC.

## Qué lleva y qué no

Ni el repositorio ni el instalador llevan texturas, letra, sonidos o datos de Minecraft y de los mods: cada uno los saca de su instalación. **No repartas la carpeta `datos`** que se crea en tu PC, porque esa sí los lleva.

Proyecto no oficial, sin relación con Mojang, Microsoft ni el equipo de All the Mods.

## Compilarlo

Hace falta Windows, Node.js 24, Rust y ATM10 instalado. También una carpeta `tutoriales/` con los tutoriales en Markdown, que no está en el repositorio.

```
npm install
npm run preparar      saca los datos de tu ATM10 → datos/
npm run empaquetar    reúne lo que lleva el instalador → src-tauri/generador/
npx tauri dev         abre la app para desarrollar
npm run instalador    hace el instalador → Guia-ATM10-Instalador.exe
```

Los generadores buscan ATM10 donde lo instala CurseForge. Si lo tienes en otro sitio, indícalo con variables de entorno o en un archivo `.env` en la raíz:

| Variable | Qué es |
|---|---|
| `ATM10_INSTANCIA` | Carpeta de la instancia de ATM10 |
| `ATM10_JUEGO` | `1.21.1.jar` de Minecraft |
| `ATM10_BIBLIOTECAS` | Carpeta `libraries/net/neoforged/neoforge` |
| `ATM10_RECURSOS` | Carpeta `assets` de Minecraft |
| `ATM10_TUTORIALES` | Carpeta de los tutoriales |
| `ATM10_SALIDA` | Dónde dejar los datos generados |

Para repetir solo una parte: `npm run datos`, `npm run iconos` o `npm run interfaz`. `node tools/datos/comprobar.mjs` avisa si falta algo y `node tools/datos/comprobar-ruta.mjs` y `node tools/datos/comprobar-fichas.mjs`, si la ruta o las fichas citan algo que ya no existe. `npm run comprobar-ars` repasa que todos los hechizos se puedan escribir en el juego y quepan donde se recomienda, y `npm run comprobar-equipo`, que no falte ninguna armadura. Si un cambio necesita que todo el mundo prepare los datos de nuevo, sube el número de `tools/formato.txt`.

| Carpeta | Contenido |
|---|---|
| `src/` | Interfaz (Svelte 5) |
| `src-tauri/` | Programa (Rust, Tauri 2): base de datos, bandeja, atajo, preparación y lectura de la partida |
| `puente/` | Script que va dentro de Minecraft y un simulador para probar sin abrir el juego |
| `tools/` | Generadores de datos, imágenes e interfaz |
| `CONTRATO.md` | Formato de los datos y de los mensajes entre las piezas |

El script escribe el estado en `<ATM10>/local/guia-atm10/partida.json` y la guía lee ese archivo. Para probarlo sin Minecraft: `node puente/simulador.mjs <carpeta de instancia falsa>/local/guia-atm10`.

## Licencia

El código tiene licencia [MIT](LICENSE): puedes usarlo, cambiarlo y compartirlo. No cubre nada de Minecraft ni de los mods, que es de sus autores. El instalador incluye [Node.js](https://nodejs.org), [sharp](https://sharp.pixelplumbing.com), marked y opentype.js, cada uno con su licencia.
