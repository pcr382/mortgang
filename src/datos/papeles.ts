// Papeles que piden los bancos para estudiar una hipoteca y dónde se consigue cada uno.

/** Cuándo hace falta un papel. Sin «si», siempre. */
export const SITUACIONES = {
  contrato: 'Con contrato', autonomo: 'Por mi cuenta', pension: 'Pensión o paro',
} as const;
export type Situacion = keyof typeof SITUACIONES;
export const DETALLES = {
  deudas: 'Tengo otros préstamos o tarjetas a plazos',
  alquiler: 'Vivo de alquiler',
  familia: 'Mi familia me da o me presta dinero',
  otra: 'Ya tengo otra casa',
  casado: 'Me he casado, separado o divorciado',
  extranjero: 'No tengo la nacionalidad española',
  ayuda: 'Voy a pedir un aval o una ayuda pública',
  obra: 'La casa es nueva',
  protegida: 'La casa es protegida',
} as const;
export type Detalle = keyof typeof DETALLES;

export interface Papel {
  id: string;
  nombre: string;
  /** Qué es o qué mira el banco */
  que: string;
  /** Cómo se consigue */
  donde: string;
  enlace?: { texto: string; url: string };
  si?: readonly (Situacion | Detalle)[];
}

const AEAT = 'https://sede.agenciatributaria.gob.es/Sede/';

export const GRUPOS_PAPELES: readonly { id: string; titulo: string; texto: string; papeles: readonly Papel[] }[] = [
  {
    id: 'presupuesto', titulo: 'Para pedir presupuesto', texto: 'Con esto un banco ya puede decirte cuánto te prestaría y a qué interés. Prepáralo de cada persona que vaya a firmar.',
    papeles: [
      { id: 'dni', nombre: 'DNI o NIE en vigor', que: 'Por las dos caras.', donde: 'Si caduca pronto, renuévalo antes: en la firma tiene que estar en vigor.', enlace: { texto: 'Cita para el DNI', url: 'https://www.citapreviadnie.es/' } },
      { id: 'nominas', nombre: 'Las tres últimas nóminas', que: 'Si cobras incentivos o pagas extra, lleva también las de todo el año.', donde: 'Pídelas en tu empresa o descárgalas del portal del empleado.', si: ['contrato'] },
      { id: 'contrato', nombre: 'Contrato de trabajo', que: 'Miran si es indefinido y desde cuándo. Si eres funcionario o funcionaria, vale el nombramiento.', donde: 'En tu empresa. Si no lo encuentras, pregunta en el SEPE, donde se registran.', enlace: { texto: 'Sede del SEPE', url: 'https://sede.sepe.gob.es/portalSede/flows/inicio' }, si: ['contrato'] },
      { id: 'renta', nombre: 'Última declaración de la renta', que: 'El modelo 100 completo, no solo el justificante de pago. Si trabajas por tu cuenta, las dos o tres últimas.', donde: 'Se descarga gratis con Cl@ve, certificado o número de referencia. En Euskadi y Navarra, en la web de tu hacienda foral.', enlace: { texto: 'Copia de la declaración', url: `${AEAT}procedimientoini/G229.shtml` } },
      { id: 'vida', nombre: 'Informe de vida laboral', que: 'Dice cuánto tiempo llevas trabajando y dónde.', donde: 'Gratis y al momento en la web de la Seguridad Social, con Cl@ve, certificado o un SMS a tu móvil.', enlace: { texto: 'Pedir la vida laboral', url: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/Categorias/Vida+laboral+e+informes/Informes+sobre+tu+situacion+laboral/Informe+de+tu+vida+laboral' } },
      { id: 'trimestres', nombre: 'Pagos trimestrales de este año', que: 'El modelo 130 (o 131) y el IVA, modelo 303. Enseñan cómo te va ahora, no hace un año.', donde: 'Tu gestoría los tiene, o se descargan de la Agencia Tributaria.', enlace: { texto: 'Sede de la Agencia Tributaria', url: 'https://sede.agenciatributaria.gob.es/' }, si: ['autonomo'] },
      { id: 'pension', nombre: 'Certificado de la pensión o de la prestación', que: 'Lo que cobras y hasta cuándo.', donde: 'Las pensiones, en la Seguridad Social; el paro, en el SEPE. Los dos son gratis.', enlace: { texto: 'Certificados de pensiones', url: 'https://sede.seg-social.gob.es/wps/portal/sede/sede/Ciudadanos/pensiones' }, si: ['pension'] },
      { id: 'extractos', nombre: 'Movimientos del banco', que: 'De tres a seis meses de las cuentas que uses. Miran si ahorras, si llegas a fin de mes y si hay recibos devueltos.', donde: 'En la web o la aplicación de tu banco, en PDF.' },
      { id: 'ahorros', nombre: 'Justificante de tus ahorros', que: 'Tiene que verse que tienes la entrada y los gastos. Si hay un ingreso grande reciente, lleva también de dónde sale.', donde: 'Pide un certificado de saldo en tu banco, o usa el extracto. Vale también el de tus fondos o acciones.' },
      { id: 'recibos', nombre: 'Últimos recibos de tus préstamos', que: 'Coche, tarjetas o muebles: cuánto pagas al mes, cuánto debes y cuándo acabas.', donde: 'En la web de cada entidad.', si: ['deudas'] },
    ],
  },
  {
    id: 'estudio', titulo: 'Para que lo estudien a fondo', texto: 'Te los pedirán cuando el banco se tome en serio tu caso. Algunos tardan días: vale la pena adelantarlos.',
    papeles: [
      { id: 'cirbe', nombre: 'Informe de riesgos (CIRBE)', que: 'La lista de tus préstamos y avales en todos los bancos. El banco la va a mirar: mírala tú antes, por si hay un error.', donde: 'Gratis en el Banco de España. Con Cl@ve o certificado tarda minutos; en persona o por correo, hasta diez días hábiles.', enlace: { texto: 'Pedir el informe', url: 'https://sedeelectronica.bde.es/sede/es/tramites/solicitud-informes-riesgos-cirbe-p58.html' } },
      { id: 'retenciones', nombre: 'Certificado de retenciones', que: 'Lo que cobraste el año pasado y lo que te descontaron. Sirve si no tuviste que hacer la declaración.', donde: 'Te lo da la empresa. Hacienda también puede certificar tus ingresos.', enlace: { texto: 'Certificado de la renta', url: `${AEAT}procedimientoini/G304.shtml` }, si: ['contrato', 'pension'] },
      { id: 'iva', nombre: 'Resumen anual del IVA y alta de actividad', que: 'Los modelos 390 y 036 o 037. Dicen a qué te dedicas y desde cuándo.', donde: 'En la Agencia Tributaria, o en tu gestoría.', enlace: { texto: 'Sede de la Agencia Tributaria', url: 'https://sede.agenciatributaria.gob.es/' }, si: ['autonomo'] },
      { id: 'corriente', nombre: 'Certificados de estar al corriente de pago', que: 'Uno de Hacienda y otro de la Seguridad Social: que no debes nada.', donde: 'Los dos son gratis y se piden por internet. Lleva también tu último recibo de autónomos.', enlace: { texto: 'Certificados de Hacienda', url: `${AEAT}certificaciones.html` }, si: ['autonomo'] },
      { id: 'contrato-alquiler', nombre: 'Contrato y recibos del alquiler', que: 'Demuestran que ya pagas una cantidad parecida todos los meses.', donde: 'Los tienes tú: el contrato y las últimas transferencias.', si: ['alquiler'] },
      { id: 'donacion', nombre: 'Papeles del dinero de tu familia', que: 'La escritura o el contrato, la transferencia y el impuesto presentado: modelo 651 si es donación, modelo 600 si es préstamo. El préstamo cuenta como una deuda más.', donde: 'Los preparáis vosotros. Está explicado en el apartado siguiente.', si: ['familia'] },
      { id: 'otra-casa', nombre: 'Escritura y recibos de tu otra casa', que: 'Si tiene hipoteca, el último recibo. Si la alquilas, el contrato. Puede servir de garantía.', donde: 'Si has perdido la escritura, pide una copia en la notaría donde se firmó o una nota simple en el Registro.', enlace: { texto: 'Registro de la Propiedad', url: 'https://sede.registradores.org/site/propiedad' }, si: ['otra'] },
      { id: 'matrimonio', nombre: 'Capitulaciones o convenio regulador', que: 'Las capitulaciones, si tenéis separación de bienes. Si hay divorcio, la sentencia y el convenio: quién paga qué y quién usa la casa.', donde: 'En la notaría o el juzgado donde se hizo. El certificado de matrimonio, en el Registro Civil.', enlace: { texto: 'Trámites del Registro Civil', url: 'https://sede.mjusticia.gob.es/es/tramites' }, si: ['casado'] },
      { id: 'residencia', nombre: 'Pasaporte y permiso de residencia', que: 'También miran cuánto tiempo llevas en España. Si cobras o tienes deudas fuera, te pedirán justificantes traducidos.', donde: 'Si el permiso caduca pronto, lleva el resguardo de la renovación.', si: ['extranjero'] },
      { id: 'padron', nombre: 'Certificado de empadronamiento', que: 'Muchos avales y ayudas piden llevar unos años viviendo en la comunidad. Pide el histórico, que dice desde cuándo.', donde: 'En tu ayuntamiento; casi todos lo dan por internet.', si: ['ayuda'] },
      { id: 'sin-casa', nombre: 'Certificado de no tener otra casa', que: 'Una nota negativa del Registro. Lo piden casi todas las ayudas para la primera vivienda.', donde: 'Se pide al Registro de la Propiedad, para toda España.', enlace: { texto: 'Registro de la Propiedad', url: 'https://sede.registradores.org/site/propiedad' }, si: ['ayuda'] },
    ],
  },
  {
    id: 'casa', titulo: 'De la casa, cuando ya la tengas elegida', texto: 'Casi todo lo tiene quien vende. Pídelo antes de dar una señal.',
    papeles: [
      { id: 'nota', nombre: 'Nota simple del Registro', que: 'Dice de quién es la casa, cuántos metros tiene y si arrastra hipotecas o embargos.', donde: 'La puede pedir cualquiera por internet. Cuesta unos diez euros y llega en horas.', enlace: { texto: 'Pedir la nota simple', url: 'https://sede.registradores.org/site/propiedad' } },
      { id: 'arras', nombre: 'Contrato de arras o reserva', que: 'El precio y la fecha límite para firmar. Que ponga que te devuelven la señal si no te dan la hipoteca.', donde: 'Se firma con quien vende. Para el primer presupuesto no hace falta.' },
      { id: 'ibi', nombre: 'Último recibo del IBI', que: 'Lleva la referencia catastral, que identifica la casa.', donde: 'Se lo pides a quien vende.' },
      { id: 'energia', nombre: 'Certificado energético', que: 'Es obligatorio para vender. Con buena letra hay hipotecas algo más baratas y el aval del Estado cubre más.', donde: 'Lo paga y lo entrega quien vende.' },
      { id: 'comunidad', nombre: 'Certificado de la comunidad de vecinos', que: 'Que no se deben cuotas. Pregunta también por las obras aprobadas: las pagarías tú.', donde: 'Lo pide quien vende a la administración de la finca.' },
      { id: 'referencia', nombre: 'Valor de referencia del Catastro', que: 'No es para el banco, es para ti: si pagas menos que ese valor, el impuesto se calcula con él.', donde: 'Gratis, con Cl@ve o certificado y la referencia catastral.', enlace: { texto: 'Consultar el valor', url: 'https://www1.sedecatastro.gob.es/Accesos/SECAccvr.aspx' } },
      { id: 'ite', nombre: 'Inspección del edificio o cédula de habitabilidad', que: 'La inspección, si el edificio es antiguo. La cédula, solo en algunas comunidades, como Cataluña o Baleares.', donde: 'Se lo pides a quien vende.' },
      { id: 'planos', nombre: 'Planos, licencia y aval de lo que adelantes', que: 'La promotora tiene que garantizar, con un aval o un seguro, el dinero que le des antes de acabar la obra.', donde: 'En la promotora. No pagues nada a cuenta sin esa garantía.', si: ['obra'] },
      { id: 'calificacion', nombre: 'Calificación de vivienda protegida', que: 'Dice el precio máximo y quién puede comprarla. Suele hacer falta un permiso de la comunidad.', donde: 'La tiene quien vende o el servicio de vivienda de tu comunidad.', si: ['protegida'] },
    ],
  },
];

/** Los papeles de cada grupo para una situación. */
export function papelesPara(trabajo: Situacion, detalles: readonly Detalle[]) {
  const mio = new Set<string>([trabajo, ...detalles]);
  return GRUPOS_PAPELES.map((g) => ({ ...g, papeles: g.papeles.filter((p) => !p.si || p.si.some((s) => mio.has(s))) }));
}
