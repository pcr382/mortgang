// Instalar la web como aplicación. Chrome y Edge avisan de que se puede: hay que guardar el
// aviso hasta que se pulse el botón. Safari no avisa, allí se hace desde su menú.
import { useSyncExternalStore } from 'react';

interface Aviso extends Event { prompt: () => Promise<unknown> }
let aviso: Aviso | undefined;
const oyentes = new Set<() => void>();
const poner = (a?: Aviso) => { aviso = a; oyentes.forEach((f) => f()); };

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); poner(e as Aviso); });
addEventListener('appinstalled', () => poner());

/** ¿Puede instalarla un botón nuestro? */
export const useInstalable = (): boolean => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => aviso !== undefined);
export async function instalar(): Promise<void> {
  const a = aviso;
  // El aviso solo sirve una vez
  poner();
  await a?.prompt();
}
