// «Cómo son las viviendas»: ascensor, garaje, edad de los edificios y gastos medios de comunidad
import { cargarCiudades, cargarGastos } from '../../datos/vivienda.ts';
import { euros } from '../../lib/formato.ts';
import { COMUNIDADES, comunidadDe } from '../../lib/zonas.ts';
import { Reparto } from '../graficos.tsx';
import { Cifra, EnlaceExterno } from '../ui.tsx';
import { useCarga } from './comun.ts';

const TRAMOS = ['Hasta 1960', 'De 1961 a 1980', 'De 1981 a 2000', 'Desde 2001'];
const COLORES = ['var(--mapa-6)', 'var(--mapa-4)', 'var(--mapa-3)', 'var(--mapa-2)'];

/** Gastos medios de una comunidad autónoma («MD») o, si no se publican, de España */
export function useGastosMedios(region: string | undefined) {
  const { datos } = useCarga('gastos', cargarGastos);
  if (!datos) return undefined;
  const propio = region ? datos.zonas[region] : undefined;
  const nombre = propio ? Object.values(COMUNIDADES).find((c) => c.region === region)!.nombre : 'España';
  return { ...(propio ?? datos.zonas.ES), nombre, anio: datos.anio };
}
export function useCiudad(municipio: string | undefined) {
  const { datos } = useCarga(municipio && 'ciudades', cargarCiudades);
  const c = municipio ? datos?.ciudades[municipio] : undefined;
  return c && { ...c, medido: datos!.anio };
}
export const FUENTE_GASTOS = 'https://sede.agenciatributaria.gob.es/AEAT/Contenidos_Comunes/La_Agencia_Tributaria/Estadisticas/Publicaciones/sites/irpfvivienda/2024/home.html';

export function Edificios({ municipio, nombre, provincia }: { municipio?: string; nombre: string; provincia?: string }) {
  const ciudad = useCiudad(municipio);
  const gastos = useGastosMedios(provincia && COMUNIDADES[comunidadDe(provincia)]?.region);
  if (!gastos) return null;
  return (
    <section className="mt-12">
      <h2>{ciudad ? `Cómo son las viviendas de ${nombre}` : 'Gastos de tener una vivienda'}</h2>
      <div className="panel mt-4 p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          {ciudad?.ascensor !== undefined && <Cifra etiqueta="Con ascensor" valor={`${ciudad.ascensor}\u00a0%`} />}
          {ciudad?.garaje !== undefined && <Cifra etiqueta="Con garaje" valor={`${ciudad.garaje}\u00a0%`} />}
          <Cifra etiqueta="Comunidad" valor={`${euros(gastos.comunidad / 12)} al mes`} nota={`Media de ${gastos.nombre}`} />
          <Cifra etiqueta="IBI, basuras y otras tasas" valor={`${euros(gastos.tributos)} al año`} nota={`Media de ${gastos.nombre}`} />
        </div>
        {ciudad && (
          <div className="mt-7 max-w-2xl">
            <h3 className="mb-3">Cuándo se construyeron</h3>
            <Reparto descripcion="Año de los edificios" formato={(x) => `${x}\u00a0%`} partes={TRAMOS.map((t, i) => ({ nombre: t, valor: ciudad.edad[i], color: COLORES[i] }))} />
          </div>
        )}
        <p className="mt-6 max-w-[68ch] text-[0.95rem] leading-snug text-tinta-2">
          Los gastos son los de las viviendas alquiladas que sus dueños declaran (<EnlaceExterno href={FUENTE_GASTOS}>Agencia Tributaria, {gastos.anio}</EnlaceExterno>).
          {ciudad && <> El ascensor, el garaje y los años son del <EnlaceExterno href="https://www.ine.es/censos2021/">INE, {ciudad.medido}</EnlaceExterno>.</>} No hay ningún precio oficial que separe los pisos con y sin ascensor.
        </p>
        <p className="mt-4">¿Miras una vivienda concreta? <a className="enlace" href="#/piso">Rellena su ficha</a> y verás cuánto pesan sus gastos.</p>
      </div>
    </section>
  );
}
