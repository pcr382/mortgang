import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Fallo } from './components/Fallo.tsx';
import './instalar.ts';
import './index.css';

createRoot(document.getElementById('root')!).render(<StrictMode><Fallo><App /></Fallo></StrictMode>);

// Si se publica una versión nueva con la web abierta, los trozos que aún no se han cargado ya
// no existen: se recarga una vez para coger los nuevos.
addEventListener('vite:preloadError', (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('hipotecas:recarga')) < 60_000) return;
    sessionStorage.setItem('hipotecas:recarga', String(Date.now()));
  } catch { return; }
  e.preventDefault();
  location.reload();
});

// Para que funcione sin conexión y se pueda instalar en el móvil
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
