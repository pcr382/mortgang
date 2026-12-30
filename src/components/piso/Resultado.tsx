// Lo que dice la web de un piso: si es caro para su zona, cuánto cuesta al mes y qué pesa la comunidad
import type { ReactNode } from 'react';
import type { Energia } from '../../lib/energia.ts';
import { caduca, haCaducado } from '../../lib/energia.ts';
import { euros, mesLargo, pct } from '../../lib/formato.ts';
import { comunidad as impuestosDe } from '../../lib/impuestos.ts';
import { altura, comoHipoteca, cuentas, diferencia, type Media, type Piso } from '../../lib/piso.ts';
import { fechaDato, nivelDe } from '../../lib/vivienda.ts';
import { Reparto } from '../graficos.tsx';
import { FUENTE_GASTOS, useCiudad, useGastosMedios } from '../mercado/Edificios.tsx';
import { Cifra, EnlaceExterno, Termino } from '../ui.tsx';
import { Barras, Letra, respectoA } from './piezas.tsx';

/** Precio por metro frente a la media de la zona */
export function PrecioZona({ p, media, municipio, fecha }: { p: Piso; media?: Media; municipio?: string; fecha: string }) {
  const c = cuentas(p);
  const d = media && diferencia(c.porMetro, media);
  // La zona más pequeña con precio puede ser la provincia
  const prestada = media && nivelDe(media.zona) !== 'barrio' && nivelDe(media.zona) !== 'municipio';
  return (
    <section className="panel p-5 sm:p-6">
      <h2>¿Es caro para la zona?</h2>
      <div className="mt-4"><Cifra grande etiqueta="Precio por metro" valor={euros(c.porMetro)} /></div>
      {media && d !== undefined ? (
        <>
          <p className="mt-4 text-[1.08rem]">Cuesta <strong>{respectoA(d)}</strong> la media de {media.nombre}{p.reforma > 0 && <>. Con la reforma, <strong>{respectoA(diferencia(c.porMetroConReforma, media))}</strong> la media</>}.</p>
          <div className="mt-5"><Barras filas={[
            { nombre: 'Este piso', valor: c.porMetro, color: 'var(--marca)' },
            ...(p.reforma > 0 ? [{ nombre: 'Este piso, con la reforma', valor: c.porMetroConReforma, color: 'var(--marca)' }] : []),
            { nombre: `Media de ${media.nombre}`, valor: media.valor, color: 'var(--linea-fuerte)' },
          ]} /></div>
          {prestada && municipio && <p className="mt-4">De {municipio} no se publica el precio: la comparación es solo una pista.</p>}
          <p className="mt-4 text-[0.95rem] leading-snug text-tinta-2">{p.obraNueva ? 'Vivienda nueva' : 'Vivienda usada'}, por m² construido, {fechaDato(fecha)}. {media.estimada && (nivelDe(media.zona) === 'barrio' ? 'De los barrios solo se publica el precio de las escrituras: con él calculamos cuánto más caro o barato es que su ciudad, y lo aplicamos al precio de la ciudad. ' : 'De este municipio solo se publica el precio de las escrituras: con él calculamos cuánto se aparta de la media de España, y lo aplicamos al precio de España. ')}La media junta pisos de todo tipo: reformados o no, altos y bajos, con y sin ascensor.</p>
        </>
      ) : <p className="mt-4">Pon la dirección, el municipio o el barrio para compararlo con su zona.</p>}
    </section>
  );
}

export function Gastos({ p, alSimular }: { p: Piso; alSimular: () => void }) {
  const c = cuentas(p);
  const faltan = [!p.comunidad && 'la comunidad', !p.ibi && 'el IBI'].filter(Boolean).join(' y ');
  return (
    <section className="panel p-5 sm:p-6">
      <h2>Cuánto pagarías</h2>
      <div className="mt-4 grid gap-x-10 gap-y-8 md:grid-cols-2">
        <div>
          <Cifra etiqueta="Cada mes, con todo" valor={euros(c.mes.total)} nota={c.capital ? `Hipoteca de ${euros(c.capital)} a ${p.anios} años al ${pct(p.tin)} fijo.` : 'Pagando la casa al contado.'} />
          <div className="mt-4"><Reparto descripcion="Gasto de cada mes" formato={euros} partes={[
            { nombre: 'Hipoteca', valor: c.mes.hipoteca, color: 'var(--capital)' }, { nombre: 'Comunidad', valor: c.mes.comunidad, color: 'var(--interes)' },
            { nombre: 'IBI', valor: c.mes.ibi, color: 'var(--serie-1)' }, { nombre: 'Seguro del hogar', valor: c.mes.seguro, color: 'var(--extra)' },
          ]} /></div>
          {faltan && <p className="mt-3 text-[0.95rem]">Falta sumar {faltan}.</p>}
        </div>
        <div>
          <Cifra etiqueta="Al comprar, de tus ahorros" valor={euros(c.alEmpezar)} nota={`Impuestos de ${impuestosDe(p.region).nombre}, sin rebajas.`} />
          <div className="mt-4"><Reparto descripcion="Dinero para comprar" formato={euros} partes={[
            { nombre: c.capital ? 'Entrada' : 'Precio', valor: c.entrada, color: 'var(--capital)' }, { nombre: p.obraNueva ? 'IVA y AJD' : 'ITP', valor: c.impuestos, color: 'var(--interes)' },
            { nombre: 'Notaría, registro y tasación', valor: c.gastos, color: 'var(--linea-fuerte)' }, { nombre: 'Reforma', valor: p.reforma, color: 'var(--serie-1)' },
          ]} /></div>
        </div>
      </div>
      {c.capital >= 1000 && <button type="button" className="boton mt-6" onClick={alSimular}>Ver la hipoteca en el simulador</button>}
    </section>
  );
}

export function Comunidad({ p }: { p: Piso }) {
  const media = useGastosMedios(p.region);
  const alMes = media && media.comunidad / 12;
  const de = alMes && p.comunidad - alMes;
  return (
    <section className="panel p-5 sm:p-6">
      <h2>Lo que pesa la comunidad</h2>
      {p.comunidad > 0 ? (
        <>
          <p className="mt-3 text-[1.08rem]">{euros(p.comunidad)} al mes son <strong>{euros(p.comunidad * 12 * p.anios)}</strong> en {p.anios} años, sin contar subidas. Al mes pesa lo mismo que deber <strong>{euros(Math.round(comoHipoteca(p.comunidad, p) / 100) * 100)}</strong> más de hipoteca.</p>
          {media && de !== undefined && <p className="mt-3">La media de {media.nombre} es de {euros(alMes!)} al mes: {Math.abs(de) < 5 ? 'esta es parecida' : <>esta cuesta <strong>{euros(Math.abs(de))} {de > 0 ? 'más' : 'menos'}</strong></>}.</p>}
          <p className="mt-3">Pregunta qué incluye: con calefacción central, agua o piscina, la cuota sube, pero te ahorras otros recibos.</p>
        </>
      ) : <p className="mt-3">Escribe la cuota y verás cuánto suma con los años.{media && ` La media de ${media.nombre} es de ${euros(alMes!)} al mes.`}</p>}
      {media && <p className="mt-3 text-[0.95rem] leading-snug text-tinta-2">Media de las viviendas alquiladas que declaran sus dueños. <EnlaceExterno href={FUENTE_GASTOS}>Agencia Tributaria, {media.anio}</EnlaceExterno>.</p>}
    </section>
  );
}

function Fila({ nombre, children }: { nombre: ReactNode; children: ReactNode }) {
  return <div className="grid gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[9.5rem_1fr]"><dt className="font-semibold">{nombre}</dt><dd>{children}</dd></div>;
}

/** En qué fijarse al ir a verlo, según la planta */
function consejoPlanta(planta: string): string {
  if (planta === 'Casa') return 'Es una casa: el tejado, la fachada y la calefacción los mantienes tú. Pregunta cuándo se arreglaron por última vez.';
  if (planta === 'Bajo') return 'Es un bajo: mira la luz, el ruido de la calle, la humedad y si hay rejas.';
  if (planta === 'Ático') return 'Es un ático: mira el aislamiento del techo y pregunta si ha habido goteras. Si tiene terraza, comprueba en la nota simple que es de uso privado.';
  return `Es un ${planta.toLowerCase()}: ${altura(planta) <= 2 ? 'mira cuánta luz entra y si se oye la calle' : 'con ascensor suele tener más luz y menos ruido que las plantas bajas'}.`;
}

export function ElEdificio({ p, municipio, energia }: { p: Piso; municipio?: string; energia?: Energia }) {
  const ciudad = useCiudad(p.municipio);
  const edad = p.anio && new Date().getFullYear() - p.anio;
  const cert = energia?.propio ?? energia?.edificio;
  const [comun] = energia?.vecinos ?? [];
  const cuantos = energia?.vecinos.reduce((s, [, n]) => s + n, 0) ?? 0;
  const madrid = p.municipio?.startsWith('28');
  return (
    <section className="panel p-5 sm:p-6">
      <h2>El edificio</h2>
      <dl className="mt-2 divide-y divide-linea">
        <Fila nombre="Año">{p.anio ? <>{p.anio}{edad! >= 50 && <>. Tiene {edad} años: pide el informe de la última inspección (<Termino id="ite">ITE</Termino>) y si hay obras pendientes</>}.</> : 'Pon la dirección para saberlo, o míralo en la nota simple.'}</Fila>
        <Fila nombre="Planta">{p.planta ? <>{consejoPlanta(p.planta)} La media de la zona junta todas las plantas, así que no cambia la comparación del precio.</> : 'Elígela en el formulario y te decimos en qué fijarte.'}</Fila>
        <Fila nombre="Ascensor">
          {p.ascensor === 'no' ? (altura(p.planta) >= 3 ? <>No tiene, y es un {p.planta.toLowerCase()}. Pregunta si la comunidad piensa ponerlo: es una obra cara que se paga entre todos. </> : 'No tiene. ') : p.ascensor === 'si' ? 'Sí tiene. ' : ''}
          {ciudad?.ascensor !== undefined ? `En ${municipio}, ${ciudad.ascensor} de cada 100 viviendas tienen ascensor.` : p.ascensor === 'nose' ? 'Mira si lo pone el anuncio.' : ''}
        </Fila>
        <Fila nombre="Garaje">{p.garaje ? 'Incluido en el precio. ' : 'No incluido. '}{ciudad?.garaje !== undefined && `En ${municipio}, ${ciudad.garaje} de cada 100 viviendas tienen plaza.`}</Fila>
        <Fila nombre={<Termino id="certificado-energetico">Certificado energético</Termino>}>
          {cert ? (
            <>
              <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {cert.consumo && <span className="flex items-center gap-2"><Letra grande letra={cert.consumo} /> Consumo</span>}
                {cert.emisiones && <span className="flex items-center gap-2"><Letra grande letra={cert.emisiones} /> Emisiones</span>}
              </span>
              <span className="mt-2 block">{!energia!.propio && 'Es del edificio completo. '}Es de {mesLargo(cert.mes)} y {haCaducado(cert) ? <strong>caducó en {mesLargo(caduca(cert))}: tienen que hacer otro para vender.</strong> : `vale hasta ${mesLargo(caduca(cert))}.`}</span>
            </>
          ) : p.letra ? <span className="flex items-center gap-2"><Letra grande letra={p.letra} /> Según el anuncio</span>
            : madrid && p.ref ? 'Esta vivienda no está en el registro de Madrid. Tienen que hacerlo antes de anunciarla: pídelo.'
              : madrid ? 'Elige la vivienda arriba y lo buscamos en el registro de Madrid.' : 'Pídelo: es obligatorio enseñarlo en el anuncio. Aquí solo podemos buscar los de la Comunidad de Madrid.'}
          {cuantos > 0 && comun && <span className="mt-2 block text-tinta-2">{cuantos === 1 ? `Otra vivienda del edificio tiene una ${comun[0]}.` : `Otras ${cuantos} viviendas del edificio lo tienen; la letra más repetida es la ${comun[0]}.`}</span>}
        </Fila>
      </dl>
    </section>
  );
}

export function QuePedir() {
  return (
    <div className="prosa">
      <ul>
        <li><Termino id="nota-simple">Nota simple</Termino> del Registro: quién es el dueño y si hay deudas sobre la casa.</li>
        <li><strong>Certificado de deudas</strong> de la comunidad. Quien compra responde de lo que se deba de este año y de los tres anteriores (<EnlaceExterno href="https://www.boe.es/buscar/act.php?id=BOE-A-1960-10906">Ley de Propiedad Horizontal, artículo 9</EnlaceExterno>).</li>
        <li><strong>Actas de las últimas juntas</strong>: si hay obras aprobadas (ascensor, fachada, tejado) y quién las paga.</li>
        <li><strong>Último recibo</strong> del IBI y de la comunidad.</li>
        <li><strong>Certificado energético</strong> e inspección del edificio.</li>
      </ul>
    </div>
  );
}
