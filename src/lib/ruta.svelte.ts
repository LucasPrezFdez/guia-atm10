// La ruta hasta la ATM Star: etapas, objetivos y consejos. Los textos están en ruta.json y
// `node tools/datos/comprobar-ruta.mjs` avisa si citan algo que ya no existe en el modpack.
import cruda from './ruta.json';
import { enPartida, hechas, juego, marcas } from './estado.svelte';

export type Objetivo = { id: string; texto: string; porque: string; objeto?: string; misiones?: string[]; tutorial?: string };
export type Etapa = { id: string; nombre: string; icono: string; resumen: string; objetivos: Objetivo[]; consejos: string[]; evita: string[]; lista: string };
export type Consejo = { texto: string; cuando?: { dimension?: string; vidaBaja?: boolean; hambreBaja?: boolean; etapa?: string }; tutorial?: string };

export const ETAPAS = cruda.etapas as Etapa[];
const CONSEJOS = cruda.consejos as Consejo[];

/** Lo demuestra una misión. FTB Quests no completa una misión hasta que lo están las anteriores: por eso también se puede marcar a mano. */
export const porMision = (o: Objetivo) => !!o.misiones?.some((m) => hechas().has(m));
export const cumplido = (o: Objetivo) => porMision(o) || marcas.ruta.includes(o.id);
export const cuantos = (e: Etapa) => e.objetivos.filter(cumplido).length;
export const completa = (e: Etapa) => cuantos(e) === e.objetivos.length;

/** La etapa más avanzada con la mitad hecha, o la siguiente si está entera: un objetivo suelto que se quedó atrás no te devuelve al principio */
const actual = $derived.by(() => {
  const i = ETAPAS.findLastIndex((e) => cuantos(e) * 2 >= e.objetivos.length);
  if (i < 0) return 0;
  return completa(ETAPAS[i]) ? Math.min(i + 1, ETAPAS.length - 1) : i;
});
export const etapaActual = () => actual;
export const rutaAcabada = () => completa(ETAPAS[ETAPAS.length - 1]);

const vale = (c: Consejo) => {
  const q = c.cuando, p = juego.partida;
  if (!q) return true;
  if (q.etapa && q.etapa !== ETAPAS[actual].id) return false;
  if (!q.dimension && !q.vidaBaja && !q.hambreBaja) return true;
  if (!enPartida() || !p) return false;
  return (!q.dimension || q.dimension === p.dimension) && (!q.vidaBaja || p.vida / (p.vidaMax || 20) <= 0.35) && (!q.hambreBaja || p.hambre <= 8);
};
const urgencia = (c: Consejo) => (c.cuando?.vidaBaja || c.cuando?.hambreBaja ? 0 : c.cuando?.dimension ? 1 : c.cuando?.etapa ? 2 : 3);
const consejos = $derived([...CONSEJOS.filter(vale), ...ETAPAS[actual].consejos.map((texto): Consejo => ({ texto, cuando: { etapa: ETAPAS[actual].id } }))].sort((a, b) => urgencia(a) - urgencia(b)));
/** Consejos que valen ahora mismo, primero los más urgentes */
export const consejosAhora = () => consejos;
