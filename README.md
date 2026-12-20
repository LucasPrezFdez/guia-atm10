# Guía ATM10

Programa de Windows para consultar All the Mods 10 con aspecto de Minecraft: tutoriales, recetas, misiones y el árbol de la ATM Star. Se conecta con la partida de quien esté jugando, también en servidores.

> **Este repositorio solo lleva el código.** Las texturas, la letra, los sonidos y los datos de Minecraft y de los mods no están incluidos: se generan desde tu propia instalación. Por eso tampoco hay instalador para descargar, y el que compiles no debes repartirlo.

Es un prototipo. La conexión con la partida está probada con un simulador, pero todavía no dentro del juego.

Proyecto no oficial, sin relación con Mojang, Microsoft ni el equipo de All the Mods.

## Compilarlo

Hace falta Windows, Node.js, Rust y All the Mods 10 instalado con CurseForge. También una carpeta con los tutoriales en Markdown, que no está incluida: ponla en `tutoriales/`.

Los generadores buscan ATM10 donde lo instala CurseForge. Si lo tienes en otro sitio, indícalo con estas variables de entorno o en un archivo `.env` en la raíz:

| Variable | Qué es |
|---|---|
| `ATM10_INSTANCIA` | Carpeta de la instancia de ATM10 |
| `ATM10_JUEGO` | `1.21.1.jar` de Minecraft |
| `ATM10_BIBLIOTECAS` y `ATM10_NEOFORGE` | Carpeta `libraries/net/neoforged/neoforge` (la misma en las dos) |
| `ATM10_TUTORIALES` | Carpeta de los tutoriales |

```
npm install
node tools/iconos/extraer-modelos.mjs
npm run datos
npm run iconos
npm run interfaz
npx tauri build
```

El instalador queda en `src-tauri/target/release/bundle/nsis/`.

## Usarlo

1. Ejecuta el instalador que has compilado y abre «Guía ATM10». Windows puede avisar de «editor desconocido» porque el programa no está firmado: «Más información» y «Ejecutar de todas formas».
2. Pulsa **Conectar con Minecraft**. Añade un archivo a tu ATM10: `kubejs/client_scripts/guia_atm10.js`. Se quita con «Desconectar», en Ajustes.
3. Si Minecraft estaba abierto, reinícialo. Al entrar en tu mundo o servidor aparecen tu vida, tu inventario y tus misiones.

| Tecla | Dónde | Qué hace |
|---|---|---|
| F6 | Minecraft | Abre en la guía el objeto que tienes bajo el ratón o en la mano (se cambia en Opciones > Controles) |
| Ctrl+Alt+G | En cualquier sitio | Abre o esconde la guía (se cambia en Ajustes) |
| 1-9 | Guía | Cambia de sección, como la barra rápida |
| Escribir o Ctrl+K | Guía | Buscar |
| Retroceso | Guía | Volver |

Cerrar la ventana no cierra el programa: se queda en la bandeja esperando. Para cerrarlo del todo, «Salir» en la bandeja.

## Cuando ATM10 se actualice

Los datos y las imágenes salen de tu instalación. Con la versión nueva ya puesta en CurseForge y la guía cerrada:

```
node tools/iconos/extraer-modelos.mjs   formas de algunos objetos → tools/iconos/modelos-entidad.json
npm run datos       tutoriales, recetas y misiones   → datos/atm10.db
npm run iconos      imágenes de objetos y mods       → datos/iconos.db
npm run interfaz    botones, letra y sonidos         → public/mc/
npx tauri build     instalador nuevo                 → src-tauri/target/release/bundle/nsis/
```

`node tools/datos/comprobar.mjs` avisa si falta algo. Si editas un tutorial, basta con `npm run datos` y compilar.

## Cómo está hecho

| Carpeta | Contenido |
|---|---|
| `src/` | Interfaz (Svelte 5) |
| `src-tauri/` | Programa (Rust, Tauri 2): base de datos, bandeja, atajo y lectura de la partida |
| `puente/` | Script que va dentro de Minecraft y un simulador para probar sin abrir el juego |
| `tools/` | Generadores de datos, imágenes e interfaz |
| `CONTRATO.md` | Formato de los datos y de los mensajes entre las piezas |

El script escribe el estado en `<ATM10>/local/guia-atm10/partida.json` y la guía lee ese archivo. No usa internet, no manda nada al servidor y no apunta su dirección.

Para probar la partida sin Minecraft: `node puente/simulador.mjs <carpeta de instancia falsa>/local/guia-atm10`.

## Licencia

El código tiene licencia [MIT](LICENSE): puedes usarlo, cambiarlo y compartirlo. No cubre nada de Minecraft ni de los mods, que es de sus autores.
