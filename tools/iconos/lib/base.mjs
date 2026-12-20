// Escritura de iconos.db: cada imagen distinta se guarda una sola vez.
// `icono(clave, tipo, datos)` es una vista, así que se consulta igual que una tabla.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export class Base {
  constructor(destino) {
    this.destino = destino;
    this.temporal = `${destino}.nuevo`;
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.rmSync(this.temporal, { force: true });
    this.db = new DatabaseSync(this.temporal);
    this.db.exec(`PRAGMA page_size=${process.env.PAGINA ?? 8192}; PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
      CREATE TABLE imagen(id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, datos BLOB NOT NULL);
      CREATE TABLE clave(clave TEXT PRIMARY KEY, imagen INTEGER NOT NULL) WITHOUT ROWID;
      CREATE VIEW icono AS SELECT c.clave AS clave, i.tipo AS tipo, i.datos AS datos FROM clave c JOIN imagen i ON i.id = c.imagen;
      BEGIN`);
    this.imagen = this.db.prepare('INSERT INTO imagen(tipo, datos) VALUES (?, ?)');
    this.clave = this.db.prepare('INSERT OR REPLACE INTO clave VALUES (?, ?)');
    this.vistas = new Map();
  }

  meter(clave, datos, tipo = 'image/webp') {
    const h = createHash('sha1').update(datos).digest('latin1');
    let id = this.vistas.get(h);
    if (!id) { id = Number(this.imagen.run(tipo, datos).lastInsertRowid); this.vistas.set(h, id); }
    this.clave.run(clave, id);
  }

  /** Trae de la base anterior lo que no se va a generar ahora. */
  conservar(tipos) {
    if (!fs.existsSync(this.destino)) return;
    const vieja = new DatabaseSync(this.destino, { readOnly: true });
    for (const r of vieja.prepare('SELECT clave, tipo, datos FROM icono').iterate()) if (!tipos.includes(r.clave.split('/')[0])) this.meter(r.clave, r.datos, r.tipo);
    vieja.close();
  }

  /** Claves que tenía la base anterior y la nueva no. */
  perdidas() {
    if (!fs.existsSync(this.destino)) return [];
    const vieja = new DatabaseSync(this.destino, { readOnly: true });
    const hay = this.db.prepare('SELECT 1 FROM clave WHERE clave = ?');
    const r = vieja.prepare('SELECT clave FROM icono').all().map((x) => x.clave).filter((k) => !hay.get(k));
    vieja.close();
    return r;
  }

  async cerrar() {
    this.db.exec('COMMIT; VACUUM; ANALYZE');
    this.db.close();
    for (let i = 0; ; i++) {
      try { fs.renameSync(this.temporal, this.destino); return; } catch (e) {
        if (i > 60) throw e; // la app la tiene abierta: se espera un rato
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }
}
