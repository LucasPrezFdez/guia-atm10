// Reloj compartido para rotar los objetos de una etiqueta. Solo corre con la ventana a la vista.
export const giro = $state({ n: 0 });
setInterval(() => { if (!document.hidden) giro.n++; }, 1300);
