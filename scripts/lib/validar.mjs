// Comprobaciones antes de publicar un dato nuevo. Si algo no cuadra, lanza un error
// y se conserva el fichero anterior.

function exigir(condicion, mensaje) {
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
