# Mortgang

Web educativa para aprender, simular y comparar hipotecas en España, y para ver cuánto cuesta comprar o alquilar en cada sitio. Sin registro, sin cookies, sin publicidad y sin servidor: todo se calcula en el navegador.

**Web: [mortgang.pages.dev](https://mortgang.pages.dev)**

## Qué hace

- **Aprender:** guía desde cero, con diagramas, ejemplos que se tocan y un glosario. Incluye la lista de papeles para el banco, que se marca y se imprime, y cómo ayudarse con la familia: donación, préstamo y las demás opciones, con una calculadora.
- **Simular:** fija, variable o mixta, con Euríbor constante, cambiante o repitiendo la historia real; amortizaciones puntuales, mensuales o anuales; carencia; comisiones; productos del banco con nombre propio, coste anual y pago único. También comprueba si cuadran la cuota y la TAE de una oferta en firme.
- **Comparar:** fija, mixta y variable, o tus simulaciones guardadas, según lo que haga el Euríbor.
- **Estrategias:** acabar en X años, amortizar o guardar, cuándo amortizar, qué oferta sale mejor y si compensa cambiar de hipoteca.
- **Mercado:** precio oficial de compra y de alquiler en un mapa: por comunidades, provincias, municipios, barrios y, en el alquiler, hasta unas pocas calles. Separa obra nueva, segunda mano y vivienda protegida.
- **Este piso:** la ficha de una vivienda concreta. Con la dirección se rellenan los metros, la planta y el año (Catastro) y, en Madrid, el certificado energético. Dice si es cara para su zona, cuánto se paga al mes con comunidad, IBI y seguro, y permite comparar hasta seis.
- **Ayudas:** avales, dinero, rebajas de impuestos y deducciones del Estado y de cada comunidad, con sus condiciones. Con la edad, el precio y cuatro casillas dice cuáles pueden encajar y por qué no las demás. Las convocatorias, también las de ayuntamientos, se actualizan solas.
- **¿Cuánto puedo pagar?:** precio máximo según ingresos, ahorros y comunidad.
- **Datos de hoy:** Euríbor, hipotecas por banco y por comunidad.
- **Soporte:** quién la hace, cómo escribirle, cómo instalarla y dudas frecuentes.

Funciona en ordenador, Android y iPhone, en claro y en oscuro. Se puede instalar y abrir sin conexión. Las tablas se descargan para Excel y todo se puede imprimir o guardar en PDF.

## Usarla en tu ordenador

Hace falta [Node.js](https://nodejs.org) 22.18 o posterior.

```
npm install
npm run dev
```

| Comando | Para qué |
|---|---|
| `npm run dev` | Abrir la web en local |
| `npm test` | Pasar las pruebas de los cálculos y de los datos |
| `npm run build` | Comprobar los tipos y generar `dist` |
| `npm run datos` | Pedir ahora los datos oficiales |

### Repetir las cuentas con otro programa

`scripts/contraste` inventa 3.000 hipotecas, las calcula con la web y las vuelve a calcular en Python con otro método. Hace falta Python 3; no usa paquetes.

```
node scripts/contraste/exportar.ts
py -3 scripts/contraste/contraste.py
```

## De dónde salen los datos

| Fichero | Fuente | Se actualiza |
|---|---|---|
| `src/datos/mercado.json` | Banco Central Europeo | Solo, cada mes |
| `src/datos/regiones.json` | INE: hipotecas y precio de la vivienda | Solo, cada mes y cada trimestre |
| `src/datos/entidades.json` | Banco de España: tipos por entidad | Solo, cada trimestre |
| `public/vivienda/compra` y `resumen.json` | Ministerio de Vivienda (tasaciones y ventas) e INE (Indicadores Urbanos) | Solo, cada trimestre y cada año |
| `public/vivienda/alquiler` | Ministerio de Vivienda (SERPAVI): alquileres en vigor | Solo, cada año |
| `public/vivienda/alquiler/nuevos.json` | Contratos nuevos: Comunitat Valenciana, Cataluña, Aragón, Illes Balears e INE (subidas) | Solo, cuando cambian |
| `A_MANO` en `scripts/lib/nuevos.mjs` | Contratos nuevos del País Vasco y Navarra, que solo salen en un informe | **A mano**, cada trimestre |
| `public/vivienda/gastos.json` | Agencia Tributaria: gastos medios de comunidad, tributos y seguros | Solo, cada año |
| `public/vivienda/energia` | Comunidad de Madrid: letra energética de cada vivienda (CC BY 4.0) | Solo, cada mes |
| `public/vivienda/ciudades.json` | INE 2021: ascensor, garaje y edad de los edificios | A mano, con `scripts/ciudades.mjs`, tras el próximo censo |
| `public/vivienda/mapa` y `buscador.json` | INE: límites de municipios, barrios y secciones | **A mano**, con `scripts/mapas.mjs`, si el INE los cambia |
| `public/ayudas/convocatorias.json` | Base de Datos Nacional de Subvenciones: ayudas para comprar | Solo, dos veces al día |
| `public/ayudas/normas.json` | BOE: última reforma de la ley de impuestos de cada comunidad | Solo, dos veces al día |
| `public/estado.json` | Cuándo se miró cada fuente | Solo, cada día |
| `src/datos/ofertas.json` | Webs de los bancos y, si no publican el dato, comparadores | **A mano** |
| `src/datos/entidades-info.ts` | Nombre y zona de cada banco (orientativa) | A mano, si aparece alguno nuevo |
| `src/lib/impuestos.ts` | ITP, IVA y AJD por comunidad | **A mano**, al menos cada enero |
| `src/datos/ayudas.ts` | Programas, rebajas y deducciones por comunidad | **A mano**, cada enero y cuando la web avise |
| `src/lib/donaciones.ts` | Impuesto de donaciones de padres a hijos | **A mano**, al menos cada enero |
| `src/datos/papeles.ts` | Papeles para el banco y dónde se piden | A mano, si cambia algún enlace |

GitHub ejecuta `actualizar-datos.yml` dos veces al día. Antes de guardar, valida lo que recibe y pasa las pruebas; si una fuente falla o da algo raro, se queda el dato anterior y aparece un aviso en la pestaña **Actions**.

El dibujo de las calles y el buscador de direcciones se piden en el momento al Instituto Geográfico Nacional (CartoCiudad, CC BY 4.0). El año, los metros y la planta de cada vivienda se piden también en el momento al Catastro. El precio de compra calle a calle solo lo enseñan el Catastro y el Notariado, que no permiten reutilizarlo: la web enlaza a sus páginas.

Ni el Banco de España ni el Ministerio ofrecen una API para estos datos: el programa sigue los mismos pasos que sus webs públicas y descarga sus Excel. Si cambian las webs, habrá que ajustar `scripts/lib/bde.mjs`, `ministerio.mjs` o `serpavi.mjs`.

Al revisar las ofertas, cambia también `revisado` y las fechas de `fuentes` en `ofertas.json`. Al revisar los impuestos, cambia `REVISION_LEGAL` en `src/config.ts`.

En `ayudas.ts`, cada comunidad lleva en `revisada` la fecha de la última ley que se leyó. Si el BOE anota una reforma posterior, la página de Ayudas avisa sola de que esas cifras pueden haber cambiado: hay que leer la ley, corregir lo que toque y poner la fecha nueva. Cantabria, Cataluña, Navarra y el País Vasco no están en esa parte del BOE: se miran en su boletín cada enero.

## Publicación

La web está en Cloudflare Pages, conectada a este repositorio: cada cambio en `main`, incluidos los datos nuevos, se publica solo en un par de minutos. Si una versión no compila, sigue en línea la anterior.

GitHub pausa las tareas programadas si el repositorio pasa 60 días sin cambios; se reactivan desde **Actions**.

### Montarla desde cero

1. **GitHub:** crea un repositorio vacío y sube esta carpeta a la rama `main`.
2. **GitHub → Actions → Actualizar datos → Run workflow:** comprueba que las fuentes responden también desde los servidores de GitHub. El permiso para guardar los datos va en el propio fichero; si aun así falla el último paso, marca **Read and write permissions** en Settings → Actions → General → Workflow permissions.
3. **GitHub → tu perfil → Settings → Applications → Cloudflare Workers and Pages → Configure:** añade el repositorio en **Only select repositories** y guarda.
4. **Cloudflare:** abre [la página para crear una aplicación](https://dash.cloudflare.com/?to=/:account/workers-and-pages/create), pulsa **Continue to Pages** y luego **Import an existing Git repository → Get started**. Elige el repositorio y rellena:

   | Campo | Valor |
   |---|---|
   | Project name | `mortgang` (la dirección será `mortgang.pages.dev`) |
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |

   Pulsa **Save and Deploy**.

## Cómo está hecha

React, TypeScript, Vite, Tailwind y Leaflet para el mapa. Los gráficos son SVG propios.

- `src/lib/motor.ts`: cálculo de hipotecas. No depende de nada más.
- `src/lib/estrategias.ts`: acabar en X años, amortizar o guardar, equilibrio fija-mixta.
- `src/lib/caso.ts`: lo que escribe cada persona, guardado y enlaces para compartir.
- `src/lib/vivienda.ts`, `callejero.ts`, `mapa.ts`: precios, búsqueda de calles y geometría de «Mercado».
- `src/lib/piso.ts`, `catastro.ts`, `energia.ts`: la ficha «Este piso».
- `src/views`: una página por fichero.
- `src/sw.js`: funcionamiento sin conexión. `vite.config.ts` lo completa al compilar.
- `public/_headers`: reglas de seguridad de Cloudflare. Si la web empieza a pedir algo a otro sitio, hay que añadirlo aquí.
- `scripts`: actualización de datos y preparación de los mapas.

Para cambiar el nombre: `src/config.ts`, `index.html`, `public/404.html` y `public/manifest.webmanifest`. El nombre y el correo de «Soporte» están en `src/config.ts`.

## Aviso

Es una herramienta educativa. No es asesoramiento financiero ni una oferta. Los datos oficiales se citan sin alterarlos; los cálculos derivados son propios.
