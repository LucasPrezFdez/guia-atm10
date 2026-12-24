export type Hueco = { o?: string[]; n?: number; t?: string; f?: string; u?: string; p?: number; c?: number; m?: number; v?: [number, number][] } | null;
/** Un sitio de donde sale un objeto. `d`: detalle; `e`: entidad que lo suelta; `q` y `c`: misión y capítulo; `mas`: cuántos parecidos no se enseñan. */
export type Sitio = {
  t: 'propio' | 'igual' | 'mundo' | 'bicho' | 'picar' | 'cofre' | 'cepillar' | 'trueque' | 'pesca' | 'esquilar' | 'sniffer' | 'regalo' | 'gato' | 'mision' | 'nota';
  x: string; d?: string; o?: string; e?: string; q?: string; c?: string; mas?: number;
};
export type Origen = { corto: string; lista: Sitio[] };
export type Receta = {
  id: string; tipo: string; titulo: string; maquina: string | null; mod: string;
  ancho: number; alto: number; entradas: Hueco[]; salidas: Hueco[]; notas: string[]; estado: '' | 'cambiada' | 'anadida';
};
export type Categoria = { id: string; orden: number; nombre: string; icono: string; total: number };
export type Tutorial = {
  id: string; categoria: string; orden: number; nombre: string; frase: string; dificultad: string; version: string;
  mods: string[]; objetos: string[]; sin_confirmar: number;
};
export type TutorialCompleto = Tutorial & { html: string; indice: { id: string; texto: string }[] };
export type Mod = { id: string; nombre: string; version: string; autor: string; descripcion: string; tutorial: string | null; objetos: number; recetas: number };
export type Objeto = { id: string; nombre: string; mod: string };
export type ObjetoDetalle = Objeto & { modNombre: string; tutorial: string | null; hace: number; usos: number };
export type Paso = { id: string; tipo: string; o?: string; n?: number; texto: string };
export type Mision = {
  id: string; capitulo: string; x: number; y: number; tam: number; forma: string; titulo: string; subtitulo: string; texto: string;
  icono: string; deps: string[]; tareas: Paso[]; premios: Paso[]; opcional: number; modo_deps: string; invisible?: number;
};
export type Capitulo = {
  id: string; grupo: string; orden: number; titulo: string; icono: string; total: number;
  imagenes: { i: string; x: number; y: number; w: number; h: number; r?: number }[]; misiones: string[];
};
export type Conexion = { instancia: string | null; instalado: boolean; alDia: boolean; carpetaElegida: boolean };
/** `lista`: ya hay datos para usar la guía. `version`: la de ATM10 instalada ahora mismo. */
export type Preparacion = { lista: boolean; enMarcha: boolean; texto: string; parte: number; error: string | null; instancia: string | null; version: string | null };
export type EnInventario = { h: number; id: string; n: number; nombre: string };
export type Partida = {
  v: number; t: number; jugando: boolean;
  jugador: { nombre: string; uuid: string }; mundo: { tipo: 'servidor' | 'local'; nombre: string };
  dimension: string; pos: [number, number, number]; vida: number; vidaMax: number; hambre: number; armadura: number;
  nivel: number; exp: number; ranura: number; inventario: EnInventario[];
  misiones: { hechas: string[]; total: number } | null; pedido?: { id: string; t: number } | null;
};
export type Resumen = { version: string; mods: number; tutoriales: number; objetos: number; recetas: number; misiones: number };
export type Resultados = {
  tutoriales: { id: string; nombre: string; frase: string; categoria: string }[];
  objetos: Objeto[];
  misiones: { id: string; titulo: string; capitulo: string; icono: string }[];
};
