// Permite abrir la web sin conexión. Al compilar, vite.config.ts pone delante VERSION y
// FICHEROS (programa, estilos y letras) y lo guarda como /sw.js.
/* global VERSION, FICHEROS */
const PROGRAMA = `mortgang-${VERSION}`;
const DATOS = 'mortgang-datos';
/** Lo justo para que «Ayudas», «Mercado» y «Este piso» se abran por toda España; cada provincia se guarda al mirarla. */
const PRIMEROS = ['resumen', 'buscador', 'ciudades', 'gastos', 'compra/ES', 'alquiler/resumen', 'alquiler/nuevos', 'mapa/espana'].map((f) => `/vivienda/${f}.json`).concat('/estado.json', '/ayudas/convocatorias.json', '/ayudas/normas.json');

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await (await caches.open(PROGRAMA)).addAll(['/', '/tema.js', '/icon.svg', '/manifest.webmanifest', ...FICHEROS]);
    // Si fallan los datos, la web funciona igual: se guardarán al usarlos
    await (await caches.open(DATOS)).addAll(PRIMEROS).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== PROGRAMA && k !== DATOS) await caches.delete(k);
    await self.clients.claim();
  })());
});

const guardada = (peticion) => caches.match(peticion, { ignoreVary: true });

/** Lo pide a la red y guarda una copia */
async function traer(peticion, donde) {
  const r = await fetch(peticion);
  if (r.ok) await (await caches.open(donde)).put(peticion, r.clone());
  return r;
}

/** Primero la red, por si hay datos nuevos. Si falla o tarda mucho (poca cobertura), la copia. */
async function redPrimero(peticion, donde) {
  const copia = (await guardada(peticion)) ?? (peticion.mode === 'navigate' ? await guardada('/') : undefined);
  const red = traer(peticion, donde);
  if (!copia) return red;
  return Promise.race([red.catch(() => copia), new Promise((bien) => { setTimeout(bien, 4000, copia); })]);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Los ficheros de /assets/ llevan la versión en el nombre: si hay copia, vale
  if (url.pathname.startsWith('/assets/')) e.respondWith(guardada(e.request).then((r) => r ?? traer(e.request, PROGRAMA)));
  else e.respondWith(redPrimero(e.request, /^\/(vivienda|ayudas)\/|^\/estado\.json$/.test(url.pathname) ? DATOS : PROGRAMA));
});
