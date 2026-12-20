// Lo que cambia de un PC a otro. Las variables ATM10_* se pueden poner en un archivo .env en la raíz, que no se sube.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const env = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);

/** Carpeta donde CurseForge instala Minecraft si no se cambia. */
export const CURSEFORGE = `${homedir().replaceAll('\\', '/')}/curseforge/minecraft`;
