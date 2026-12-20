// Hace el instalador que se reparte y comprueba que el programa no lleva rutas del PC donde se compila.
//   node tools/instalador.mjs [opciones para «tauri build»]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROYECTO } from './entorno.mjs';

const casa = os.homedir(), salida = path.join(PROYECTO, 'src-tauri/target/reparto');
const env = { ...process.env, CARGO_TARGET_DIR: salida, CARGO_ENCODED_RUSTFLAGS: `--remap-path-prefix=${casa}=~` };
execFileSync(process.execPath, [path.join(PROYECTO, 'node_modules/@tauri-apps/cli/tauri.js'), 'build', ...process.argv.slice(2)], { cwd: PROYECTO, env, stdio: 'inherit' });

// Los textos del programa pueden estar en UTF-8 o en UTF-16
const programa = fs.readFileSync(path.join(salida, 'release/guia-atm10.exe'));
for (const x of [casa, casa.replaceAll('\\', '/'), path.basename(casa) + '\\', os.hostname()]) for (const c of ['utf8', 'utf16le']) if (programa.includes(Buffer.from(x, c))) throw new Error(`El programa lleva dentro «${x}»`);

const carpeta = path.join(salida, 'release/bundle/nsis');
const hecho = fs.readdirSync(carpeta).filter((f) => f.endsWith('.exe')).map((f) => path.join(carpeta, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const final = path.join(PROYECTO, 'Guia-ATM10-Instalador.exe');
fs.copyFileSync(hecho, final);
console.log(`${path.basename(hecho)} → ${path.basename(final)}: ${(fs.statSync(final).size / 1e6).toFixed(0)} MB`);
