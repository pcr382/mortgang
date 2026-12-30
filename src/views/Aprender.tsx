import { useState, type ReactNode } from 'react';
import {
  AvisoOtras, DemoFrances, DemoHistoria, DiagramaAmortizar, DiagramaApuros, DiagramaDecision, DiagramaFamilia, DiagramaFirma, DiagramaGastos, DiagramaPlazo,
  DiagramaPrestamo, DiagramaProductos, DiagramaRapido, DiagramaRelacion, DiagramaRevision, DiagramaSistemas, DiagramaTae, DiagramaTipos,
} from '../components/diagramas.tsx';
import { CalculadoraFamilia, TablaDonaciones } from '../components/Familia.tsx';
import { ListaPapeles } from '../components/Papeles.tsx';
import { Cabecera, Desplegable, EnlaceExterno, Nota, Termino } from '../components/ui.tsx';
import { euriborActual } from '../datos/index.ts';
import { GLOSARIO } from '../datos/glosario.ts';
import { donacionLejana } from '../lib/donaciones.ts';
import { euros, mesLargo, pct } from '../lib/formato.ts';

const CAPITULOS: { id: string; titulo: string; texto: () => ReactNode }[] = [
  {
    id: 'que-es', titulo: 'Qué es una hipoteca', texto: () => (
      <>
        <p>Es un préstamo grande y largo para comprar una casa. El banco te deja el dinero y tú lo devuelves mes a mes, con <Termino id="interes">intereses</Termino>. La casa es la garantía: si dejas de pagar, el banco puede quedársela y venderla.</p>
        <DiagramaRelacion />
        <p>Pero ojo: en España respondes <strong>también con lo demás que tengas</strong>. Si la casa se vende por menos de lo que debes, sigues debiendo la diferencia, salvo que hayas pactado la <Termino id="dacion">dación en pago</Termino>.</p>
        <p>La casa es tuya desde el primer día. No es «del banco»: tiene una carga, que se cancela cuando terminas de pagar.</p>
      </>
    ),
  },
  {
    id: 'cuatro-piezas', titulo: 'Las cuatro piezas', texto: () => (
      <>
        <p>Toda hipoteca se entiende con cuatro palabras:</p>
        <ul>
          <li><strong><Termino id="capital">Capital</Termino>:</strong> el dinero que pides.</li>
          <li><strong><Termino id="tin">Interés</Termino>:</strong> lo que cuesta usar ese dinero durante un año, en porcentaje.</li>
          <li><strong><Termino id="plazo">Plazo</Termino>:</strong> los años que tardas en devolverlo.</li>
          <li><strong><Termino id="cuota">Cuota</Termino>:</strong> lo que pagas cada mes. Sale de las otras tres.</li>
        </ul>
        <p>El truco está en el plazo. Alargarlo baja la cuota, pero sube mucho lo que pagas en total:</p>
        <DiagramaPlazo />
      </>
    ),
  },
  {
    id: 'frances', titulo: 'Cómo se calcula la cuota: el sistema francés', texto: () => (
      <>
        <p>Es el método de casi todas las hipotecas en España. La cuota es siempre igual, pero por dentro cambia: primero pagas los intereses de ese mes y con lo que queda devuelves capital.</p>
        <DemoFrances />
        <p>Al principio debes mucho y los intereses se llevan buena parte de la cuota. No es que el banco «cobre lo suyo primero»: cada mes pagas justo el interés de lo que debes ese mes. Como la deuda baja, el interés baja con ella.</p>
        <p>Tampoco pagas intereses sobre intereses. Mientras pagues tus cuotas, solo se calculan sobre el capital pendiente.</p>
        <p>La fórmula, por si te gusta: cuota = C × i ÷ (1 − (1 + i)<sup>−n</sup>), donde C es el capital, i el interés anual dividido entre 12 y n el número de meses.</p>
        <div className="mt-5 max-w-[68ch]"><Desplegable titulo="¿Hay otros sistemas?" resumen="Sí, pero casi no se ofrecen">
          <p>En el de <strong>capital constante</strong> devuelves lo mismo de capital cada mes: empiezas pagando más y la cuota va bajando. En el de <strong>cuota creciente</strong> empiezas pagando menos y sube cada año. Y en el <strong>americano</strong> solo pagas intereses y devuelves todo el capital de golpe al final; es raro en viviendas.</p>
          <DiagramaSistemas />
        </Desplegable></div>
      </>
    ),
  },
  {
    id: 'tin-tae', titulo: 'TIN y TAE: cuál mirar', texto: () => (
      <>
        <p>El <Termino id="tin">TIN</Termino> es el precio del dinero y nada más. Es el que decide tu cuota.</p>
        <p>La <Termino id="tae">TAE</Termino> añade comisiones, tasación y los productos que te piden, como seguros. Por eso es mejor para comparar dos ofertas.</p>
        <DiagramaTae />
        <p>Tiene dos límites. Solo vale para comparar hipotecas del <strong>mismo plazo y tipo</strong>. Y en las variables y mixtas supone que el Euríbor se queda como está, cosa que no va a pasar. Además, no cuenta que amortices antes: si piensas hacerlo, simúlalo.</p>
      </>
    ),
  },
  {
    id: 'tipos', titulo: 'Fija, variable o mixta', texto: () => (
      <>
        <DiagramaTipos />
        <div className="mt-4 overflow-x-auto">
          <table className="tabla [&_td]:!text-left [&_td]:align-top [&_th]:!text-left">
            <thead><tr><th /><th>Cómo funciona</th><th>A favor</th><th>En contra</th></tr></thead>
            <tbody>
              <tr><td><strong><Termino id="fija">Fija</Termino></strong></td><td>Mismo interés siempre</td><td>Sabes lo que pagas. Cero sorpresas</td><td>Si los tipos bajan, no te enteras. Comisión por amortizar más alta</td></tr>
              <tr><td><strong><Termino id="variable">Variable</Termino></strong></td><td>Euríbor + diferencial, revisado cada 6 o 12 meses</td><td>Si el Euríbor baja, pagas menos. Amortizar es barato o gratis</td><td>Si sube, pagas más, y no hay techo</td></tr>
              <tr><td><strong><Termino id="mixta">Mixta</Termino></strong></td><td>Unos años fija y luego variable</td><td>Interés bajo y seguro al principio, cuando más debes</td><td>Después te expones al Euríbor</td></tr>
            </tbody>
          </table>
        </div>
        <DemoHistoria />
        <p>No hay una mejor para todo el mundo. Pregúntate:</p>
        <ul>
          <li><strong>¿Podrías pagar una cuota un 30 o un 40 % más alta?</strong> Si no, la fija te protege.</li>
          <li><strong>¿Vas a amortizar fuerte los primeros años?</strong> La mixta puede encajar: cuando llegue la etapa variable ya deberás poco.</li>
          <li><strong>¿Te quitaría el sueño ver subir la cuota?</strong> La tranquilidad también vale dinero.</li>
        </ul>
        <p>Compáralas con tus números en <a className="enlace" href="#/comparar">Comparar</a>.</p>
      </>
    ),
  },
  {
    id: 'euribor', titulo: 'El Euríbor', texto: () => (
      <>
        <p>Es el interés al que los bancos europeos se prestan dinero entre ellos. Casi todas las hipotecas variables españolas usan la media mensual del <Termino id="euribor">Euríbor</Termino> a 12 meses. En {mesLargo(euriborActual.mes)} fue del <strong>{pct(euriborActual.valor)}</strong>.</p>
        <p>Se mueve sobre todo por lo que se espera que haga el <Termino id="bce">BCE</Termino>. Entre 2016 y 2022 llegó a ser negativo; en 2008 pasó del 5 %. Quien te diga con seguridad dónde estará dentro de cinco años, se lo está inventando.</p>
        <p>Si tu hipoteca es variable, el banco no te aplica el Euríbor de cada mes. En la fecha de <Termino id="revision">revisión</Termino> mira el del mes que diga tu contrato y calcula la cuota nueva hasta la revisión siguiente.</p>
        <DiagramaRevision />
        <p><a className="enlace" href="#/datos/euribor">Ver el Euríbor desde 1999</a></p>
      </>
    ),
  },
  {
    id: 'cuanto-prestan', titulo: 'Cuánto te presta el banco', texto: () => (
      <>
        <p>Dos reglas que casi todos siguen:</p>
        <ul>
          <li><strong>Hasta el 80 % del valor de la casa</strong> si es tu vivienda habitual (<Termino id="ltv">LTV</Termino>). Se mira lo menor entre el precio y la <Termino id="tasacion">tasación</Termino>.</li>
          <li><strong>Que tus deudas no pasen del 30-35 % de tus ingresos</strong> netos, contando la hipoteca. Es el <Termino id="esfuerzo">ratio de endeudamiento</Termino>.</li>
        </ul>
        <DiagramaPrestamo />
        <p>También miran si tu trabajo es estable, tu edad al terminar de pagar y tus deudas en la <Termino id="cirbe">CIRBE</Termino>. Para ir con ventaja: quita préstamos pequeños antes de pedirla y ten a mano <a className="enlace" href="#/aprender/papeles">los papeles que te van a pedir</a>.</p>
        <p>¿No llegas a la entrada? Hasta finales de 2027 hay <strong>avales públicos del ICO</strong> para la primera vivienda de jóvenes de hasta 35 años y familias con menores a cargo: avalan hasta el 20 % del préstamo (el 25 % en algunos casos) y así el banco puede prestarte más. Tienen límites de ingresos y patrimonio, y muchas comunidades ofrecen los suyos: mira cuáles en <a className="enlace" href="#/ayudas">Ayudas</a>. Ojo: la deuda y la cuota también serán mayores.</p>
        <p>Calcula tu límite en <a className="enlace" href="#/capacidad">¿Cuánto puedo pagar?</a></p>
      </>
    ),
  },
  {
    id: 'gastos', titulo: 'Los gastos de comprar', texto: () => (
      <>
        <p>Además de la entrada necesitas entre un 5 y un 13 % del precio, según dónde compres. El banco normalmente no lo financia.</p>
        <DiagramaGastos />
        <div className="mt-4 overflow-x-auto">
          <table className="tabla [&_td]:!text-left [&_th]:!text-left">
            <thead><tr><th>Gasto</th><th>De la compra de la casa</th><th>De la hipoteca</th></tr></thead>
            <tbody>
              <tr><td>Impuestos</td><td>Tú: <Termino id="itp">ITP</Termino> si es usada; IVA y <Termino id="ajd">AJD</Termino> si es nueva</td><td>El banco</td></tr>
              <tr><td>Notaría</td><td>Tú (la ley deja la escritura principal a cargo de quien vende, pero casi siempre se pacta que pagues tú)</td><td>El banco. Las copias que pidas, tú</td></tr>
              <tr><td>Registro</td><td>Tú</td><td>El banco</td></tr>
              <tr><td>Gestoría</td><td>Tú, si la contratas</td><td>El banco</td></tr>
              <tr><td>Tasación</td><td>—</td><td>Tú</td></tr>
            </tbody>
          </table>
        </div>
        <p>No te creas lo de «el banco lo paga todo»: paga lo de la hipoteca, no lo de la compraventa, que es lo gordo.</p>
      </>
    ),
  },
  {
    id: 'papeles', titulo: 'Papeles para ir al banco', texto: () => (
      <>
        <p>Con los papeles listos el banco te contesta antes y te toma más en serio. Escanéalos en PDF una sola vez y manda los mismos a tres bancos o más: así comparas ofertas hechas con los mismos datos.</p>
        <p>Marca los que ya tengas. Se quedan guardados en este dispositivo, y ninguno sale de él: aquí no se sube nada.</p>
        <ListaPapeles />
        <h3>En la primera visita</h3>
        <ul>
          <li><strong>Pide la oferta con y sin productos.</strong> El interés «desde» es con la nómina, los seguros y lo demás.</li>
          <li><strong>Pregunta por lo que no se ve:</strong> comisión de apertura, comisión por amortizar y qué pasa si dejas de cumplir una condición.</li>
          <li><strong>Di el plazo que quieres tú.</strong> Si no, te calcularán la cuota al plazo más largo.</li>
          <li><strong>No firmes ni contrates nada ese día.</strong> Pedir presupuesto es gratis y no te obliga.</li>
        </ul>
        <div className="mt-5 max-w-[68ch]"><Nota tipo="aviso">Manda los papeles solo por la web del banco o en la oficina. Nadie necesita tus claves ni un código que te llegue al móvil para darte una hipoteca.</Nota></div>
        <p>¿Tienes ya una oferta? Compruébala en el <a className="enlace" href="#/simulador">simulador</a>.</p>
      </>
    ),
  },
  {
    id: 'ayuda-familia', titulo: 'Donaciones y préstamos entre familiares', texto: () => (
      <>
        <p>Es lo más habitual para juntar la entrada. Se puede hacer bien, pagando muy poco, o mal, y que años después Hacienda reclame. La diferencia está en los papeles y en hacerlos a tiempo.</p>
        <DiagramaFamilia />
        <CalculadoraFamilia />

        <h3>Donación: te lo dan y no se devuelve</h3>
        <p>El impuesto lo paga <strong>quien recibe</strong> el dinero, en la comunidad donde vive. Quien lo da no paga nada por dar dinero. De padres a hijos, casi todas las comunidades perdonan el 99 % del impuesto o más.</p>
        <p>De ahí sale lo de «pagar el 1 %». Pero no es el 1 % de lo que te dan: <strong>es el 1 % del impuesto</strong>. Por 50.000 € el impuesto sin rebajas sería de unos 4.900 €. Con la rebaja del 99 % se quedan en unos 49 €.</p>
        <p>Cómo se hace:</p>
        <ol>
          <li><strong>Antes de comprar.</strong> Si el dinero llega después de firmar la casa, las reducciones por primera vivienda ya no suelen valer.</li>
          <li><strong>Escritura en una notaría</strong> que diga quién da, cuánto, de dónde sale ese dinero y que es para comprar tu vivienda habitual. Cuesta más cuanto más se dona; pide precio antes. Algunas comunidades aceptan un contrato privado.</li>
          <li><strong>Transferencia</strong> de su cuenta a la tuya, nunca en efectivo.</li>
          <li><strong>Impuesto de donaciones, modelo 651</strong>, en 30 días hábiles o en un mes, según la comunidad. En Navarra son dos meses. Se presenta aunque salga cero.</li>
          <li><strong>Compra dentro del plazo</strong>, normalmente de seis meses a un año, y guarda todos los papeles.</li>
        </ol>
        <p>Si se pasa el plazo, muchas comunidades quitan la rebaja y hay que pagar el impuesto entero. Lo que paga un hijo en cada sitio:</p>
        <TablaDonaciones />
        <p>«Sin cumplir» es lo que se paga sin escritura, fuera de plazo o sin los requisitos de esa comunidad.</p>

        <h3>Préstamo al 0 %: te lo dejan y lo devuelves</h3>
        <p>Es legal prestar dinero a la familia sin cobrar intereses. No se paga ningún impuesto, pero hay que poder demostrar que es un préstamo y no un regalo disfrazado:</p>
        <ol>
          <li><strong>Contrato por escrito</strong> con quién presta, cuánto, en cuántos años, la cuota de cada mes y que es <strong>sin intereses</strong>. Si no lo dice, Hacienda puede suponer que tus padres cobran el interés legal del dinero (el 3,25 %) y hacerles pagar por él.</li>
          <li><strong>Transferencia</strong> con un concepto claro, como «préstamo según contrato».</li>
          <li><strong>Modelo 600</strong> en tu comunidad, marcado como exento. Sale cero, pero deja constancia de la fecha. El plazo es de unos 30 días.</li>
          <li><strong>Devuélvelo de verdad</strong>, con una transferencia cada mes. Es lo primero que mira Hacienda.</li>
        </ol>
        <p>El plazo y la cuota tienen que ser creíbles. Un préstamo a 40 años de alguien de 80, o que nunca se devuelve, acaba tratado como una donación sin declarar. Y si un día te perdonan lo que falta, eso es una donación y hay que declararla entonces.</p>
        <p>Hay modelos de contrato y ejemplos en la <EnlaceExterno href="https://www.aragon.es/documents/d/guest/prestamo_entre_particulares">guía del Gobierno de Aragón</EnlaceExterno>, y la <EnlaceExterno href="https://atc.gencat.cat/es/que-cal-fer/prestec-particulars/">Agencia Tributaria de Cataluña</EnlaceExterno> explica cómo se declara.</p>

        <h3>Cuándo conviene cada una</h3>
        <dl className="mt-4 max-w-[68ch] space-y-4 [&_dd]:mt-0.5 [&_dt]:font-semibold">
          <div><dt>Tus padres pueden dártelo y en tu comunidad no se paga casi nada</dt><dd><strong>Donación.</strong> Cuesta poco más que la notaría, no hay nada que devolver y el banco lo ve como ahorro tuyo.</dd></div>
          <div><dt>Van a necesitar ese dinero</dt><dd><strong>Préstamo.</strong> No des por hecho que una donación se puede deshacer: es definitiva.</dd></div>
          <div><dt>Vives en Ceuta o Melilla, o es mucho dinero en Cataluña, Galicia o Euskadi</dt><dd><strong>Haz las cuentas.</strong> Ahí la donación sí cuesta: el préstamo, o donar una parte y prestar el resto, puede salir mejor.</dd></div>
          <div><dt>Te ayuda un hermano, un tío o un amigo</dt><dd><strong>Casi siempre, préstamo.</strong> Las rebajas son para padres, hijos y nietos. Con la ley estatal, por 50.000 € un hermano paga unos {euros(Math.round(donacionLejana(50_000, 'hermano') / 100) * 100)} y un amigo unos {euros(Math.round(donacionLejana(50_000, 'amigo') / 100) * 100)}. Hay excepciones para hermanos en Madrid y Murcia.</dd></div>
          <div><dt>Vas justo con la cuota de la hipoteca</dt><dd><strong>Donación.</strong> El préstamo familiar suma a tus deudas y el banco te dejará menos. No se lo ocultes: verá el ingreso en tu cuenta y preguntará.</dd></div>
          <div><dt>Tienes hermanos y no queréis líos</dt><dd><strong>Préstamo, o una donación bien explicada.</strong> Lo donado suele contar como un adelanto de tu parte de la herencia. La escritura puede decir si cuenta o no.</dd></div>
          <div><dt>Ya has comprado la casa</dt><dd><strong>Cualquiera de las dos.</strong> Pierdes la reducción por primera vivienda, pero la rebaja general para hijos se mantiene donde existe.</dd></div>
        </dl>

        <h3>Otras formas de ayudar</h3>
        <dl className="mt-4 max-w-[68ch] space-y-4 [&_dd]:mt-0.5 [&_dt]:font-semibold">
          <div><dt>Una parte donada y otra prestada</dt><dd>Donan hasta donde tu comunidad casi no cobra y prestan el resto. Son dos papeles distintos y dos transferencias.</dd></div>
          <div><dt>Préstamo con intereses</dt><dd>Se puede, pero tus padres pagan en su renta por lo que cobran (desde el 19 %) y tú no te lo deduces. Solo tiene sentido si quieren ganar algo.</dd></div>
          <div><dt>Avalarte</dt><dd>No se paga ningún impuesto. Pero un <Termino id="aval">aval</Termino> responde con todo lo que tienen, también su casa y su pensión. Pide que sea por una cantidad concreta y que se acabe cuando debas menos del 80 %.</dd></div>
          <div><dt>Poner su casa como garantía</dt><dd>Se hipotecan las dos casas y el banco puede prestarte más. Si no pagas, pueden perder la suya. Pacta en la escritura cuándo queda libre.</dd></div>
          <div><dt>Comprar a medias</dt><dd>Cada uno es dueño de lo que paga. Tu parte puede tener las rebajas de vivienda habitual; la de ellos, no. Cuando te pasen su mitad habrá que pagar impuestos otra vez.</dd></div>
          <div><dt>Darte una casa en vez de dinero</dt><dd>Suele salir más caro. Además del impuesto de donaciones hay plusvalía municipal, y tus padres pueden pagar en su renta por lo que ha subido la casa desde que la compraron, aunque no cobren nada.</dd></div>
          <div><dt>Adelantar la herencia</dt><dd>En Galicia, Baleares, Cataluña, Aragón, Navarra y Euskadi existe el pacto sucesorio: recibes en vida y pagas como herencia, que suele ser menos. Se firma en notaría y conviene pedir consejo antes.</dd></div>
        </dl>

        <h3>Errores que salen caros</h3>
        <ul>
          <li><strong>Creer que las cantidades pequeñas no se declaran.</strong> La ley no tiene un mínimo libre, aunque luego salga cero.</li>
          <li><strong>Trocear una donación.</strong> Lo que te da la misma persona en tres años se suma.</li>
          <li><strong>Mandar el dinero a la cuenta de los dos.</strong> La mitad de tu pareja no tiene las rebajas de los hijos y paga mucho más. Que vaya solo a tu cuenta y que la escritura de la casa diga cuánto pone cada uno.</li>
          <li><strong>Que paguen ellos directamente</strong> la entrada o los gastos. También es una donación, y sin papeles.</li>
          <li><strong>No decir nada.</strong> Si Hacienda lo encuentra, se paga el impuesto sin rebajas, intereses y una multa desde el 50 %. Si te adelantas tú, solo un recargo pequeño que crece cada mes.</li>
        </ul>
        <p>Cada caso tiene sus detalles y las normas cambian de una comunidad a otra. Antes de mover el dinero, pregunta en una notaría: que te aconsejen antes de firmar no cuesta nada. Y mira qué <a className="enlace" href="#/ayudas">ayudas públicas</a> puedes sumar.</p>
      </>
    ),
  },
  {
    id: 'vinculaciones', titulo: 'Nómina, seguros y otras condiciones', texto: () => (
      <>
        <p>El banco suele enseñarte el interés «bonificado»: el más bajo, si llevas la nómina y contratas sus seguros. Sin ellos puede subir alrededor de 1 punto.</p>
        <p>La cuenta es sencilla: lo que ahorras en intereses menos lo que cuestan los productos. Llevar la nómina casi siempre compensa. Un seguro de vida caro, muchas veces no, y su ahorro es cada año menor porque debes menos.</p>
        <DiagramaProductos />
        <p>Tus derechos:</p>
        <ul>
          <li>El banco debe enseñarte la oferta con y sin productos.</li>
          <li>Puede exigirte un seguro de daños de la casa, pero tiene que aceptar el de otra compañía si cubre lo mismo, sin empeorarte las condiciones.</li>
          <li>Cuidado con los seguros de «prima única»: pagas muchos años de golpe y a veces te lo suman al préstamo.</li>
        </ul>
        <p>En el <a className="enlace" href="#/simulador">simulador</a> puedes poner cada producto con su nombre, lo que rebaja, lo que cuesta al año y, si lo hay, el <Termino id="prima-unica">pago único</Termino> al firmar. Te dice cuáles compensan.</p>
      </>
    ),
  },
  {
    id: 'amortizar', titulo: 'Amortizar antes de tiempo', texto: () => (
      <>
        <p><Termino id="amortizar">Amortizar</Termino> es devolver dinero antes de lo previsto. Como los intereses se calculan sobre lo que debes, cada euro que quitas deja de generar intereses para siempre.</p>
        <ul>
          <li><strong>Reducir plazo:</strong> pagas la misma cuota y acabas antes. Es lo que más ahorra.</li>
          <li><strong>Reducir cuota:</strong> pagas menos cada mes y acabas en la misma fecha. Ahorra menos, pero te da margen.</li>
        </ul>
        <DiagramaAmortizar />
        <p>Cuanto antes, mejor, pero no existe un momento en que «ya no merezca la pena». Amortizar equivale a una inversión segura que rinde lo que te cobra tu hipoteca. Compárala con lo que te daría ese dinero en otro sitio, <strong>después de impuestos</strong>.</p>
        <p>Antes de hacerlo: ten un colchón de 3 a 6 meses de gastos, quita primero deudas más caras (tarjetas, coche) y mira la <Termino id="comision-amortizacion">comisión</Termino>. Si compraste antes de 2013 y te deduces la vivienda en la renta, amortizar hasta 9.040 € al año entre cuotas y extra te sigue desgravando.</p>
        <p><a className="enlace" href="#/estrategias/cuando">Ver cuánto ahorras según el año</a></p>
      </>
    ),
  },
  {
    id: 'pagar-rapido', titulo: '¿Se puede pagar en 7 años?', texto: () => (
      <>
        <p>Sí, si puedes poner mucho cada mes. La estrategia típica es pedir una mixta, aprovechar los años de interés bajo para amortizar fuerte y llegar a la etapa variable debiendo poco.</p>
        <DiagramaRapido />
        <p>Funciona, pero conviene saber por qué: la mayor parte del ahorro viene de <strong>devolver rápido</strong>, no de que sea mixta. Con una fija y el mismo esfuerzo ahorrarías casi lo mismo. La mixta añade un extra, a cambio de un riesgo: que un día no puedas seguir el ritmo y te quedes con una deuda grande a interés variable.</p>
        <p><a className="enlace" href="#/estrategias/rapido">Hacer las cuentas con tu caso</a></p>
      </>
    ),
  },
  {
    id: 'firmar', titulo: 'Antes de firmar', texto: () => (
      <>
        <DiagramaFirma />
        <p>Consejos para cada paso:</p>
        <ul>
          <li><strong>Pide oferta a tres bancos o más.</strong> Con una buena oferta por escrito, los demás suelen mejorar la suya.</li>
          <li><strong>Compara las <Termino id="fein">FEIN</Termino></strong>, no los folletos ni lo que te digan de palabra.</li>
          <li><strong>Mira la <Termino id="nota-simple">nota simple</Termino></strong> de la casa antes de dar una señal.</li>
          <li><strong>No firmes unas arras sin tener clara la hipoteca</strong>, o incluye por escrito que te devuelven la señal si el banco no te la concede.</li>
          <li><strong>Tienes 10 días como mínimo</strong> desde que te dan la documentación (14 en Cataluña). Úsalos.</li>
          <li><strong>Ve al notario antes de la firma.</strong> Es obligatorio y gratis: te explica el contrato a solas y te hace un pequeño test. Pregunta todo.</li>
        </ul>
        <p>En el contrato, busca esto:</p>
        <ul>
          <li>Qué pasa con el interés si dejas de cumplir una condición, como la nómina.</li>
          <li>Comisión por amortizar, en cada etapa.</li>
          <li>Qué índice usa. Que sea Euríbor, no <Termino id="irph">IRPH</Termino>.</li>
          <li>Que no haya <Termino id="suelo">cláusula suelo</Termino> ni redondeos al alza.</li>
          <li>Intereses de demora: como máximo, el interés normal más 3 puntos.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'ya-tengo', titulo: 'Si ya tienes hipoteca', texto: () => (
      <>
        <p>Puedes mejorarla de tres formas: con una <Termino id="novacion">novación</Termino>, con una <Termino id="subrogacion">subrogación</Termino> o cancelándola y firmando otra. Empieza siempre por tu banco.</p>
        <DiagramaDecision />
        <p>Lleva a tu banco la oferta de otro por escrito: es lo que más le anima a mejorar la tuya.</p>
        <p><a className="enlace" href="#/estrategias/cambiar">Ver si te compensa cambiar</a>, con los gastos ya descontados.</p>
      </>
    ),
  },
  {
    id: 'no-puedo-pagar', titulo: 'Si no puedes pagar', texto: () => (
      <>
        <p>Habla con el banco <strong>antes</strong> de dejar de pagar: es cuando más opciones hay. Muchos bancos siguen un Código de Buenas Prácticas que obliga a ofrecer alivios (como <Termino id="carencia">carencia</Termino> o más plazo) a familias en situación vulnerable.</p>
        <DiagramaApuros />
        <p>Con las hipotecas firmadas desde junio de 2019, el banco no puede reclamar toda la deuda hasta que debas 12 cuotas o el 3 % del préstamo en la primera mitad del plazo, o 15 cuotas o el 7 % en la segunda, y antes tiene que darte un mes para ponerte al día.</p>
        <p>Si el banco vende tu préstamo a otra empresa, tiene que avisarte y conservas los mismos derechos frente a quien lo compre.</p>
        <p>Si tienes un problema con tu banco, reclama primero en su servicio de atención al cliente y después en el <EnlaceExterno href="https://clientebancario.bde.es/">Banco de España</EnlaceExterno>. Es gratis.</p>
      </>
    ),
  },
  {
    id: 'otras', titulo: 'Otras hipotecas que oirás', texto: () => (
      <>
        <dl className="mt-4 max-w-[68ch] space-y-4 [&_dd]:mt-0.5 [&_dt]:font-semibold">
          <div><dt>Para segunda residencia</dt><dd>El banco suele prestar menos (alrededor del 60 o 70 %), a menos años y algo más cara.</dd></div>
          <div><dt>Del 100 %</dt><dd>Financia toda la compra. Se consigue con avales, con mucha solvencia o comprando pisos del propio banco. Debes más desde el principio: si la casa baja de precio, puedes deber más de lo que vale.</dd></div>
          <div><dt>Autopromotor</dt><dd>Para construir tu casa. El banco te da el dinero por partes, según avanza la obra, y mientras tanto sueles pagar solo intereses.</dd></div>
          <div><dt>Puente</dt><dd>Para comprar una casa antes de vender la tuya. Durante un tiempo debes las dos. El riesgo es que la venta tarde o salga por menos.</dd></div>
          <div><dt>Verde</dt><dd>Una normal con el interés un poco más bajo si la casa gasta poca energía (certificado A o B).</dd></div>
          <div><dt>De cuota creciente</dt><dd>Empiezas pagando menos y la cuota sube cada año. Pagas más intereses en total y confías en ganar más en el futuro.</dd></div>
          <div><dt>Con carencia</dt><dd>Al principio solo pagas <Termino id="interes">intereses</Termino> y la deuda no baja. Puedes probarla en el simulador, en «Comisiones y detalles».</dd></div>
          <div><dt>Inversa</dt><dd>Para mayores de 65 años con casa propia: el banco te va pagando a ti y la deuda crece. La saldan los herederos si quieren quedarse la casa. Antes de firmar hay que recibir asesoramiento independiente.</dd></div>
          <div><dt>Multidivisa</dt><dd>En yenes, francos u otra moneda. Si el euro cae, tu deuda crece. Dio muchos disgustos y pleitos: mejor evitarla.</dd></div>
        </dl>
        <div className="mt-5 max-w-[68ch]"><AvisoOtras /></div>
      </>
    ),
  },
  {
    id: 'mitos', titulo: 'Cosas que se dicen y no son verdad', texto: () => (
      <dl className="mt-4 max-w-[68ch] space-y-5 [&_dd]:mt-1 [&_dt]:font-semibold">
        <div><dt>«A partir del año 15 no merece la pena amortizar.»</dt><dd>Sí la merece. Ahorras menos en total porque queda menos tiempo, pero cada euro rinde lo mismo al año: tu interés.</dd></div>
        <div><dt>«Primero pagas los intereses y después la casa.»</dt><dd>Desde la primera cuota devuelves capital. Pagas más intereses al principio porque debes más.</dd></div>
        <div><dt>«Tener la cuota más baja es tener la mejor hipoteca.»</dt><dd>Suele significar más años y muchos más intereses.</dd></div>
        <div><dt>«Una mixta es lo mejor de los dos mundos.»</dt><dd>A veces. También puede juntar lo peor: atarte cuando los tipos bajan y pasarte a variable cuando suben.</dd></div>
        <div><dt>«Mejor no amortizar porque la inflación se come la deuda.»</dt><dd>La inflación también se come tus ahorros. Lo que cuenta es si tu dinero rinde más que tu hipoteca, después de impuestos.</dd></div>
        <div><dt>«El notario ya lo revisa todo.»</dt><dd>Comprueba que es legal y que lo entiendes, no que sea una buena oferta.</dd></div>
      </dl>
    ),
  },
  {
    id: 'glosario', titulo: 'Glosario', texto: () => <Glosario />,
  },
];

const plano = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function Glosario() {
  const [q, setQ] = useState('');
  const lista = GLOSARIO.filter((t) => plano(`${t.nombre} ${t.texto}`).includes(plano(q.trim())));
  return (
    <div className="mt-4 max-w-[68ch]">
      <label htmlFor="buscar-termino" className="font-semibold">Busca una palabra</label>
      <input id="buscar-termino" type="search" className="entrada mt-1.5" value={q} onChange={(e) => setQ(e.target.value)} />
      <dl className="mt-4 divide-y divide-linea">
        {lista.map((t) => <div key={t.id} className="py-3.5"><dt className="font-semibold">{t.nombre}</dt><dd className="mt-1">{t.texto}{t.ejemplo && <span className="mt-1 block text-tinta-2">Ejemplo: {t.ejemplo}</span>}</dd></div>)}
      </dl>
      {!lista.length && <Nota>No encuentro «{q}». Prueba con otra palabra.</Nota>}
    </div>
  );
}

export function Aprender() {
  return (
    <>
      <Cabecera titulo="Hipotecas desde cero">Léela entera en una media hora o ve a lo que te interese. Los ejemplos se pueden tocar.</Cabecera>
      <div className="grid gap-10 lg:grid-cols-[15rem_1fr]">
        <nav aria-label="Capítulos" className="no-imprimir self-start lg:sticky lg:top-6">
          <ol className="columns-2 gap-6 text-[0.98rem] leading-snug max-sm:columns-1 lg:columns-1">
            {CAPITULOS.map((c) => <li key={c.id} className="break-inside-avoid"><a className="block border-l-2 border-linea py-1.5 pl-3 text-tinta-2 hover:border-marca hover:text-tinta" href={`#/aprender/${c.id}`}>{c.titulo}</a></li>)}
          </ol>
        </nav>
        <div className="min-w-0 space-y-14">
          {CAPITULOS.map((c) => <section key={c.id} id={c.id} className="prosa scroll-mt-6"><h2>{c.titulo}</h2>{c.texto()}</section>)}
        </div>
      </div>
    </>
  );
}

