// Nombre corriente y zona de cada entidad. El Banco de España no publica dónde trabaja
// cada una: la zona es orientativa, según su red de oficinas conocida.
type Info = readonly [nombre: string, ambito: string];

const INFO: Readonly<Record<string, Info>> = {
  '0019': ['Deutsche Bank', 'ES'], '0049': ['Santander', 'ES'], '0061': ['Banca March', 'ES'], '0073': ['Openbank', 'ES'],
  '0078': ['Banca Pueyo', 'EX MD AN'], '0081': ['Banco Sabadell', 'ES'], '0128': ['Bankinter', 'ES'], '0182': ['BBVA', 'ES'],
  '0186': ['Banco Mediolanum', 'ES'], '0198': ['Banco Cooperativo Español', 'ES'], '0200': ['Andbank', 'ES'],
  '0234': ['CBNK', 'ES'], '0235': ['Banco Pichincha / Pibank', 'ES'], '1465': ['ING', 'ES'], '1490': ['Singular Bank', 'ES'],
  '1544': ['MyInvestor', 'ES'], '2045': ['Caixa Ontinyent', 'VC'], '2056': ['Colonya, Caixa Pollença', 'IB'], '2080': ['ABANCA', 'ES'],
  '2085': ['Ibercaja', 'ES'], '2095': ['Kutxabank', 'ES'], '2100': ['CaixaBank', 'ES'], '2103': ['Unicaja', 'ES'],
  '3001': ['Cajalmendralejo', 'EX AN'], '3005': ['Caja Rural Central', 'VC MC'], '3007': ['Caja Rural de Gijón', 'AS'],
  '3008': ['Caja Rural de Navarra', 'NC PV RI'], '3009': ['Caja Rural de Extremadura', 'EX'], '3016': ['Caja Rural de Salamanca', 'CL'],
  '3017': ['Caja Rural de Soria', 'CL'], '3018': ['Caja Rural San Agustín (Fuente Álamo)', 'MC'], '3020': ['Caja Rural de Utrera', 'AN'],
  '3023': ['Caja Rural de Granada', 'AN'], '3025': ["Caixa d'Enginyers", 'CT MD VC AN AR PV IB'], '3029': ['Caja de Crédito de Petrer', 'VC'],
  '3035': ['Laboral Kutxa', 'PV NC CL RI MD AR AS CB'], '3058': ['Cajamar', 'ES'], '3059': ['Caja Rural de Asturias', 'AS'],
  '3060': ['Cajaviva Caja Rural', 'CL CT'], '3067': ['Caja Rural de Jaén', 'AN CT MD'], '3070': ['Caixa Rural Galega', 'GA'],
  '3076': ['Cajasiete', 'CN'], '3080': ['Caja Rural de Teruel', 'AR'], '3081': ['Eurocaja Rural', 'CM MD CL VC MC AN'],
  '3085': ['Caja Rural de Zamora', 'CL GA'], '3089': ['Caja Rural de Baena', 'AN'], '3095': ['Caixa Rural Almassora', 'VC'],
  '3096': ["Caixa Rural de l'Alcúdia", 'VC'], '3098': ['Caja Rural de Nueva Carteya', 'AN'], '3102': ["Caixa Rural la Vall d'Uixó", 'VC'],
  '3104': ['Caja Rural de Cañete de las Torres', 'AN'], '3105': ["Caixa Rural de Callosa d'en Sarrià", 'VC'],
  '3111': ['Caixa Rural la Vall San Isidro', 'VC'], '3112': ['Caja Rural de Burriana', 'VC'], '3113': ["Caja Rural de l'Alcora", 'VC'],
  '3117': ["Caixa Rural d'Algemesí", 'VC'], '3118': ['Caixa Rural Torrent', 'VC'], '3121': ['Caja Rural de Cheste', 'VC'],
  '3123': ['Caixa Rural de Turís', 'VC'], '3127': ['Caja Rural de Casas Ibáñez', 'CM'], '3134': ['Caja Rural de Onda', 'VC'],
  '3138': ['Ruralnostra', 'VC'], '3140': ['Caja Rural de Guissona', 'CT'], '3144': ['Caja Rural de Villamalea', 'CM'],
  '3150': ["Caixa Rural d'Albal", 'VC'], '3152': ['Caja Rural de Villar', 'VC'], '3159': ['Caixa Popular', 'VC'],
  '3162': ['Caixa Rural Benicarló', 'VC'], '3174': ['Caixa Rural Vinaròs', 'VC'], '3183': ['Arquia Banca', 'ES'],
  '3187': ['Caja Rural del Sur', 'AN'], '3190': ['Globalcaja', 'CM MD'], '3191': ['Caja Rural de Aragón', 'AR'],
  '8512': ['UCI', 'ES'],
};

/** Si el Banco de España añade una entidad nueva, sale con su nombre oficial y sin zona. */
export function infoEntidad(codigo: string, nombreOficial: string): { nombre: string; ambito?: readonly string[] } {
  const i = INFO[codigo];
  return i ? { nombre: i[0], ambito: i[1].split(' ') } : { nombre: nombreOficial };
}
