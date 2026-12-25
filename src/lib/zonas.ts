// Provincias y comunidades autónomas. En «Mercado» cada zona se identifica así:
// «ES», «C01» (comunidad), «P04» (provincia), «04902» (municipio), «0490201» (distrito),
// «0490201001» (sección censal, unas pocas calles) o «ES001D01001» (barrio).
// Lo usan la web y los scripts que preparan los datos.

export const PROVINCIAS: Readonly<Record<string, string>> = {
  '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona',
  '09': 'Burgos', '10': 'Cáceres', '11': 'Cádiz', '12': 'Castellón', '13': 'Ciudad Real', '14': 'Córdoba', '15': 'A Coruña', '16': 'Cuenca',
  '17': 'Girona', '18': 'Granada', '19': 'Guadalajara', '20': 'Gipuzkoa', '21': 'Huelva', '22': 'Huesca', '23': 'Jaén', '24': 'León',
  '25': 'Lleida', '26': 'La Rioja', '27': 'Lugo', '28': 'Madrid', '29': 'Málaga', '30': 'Murcia', '31': 'Navarra', '32': 'Ourense',
  '33': 'Asturias', '34': 'Palencia', '35': 'Las Palmas', '36': 'Pontevedra', '37': 'Salamanca', '38': 'Santa Cruz de Tenerife', '39': 'Cantabria',
  '40': 'Segovia', '41': 'Sevilla', '42': 'Soria', '43': 'Tarragona', '44': 'Teruel', '45': 'Toledo', '46': 'Valencia', '47': 'Valladolid',
  '48': 'Bizkaia', '49': 'Zamora', '50': 'Zaragoza', '51': 'Ceuta', '52': 'Melilla',
};

/** Las 19 comunidades: nombre, provincias y código que usa el resto de la web. */
export const COMUNIDADES: Readonly<Record<string, { nombre: string; provincias: readonly string[]; region: string }>> = {
  '01': { nombre: 'Andalucía', provincias: ['04', '11', '14', '18', '21', '23', '29', '41'], region: 'AN' },
  '02': { nombre: 'Aragón', provincias: ['22', '44', '50'], region: 'AR' },
  '03': { nombre: 'Asturias', provincias: ['33'], region: 'AS' },
  '04': { nombre: 'Illes Balears', provincias: ['07'], region: 'IB' },
  '05': { nombre: 'Canarias', provincias: ['35', '38'], region: 'CN' },
  '06': { nombre: 'Cantabria', provincias: ['39'], region: 'CB' },
  '07': { nombre: 'Castilla y León', provincias: ['05', '09', '24', '34', '37', '40', '42', '47', '49'], region: 'CL' },
  '08': { nombre: 'Castilla-La Mancha', provincias: ['02', '13', '16', '19', '45'], region: 'CM' },
  '09': { nombre: 'Cataluña', provincias: ['08', '17', '25', '43'], region: 'CT' },
  '10': { nombre: 'Comunitat Valenciana', provincias: ['03', '12', '46'], region: 'VC' },
  '11': { nombre: 'Extremadura', provincias: ['06', '10'], region: 'EX' },
  '12': { nombre: 'Galicia', provincias: ['15', '27', '32', '36'], region: 'GA' },
  '13': { nombre: 'Madrid', provincias: ['28'], region: 'MD' },
  '14': { nombre: 'Murcia', provincias: ['30'], region: 'MC' },
  '15': { nombre: 'Navarra', provincias: ['31'], region: 'NC' },
  '16': { nombre: 'País Vasco', provincias: ['01', '20', '48'], region: 'PV' },
  '17': { nombre: 'La Rioja', provincias: ['26'], region: 'RI' },
  '18': { nombre: 'Ceuta', provincias: ['51'], region: 'CE' },
  '19': { nombre: 'Melilla', provincias: ['52'], region: 'ML' },
};

const DE_PROVINCIA = new Map(Object.entries(COMUNIDADES).flatMap(([c, x]) => x.provincias.map((p) => [p, c] as const)));

export const comunidadDe = (provincia: string): string => DE_PROVINCIA.get(provincia) ?? '';

/** Zona de la comunidad («C01»). Las que solo tienen una provincia se tratan como provincia («P28»). */
export function zonaComunidad(comunidad: string): string {
  const [primera, ...resto] = COMUNIDADES[comunidad]?.provincias ?? [];
  return resto.length || !primera ? `C${comunidad}` : `P${primera}`;
}
