// Tema claro, oscuro o el del dispositivo. public/tema.js lo aplica antes de pintar la página.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type Tema = 'claro' | 'oscuro' | 'sistema';

const CLAVE = 'hipotecas:tema';
const FONDO = { claro: '#f2f6f4', oscuro: '#0f1614' };
const sistemaOscuro = matchMedia('(prefers-color-scheme: dark)');
const oyentes = new Set<() => void>();

function leer(): Tema {
  const t = document.documentElement.dataset.tema;
  return t === 'claro' || t === 'oscuro' ? t : 'sistema';
}
const esOscuro = () => (leer() === 'sistema' ? sistemaOscuro.matches : leer() === 'oscuro');

/** El color de la barra del navegador (móvil) sigue al tema elegido, no solo al del dispositivo. */
function pintarBarra() {
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = esOscuro() ? FONDO.oscuro : FONDO.claro;
}

export function elegirTema(t: Tema) {
  if (t === 'sistema') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = t;
  try { localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento, vale hasta cerrar */ }
  pintarBarra();
  oyentes.forEach((f) => f());
}

sistemaOscuro.addEventListener('change', () => { pintarBarra(); oyentes.forEach((f) => f()); });
pintarBarra();

// Al imprimir, los estilos ya usan los colores claros. El mapa es un dibujo: hay que avisarle para que se repinte
let antes: string | undefined;
addEventListener('beforeprint', () => {
  antes = document.documentElement.dataset.tema;
  document.documentElement.dataset.tema = 'claro';
  flushSync(() => oyentes.forEach((f) => f()));
});
addEventListener('afterprint', () => {
  if (antes) document.documentElement.dataset.tema = antes; else delete document.documentElement.dataset.tema;
  oyentes.forEach((f) => f());
});

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useTema = (): Tema => useSyncExternalStore(suscribir, leer);
export const useOscuro = (): boolean => useSyncExternalStore(suscribir, esOscuro);
