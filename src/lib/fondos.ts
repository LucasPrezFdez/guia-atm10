import { datos } from './estado.svelte';
// Un bloque por categoría, en el mismo orden que las carpetas de tutoriales
const POR_ORDEN = ['progresion', 'digital', 'logistica', 'tecnologia', 'industrial', 'create', 'magia', 'rituales', 'dimensiones', 'granja', 'herramientas', 'decoracion', 'utilidades', 'especiales'];
export const fondo = (n: string) => `url(http://icono.localhost/mc/fondos/${n}.png)`;
export const fondoDe = (categoria?: string) => {
  const i = datos.categorias.findIndex((c) => c.id === categoria);
  return fondo(i < 0 ? 'inicio' : 'cat-' + (POR_ORDEN[i] ?? 'especiales'));
};
