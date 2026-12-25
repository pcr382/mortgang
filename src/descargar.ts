// Sacar cosas de la web: ficheros, enlaces y papel, en el ordenador, en Android y en iPhone.

/** iPhone o iPad. El iPad se presenta como un Mac, pero tiene pantalla táctil. */
export const esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** ¿Está abierta como aplicación instalada? */
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** En un iPhone, la aplicación instalada no sabe imprimir; la misma página en Safari, sí. */
export const puedeImprimir = !(esApple && instalada());
/** En el móvil se usa el menú de compartir (WhatsApp, correo…); en el ordenador se copia el enlace. */
export const conMenuCompartir = 'share' in navigator && matchMedia('(pointer: coarse)').matches;

const cancelado = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}

/** Comparte un enlace. Dice qué ha pasado para poder contarlo en pantalla. */
export async function compartirEnlace(url: string, titulo: string): Promise<'compartido' | 'copiado' | 'nada'> {
  if (conMenuCompartir) {
    try { await navigator.share({ title: titulo, url }); return 'compartido'; } catch (e) { if (cancelado(e)) return 'nada'; }
  }
  return await copiar(url) ? 'copiado' : 'nada';
}

/**
 * Descarga un fichero. En iPhone abre el menú de compartir («Guardar en Archivos», Excel,
 * correo…), porque allí las descargas no funcionan bien con la aplicación instalada.
 */
export async function descargar(nombre: string, contenido: string, tipo: string): Promise<void> {
  const fichero = new File([contenido], nombre, { type: tipo });
  if (esApple && navigator.canShare?.({ files: [fichero] })) {
    try {
      await navigator.share({ files: [fichero] });
      return;
    } catch (e) {
      // Si la persona cierra el menú, no hay que hacer nada más
      if (cancelado(e)) return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichero);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export type Filas = (string | number | undefined)[][];

/** Tabla para Excel: con punto y coma, coma decimal y una marca al principio para que lea las tildes. */
export function escribirTabla(filas: Filas): string {
  const celda = (x: Filas[number][number]) => {
    if (x === undefined) return '';
    if (typeof x === 'number') return String(Math.round(x * 1000) / 1000).replace('.', ',');
    // Un texto que empieza por = + - @ se ejecutaría como fórmula
    const seguro = /^[=+\-@]/.test(x) ? `'${x}` : x;
    return /[;"\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
  };
  return `\uFEFF${filas.map((f) => f.map(celda).join(';')).join('\r\n')}\r\n`;
}
export const descargarTabla = (nombre: string, filas: Filas): Promise<void> => descargar(nombre, escribirTabla(filas), 'text/csv;charset=utf-8');
