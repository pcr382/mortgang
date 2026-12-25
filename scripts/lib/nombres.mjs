// Empareja los nombres de municipio que usa el Ministerio con su código del INE.
// El Ministerio no publica códigos y escribe los nombres a su manera: «Ejido (El)», «Nijar»…

const ARTICULOS = "el|la|los|las|l'|els|les|es|sa|ses|a|o|as|os|n'";
const DETRAS = new RegExp(`^(.*?)\\s*(?:,\\s*|\\()(${ARTICULOS})\\)?$`, 'i');

/** «Ejido, El» → «El Ejido»; «Hospitalet de Llobregat, L'» → «L'Hospitalet de Llobregat» */
export function ponerArticulo(nombre) {
  return nombre.split('/').map((x) => x.trim().replace(DETRAS, (_, n, a) => {
    const articulo = a[0].toUpperCase() + a.slice(1);
    return articulo.endsWith("'") ? articulo + n : `${articulo} ${n}`;
  })).join(' / ');
}

/** «Ejido (El)», «Ejido, El» y «El Ejido» → «el ejido» */
export function normalizar(nombre) {
  return nombre.trim().replace(DETRAS, '$2 $1').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9/]+/g, ' ').replace(/\s*\/\s*/g, '/').trim();
}

/** Municipios que el Ministerio sigue llamando por un nombre antiguo o distinto del oficial. */
const OTROS_NOMBRES = [
  ['01008', 'Arrazua-Ubarrundia'], ['01058', 'Legutiano'], ['03001', 'Adsubia'], ['05119', 'Manjabálago'], ['06903', 'Guadiana del Caudillo'],
  ['07018', 'Deyá'], ['07040', 'Palma de Mallorca'], ['07054', 'Santa Eulalia del Río'], ['08254', 'Santa Maria de Corcó'],
  ['09090', 'Castrillo Matajudíos'], ['09903', 'Villarcayo de Merindad de Castilla la Vi'], ['10065', 'Collado'], ['12026', 'Benasal'],
  ['12029', 'Benlloch'], ['12068', 'Herbés'], ['12103', 'Sarratella'], ['12139', 'Vistabella del Maestrazgo'],
  ['15902', 'Oza-Cesuras * Unión de municipios Oza y Cesuras'], ['16167', 'Pozorrubio'], ['16173', 'Puebla de Don Francisco'], ['16905', 'Arcas del Villar'],
  ['17028', 'Brunyola'], ['17034', 'Calonge'], ['17901', "Cruïlles, Monells i Sant Sadurní de l'He"], ['18149', 'Otura'], ['20024', 'Bidegoian'],
  ['22230', 'Torla'], ['22246', 'Veracruz'], ['23086', 'Torre del Campo'], ['24206', 'Villadecanes'], ['26091', 'Lumbreras'],
  ['28063', 'Gargantilla del Lozoya y Pinilla de Buit'], ['31086', 'Egüés'], ['31187', 'Oitz'], ['31194', 'Ollo'], ['31195', 'Orbaitzeta'],
  ['31244', 'Urrotz'], ['38052', 'Vilaflor'], ['40161', 'Pradales'], ['40181', 'San Ildefonso'], ['41052', 'Lantejuela (La)'],
  ['43131', 'Roda de Barà'], ['45079', 'Iglesuela (La)'], ['46024', 'Alfara de Algimia'], ['46030', 'Algimia de Alfara'], ['46067', 'Benisanó'],
  ['46069', 'Benisuera'], ['46132', 'Genovés'], ['46138', 'Guadasequies'], ['46162', 'Masalavés'], ['46204', 'Puig'],
  ['46211', 'Real de Gandía'], ['46222', "Sant Joan de l'Ènova"], ['46257', 'Villanueva de Castellón'], ['48085', 'Sopelana'],
  ['49054', 'Corrales'], ['50130', 'Jarque'],
  ['01059', 'Vitoria'], ['03007', 'Alcocer de Planes'], ['03067', 'Facheca'], ['07032', 'Mahón'], ['08023', 'Bigues i Riells'],
  ['08245', 'Santa Coloma Gramanet'], ['09353', 'Santa María Rivarredonda'], ['10016', 'Aldehuela de Jerte'], ['10097', 'Higuera'],
  ['17048', "Castell-Platja d'Aro"], ['17100', 'Masarac'], ['24036', 'Candín'], ['31040', 'Atez'],
  ['31088', 'Noáin (Valle de Elorz)/Noain (Elortzibar)'], ['31088', 'Noáin (Valle de Elorz)/Noain (Elortzibar'], ['31118', 'Goñi'],
  ['38023', 'San Cristóbal Laguna'], ['38038', 'Santa Cruz deTenerife'], ['43027', 'Bisbal de Falset (La)'], ['43136', 'Sant Carles de la Ràpita'],
  ['46026', 'Alfarp'], ['48009', 'Arrankudiaga'], ['12009', 'Almazora/Almassora'],
];

const SIN_ARTICULO = /^(el|la|los|las|els|les|es|sa|ses|a|o|as|os|l|n) /;

/** Todas las formas en que puede aparecer: entero, cada idioma por separado, sin artículo y sin importar el orden de las palabras. */
function formas(nombre) {
  const partes = nombre.split(/[/]|\s+-\s+/).map((x) => x.trim()).filter(Boolean);
  const todas = [nombre, ...partes].map(normalizar);
  const cortas = todas.map((x) => x.replace(SIN_ARTICULO, ''));
  return new Set([...todas, ...cortas, ...todas.map((x) => x.split(/[ /]/).sort().join(' '))]);
}

/** Buscador de municipios a partir de una lista de [código, nombre]; admite varios nombres para un código. */
export function crearBuscador(municipios) {
  const todos = [...municipios, ...OTROS_NOMBRES];
  const codigos = new Map();
  for (const [codigo, nombre] of todos) {
    for (const f of formas(nombre)) {
      const clave = codigo.slice(0, 2) + f;
      // Si dos municipios comparten una forma, no vale para distinguirlos
      codigos.set(clave, codigos.has(clave) && codigos.get(clave) !== codigo ? null : codigo);
    }
  }
  // El nombre completo manda sobre las formas parciales
  const enEspana = new Map();
  for (const [codigo, nombre] of todos) {
    codigos.set(codigo.slice(0, 2) + normalizar(nombre), codigo);
    // «Castelló de la Plana» también encuentra «Castellón de la Plana / Castelló de la Plana»
    for (const n of new Set([nombre, ...nombre.split('/')].map(normalizar))) enEspana.set(n, enEspana.has(n) && enEspana.get(n) !== codigo ? null : codigo);
  }
  return (provincia, nombre) => {
    for (const f of formas(nombre)) { const c = codigos.get(provincia + f); if (c) return c; }
    // En algunas tablas falta la provincia: vale si solo hay un municipio con ese nombre
    return enEspana.get(normalizar(nombre)) ?? undefined;
  };
}
