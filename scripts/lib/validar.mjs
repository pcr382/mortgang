// Comprobaciones antes de publicar un dato nuevo. Si algo no cuadra, lanza un error
// y se conserva el fichero anterior.

export function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(`dato sospechoso: ${mensaje}`);
}

const entre = (x, min, max) => typeof x === 'number' && x >= min && x <= max;

export function validarBce(d, previo) {
  exigir(d.euribor.length > 300, 'faltan meses del Euríbor');
  exigir(d.euribor.every((p) => /^\d{4}-\d{2}$/.test(p.mes) && entre(p.valor, -2, 15)), 'Euríbor fuera de rango');
  const [a, b] = d.euribor.slice(-2);
  exigir(Math.abs(a.valor - b.valor) < 1.5, 'salto enorme del Euríbor en un mes');
  if (previo?.euribor) exigir(b.mes >= previo.euribor.at(-1).mes, 'el Euríbor nuevo es más antiguo');
  exigir(entre(d.tipoOficial, -1, 10), 'tipo del BCE');
  exigir(entre(d.hipotecasNuevas.media, 0.3, 12), 'tipo medio de las hipotecas');
  exigir(entre(d.deposito.valor, -0.5, 10), 'tipo de los depósitos');
}

export function validarIne(d, previo) {
  const n = d.nacional;
  exigir([n.tipoMedio, n.tipoFijo, n.tipoVariable].every((t) => entre(t, 0.3, 12)), 'tipo medio');
  exigir(entre(n.porcentajeFijo, 0, 100), 'porcentaje a tipo fijo');
  exigir(entre(n.plazoMedio, 5, 40), 'plazo medio');
  exigir(Object.keys(d.comunidades).length === 19, 'faltan comunidades');
  for (const [id, c] of Object.entries(d.comunidades)) {
    exigir(entre(c.importeMedio, 20_000, 900_000), `importe medio de ${id}`);
    exigir(entre(c.variacionPrecio, -40, 60), `precio de la vivienda en ${id}`);
  }
  const suma = Object.values(d.comunidades).reduce((s, c) => s + c.hipotecas, 0);
  exigir(Math.abs(suma / n.hipotecas - 1) < 0.02, 'las comunidades no suman el total nacional');
  if (previo?.mesHipotecas) exigir(d.mesHipotecas >= previo.mesHipotecas, 'el dato nuevo es más antiguo');
}

export function validarEntidades(d, previo) {
  exigir(/^20\d\d\/[1-4]$/.test(d.periodo), 'trimestre');
  exigir(d.entidades.length >= 40, `solo ${d.entidades.length} entidades`);
  exigir(d.entidades.some((e) => e.codigo === '0049') && d.entidades.some((e) => e.codigo === '2100'), 'faltan los bancos grandes');
  if (previo?.periodo) exigir(d.periodo >= previo.periodo, 'el dato nuevo es más antiguo');
}

const FECHA = /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;

/** Convocatorias de la BDNS: solo sirven con su número, su título y su fecha. */
export function validarConvocatorias(lista, previas) {
  exigir(lista.length >= 8, `solo ${lista.length} convocatorias`);
  if (previas?.length) exigir(lista.length >= previas.length * 0.4, `han pasado de ${previas.length} convocatorias a ${lista.length}`);
  for (const c of lista) {
    exigir(/^\d{5,8}$/.test(c.id) && c.titulo.length > 15 && c.quien.length > 1, `convocatoria incompleta: ${c.id}`);
    exigir(FECHA.test(c.publicada) && [c.desde, c.hasta].every((f) => !f || FECHA.test(f)), `fechas de la convocatoria ${c.id}`);
    // El navegador lo pinta como texto, pero así tampoco entra nada raro
    exigir(!/[<>]|https?:/i.test(c.titulo + c.quien + (c.plazo ?? '')), `texto raro en la convocatoria ${c.id}`);
  }
}

export function validarNormas(normas, previas) {
  exigir(Object.keys(normas).length >= 16, 'faltan normas');
  for (const [c, n] of Object.entries(normas)) {
    exigir(FECHA.test(n.cambio), `fecha de la norma de ${c}`);
    if (previas?.[c]?.id === n.id) exigir(n.cambio >= previas[c].cambio, `la norma de ${c} ha vuelto atrás`);
  }
}
