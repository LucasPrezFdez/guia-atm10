// Único módulo que habla con el programa (Tauri)
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type * as T from './tipos';

export const api = {
  resumen: () => invoke<T.Resumen>('resumen'),
  categorias: () => invoke<T.Categoria[]>('categorias'),
  tutoriales: () => invoke<T.Tutorial[]>('tutoriales'),
  tutorial: (id: string) => invoke<T.TutorialCompleto | null>('tutorial', { id }),
  mods: () => invoke<T.Mod[]>('mods'),
  buscar: (q: string) => invoke<T.Resultados>('buscar', { q }),
  objetos: (p: { q?: string; modId?: string; desde: number; cuantos: number }) => invoke<{ total: number; filas: T.Objeto[] }>('objetos', p),
  objeto: (id: string) => invoke<T.ObjetoDetalle | null>('objeto', { id }),
  nombres: (ids: string[]) => invoke<Record<string, string>>('nombres', { ids }),
  origen: (id: string) => invoke<T.Origen | null>('origen', { id }),
  consigue: (ids: string[]) => invoke<Record<string, string>>('consigue', { ids }),
  llamados: (nombres: string[]) => invoke<Record<string, string>>('llamados', { nombres }),
  recetas: (id: string, rol: 0 | 1, desde = 0, cuantos = 20) => invoke<{ total: number; filas: T.Receta[] }>('recetas', { id, rol, desde, cuantos }),
  capitulos: () => invoke<T.Capitulo[]>('capitulos'),
  misiones: (capitulo: string) => invoke<T.Mision[]>('misiones', { capitulo }),
  mision: (id: string) => invoke<T.Mision | null>('mision', { id }),
  siguientes: (hechas: string[], cuantas: number) => invoke<T.Mision[]>('siguientes', { hechas, cuantas }),
  preparacion: () => invoke<T.Preparacion>('preparacion'),
  preparar: () => invoke('preparar'),
  conexion: () => invoke<T.Conexion>('conexion'),
  instalarPuente: () => invoke<T.Conexion>('instalar_puente'),
  quitarPuente: () => invoke<T.Conexion>('quitar_puente'),
  elegirInstancia: (ruta?: string) => invoke<T.Conexion>('elegir_instancia', { ruta }),
  partida: () => invoke<T.Partida | null>('partida'),
  siempreEncima: (activo?: boolean) => invoke<boolean>('siempre_encima', { activo }),
  ocultar: () => invoke('ocultar'),
  salir: () => invoke('salir'),
  lista: () => invoke<{ objeto: string } | null>('lista'),
  atajo: (teclas?: string) => invoke<string>('atajo', { teclas }),
  autoarranque: (activo?: boolean) => invoke<boolean>('autoarranque', { activo }),
  alCambiarPartida: (f: (p: T.Partida | null) => void) => listen<T.Partida | null>('partida', (e) => f(e.payload)),
  alPreparar: (f: (p: T.Preparacion) => void) => listen<T.Preparacion>('preparacion', (e) => f(e.payload)),
  alAbrir: (f: (objeto: string) => void) => listen<{ objeto: string }>('abrir', (e) => f(e.payload.objeto)),
  alCambiarEncima: (f: (activo: boolean) => void) => listen<boolean>('encima', (e) => f(e.payload)),
  minimizar: () => getCurrentWindow().minimize(),
  maximizar: () => getCurrentWindow().toggleMaximize(),
};

/** Dirección de una imagen de datos/iconos.db */
export const icono = (clave: string) => 'http://icono.localhost/' + clave.split('/').map(encodeURIComponent).join('/');
