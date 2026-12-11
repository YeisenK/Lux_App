// Arte sacro de dominio público (Wikimedia Commons). Ver docs/DISENO_V2.md («Arte»).
import { withBase } from '@/lib/base';
// El bloque entre los marcadores GENERADO lo escribe `node tools/art/fetch-art.mjs`; no editar a mano.

export interface Art {
  src: string;
  title: string;
  artist: string;
  year?: string;
  sourceUrl: string;
  license: string;
  /** object-position CSS, p. ej. '50% 30%' (respaldo sin `poi`). */
  focus?: string;
  /** Ancho/alto del WebP. */
  ratio?: number;
  /** Punto de interés (cara principal) en fracciones del WebP; ver lib/artFocus.ts. */
  poi?: [number, number];
}

interface ArtEntry extends Art {
  keys: string[];
}

export const UNKNOWN_ARTIST = 'Autor desconocido';

/**
 * Autor para mostrar. Los datos de Commons pueden traer el nombre de usuario de quien subió la foto (`User:Erud`),
 * marcado wiki/HTML o vacío: nada de eso es el autor de la obra, así que se limpia y, si no queda un nombre real,
 * se muestra «Autor desconocido». El crédito completo (con el fotógrafo) sigue en «Fuentes y licencias».
 */
export function cleanArtist(raw: string | undefined | null): string {
  let a = (raw ?? '').replace(/<[^>]*>/g, ' ').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!a || /^(user|usuario|utente|benutzer)\s*:/i.test(a) || /^(unknown|desconocido|autor desconocido|unknown author|\?+)$/i.test(a)) return UNKNOWN_ARTIST;
  a = a.replace(/^(file|archivo)\s*:/i, '').trim();
  return a || UNKNOWN_ARTIST;
}

// <GENERADO>
const ENTRIES: ArtEntry[] = [
  {
    "keys": [
      "icono:pantocrator-sinai"
    ],
    "src": "/art/icono-pantocrator-sinai.webp",
    "title": "Cristo Pantocrátor del Sinaí",
    "artist": "Anónimo (monasterio de Santa Catalina del Sinaí)",
    "year": "s. VI",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Spas_vsederzhitel_sinay.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.425
    ]
  },
  {
    "keys": [
      "icono:trinidad-rublev"
    ],
    "src": "/art/icono-trinidad-rublev.webp",
    "title": "La Trinidad (la hospitalidad de Abrahán)",
    "artist": "Andréi Rubliov",
    "year": "h. 1411-1425",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Andrej_Rubl%C3%ABv_001.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.811,
    "poi": [
      0.5,
      0.3
    ]
  },
  {
    "keys": [
      "icono:deesis-santa-sofia"
    ],
    "src": "/art/icono-deesis-santa-sofia.webp",
    "title": "Cristo de la Déesis (mosaico de Santa Sofía)",
    "artist": "Anónimo (Constantinopla)",
    "year": "h. 1261",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Christ_Pantocrator_Deesis_mosaic_Hagia_Sophia.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.335
    ]
  },
  {
    "keys": [
      "icono:virgen-vladimir"
    ],
    "src": "/art/icono-virgen-vladimir.webp",
    "title": "Virgen de Vladímir (Theotokos de la ternura)",
    "artist": "Anónimo (Constantinopla)",
    "year": "s. XII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Virgin_of_Vladimir.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.35
    ]
  },
  {
    "keys": [
      "icono:virgen-kazan"
    ],
    "src": "/art/icono-virgen-kazan.webp",
    "title": "Virgen de Kazán",
    "artist": "Anónimo (tradición rusa)",
    "year": "s. XVI",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Kazanskaya.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.337
    ]
  },
  {
    "keys": [
      "virgen:madonna-palafrenieri"
    ],
    "src": "/art/virgen-madonna-palafrenieri.webp",
    "title": "La Madonna dei Palafrenieri",
    "artist": "Caravaggio",
    "year": "1605-1606",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caravaggio_-_La_Madonna_dei_Palafrenieri,_1605,_110.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.275
    ]
  },
  {
    "keys": [
      "virgen:mujer-apocalipsis-rubens"
    ],
    "src": "/art/virgen-mujer-apocalipsis-rubens.webp",
    "title": "La Virgen como Mujer del Apocalipsis",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1623-1624",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_The_Virgin_as_the_Woman_of_the_Apocalypse_-_85.PB.146_-_J._Paul_Getty_Museum.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8
  },
  {
    "keys": [
      "virgen:mujer-apocalipsis-luna"
    ],
    "src": "/art/virgen-mujer-apocalipsis-luna.webp",
    "title": "La Mujer del Apocalipsis sobre la luna",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1623-1624",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_The_Virgin_as_the_apocalyptic_woman_on_the_moon.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.23,
      0.396
    ]
  },
  {
    "keys": [
      "virgen:inmaculada-tiepolo"
    ],
    "src": "/art/virgen-inmaculada-tiepolo.webp",
    "title": "La Inmaculada Concepción",
    "artist": "Giovanni Battista Tiepolo",
    "year": "h. 1767-1768",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Immaculate_Conception,_by_Giovanni_Battista_Tiepolo,_from_Prado_in_Google_EarthFXD.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.282
    ]
  },
  {
    "keys": [
      "virgen:inmaculada-rubens"
    ],
    "src": "/art/virgen-inmaculada-rubens.webp",
    "title": "La Inmaculada Concepción",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1628",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_Immaculate_Conception_-_WGA20251.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.194
    ]
  },
  {
    "keys": [
      "mystery:joyful-1",
      "saint:anunciacion-del-senor"
    ],
    "src": "/art/mystery-joyful-1.webp",
    "title": "La Anunciación",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1660",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_anunciaci%C3%B3n_(Murillo,_h._1660).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.828,
    "poi": [
      0.66,
      0.5
    ]
  },
  {
    "keys": [
      "mystery:joyful-2",
      "saint:visitacion-de-la-virgen-maria"
    ],
    "src": "/art/mystery-joyful-2.webp",
    "title": "La Visitación",
    "artist": "Rogier van der Weyden",
    "year": "1435-1440",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rogier_van_der_Weyden_-_Heimsuchung.jpeg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.799,
    "poi": [
      0.45,
      0.322
    ]
  },
  {
    "keys": [
      "mystery:joyful-3",
      "set:joyful"
    ],
    "src": "/art/mystery-joyful-3.webp",
    "title": "La Adoración de los pastores",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Adoraci%C3%B3n_de_los_pastores_(Murillo).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.214,
    "poi": [
      0.57,
      0.27
    ]
  },
  {
    "keys": [
      "mystery:joyful-4",
      "saint:presentacion-del-senor"
    ],
    "src": "/art/mystery-joyful-4.webp",
    "title": "La Presentación en el Templo",
    "artist": "Fra Angelico",
    "year": "h. 1440-1442",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fra_Angelico_-_Presentation_of_Jesus_in_the_Temple_(Cell_10)_-_WGA00544.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 0.8,
    "poi": [
      0.41,
      0.42
    ]
  },
  {
    "keys": [
      "mystery:joyful-5"
    ],
    "src": "/art/mystery-joyful-5.webp",
    "title": "Jesús entre los doctores",
    "artist": "Alberto Durero",
    "year": "1506",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Jesus_among_the_Doctors_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.246,
    "poi": [
      0.67,
      0.14
    ]
  },
  {
    "keys": [
      "mystery:luminous-1"
    ],
    "src": "/art/mystery-luminous-1.webp",
    "title": "El Bautismo de Cristo",
    "artist": "El Greco",
    "year": "1596-1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_bautismo_de_Cristo_(El_Greco,_1597).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.49,
      0.38
    ]
  },
  {
    "keys": [
      "mystery:luminous-2"
    ],
    "src": "/art/mystery-luminous-2.webp",
    "title": "Las bodas de Caná",
    "artist": "Pablo Veronés",
    "year": "1563",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Veronese,_The_Marriage_at_Cana_(1563).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.522,
      0.74
    ]
  },
  {
    "keys": [
      "mystery:luminous-3"
    ],
    "src": "/art/mystery-luminous-3.webp",
    "title": "El Sermón de la Montaña",
    "artist": "Carl Heinrich Bloch",
    "year": "1877",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bloch-SermonOnTheMount.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.891,
    "poi": [
      0.45,
      0.4
    ]
  },
  {
    "keys": [
      "mystery:luminous-4",
      "set:luminous"
    ],
    "src": "/art/mystery-luminous-4.webp",
    "title": "La Transfiguración",
    "artist": "Rafael Sanzio",
    "year": "1516-1520",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rapha%C3%ABl,_La_Transfiguration,_1518%E2%80%931520,_huile_sur_bois,_405_%C3%97_278_cm,_Mus%C3%A9es_du_Vatican,_Pinacoth%C3%A8que,_inv._4.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.169
    ]
  },
  {
    "keys": [
      "mystery:luminous-5"
    ],
    "src": "/art/mystery-luminous-5.webp",
    "title": "La Última Cena",
    "artist": "Juan de Juanes",
    "year": "h. 1562",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_%C3%9Altima_Cena_(Juan_de_Juanes)_(restaurada).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.489,
      0.32
    ]
  },
  {
    "keys": [
      "mystery:sorrowful-1",
      "prayer:hagase-tu-voluntad"
    ],
    "src": "/art/mystery-sorrowful-1.webp",
    "title": "La Oración en el huerto",
    "artist": "El Greco",
    "year": "1600-1607",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_Jes%C3%BAs_en_el_Huerto_de_los_Olivos,_1600-1607.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.31
    ]
  },
  {
    "keys": [
      "mystery:sorrowful-2"
    ],
    "src": "/art/mystery-sorrowful-2.webp",
    "title": "La Flagelación de Cristo",
    "artist": "Caravaggio",
    "year": "1607",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Flagellation_of_Christ-Caravaggio_(1607).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.305
    ]
  },
  {
    "keys": [
      "mystery:sorrowful-3"
    ],
    "src": "/art/mystery-sorrowful-3.webp",
    "title": "La Coronación de espinas",
    "artist": "José de Ribera",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ribera_-_La_Coronaci%C3%B3n_de_espinas,_D005984.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.053
  },
  {
    "keys": [
      "mystery:sorrowful-4"
    ],
    "src": "/art/mystery-sorrowful-4.webp",
    "title": "Cristo con la cruz a cuestas",
    "artist": "El Greco",
    "year": "h. 1590-1595",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_Christ_Carrying_the_Cross_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.39,
      0.262
    ]
  },
  {
    "keys": [
      "mystery:sorrowful-5",
      "set:sorrowful"
    ],
    "src": "/art/mystery-sorrowful-5.webp",
    "title": "Cristo crucificado",
    "artist": "Diego Velázquez",
    "year": "1631-1632",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cristo_crucificado.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.239
    ]
  },
  {
    "keys": [
      "mystery:glorious-1"
    ],
    "src": "/art/mystery-glorious-1.webp",
    "title": "La Resurrección del Señor",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650-1660",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bartolom%C3%A9_Esteban_Murillo_-_Resurrecci%C3%B3n_del_Se%C3%B1or_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.176
    ]
  },
  {
    "keys": [
      "mystery:glorious-2"
    ],
    "src": "/art/mystery-glorious-2.webp",
    "title": "La Ascensión",
    "artist": "Juan de Flandes",
    "year": "1514-1519",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_Ascensi%C3%B3n,_de_Juan_de_Flandes_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.73,
      0.237
    ]
  },
  {
    "keys": [
      "mystery:glorious-3",
      "category:espiritu-santo",
      "prayer:veni-creator"
    ],
    "src": "/art/mystery-glorious-3.webp",
    "title": "Pentecostés",
    "artist": "El Greco",
    "year": "h. 1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pentecost%C3%A9s_(El_Greco,_c._1600)_Prado.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.291
    ]
  },
  {
    "keys": [
      "mystery:glorious-4",
      "saint:asuncion-de-maria"
    ],
    "src": "/art/mystery-glorious-4.webp",
    "title": "La Asunción de la Virgen",
    "artist": "El Greco",
    "year": "1577-1579",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Domenikos_Theotok%C3%B3poulos,_called_El_Greco_-_The_Assumption_of_the_Virgin_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.125
    ]
  },
  {
    "keys": [
      "art:luz-del-mundo"
    ],
    "src": "/art/art-luz-del-mundo.webp",
    "title": "La luz del mundo",
    "artist": "William Holman Hunt",
    "year": "1851-1853",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hunt-light-of-the-world.jpeg",
    "license": "Public domain",
    "focus": "50% 25%",
    "ratio": 0.799,
    "poi": [
      0.52,
      0.375
    ]
  },
  {
    "keys": [
      "mystery:glorious-5",
      "set:glorious",
      "saint:santa-maria-reina"
    ],
    "src": "/art/mystery-glorious-5.webp",
    "title": "La Coronación de la Virgen",
    "artist": "Diego Velázquez",
    "year": "h. 1635-1636",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Diego_Vel%C3%A1zquez_-_Coronation_of_the_Virgin_-_Prado.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.352
    ]
  },
  {
    "keys": [
      "novena:inmaculada-concepcion",
      "home:default",
      "saint:inmaculada-concepcion"
    ],
    "src": "/art/novena-inmaculada-concepcion.webp",
    "title": "La Inmaculada Concepción de Soult",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1678",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Murillo_-_Inmaculada_Concepci%C3%B3n_de_los_Venerables_o_de_Soult_(Museo_del_Prado,_1678).jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.199
    ]
  },
  {
    "keys": [
      "novena:virgen-del-rosario",
      "saint:nuestra-senora-del-rosario"
    ],
    "src": "/art/novena-virgen-del-rosario.webp",
    "title": "La Virgen del Rosario",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Virgen_del_Rosario_(Murillo).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.239
    ]
  },
  {
    "keys": [
      "novena:angel-de-la-guarda",
      "saint:angeles-custodios"
    ],
    "src": "/art/novena-angel-de-la-guarda.webp",
    "title": "El Ángel de la Guarda",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1665",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Lienzo_del_altar_del_%C3%81ngel_de_la_Guarda_(Catedral_de_Sevilla).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.246
    ]
  },
  {
    "keys": [
      "novena:cristo-rey"
    ],
    "src": "/art/novena-cristo-rey.webp",
    "title": "Cristo bendiciendo (El Salvador del mundo)",
    "artist": "El Greco",
    "year": "h. 1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_(Domenikos_Theotokopoulos)_-_Christ_Blessing_(%27The_Saviour_of_the_World%27)_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.53,
      0.308
    ]
  },
  {
    "keys": [
      "novena:nino-jesus",
      "prayer:salmo-23"
    ],
    "src": "/art/novena-nino-jesus.webp",
    "title": "El Buen Pastor (Niño Jesús)",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1660",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:BuenPastorMurillo1660.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.803,
    "poi": [
      0.56,
      0.43
    ]
  },
  {
    "keys": [
      "novena:sagrado-corazon",
      "prayer:consagracion-sagrado-corazon",
      "saint:sacred-heart"
    ],
    "src": "/art/novena-sagrado-corazon.webp",
    "title": "El Sagrado Corazón de Jesús",
    "artist": "Pompeo Batoni",
    "year": "1767",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:SacredHeartBatoni.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.268
    ]
  },
  {
    "keys": [
      "novena:san-antonio-de-padua",
      "saint:antonio-de-padua"
    ],
    "src": "/art/novena-san-antonio-de-padua.webp",
    "title": "San Antonio de Padua con el Niño",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_034.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.31,
      0.343
    ]
  },
  {
    "keys": [
      "novena:san-benito",
      "saint:benito-de-nursia"
    ],
    "src": "/art/novena-san-benito.webp",
    "title": "San Benito (Retablo de Perusa)",
    "artist": "Fra Angelico",
    "year": "h. 1438",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Angelico_-_Perugia_Altarpiece_%E2%80%93_Saint_Benedict_and_Peter_the_Martyr.jpg",
    "license": "Public domain",
    "focus": "30% 40%",
    "ratio": 0.799,
    "poi": [
      0.75,
      0.201
    ]
  },
  {
    "keys": [
      "novena:san-francisco-de-asis",
      "saint:francisco-de-asis",
      "category:santos"
    ],
    "src": "/art/novena-san-francisco-de-asis.webp",
    "title": "San Francisco de Asís en éxtasis",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635-1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Francisco_de_Asis_en_%C3%A9xtasis_-_Francisco_de_Zurbar%C3%A1n.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.176
    ]
  },
  {
    "keys": [
      "novena:san-gabriel-arcangel",
      "saint:san-gabriel-arcangel"
    ],
    "src": "/art/novena-san-gabriel-arcangel.webp",
    "title": "La Anunciación (arcángel san Gabriel)",
    "artist": "Fra Angelico",
    "year": "h. 1426",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Angelico,_prado.jpg",
    "license": "Public domain",
    "focus": "25% 45%",
    "ratio": 1.05,
    "poi": [
      0.55,
      0.35
    ]
  },
  {
    "keys": [
      "novena:san-jose",
      "saint:san-jose"
    ],
    "src": "/art/novena-san-jose.webp",
    "title": "San José con el Niño",
    "artist": "Guido Reni",
    "year": "h. 1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Guido_Reni_-_Saint_Joseph_and_the_Christ_Child_-_96.1565_-_Museum_of_Fine_Arts.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.83,
    "poi": [
      0.45,
      0.379
    ]
  },
  {
    "keys": [
      "category:familia"
    ],
    "src": "/art/category-familia.webp",
    "title": "La Sagrada Familia del pajarito",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sagrada_Familia_del_pajarito_(Murillo).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.62,
      0.18
    ]
  },
  {
    "keys": [
      "saint:juan-diego"
    ],
    "src": "/art/saint-juan-diego.webp",
    "title": "Fiel retrato del venerable Juan Diego",
    "artist": "Miguel Cabrera",
    "year": "1752",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:MIguel_Cabrera_-_Fiel_retrato_do_vener%C3%A1vel_Juan_Diego.jpg",
    "license": "Public domain",
    "focus": "50% 25%",
    "ratio": 0.799,
    "poi": [
      0.52,
      0.292
    ]
  },
  {
    "keys": [
      "novena:san-juan-diego"
    ],
    "src": "/art/novena-san-juan-diego.webp",
    "title": "Retablo de la Virgen de Guadalupe con san Juan Diego",
    "artist": "Miguel Cabrera",
    "year": "1751",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Miguel_Cabrera_-_Altarpiece_of_the_Virgin_of_Guadalupe_with_Saint_John_the_Baptist,_Fray_Juan_de_Zum%C3%A1rraga_and_Juan_Diego_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.48,
      0.189
    ]
  },
  {
    "keys": [
      "novena:san-judas-tadeo",
      "saint:judas-tadeo"
    ],
    "src": "/art/novena-san-judas-tadeo.webp",
    "title": "San Judas Tadeo",
    "artist": "José de Ribera",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ribera_-_San_Judas_Tadeo,_P001092.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.843,
    "poi": [
      0.38,
      0.32
    ]
  },
  {
    "keys": [
      "novena:san-miguel-arcangel",
      "saint:san-miguel-arcangel",
      "category:proteccion"
    ],
    "src": "/art/novena-san-miguel-arcangel.webp",
    "title": "San Miguel Arcángel derrota a Satanás",
    "artist": "Guido Reni",
    "year": "1636",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:GuidoReni_MichaelDefeatsSatan.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.38,
      0.224
    ]
  },
  {
    "keys": [
      "novena:san-rafael-arcangel",
      "saint:san-rafael-arcangel"
    ],
    "src": "/art/novena-san-rafael-arcangel.webp",
    "title": "Tobías y el ángel (san Rafael)",
    "artist": "Taller de Verrocchio",
    "year": "h. 1470-1475",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Andrea_del_Verocchio_-_Tobias_and_the_Angel.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.164
    ]
  },
  {
    "keys": [
      "novena:santa-rosa-de-lima",
      "saint:rosa-de-lima"
    ],
    "src": "/art/novena-santa-rosa-de-lima.webp",
    "title": "Santa Rosa de Lima",
    "artist": "Claudio Coello",
    "year": "1683",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sta_Rosa_de_Lima_por_Claudio_Coello.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.56,
      0.192
    ]
  },
  {
    "keys": [
      "novena:santa-teresita",
      "saint:teresa-del-nino-jesus"
    ],
    "src": "/art/novena-santa-teresita.webp",
    "title": "Santa Teresa de Lisieux",
    "artist": "Fotografía anónima",
    "year": "1895",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Teresa-de-Lisieux.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.439
    ]
  },
  {
    "keys": [
      "novena:virgen-del-carmen",
      "saint:nuestra-senora-del-carmen"
    ],
    "src": "/art/novena-virgen-del-carmen.webp",
    "title": "La Virgen del Carmen con santa Teresa y san Juan de la Cruz",
    "artist": "Juan Rodríguez Juárez",
    "year": "h. 1700",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_Rodr%C3%ADguez_Ju%C3%A1rez_-_The_Virgin_of_the_Carmen_with_Saint_Theresa_and_Saint_John_of_the_Cross_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.852,
    "poi": [
      0.47,
      0.34
    ]
  },
  {
    "keys": [
      "novena:virgen-del-pilar"
    ],
    "src": "/art/novena-virgen-del-pilar.webp",
    "title": "La venida de la Virgen del Pilar a Zaragoza (boceto)",
    "artist": "Francisco de Goya",
    "year": "s. XVIII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Venida_de_la_Virgen_del_Pilar_a_Zaragoza_(boceto)_por_Francisco_de_Goya.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.178
    ]
  },
  {
    "keys": [
      "novena:por-los-difuntos",
      "category:difuntos",
      "saint:fieles-difuntos"
    ],
    "src": "/art/novena-por-los-difuntos.webp",
    "title": "In ictu oculi",
    "artist": "Juan de Valdés Leal",
    "year": "1672",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_de_Vald%C3%A9s_Leal_-_In_Ictu_Oculi_-_WGA24214.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.984,
    "poi": [
      0.63,
      0.14
    ]
  },
  {
    "keys": [
      "novena:lourdes",
      "saint:nuestra-senora-de-lourdes"
    ],
    "src": "/art/novena-lourdes.webp",
    "title": "Nuestra Señora de Lourdes",
    "artist": "Virgilio Tojetti",
    "year": "1877",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Virgilio_Tojetti_1877_Our_Lady_of_Lourdes.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.859,
    "poi": [
      0.65,
      0.21
    ]
  },
  {
    "keys": [
      "novena:guadalupe",
      "saint:nuestra-senora-de-guadalupe"
    ],
    "src": "/art/novena-guadalupe.webp",
    "title": "Nuestra Señora de Guadalupe (imagen de la tilma)",
    "artist": "Anónimo",
    "year": "s. XVI",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Virgen_de_Guadalupe_mirando_de_frente.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 1,
    "poi": [
      0.51,
      0.56
    ]
  },
  {
    "keys": [
      "novena:perpetuo-socorro"
    ],
    "src": "/art/novena-perpetuo-socorro.webp",
    "title": "Nuestra Señora del Perpetuo Socorro",
    "artist": "Icono de tradición bizantino-cretense",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Nuestra_Se%C3%B1ora_del_Perpetuo_Socorro.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.86,
    "poi": [
      0.52,
      0.39
    ]
  },
  {
    "keys": [
      "category:latin"
    ],
    "src": "/art/category-latin.webp",
    "title": "San Jerónimo escribiendo",
    "artist": "Caravaggio",
    "year": "1605-1606",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Jerome_Writing-Caravaggio_(1605-6).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333
  },
  {
    "keys": [
      "moment:morning",
      "prayer:oracion-de-la-manana"
    ],
    "src": "/art/moment-morning.webp",
    "title": "Amanecer",
    "artist": "Claudio de Lorena",
    "year": "1646-1647",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Amanecer,_1646%E2%80%9347,_Claude_Lorrain.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.304,
    "poi": [
      0.52,
      0.77
    ]
  },
  {
    "keys": [
      "moment:midday"
    ],
    "src": "/art/moment-midday.webp",
    "title": "Campo de trigo con cipreses",
    "artist": "Vincent van Gogh",
    "year": "1889",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Wheat_Field_with_Cypresses_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.273
  },
  {
    "keys": [
      "moment:afternoon",
      "prayer:angelus"
    ],
    "src": "/art/moment-afternoon.webp",
    "title": "El Ángelus",
    "artist": "Jean-François Millet",
    "year": "1857-1859",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jean-Fran%C3%A7ois_Millet_-_The_Angelus_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.202,
    "poi": [
      0.34,
      0.26
    ]
  },
  {
    "keys": [
      "moment:night"
    ],
    "src": "/art/moment-night.webp",
    "title": "La noche estrellada",
    "artist": "Vincent van Gogh",
    "year": "1889",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.294
  },
  {
    "keys": [
      "category:fundamentales"
    ],
    "src": "/art/category-fundamentales.webp",
    "title": "Agnus Dei (el Cordero de Dios)",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635-1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Agnus_Dei_Zurbar%C3%A1n.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333
  },
  {
    "keys": [
      "category:manana"
    ],
    "src": "/art/category-manana.webp",
    "title": "La Aurora",
    "artist": "Guido Reni",
    "year": "1614",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Guido_Reni_-_Aurora_-_WGA19273.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.332,
    "poi": [
      0.462,
      0.32
    ]
  },
  {
    "keys": [
      "category:tarde"
    ],
    "src": "/art/category-tarde.webp",
    "title": "El sembrador al atardecer",
    "artist": "Vincent van Gogh",
    "year": "1888",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Le_Semeur_dans_un_champ_de_bl%C3%A9_au_soleil_couchant_(1888).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.291
  },
  {
    "keys": [
      "category:noche"
    ],
    "src": "/art/category-noche.webp",
    "title": "Salida de la luna sobre el mar",
    "artist": "Caspar David Friedrich",
    "year": "1822",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Mondaufgang_am_Meer_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.307,
    "poi": [
      0.43,
      0.44
    ]
  },
  {
    "keys": [
      "category:comida"
    ],
    "src": "/art/category-comida.webp",
    "title": "San Hugo en el refectorio de los cartujos",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1655",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Hugo_en_el_refectorio_de_los_cartujos.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.142,
    "poi": [
      0.55,
      0.33
    ]
  },
  {
    "keys": [
      "category:virgen-maria",
      "saint:presentacion-de-la-virgen",
      "prayer:letania-lauretana",
      "saint:santa-maria-madre-de-dios"
    ],
    "src": "/art/category-virgen-maria.webp",
    "title": "La Madonna Sixtina",
    "artist": "Rafael Sanzio",
    "year": "1512",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Raphael_-_The_Sistine_Madonna_-_Google_Arts_%26_Culture.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.163
    ]
  },
  {
    "keys": [
      "category:angeles"
    ],
    "src": "/art/category-angeles.webp",
    "title": "Ángeles músicos",
    "artist": "Hans Memling",
    "year": "h. 1480",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hans_Memling_-_Christ_with_Singing_and_Music-Making_Angels_-_KMSKA_778-780.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.5,
      0.26
    ]
  },
  {
    "keys": [
      "category:novenas"
    ],
    "src": "/art/category-novenas.webp",
    "title": "La Virgen niña en oración",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1660",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Zurbar%C3%A1n,_Francisco_de_-_The_Childhood_of_the_Virgin.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.31,
      0.21
    ]
  },
  {
    "keys": [
      "category:accion-de-gracias"
    ],
    "src": "/art/category-accion-de-gracias.webp",
    "title": "La Coronación de la Virgen",
    "artist": "Fra Angelico",
    "year": "h. 1430-1435",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Coronation_of_the_Virgin_-_Fra_Angelico_-_Louvre.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.194,
    "poi": [
      0.47,
      0.4
    ]
  },
  {
    "keys": [
      "category:momentos-dificiles",
      "prayer:oracion-en-tiempos-de-dificultad"
    ],
    "src": "/art/category-momentos-dificiles.webp",
    "title": "Cristo en la tormenta del mar de Galilea",
    "artist": "Rembrandt",
    "year": "1633",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Christ_in_the_Storm_on_the_Lake_of_Galilee.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.804,
    "poi": [
      0.52,
      0.61
    ]
  },
  {
    "keys": [
      "category:rosarios-coronillas"
    ],
    "src": "/art/category-rosarios-coronillas.webp",
    "title": "La fiesta del Rosario",
    "artist": "Alberto Durero",
    "year": "1506",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Feast_of_Rose_Garlands_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.183,
    "poi": [
      0.5,
      0.31
    ]
  },
  {
    "keys": [
      "category:devociones"
    ],
    "src": "/art/category-devociones.webp",
    "title": "La Disputa del Santísimo Sacramento",
    "artist": "Rafael Sanzio",
    "year": "1509-1510",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Disputa_del_Sacramento_(Rafael).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.489,
      0.26
    ]
  },
  {
    "keys": [
      "category:liturgia-horas"
    ],
    "src": "/art/category-liturgia-horas.webp",
    "title": "Las muy ricas horas del duque de Berry",
    "artist": "Hermanos de Limbourg",
    "year": "h. 1412-1416",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Les_Tr%C3%A8s_Riches_Heures_du_duc_de_Berry_Janvier-2.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.815,
    "poi": [
      0.51,
      0.35
    ]
  },
  {
    "keys": [
      "category:sacramentos"
    ],
    "src": "/art/category-sacramentos.webp",
    "title": "La institución de la Eucaristía",
    "artist": "Fra Angelico",
    "year": "h. 1442",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Comunione_degli_apostoli,_cella_35.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.314,
    "poi": [
      0.61,
      0.4
    ]
  },
  {
    "keys": [
      "novena:preciosa-sangre"
    ],
    "src": "/art/novena-preciosa-sangre.webp",
    "title": "La Crucifixión (Retablo de Isenheim)",
    "artist": "Matthias Grünewald",
    "year": "h. 1512-1516",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Matthias_Gr%C3%BCnewald_-_The_Crucifixion_-_WGA10723.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.159,
    "poi": [
      0.2,
      0.45
    ]
  },
  {
    "keys": [
      "novena:divina-misericordia",
      "prayer:coronilla-divina-misericordia"
    ],
    "src": "/art/novena-divina-misericordia.webp",
    "title": "El regreso del hijo pródigo",
    "artist": "Rembrandt",
    "year": "h. 1669",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_-_The_Return_of_the_Prodigal_Son.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.16,
      0.502
    ]
  },
  {
    "keys": [
      "novena:espiritu-santo",
      "prayer:ven-espiritu-santo"
    ],
    "src": "/art/novena-espiritu-santo.webp",
    "title": "Pentecostés",
    "artist": "Tiziano",
    "year": "1546",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Tiziano_Pentecost%C3%A9s.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.618
    ]
  },
  {
    "keys": [
      "novena:fatima",
      "prayer:oracion-fatima",
      "saint:nuestra-senora-de-fatima"
    ],
    "src": "/art/novena-fatima.webp",
    "title": "La Virgen del Rosario",
    "artist": "Sassoferrato",
    "year": "h. 1643",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fotoreproductie_van_schilderij_Madonna_del_Rosario_door_Sassoferrato_in_de_S._Sabina_te_Rome,_RP-F-1993-7-32.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.262
    ]
  },
  {
    "keys": [
      "saint:faustina-kowalska"
    ],
    "src": "/art/saint-faustina-kowalska.webp",
    "title": "Santa Faustina Kowalska",
    "artist": "Fotografía anónima",
    "year": "1931",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Faustyna_Kowalska_portrait_(1931).jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.57,
      0.358
    ]
  },
  {
    "keys": [
      "saint:margarita-maria-alacoque"
    ],
    "src": "/art/saint-margarita-maria-alacoque.webp",
    "title": "Santa Margarita María Alacoque con la imagen del Sagrado Corazón",
    "artist": "Anónimo",
    "year": "siglo XIX",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Marguerite-Marie_Alacoque.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.804,
    "poi": [
      0.47,
      0.26
    ]
  },
  {
    "keys": [
      "saint:martin-de-porres",
      "novena:san-martin-de-porres"
    ],
    "src": "/art/saint-martin-de-porres.webp",
    "title": "San Martín de Porres (retrato del Monasterio de Santa Rosa, Lima)",
    "artist": "Anónimo",
    "year": "siglo XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Martin_de_Porres_huaycan.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.258
    ]
  },
  {
    "keys": [
      "prayer:senal-de-la-cruz"
    ],
    "src": "/art/prayer-senal-de-la-cruz.webp",
    "title": "Cristo crucificado",
    "artist": "Francisco de Zurbarán",
    "year": "1627",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_-_Crucifixion_-_The_Art_Institute_of_Chicago.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.44,
      0.385
    ]
  },
  {
    "keys": [
      "prayer:padre-nuestro"
    ],
    "src": "/art/prayer-padre-nuestro.webp",
    "title": "El Padre Nuestro",
    "artist": "James Tissot",
    "year": "h. 1890",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Brooklyn_Museum_-_The_Lord%27s_Prayer_(Le_Pater_Noster)_-_James_Tissot.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.4,
      0.219
    ]
  },
  {
    "keys": [
      "prayer:ave-maria"
    ],
    "src": "/art/prayer-ave-maria.webp",
    "title": "La Anunciación",
    "artist": "El Greco",
    "year": "1597-1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_The_Annunciation_(Anunciacion)_Prado_1597-1600.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.4,
      0.38
    ]
  },
  {
    "keys": [
      "prayer:gloria"
    ],
    "src": "/art/prayer-gloria.webp",
    "title": "La Santísima Trinidad",
    "artist": "El Greco",
    "year": "1577-1579",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_Trinidad_(El_Greco,_1577-1579).jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.799,
    "poi": [
      0.64,
      0.181
    ]
  },
  {
    "keys": [
      "prayer:credo-apostoles"
    ],
    "src": "/art/prayer-credo-apostoles.webp",
    "title": "Los cuatro apóstoles",
    "artist": "Alberto Durero",
    "year": "1526",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_The_Four_Apostles,_Saints_John,_Peter,_Mark_and_Paul.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.146
    ]
  },
  {
    "keys": [
      "prayer:credo-niceno"
    ],
    "src": "/art/prayer-credo-niceno.webp",
    "title": "El Concilio de Nicea",
    "artist": "Miguel Damaskinos",
    "year": "s. XVI",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:First_Council_of_Nicaea_Michael_Damaskinos.png",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.33,
      0.419
    ]
  },
  {
    "keys": [
      "prayer:acto-de-fe"
    ],
    "src": "/art/prayer-acto-de-fe.webp",
    "title": "La incredulidad de santo Tomás",
    "artist": "Caravaggio",
    "year": "1601-1602",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Incredulity_of_Saint_Thomas.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.333,
    "poi": [
      0.59,
      0.35
    ]
  },
  {
    "keys": [
      "prayer:acto-de-esperanza",
      "practice:examen-virtudes-teologales"
    ],
    "src": "/art/prayer-acto-de-esperanza.webp",
    "title": "La Esperanza",
    "artist": "George Frederic Watts",
    "year": "1886",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Assistants_and_George_Frederic_Watts_-_Hope_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.63,
      0.293
    ]
  },
  {
    "keys": [
      "prayer:acto-de-caridad"
    ],
    "src": "/art/prayer-acto-de-caridad.webp",
    "title": "Santa Isabel de Hungría curando a los tiñosos",
    "artist": "Bartolomé Esteban Murillo",
    "year": "1672",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santa_Isabel_de_Hungr%C3%ADa_curando_ti%C3%B1osos..jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.3,
      0.666
    ]
  },
  {
    "keys": [
      "prayer:acto-de-adoracion"
    ],
    "src": "/art/prayer-acto-de-adoracion.webp",
    "title": "La adoración del Cordero místico",
    "artist": "Jan van Eyck",
    "year": "1432",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ghent_Altarpiece_D_-_Adoration_of_the_Lamb_1.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.831,
    "poi": [
      0.69,
      0.45
    ]
  },
  {
    "keys": [
      "prayer:ofrecimiento-del-dia"
    ],
    "src": "/art/prayer-ofrecimiento-del-dia.webp",
    "title": "El Niño Jesús dormido sobre la cruz",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1670",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Ni%C3%B1o_Jes%C3%BAs_dormido_sobre_la_cruz,_de_Bartolom%C3%A9_Esteban_Murillo_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.753,
      0.65
    ]
  },
  {
    "keys": [
      "prayer:regina-coeli"
    ],
    "src": "/art/prayer-regina-coeli.webp",
    "title": "La Resurrección",
    "artist": "Piero della Francesca",
    "year": "h. 1460",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Piero_della_Francesca_-_Resurrection_-_WGA17609.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.942,
    "poi": [
      0.5,
      0.25
    ]
  },
  {
    "keys": [
      "prayer:angel-de-la-guarda"
    ],
    "src": "/art/prayer-angel-de-la-guarda.webp",
    "title": "El Ángel custodio",
    "artist": "Guercino",
    "year": "1641",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Guercino,_Angelo_custode,_Pinacoteca_civica_(Fano)_25.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.45,
      0.46
    ]
  },
  {
    "keys": [
      "prayer:consagracion-a-maria"
    ],
    "src": "/art/prayer-consagracion-a-maria.webp",
    "title": "La Virgen de los Navegantes",
    "artist": "Alejo Fernández",
    "year": "h. 1531-1536",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fernandez-Virgin_of_the_Navigators_(proper_inversion).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.146
    ]
  },
  {
    "keys": [
      "prayer:pausa-del-mediodia"
    ],
    "src": "/art/prayer-pausa-del-mediodia.webp",
    "title": "La siesta",
    "artist": "Vincent van Gogh",
    "year": "1890",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Noon_%E2%80%93_Rest_from_Work_(after_Millet).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.278
  },
  {
    "keys": [
      "prayer:examen-breve",
      "practice:examen-general"
    ],
    "src": "/art/prayer-examen-breve.webp",
    "title": "El filósofo en meditación",
    "artist": "Rembrandt",
    "year": "1632",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_038.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.167,
    "poi": [
      0.67,
      0.62
    ]
  },
  {
    "keys": [
      "prayer:accion-de-gracias-del-dia"
    ],
    "src": "/art/prayer-accion-de-gracias-del-dia.webp",
    "title": "La Adoración de los Magos",
    "artist": "Pedro Pablo Rubens",
    "year": "1624",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_The_Adoration_of_the_Magi_-_WGA20244.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.88,
      0.589
    ]
  },
  {
    "keys": [
      "prayer:hora-de-la-misericordia"
    ],
    "src": "/art/prayer-hora-de-la-misericordia.webp",
    "title": "Cristo con la cruz a cuestas",
    "artist": "Tiziano",
    "year": "h. 1565",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Titian,_Christ_Carrying_the_Cross._Oil_on_canvas,_67_x_77_cm,_c._1565._Madrid,_Museo_Nacional_del_Prado.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.158,
    "poi": [
      0.68,
      0.46
    ]
  },
  {
    "keys": [
      "prayer:oracion-de-la-noche"
    ],
    "src": "/art/prayer-oracion-de-la-noche.webp",
    "title": "La Magdalena de la llama humeante",
    "artist": "Georges de La Tour",
    "year": "h. 1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Georges_de_La_Tour_007.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.242
    ]
  },
  {
    "keys": [
      "prayer:examen-de-conciencia"
    ],
    "src": "/art/prayer-examen-de-conciencia.webp",
    "title": "La Magdalena penitente",
    "artist": "Georges de La Tour",
    "year": "h. 1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Penitent_Magdalen_MET_DT7252.jpg",
    "license": "CC0",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.31,
      0.165
    ]
  },
  {
    "keys": [
      "prayer:acto-de-contricion",
      "practice:examen-tiempo-sin-confesarse"
    ],
    "src": "/art/prayer-acto-de-contricion.webp",
    "title": "El regreso del hijo pródigo",
    "artist": "Bartolomé Esteban Murillo",
    "year": "1667-1670",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Return_of_the_Prodigal_Son_1667-1670_Murillo.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.108,
    "poi": [
      0.44,
      0.34
    ]
  },
  {
    "keys": [
      "prayer:visita-senor-esta-habitacion"
    ],
    "src": "/art/prayer-visita-senor-esta-habitacion.webp",
    "title": "Luna naciente sobre el mar",
    "artist": "Caspar David Friedrich",
    "year": "1822",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Moonrise_by_the_Sea_-_WGA08266.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.316,
    "poi": [
      0.48,
      0.45
    ]
  },
  {
    "keys": [
      "prayer:en-tus-manos"
    ],
    "src": "/art/prayer-en-tus-manos.webp",
    "title": "Cristo en la cruz",
    "artist": "Francisco de Goya",
    "year": "1780",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cristo_en_la_cruz_(Goya).jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8
  },
  {
    "keys": [
      "prayer:nunc-dimittis"
    ],
    "src": "/art/prayer-nunc-dimittis.webp",
    "title": "Simeón en el Templo",
    "artist": "Rembrandt",
    "year": "1627-1628",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Simeon_and_Anna_in_the_Temple@Kunsthalle_Hamburg.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.84,
    "poi": [
      0.37,
      0.19
    ]
  },
  {
    "keys": [
      "prayer:salve"
    ],
    "src": "/art/prayer-salve.webp",
    "title": "La Virgen de la Servilleta",
    "artist": "Bartolomé Esteban Murillo",
    "year": "1665-1666",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Virgen_de_la_servilleta,_Bartolom%C3%A9_Esteban_Murillo.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.067,
    "poi": [
      0.43,
      0.3
    ]
  },
  {
    "keys": [
      "prayer:jesus-jose-y-maria"
    ],
    "src": "/art/prayer-jesus-jose-y-maria.webp",
    "title": "La Sagrada Familia con ángeles",
    "artist": "Rembrandt",
    "year": "1645",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Holy_family_with_angels.jpeg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 0.8,
    "poi": [
      0.63,
      0.417
    ]
  },
  {
    "keys": [
      "prayer:completas"
    ],
    "src": "/art/prayer-completas.webp",
    "title": "Joaquín entre los pastores",
    "artist": "Giotto",
    "year": "h. 1305",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giotto_02._Joachim_among_the_Shepherds_-_Capella_degli_Scrovegni_Padua.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.216,
    "poi": [
      0.43,
      0.5
    ]
  },
  {
    "keys": [
      "prayer:bendicion-mesa"
    ],
    "src": "/art/prayer-bendicion-mesa.webp",
    "title": "La cena de Emaús",
    "artist": "Caravaggio",
    "year": "1601",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Supper_at_Emmaus-Caravaggio_(1601).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.563,
      0.33
    ]
  },
  {
    "keys": [
      "prayer:accion-de-gracias-comida"
    ],
    "src": "/art/prayer-accion-de-gracias-comida.webp",
    "title": "La multiplicación de los panes y los peces",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1670",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Milagro_de_la_multiplicaci%C3%B3n_de_los_panes_y_los_peces.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.356,
      0.37
    ]
  },
  {
    "keys": [
      "prayer:veni-sancte-spiritus"
    ],
    "src": "/art/prayer-veni-sancte-spiritus.webp",
    "title": "Pentecostés",
    "artist": "Jean II Restout",
    "year": "1732",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Restout_-_La_Pentec%C3%B4te_01.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.333
  },
  {
    "keys": [
      "prayer:siete-dones"
    ],
    "src": "/art/prayer-siete-dones.webp",
    "title": "El Bautismo de Cristo",
    "artist": "Verrocchio y Leonardo da Vinci",
    "year": "h. 1475",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Verrocchio,_Leonardo_da_Vinci_-_Battesimo_di_Cristo.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.851,
    "poi": [
      0.48,
      0.29
    ]
  },
  {
    "keys": [
      "prayer:bajo-tu-amparo"
    ],
    "src": "/art/prayer-bajo-tu-amparo.webp",
    "title": "La Virgen de la Misericordia",
    "artist": "Piero della Francesca",
    "year": "h. 1445-1462",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Piero_della_francesca,_madonna_della_misericordia.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.273
    ]
  },
  {
    "keys": [
      "prayer:acordaos"
    ],
    "src": "/art/prayer-acordaos.webp",
    "title": "La Virgen en la iglesia",
    "artist": "Jan van Eyck",
    "year": "h. 1438-1440",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jan_van_Eyck_-_The_Madonna_in_the_Church_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 25%",
    "ratio": 0.799,
    "poi": [
      0.58,
      0.38
    ]
  },
  {
    "keys": [
      "prayer:magnificat"
    ],
    "src": "/art/prayer-magnificat.webp",
    "title": "La Virgen del Magníficat",
    "artist": "Sandro Botticelli",
    "year": "h. 1481",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Madonna_of_the_Magnificat.png",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.999,
    "poi": [
      0.51,
      0.39
    ]
  },
  {
    "keys": [
      "prayer:jaculatoria-maria"
    ],
    "src": "/art/prayer-jaculatoria-maria.webp",
    "title": "La Virgen en oración",
    "artist": "Sassoferrato",
    "year": "h. 1640-1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vierge_en_oraison_(Il_Sassoferrato).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.331
    ]
  },
  {
    "keys": [
      "prayer:san-miguel-arcangel"
    ],
    "src": "/art/prayer-san-miguel-arcangel.webp",
    "title": "San Miguel y el dragón",
    "artist": "Rafael Sanzio",
    "year": "h. 1503-1505",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Michel_et_le_Dragon_-_Rapha%C3%ABl_-_Mus%C3%A9e_du_Louvre_Peintures_INV_608_;_MR_439.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.869,
    "poi": [
      0.47,
      0.32
    ]
  },
  {
    "keys": [
      "prayer:san-gabriel-arcangel"
    ],
    "src": "/art/prayer-san-gabriel-arcangel.webp",
    "title": "La Anunciación (arcángel san Gabriel)",
    "artist": "Leonardo da Vinci",
    "year": "h. 1472-1476",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Annunciazione_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "25% 50%",
    "ratio": 1.333,
    "poi": [
      0.501,
      0.28
    ]
  },
  {
    "keys": [
      "prayer:san-rafael-arcangel"
    ],
    "src": "/art/prayer-san-rafael-arcangel.webp",
    "title": "Tobías y el arcángel san Rafael",
    "artist": "Tiziano",
    "year": "h. 1542",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Madonna_dell%27Orto_(Venice)_-_Chapel_Vendramin_-_Arcangel_Raphael_and_Tobias_by_Titien.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.62,
      0.375
    ]
  },
  {
    "keys": [
      "prayer:san-jose"
    ],
    "src": "/art/prayer-san-jose.webp",
    "title": "San José carpintero",
    "artist": "Georges de La Tour",
    "year": "h. 1642",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Joseph_charpentier_(La_Tour).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.81,
      0.362
    ]
  },
  {
    "keys": [
      "prayer:san-jose-buena-muerte"
    ],
    "src": "/art/prayer-san-jose-buena-muerte.webp",
    "title": "La muerte de san José",
    "artist": "Simone Barabino",
    "year": "s. XIX",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Simone_Barabino_-_The_Death_of_Saint_Joseph_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.488,
      0.3
    ]
  },
  {
    "keys": [
      "prayer:san-benito"
    ],
    "src": "/art/prayer-san-benito.webp",
    "title": "San Benito recibe a Mauro y Plácido",
    "artist": "Il Sodoma",
    "year": "1505-1508",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sodoma_-_Life_of_St_Benedict,_Scene_12_-_Benedict_Receives_Maurus_and_Placidus_-_WGA21573.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.895,
    "poi": [
      0.25,
      0.55
    ]
  },
  {
    "keys": [
      "prayer:acto-de-reparacion-sagrado-corazon"
    ],
    "src": "/art/prayer-acto-de-reparacion-sagrado-corazon.webp",
    "title": "Ecce Homo",
    "artist": "Antonello da Messina",
    "year": "1473",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Antonello_da_Messina_-_Ecce_Homo.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.363
    ]
  },
  {
    "keys": [
      "prayer:jaculatorias-sagrado-corazon"
    ],
    "src": "/art/prayer-jaculatorias-sagrado-corazon.webp",
    "title": "Cristo bendiciendo",
    "artist": "Giovanni Bellini",
    "year": "h. 1500",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Blessing_Christ_by_Giovanni_Bellini_(Louvre_RF_2039).jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.47,
      0.295
    ]
  },
  {
    "keys": [
      "prayer:via-crucis",
      "practice:via-crucis"
    ],
    "src": "/art/prayer-via-crucis.webp",
    "title": "Cristo con la cruz a cuestas",
    "artist": "El Bosco",
    "year": "h. 1510-1516",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bosch_-_Christ_Carrying_the_Cross,_ca._1510_-_ca._1516,_Inv._1902-H.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.073,
    "poi": [
      0.45,
      0.53
    ]
  },
  {
    "keys": [
      "prayer:santa-faz"
    ],
    "src": "/art/prayer-santa-faz.webp",
    "title": "La Santa Faz",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_-_The_Sudarium_of_St_Veronica_-_WGA26079.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8
  },
  {
    "keys": [
      "prayer:requiem-aeternam"
    ],
    "src": "/art/prayer-requiem-aeternam.webp",
    "title": "Finis gloriae mundi",
    "artist": "Juan de Valdés Leal",
    "year": "1672",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_de_Vald%C3%A9s_Leal_-_Finis_Gloriae_Mundi_-_WGA24215.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.986,
    "poi": [
      0.09,
      0.78
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-un-difunto"
    ],
    "src": "/art/prayer-oracion-por-un-difunto.webp",
    "title": "El Santo Entierro",
    "artist": "Caravaggio",
    "year": "1603-1604",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Entombment_of_Christ-Caravaggio_(c.1602-3).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.289
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-un-familiar-fallecido"
    ],
    "src": "/art/prayer-oracion-por-un-familiar-fallecido.webp",
    "title": "La Piedad",
    "artist": "Giovanni Bellini",
    "year": "h. 1460",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giovanni_Bellini_-_Piet%C3%A0,_1460_circa.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.257,
    "poi": [
      0.64,
      0.22
    ]
  },
  {
    "keys": [
      "prayer:de-profundis"
    ],
    "src": "/art/prayer-de-profundis.webp",
    "title": "Lamentación sobre Cristo muerto",
    "artist": "Andrea Mantegna",
    "year": "h. 1480",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Andrea_Mantegna_-_Lamentation_of_Christ_-_Pinacoteca_di_Brera_(Milan).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.192,
    "poi": [
      0.09,
      0.15
    ]
  },
  {
    "keys": [
      "prayer:oracion-proximos-a-morir"
    ],
    "src": "/art/prayer-oracion-proximos-a-morir.webp",
    "title": "La extremaunción",
    "artist": "Nicolas Poussin",
    "year": "1636-1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:L%27Extr%C3%AAme_onction_I,_vers_1640,_Grantham,_Belvoir_Castle.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.274,
    "poi": [
      0.52,
      0.5
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-el-hogar"
    ],
    "src": "/art/prayer-oracion-por-el-hogar.webp",
    "title": "La casa de Nazaret",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_054.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.449,
      0.37
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-familia"
    ],
    "src": "/art/prayer-oracion-por-la-familia.webp",
    "title": "La Sagrada Familia Canigiani",
    "artist": "Rafael Sanzio",
    "year": "h. 1507",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Raffaello_Santi_-_Sacra_Famiglia_Canigiani_(Alte_Pinakothek).jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.58,
      0.441
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-esposos"
    ],
    "src": "/art/prayer-oracion-por-los-esposos.webp",
    "title": "Los desposorios de la Virgen",
    "artist": "Rafael Sanzio",
    "year": "1504",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%D0%A0%D0%B0%D1%84%D0%B0%D1%8D%D0%BB%D1%8C._%D0%9E%D0%B1%D1%80%D1%83%D1%87%D0%B5%D0%BD%D0%B8%D0%B5_%D0%B4%D0%B5%D0%B2%D1%8B_%D0%9C%D0%B0%D1%80%D0%B8%D0%B8.png",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.484
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-hijos"
    ],
    "src": "/art/prayer-oracion-por-los-hijos.webp",
    "title": "Cristo bendice a los niños",
    "artist": "Lucas Cranach el Viejo",
    "year": "h. 1540",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Christ_Blessing_the_Children_MET_DP280362.jpg",
    "license": "CC0",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.396,
      0.23
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-el-trabajo"
    ],
    "src": "/art/prayer-oracion-por-el-trabajo.webp",
    "title": "Cristo en casa de sus padres",
    "artist": "John Everett Millais",
    "year": "1849-1850",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:John_Everett_Millais_-_Christ_in_the_House_of_his_Parents_(1849-50)_(Tate_Britain).jpg",
    "license": "CC0",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.38,
      0.27
    ]
  },
  {
    "keys": [
      "prayer:oracion-antes-de-viajar"
    ],
    "src": "/art/prayer-oracion-antes-de-viajar.webp",
    "title": "La huida a Egipto",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bartolom%C3%A9_Esteban_Murillo_-_The_Flight_into_Egypt_-_48.96_-_Detroit_Institute_of_Arts.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.806,
    "poi": [
      0.6,
      0.18
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-paz"
    ],
    "src": "/art/prayer-oracion-por-la-paz.webp",
    "title": "El reino apacible",
    "artist": "Edward Hicks",
    "year": "h. 1834",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Edward_Hicks_-_Peaceable_Kingdom.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.196,
    "poi": [
      0.53,
      0.49
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-el-papa-y-la-iglesia"
    ],
    "src": "/art/prayer-oracion-por-el-papa-y-la-iglesia.webp",
    "title": "La entrega de las llaves a san Pedro",
    "artist": "Perugino",
    "year": "1481-1482",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Entrega_de_las_llaves_a_San_Pedro_(Perugino).jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.562,
      0.7
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-las-vocaciones",
      "practice:examen-jovenes"
    ],
    "src": "/art/prayer-oracion-por-las-vocaciones.webp",
    "title": "La vocación de san Mateo",
    "artist": "Caravaggio",
    "year": "1599-1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caravaggio_(1571-1610)_-_De_roeping_van_Matte%C3%BCs_(1599-1600)_-_Rome_San_Luigi_dei_Francesi_10-01-2011_12-07-56.png",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 0.99,
    "poi": [
      0.41,
      0.49
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-paz-san-francisco"
    ],
    "src": "/art/prayer-oracion-por-la-paz-san-francisco.webp",
    "title": "San Francisco predica a las aves",
    "artist": "Giotto",
    "year": "h. 1295-1300",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giotto_-_Legend_of_St_Francis_-_-15-_-_Sermon_to_the_Birds.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.799,
    "poi": [
      0.27,
      0.57
    ]
  },
  {
    "keys": [
      "prayer:te-deum"
    ],
    "src": "/art/prayer-te-deum.webp",
    "title": "El Juicio Final",
    "artist": "Giotto",
    "year": "1306",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Last-judgment-scrovegni-chapel-giotto-1306.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.073,
    "poi": [
      0.79,
      0.77
    ]
  },
  {
    "keys": [
      "prayer:oracion-final-rosario"
    ],
    "src": "/art/prayer-oracion-final-rosario.webp",
    "title": "La Virgen del Rosario",
    "artist": "Caravaggio",
    "year": "h. 1607",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Michelangelo_Merisi,_called_Caravaggio_-_Madonna_of_the_Rosary_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.349
    ]
  },
  {
    "keys": [
      "prayer:intenciones-papa"
    ],
    "src": "/art/prayer-intenciones-papa.webp",
    "title": "La Misa de Bolsena",
    "artist": "Rafael Sanzio",
    "year": "1512",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Raphael_-_The_Mass_at_Bolsena.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.331,
    "poi": [
      0.37,
      0.29
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-enfermos"
    ],
    "src": "/art/prayer-oracion-por-los-enfermos.webp",
    "title": "Cristo curando a un ciego",
    "artist": "El Greco",
    "year": "h. 1570",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Christ_Healing_the_Blind_MET_DT407.jpg",
    "license": "CC0",
    "focus": "50% 50%",
    "ratio": 1.222,
    "poi": [
      0.63,
      0.72
    ]
  },
  {
    "keys": [
      "prayer:oracion-del-enfermo"
    ],
    "src": "/art/prayer-oracion-del-enfermo.webp",
    "title": "La resurrección de Lázaro",
    "artist": "Rembrandt",
    "year": "h. 1630",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_The_Raising_of_Lazarus_-_WGA19118.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.838,
    "poi": [
      0.39,
      0.25
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-la-angustia"
    ],
    "src": "/art/prayer-oracion-en-la-angustia.webp",
    "title": "La Agonía en el huerto",
    "artist": "Andrea Mantegna",
    "year": "h. 1458-1460",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Mantegna,_Andrea_-_Agony_in_the_Garden_-_National_Gallery,_London.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.29,
    "poi": [
      0.33,
      0.25
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-el-duelo"
    ],
    "src": "/art/prayer-oracion-en-el-duelo.webp",
    "title": "El Descendimiento",
    "artist": "Rogier van der Weyden",
    "year": "h. 1435",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Weyden-descendimiento-prado-Ca-1435.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.259,
    "poi": [
      0.82,
      0.43
    ]
  },
  {
    "keys": [
      "prayer:examen-para-confesion"
    ],
    "src": "/art/prayer-examen-para-confesion.webp",
    "title": "Las lágrimas de san Pedro",
    "artist": "El Greco",
    "year": "h. 1587-1596",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_Saint_Peter_in_Tears_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.801,
    "poi": [
      0.47,
      0.32
    ]
  },
  {
    "keys": [
      "prayer:oracion-antes-de-confesarse"
    ],
    "src": "/art/prayer-oracion-antes-de-confesarse.webp",
    "title": "La Magdalena penitente",
    "artist": "Tiziano",
    "year": "h. 1565",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Titian_-_Penitent_Magdalene_(Galleria_Palatina).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.194
    ]
  },
  {
    "keys": [
      "prayer:oracion-despues-de-la-confesion"
    ],
    "src": "/art/prayer-oracion-despues-de-la-confesion.webp",
    "title": "El regreso del hijo pródigo (Dublín)",
    "artist": "Bartolomé Esteban Murillo",
    "year": "1667-1670",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Murillo_-_The_Return_of_the_Prodigal_Son,_NGI.4545.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.293,
    "poi": [
      0.38,
      0.34
    ]
  },
  {
    "keys": [
      "prayer:comunion-espiritual"
    ],
    "src": "/art/prayer-comunion-espiritual.webp",
    "title": "El Salvador eucarístico",
    "artist": "Juan de Juanes",
    "year": "h. 1570",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_de_Juanes_002.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.387
    ]
  },
  {
    "keys": [
      "prayer:oracion-antes-de-la-misa"
    ],
    "src": "/art/prayer-oracion-antes-de-la-misa.webp",
    "title": "La Última Cena",
    "artist": "Tintoretto",
    "year": "1592-1594",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Tintoretto,_Jacopo_-_Ultima_cena_-_San_Giorgio_Maggiore.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.333,
    "poi": [
      0.44,
      0.43
    ]
  },
  {
    "keys": [
      "prayer:accion-de-gracias-comunion"
    ],
    "src": "/art/prayer-accion-de-gracias-comunion.webp",
    "title": "La comunión de los apóstoles",
    "artist": "Fra Angelico",
    "year": "h. 1442",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Comunione_degli_apostoli,_cella_35.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.314,
    "poi": [
      0.61,
      0.4
    ]
  },
  {
    "keys": [
      "prayer:anima-christi"
    ],
    "src": "/art/prayer-anima-christi.webp",
    "title": "San Agustín",
    "artist": "Philippe de Champaigne",
    "year": "h. 1645-1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Augustine_by_Philippe_de_Champaigne.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.56,
      0.217
    ]
  },
  {
    "keys": [
      "book:bible.BLL"
    ],
    "src": "/art/book-bible.BLL.webp",
    "title": "Moisés con las Tablas de la Ley",
    "artist": "Rembrandt",
    "year": "1659",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_Moses_with_the_Ten_Commandments_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.801,
    "poi": [
      0.5,
      0.46
    ]
  },
  {
    "keys": [
      "book:bible.DRA"
    ],
    "src": "/art/book-bible.DRA.webp",
    "title": "San Mateo y el ángel",
    "artist": "Rembrandt",
    "year": "1661",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_049.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.806,
    "poi": [
      0.35,
      0.296
    ]
  },
  {
    "keys": [
      "book:bible.SBLM"
    ],
    "src": "/art/book-bible.SBLM.webp",
    "title": "San Juan Evangelista en Patmos",
    "artist": "Tiziano",
    "year": "h. 1553-1555",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_John_the_Evangelist_on_Patmos.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.101,
    "poi": [
      0.24,
      0.1
    ]
  },
  {
    "keys": [
      "book:bible.SCIO"
    ],
    "src": "/art/book-bible.SCIO.webp",
    "title": "Los cuatro evangelistas",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1614",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_The_four_Evangelists_(1614).jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.216,
    "poi": [
      0.51,
      0.33
    ]
  },
  {
    "keys": [
      "book:bible.VULG"
    ],
    "src": "/art/book-bible.VULG.webp",
    "title": "San Jerónimo como erudito",
    "artist": "El Greco",
    "year": "h. 1610",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Jerome_as_Scholar_MET_DT3103.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.825,
    "poi": [
      0.52,
      0.22
    ]
  },
  {
    "keys": [
      "book:bible"
    ],
    "src": "/art/book-bible.webp",
    "title": "La creación de Adán",
    "artist": "Miguel Ángel",
    "year": "1511-1512",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sistine_Chapel_ceiling,_Creation_of_Adam.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 1.333,
    "poi": [
      0.613,
      0.71
    ]
  },
  {
    "keys": [
      "book:doc"
    ],
    "src": "/art/book-doc.webp",
    "title": "El ratón de biblioteca",
    "artist": "Carl Spitzweg",
    "year": "h. 1850",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Carl_Spitzweg_Der_B%C3%BCcherwurm_537.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8
  },
  {
    "keys": [
      "book:doc.azul"
    ],
    "src": "/art/book-doc.azul.webp",
    "title": "Rubén Darío",
    "artist": "Fotografía de 1892",
    "year": "1892",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ruben_Dario_retrato_BNC_1892.jpg",
    "license": "CC0",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.314
    ]
  },
  {
    "keys": [
      "book:doc.comentarios-reales"
    ],
    "src": "/art/book-doc.comentarios-reales.webp",
    "title": "Inca Garcilaso de la Vega",
    "artist": "Retrato anónimo",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Inca_Garcilaso_1879.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.43,
      0.466
    ]
  },
  {
    "keys": [
      "book:doc.confesiones-agustin"
    ],
    "src": "/art/book-doc.confesiones-agustin.webp",
    "title": "San Agustín en su estudio",
    "artist": "Sandro Botticelli",
    "year": "h. 1494",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sandro_Botticelli_-_Saint_Augustin.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799
  },
  {
    "keys": [
      "book:doc.devocionario-catolico"
    ],
    "src": "/art/book-doc.devocionario-catolico.webp",
    "title": "La Virgen en oración",
    "artist": "Sassoferrato",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sassoferrato_-_The_Virgin_In_Prayer_-_Walters_371861.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.357
    ]
  },
  {
    "keys": [
      "book:doc.historia-de-un-alma"
    ],
    "src": "/art/book-doc.historia-de-un-alma.webp",
    "title": "Santa Teresita y Céline Martin",
    "artist": "Fotografía de Céline Martin",
    "year": "1895",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Celine_and_therese_martin_1895.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.871,
    "poi": [
      0.51,
      0.19
    ]
  },
  {
    "keys": [
      "book:doc.imitacion-de-cristo"
    ],
    "src": "/art/book-doc.imitacion-de-cristo.webp",
    "title": "Tomás de Kempis",
    "artist": "Grabado holandés",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Portret_van_Thomas_%C3%A0_Kempis,_RP-P-1906-2490.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.831,
    "poi": [
      0.45,
      0.35
    ]
  },
  {
    "keys": [
      "book:doc.libro-de-la-vida-teresa",
      "prayer:nada-te-turbe"
    ],
    "src": "/art/book-doc.libro-de-la-vida-teresa.webp",
    "title": "Santa Teresa de Jesús",
    "artist": "Alfred Dehodencq, según fray Juan de la Miseria",
    "year": "h. 1850-1860",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santa_Teresa_de_Jes%C3%BAs_(Ayuntamiento_de_Sevilla).jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.95,
    "poi": [
      0.49,
      0.32
    ]
  },
  {
    "keys": [
      "book:doc.poesias-san-juan-de-la-cruz"
    ],
    "src": "/art/book-doc.poesias-san-juan-de-la-cruz.webp",
    "title": "San Juan de la Cruz",
    "artist": "Retrato anónimo",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Retrato_del_padre_fray_Juan_de_la_Cruz_OFM.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799
  },
  {
    "keys": [
      "book:doc.poesias-santa-teresa",
      "book:doc.exclamaciones-teresa"
    ],
    "src": "/art/book-doc.poesias-santa-teresa.webp",
    "title": "La visión de la paloma de santa Teresa",
    "artist": "Pedro Pablo Rubens",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Teresa_of_Avila%27s_Vision_of_the_Dove_MET_DP878530.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.799
  },
  {
    "keys": [
      "book:doc.poesias-sor-juana"
    ],
    "src": "/art/book-doc.poesias-sor-juana.webp",
    "title": "Sor Juana Inés de la Cruz",
    "artist": "Miguel Cabrera",
    "year": "h. 1750",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sor_Juana_by_Miguel_Cabrera.png",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.56,
      0.369
    ]
  },
  {
    "keys": [
      "book:doc.martin-fierro"
    ],
    "src": "/art/book-doc.martin-fierro.webp",
    "title": "Dos gauchos en el palenque",
    "artist": "Juan Manuel Blanes",
    "year": "1880",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_Manuel_Blanes_-_Dos_gauchos_en_el_palenque.png",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.803,
    "poi": [
      0.57,
      0.41
    ]
  },
  {
    "keys": [
      "book:doc.tradiciones-peruanas-primera-serie"
    ],
    "src": "/art/book-doc.tradiciones-peruanas-primera-serie.webp",
    "title": "Plaza Mayor de Lima",
    "artist": "Johann Moritz Rugendas",
    "year": "1843",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Juan_Mauricio_Rugendas_-_Study_for_Lima%E2%80%99s_Main_Square_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.182,
    "poi": [
      0.54,
      0.55
    ]
  },
  {
    "keys": [
      "book:doc.versos-sencillos"
    ],
    "src": "/art/book-doc.versos-sencillos.webp",
    "title": "José Martí",
    "artist": "Fotografía de h. 1891",
    "year": "1891",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jos%C3%A9_Mart%C3%AD_(1853-1895).jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.799
  },
  {
    "keys": [
      "book:doc.romancero-viejo"
    ],
    "src": "/art/book-doc.romancero-viejo.webp",
    "title": "Cantigas de Santa María",
    "artist": "Taller de Alfonso X el Sabio",
    "year": "s. XIII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cantigas_1.jpg",
    "license": "Public domain",
    "focus": "50% 50%",
    "ratio": 1.313,
    "poi": [
      0.49,
      0.38
    ]
  },
  {
    "keys": [
      "novena:ansiedad-angustia-tristeza"
    ],
    "src": "/art/novena-ansiedad-angustia-tristeza.webp",
    "title": "Cristo dormido durante la tempestad",
    "artist": "Eugène Delacroix",
    "year": "1853",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_Delacroix_-_Christ_Endormi_pendant_la_Temp%C3%AAte.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.204,
    "poi": [
      0.55,
      0.42
    ]
  },
  {
    "keys": [
      "novena:castidad-santa-maria-goretti"
    ],
    "src": "/art/novena-castidad-santa-maria-goretti.webp",
    "title": "Santa Inés",
    "artist": "José de Ribera",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jos%C3%A9_de_Ribera_027.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.36,
      0.193
    ]
  },
  {
    "keys": [
      "novena:decisiones-importantes"
    ],
    "src": "/art/novena-decisiones-importantes.webp",
    "title": "La conversión de san Pablo",
    "artist": "Caravaggio",
    "year": "1600-1601",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Conversion_of_Saint_Paul-Caravaggio_(c._1600-1).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.801,
    "poi": [
      0.67,
      0.14
    ]
  },
  {
    "keys": [
      "novena:desanimo-esperanza"
    ],
    "src": "/art/novena-desanimo-esperanza.webp",
    "title": "El profeta Elías en el desierto",
    "artist": "Dieric Bouts",
    "year": "1464-1468",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Dieric_Bouts_-_Prophet_Elijah_in_the_Desert_-_WGA03015.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.35,
      0.393
    ]
  },
  {
    "keys": [
      "novena:dominio-propio-templanza",
      "prayer:examen-virtudes-cardinales"
    ],
    "src": "/art/novena-dominio-propio-templanza.webp",
    "title": "La Templanza (y la Ira)",
    "artist": "Giotto",
    "year": "h. 1306",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giotto._Allegorie%C3%ABn_van_de_deugden_en_ondeugden_Temperantia_en_ira_(woede),_GD015961.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.161,
    "poi": [
      0.3,
      0.31
    ]
  },
  {
    "keys": [
      "novena:duelo-esperanza"
    ],
    "src": "/art/novena-duelo-esperanza.webp",
    "title": "El Llanto sobre Cristo muerto",
    "artist": "Giotto",
    "year": "h. 1305",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Compianto_sul_Cristo_morto.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.064,
    "poi": [
      0.49,
      0.54
    ]
  },
  {
    "keys": [
      "novena:encontrar-trabajo-san-jose"
    ],
    "src": "/art/novena-encontrar-trabajo-san-jose.webp",
    "title": "San José",
    "artist": "José de Ribera",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Brooklyn_Museum_-_Saint_Joseph_with_the_Flowering_Rod_-_Jusepe_de_Ribera_-_overall.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.216
    ]
  },
  {
    "keys": [
      "novena:enfermedad-cristo-medico"
    ],
    "src": "/art/novena-enfermedad-cristo-medico.webp",
    "title": "La curación del paralítico de la piscina",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1670",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Curacion_del_paralitico_Murillo_1670.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.099,
    "poi": [
      0.27,
      0.24
    ]
  },
  {
    "keys": [
      "novena:enfermedad-grave",
      "prayer:oracion-por-un-enfermo-querido"
    ],
    "src": "/art/novena-enfermedad-grave.webp",
    "title": "Cristo sanando a los enfermos (el grabado de los cien florines)",
    "artist": "Rembrandt",
    "year": "h. 1648",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_The_Hundred_Guilder_Print.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.561,
      0.56
    ]
  },
  {
    "keys": [
      "novena:estabilidad-economica"
    ],
    "src": "/art/novena-estabilidad-economica.webp",
    "title": "La parábola del rico insensato",
    "artist": "Rembrandt",
    "year": "1627",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_The_Parable_of_the_Rich_Fool.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.53,
      0.32
    ]
  },
  {
    "keys": [
      "novena:estabilidad-laboral"
    ],
    "src": "/art/novena-estabilidad-laboral.webp",
    "title": "La parábola de los talentos",
    "artist": "Willem de Poorter",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Willem_de_Poorter%27s_The_Parable_of_The_Talents_or_Minas.png",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.22,
    "poi": [
      0.63,
      0.46
    ]
  },
  {
    "keys": [
      "novena:estudios-santo-tomas-de-aquino"
    ],
    "src": "/art/novena-estudios-santo-tomas-de-aquino.webp",
    "title": "Apoteosis de santo Tomás de Aquino",
    "artist": "Francisco de Zurbarán",
    "year": "1631",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_001.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.51,
      0.142
    ]
  },
  {
    "keys": [
      "novena:fe-perseverancia-san-agustin"
    ],
    "src": "/art/novena-fe-perseverancia-san-agustin.webp",
    "title": "La visión de san Agustín",
    "artist": "Vittore Carpaccio",
    "year": "h. 1502",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vittore_Carpaccio_026.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.749,
      0.38
    ]
  },
  {
    "keys": [
      "novena:fortalecer-voluntad"
    ],
    "src": "/art/novena-fortalecer-voluntad.webp",
    "title": "La lucha de Jacob con el ángel",
    "artist": "Paul Gauguin",
    "year": "1888",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_vision_apr%C3%A8s_le_sermon_(Paul_Gauguin).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.253,
    "poi": [
      0.06,
      0.36
    ]
  },
  {
    "keys": [
      "novena:fortaleza-momentos-dificiles"
    ],
    "src": "/art/novena-fortaleza-momentos-dificiles.webp",
    "title": "La Fortaleza",
    "artist": "Sandro Botticelli",
    "year": "1470",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sandro_Botticelli_-_Fortitudo_-_Uffizi.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.56,
      0.262
    ]
  },
  {
    "keys": [
      "novena:heridas-afectivas"
    ],
    "src": "/art/novena-heridas-afectivas.webp",
    "title": "El buen samaritano",
    "artist": "Eugène Delacroix",
    "year": "1849",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Good_Samaritan_(Delacroix_1849).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.807,
    "poi": [
      0.65,
      0.18
    ]
  },
  {
    "keys": [
      "novena:hijos-alejados-santa-monica"
    ],
    "src": "/art/novena-hijos-alejados-santa-monica.webp",
    "title": "San Agustín y santa Mónica",
    "artist": "Ary Scheffer",
    "year": "1846",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Augustine_and_Saint_Monica.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.4,
      0.351
    ]
  },
  {
    "keys": [
      "novena:humildad-corazon-manso"
    ],
    "src": "/art/novena-humildad-corazon-manso.webp",
    "title": "Agnus Dei (el Cordero manso)",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635-1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Agnus_Dei_(The_Lamb_of_God)_by_Zurbar%C3%A1n,_San_Diego_Museum_of_Art.JPG",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333
  },
  {
    "keys": [
      "novena:matrimonio-santa-rita"
    ],
    "src": "/art/novena-matrimonio-santa-rita.webp",
    "title": "Santa Rita de Casia",
    "artist": "Antonio de Torres",
    "year": "h. 1720",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%27Saint_Rita_of_Cascia%27_by_Antonio_de_Torres,_c._1720.JPG",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.71,
      0.434
    ]
  },
  {
    "keys": [
      "novena:noviazgo-san-rafael"
    ],
    "src": "/art/novena-noviazgo-san-rafael.webp",
    "title": "El arcángel Rafael deja a Tobías y su familia",
    "artist": "Rembrandt",
    "year": "1637",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_036.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.32,
      0.547
    ]
  },
  {
    "keys": [
      "novena:orientacion-profesional"
    ],
    "src": "/art/novena-orientacion-profesional.webp",
    "title": "La vocación de los primeros apóstoles",
    "artist": "Domenico Ghirlandaio",
    "year": "1481",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The.Calling.of.the.First.Apostles.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.5,
      0.56
    ]
  },
  {
    "keys": [
      "novena:paciencia-san-francisco-de-sales"
    ],
    "src": "/art/novena-paciencia-san-francisco-de-sales.webp",
    "title": "San Francisco de Sales",
    "artist": "Francisco Bayeu",
    "year": "s. XVIII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Francisco_de_Sales,_de_Francisco_Bayeu_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.34,
      0.552
    ]
  },
  {
    "keys": [
      "novena:padres-y-abuelos"
    ],
    "src": "/art/novena-padres-y-abuelos.webp",
    "title": "El encuentro de Joaquín y Ana en la Puerta Dorada",
    "artist": "Giotto",
    "year": "h. 1305",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giotto_di_Bondone_-_No._6_Scenes_from_the_Life_of_Joachim_-_6._Meeting_at_the_Golden_Gate_-_WGA09176.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.101,
    "poi": [
      0.31,
      0.52
    ]
  },
  {
    "keys": [
      "novena:pareja-matrimonio-cristiano"
    ],
    "src": "/art/novena-pareja-matrimonio-cristiano.webp",
    "title": "El matrimonio Arnolfini",
    "artist": "Jan van Eyck",
    "year": "1434",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Van_Eyck_-_Arnolfini_Portrait.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.241
    ]
  },
  {
    "keys": [
      "novena:preparacion-matrimonio"
    ],
    "src": "/art/novena-preparacion-matrimonio.webp",
    "title": "Los desposorios de la Virgen",
    "artist": "Perugino",
    "year": "1500-1504",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pietro_Perugino_-_Marriage_of_the_Virgin_-_WGA17301.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.588
    ]
  },
  {
    "keys": [
      "novena:proteccion-familia"
    ],
    "src": "/art/novena-proteccion-familia.webp",
    "title": "Descanso en la huida a Egipto",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Murillo_Descanso_en_la_huida_a_Egipto.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.328,
    "poi": [
      0.45,
      0.27
    ]
  },
  {
    "keys": [
      "novena:proyectos-responsabilidades"
    ],
    "src": "/art/novena-proyectos-responsabilidades.webp",
    "title": "San José con el Niño Jesús",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_Promenade_de_l%27Enfant_J%C3%A9sus_par_Francisco_Zurbaran,_env.1635.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.37,
      0.444
    ]
  },
  {
    "keys": [
      "novena:reconciliacion-familiar"
    ],
    "src": "/art/novena-reconciliacion-familiar.webp",
    "title": "El encuentro de Jacob y Esaú",
    "artist": "Pintor flamenco",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:De_ontmoeting_van_Jacob_en_Ezau_Rijksmuseum_SK-A-3510.jpeg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.208,
    "poi": [
      0.81,
      0.83
    ]
  },
  {
    "keys": [
      "novena:tentaciones-san-miguel"
    ],
    "src": "/art/novena-tentaciones-san-miguel.webp",
    "title": "Las tentaciones de san Antonio",
    "artist": "Matthias Grünewald",
    "year": "1512-1516",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Matthias_Gr%C3%BCnewald_-_The_Temptation_of_St_Anthony_-_WGA10765.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.22,
      0.761
    ]
  },
  {
    "keys": [
      "novena:trabajo-san-jose-obrero"
    ],
    "src": "/art/novena-trabajo-san-jose-obrero.webp",
    "title": "La infancia de Cristo en el taller de san José",
    "artist": "Gerrit van Honthorst",
    "year": "1620",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Gerrit_van_Honthorst_-_Childhood_of_Christ_-_WGA11656.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.306,
      0.23
    ]
  },
  {
    "keys": [
      "novena:triduo-sagrado-corazon"
    ],
    "src": "/art/novena-triduo-sagrado-corazon.webp",
    "title": "Santa Margarita María contempla el Sagrado Corazón",
    "artist": "Corrado Giaquinto",
    "year": "h. 1765",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Corrado_Giaquinto_-_St_Margaret_Mary_Alacoque_Contemplating_the_Sacred_Heart_of_Jesus_-_WGA8959.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.322
    ]
  },
  {
    "keys": [
      "novena:triduo-san-jose"
    ],
    "src": "/art/novena-triduo-san-jose.webp",
    "title": "El sueño de san José",
    "artist": "Philippe de Champaigne",
    "year": "1642-1643",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Philippe_de_Champaigne_(1602-1674)_-_The_Dream_of_Saint_Joseph_-_NG6276_-_National_Gallery.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.16,
      0.575
    ]
  },
  {
    "keys": [
      "novena:vocacion-discernimiento"
    ],
    "src": "/art/novena-vocacion-discernimiento.webp",
    "title": "La vocación de san Mateo",
    "artist": "Hendrick ter Brugghen",
    "year": "1621",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hendrick_ter_Brugghen_-_The_Calling_of_St_Matthew_-_WGA22168.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.233,
    "poi": [
      0.81,
      0.15
    ]
  },
  {
    "keys": [
      "category:trabajo"
    ],
    "src": "/art/category-trabajo.webp",
    "title": "Los segadores",
    "artist": "Pieter Bruegel el Viejo",
    "year": "1565",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder-_The_Harvesters_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.747,
      0.78
    ]
  },
  {
    "keys": [
      "category:escuela"
    ],
    "src": "/art/category-escuela.webp",
    "title": "El astrónomo",
    "artist": "Johannes Vermeer",
    "year": "1668",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Johannes_Vermeer_-_The_Astronomer_-_1668.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.88,
    "poi": [
      0.59,
      0.43
    ]
  },
  {
    "keys": [
      "category:deporte"
    ],
    "src": "/art/category-deporte.webp",
    "title": "Los juegos de niños",
    "artist": "Pieter Bruegel el Viejo",
    "year": "1560",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder_-_Children%E2%80%99s_Games_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.644,
      0.86
    ]
  },
  {
    "keys": [
      "category:relaciones"
    ],
    "src": "/art/category-relaciones.webp",
    "title": "La Visitación",
    "artist": "Domenico Ghirlandaio",
    "year": "1491",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_Visitation_avec_Marie-Jacobie_et_Marie-Salom%C3%A9_-_Domenico_Ghirlandaio_-_Mus%C3%A9e_du_Louvre_Peintures_INV_297_;_MR_240.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.972,
    "poi": [
      0.47,
      0.26
    ]
  },
  {
    "keys": [
      "category:vida-personal"
    ],
    "src": "/art/category-vida-personal.webp",
    "title": "San Francisco en meditación",
    "artist": "Francisco de Zurbarán",
    "year": "h. 1635-1639",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_francis_in_meditation_075217.JPG",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.394
    ]
  },
  {
    "keys": [
      "category:circunstancias"
    ],
    "src": "/art/category-circunstancias.webp",
    "title": "El caminante sobre el mar de nubes",
    "artist": "Caspar David Friedrich",
    "year": "1818",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8
  },
  {
    "keys": [
      "category:letanias"
    ],
    "src": "/art/category-letanias.webp",
    "title": "Los jueces justos (Retablo de Gante)",
    "artist": "Jan van Eyck",
    "year": "1432",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ghent_Altarpiece_E_-_Just_Judges_(original_painting).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.6,
      0.38
    ]
  },
  {
    "keys": [
      "book:bible.TA"
    ],
    "src": "/art/book-bible.TA.webp",
    "title": "San Lucas pintando a la Virgen",
    "artist": "El Greco",
    "year": "1560-1567",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_St_Luke_Painting_the_Virgin_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.72,
      0.314
    ]
  },
  {
    "keys": [
      "book:doc.ciudad-de-dios"
    ],
    "src": "/art/book-doc.ciudad-de-dios.webp",
    "title": "La consumación del Imperio",
    "artist": "Thomas Cole",
    "year": "1836",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cole_Thomas_The_Consummation_The_Course_of_the_Empire_1836.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.219,
      0.71
    ]
  },
  {
    "keys": [
      "book:doc.el-criterio-balmes"
    ],
    "src": "/art/book-doc.el-criterio-balmes.webp",
    "title": "La Escuela de Atenas",
    "artist": "Rafael Sanzio",
    "year": "1509-1511",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%22The_School_of_Athens%22_by_Raffaello_Sanzio_da_Urbino.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.289,
    "poi": [
      0.45,
      0.63
    ]
  },
  {
    "keys": [
      "book:doc.perfecta-casada"
    ],
    "src": "/art/book-doc.perfecta-casada.webp",
    "title": "Mujer con una balanza",
    "artist": "Johannes Vermeer",
    "year": "h. 1664",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Johannes_Vermeer_-_Woman_Holding_a_Balance_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.883,
    "poi": [
      0.75,
      0.28
    ]
  },
  {
    "keys": [
      "book:doc.protestantismo-catolicismo-balmes"
    ],
    "src": "/art/book-doc.protestantismo-catolicismo-balmes.webp",
    "title": "El triunfo de la verdad eucarística sobre la herejía",
    "artist": "Pedro Pablo Rubens",
    "year": "1626",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_The_Victory_of_Eucharistic_Truth_over_Heresy_-_WGA20433.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.217,
    "poi": [
      0.77,
      0.57
    ]
  },
  {
    "keys": [
      "practice:via-crucis-biblico"
    ],
    "src": "/art/practice-via-crucis-biblico.webp",
    "title": "Cristo cae camino del Calvario (El Pasmo de Sicilia)",
    "artist": "Rafael Sanzio",
    "year": "1516-1517",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Raffaello_Sanzio_-_Christ_Falls_on_the_Way_to_Calvary_-_WGA18828.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.41,
      0.4
    ]
  },
  {
    "keys": [
      "practice:via-lucis"
    ],
    "src": "/art/practice-via-lucis.webp",
    "title": "La Resurrección",
    "artist": "Carl Heinrich Bloch",
    "year": "1873-1879",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Carl_Heinrich_Bloch_-_The_Resurrection.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.235
    ]
  },
  {
    "keys": [
      "practice:hora-santa"
    ],
    "src": "/art/practice-hora-santa.webp",
    "title": "Cristo en Getsemaní",
    "artist": "Carl Heinrich Bloch",
    "year": "1873",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Gethsemane_Carl_Bloch.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.834,
    "poi": [
      0.52,
      0.482
    ]
  },
  {
    "keys": [
      "practice:guia-confesion"
    ],
    "src": "/art/practice-guia-confesion.webp",
    "title": "La Confesión (Los siete sacramentos)",
    "artist": "Giuseppe Maria Crespi",
    "year": "h. 1712",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Confession,_from_%22The_Seven_Sacraments%22_Met_DP889632.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.799
  },
  {
    "keys": [
      "practice:examen-mandamientos"
    ],
    "src": "/art/practice-examen-mandamientos.webp",
    "title": "Moisés rompe las Tablas de la Ley",
    "artist": "Rembrandt",
    "year": "1659",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_Moses_with_the_Ten_Commandments_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.801,
    "poi": [
      0.5,
      0.46
    ]
  },
  {
    "keys": [
      "practice:examen-bienaventuranzas"
    ],
    "src": "/art/practice-examen-bienaventuranzas.webp",
    "title": "El Sermón de la Montaña",
    "artist": "Fra Angelico",
    "year": "h. 1442",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fra_Angelico_-_Die_Bergpredigt.jpeg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.953,
    "poi": [
      0.56,
      0.22
    ]
  },
  {
    "keys": [
      "practice:examen-adultos"
    ],
    "src": "/art/practice-examen-adultos.webp",
    "title": "La Magdalena penitente",
    "artist": "Caravaggio",
    "year": "1594-1596",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Penitent_Magdalene-Caravaggio_(1594-6).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.818,
    "poi": [
      0.53,
      0.39
    ]
  },
  {
    "keys": [
      "prayer:adoro-te-devote"
    ],
    "src": "/art/prayer-adoro-te-devote.webp",
    "title": "La comunión de los apóstoles",
    "artist": "Justo de Gante",
    "year": "1473-1474",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giusto_di_gand,_comunione_degli_apostoli,_1473-1474.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.071,
    "poi": [
      0.3,
      0.34
    ]
  },
  {
    "keys": [
      "prayer:tantum-ergo"
    ],
    "src": "/art/prayer-tantum-ergo.webp",
    "title": "El milagro de la hostia profanada",
    "artist": "Paolo Uccello",
    "year": "1467-1468",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Paolo_Uccello_-_Miracle_of_the_Desecrated_Host_(Scene_3)_-_WGA23224.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.188,
      0.52
    ]
  },
  {
    "keys": [
      "prayer:bendito-sea-dios"
    ],
    "src": "/art/prayer-bendito-sea-dios.webp",
    "title": "El Juicio Final (la gloria del Paraíso)",
    "artist": "Fra Angelico",
    "year": "h. 1431",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fra_Angelico_-_The_Last_Judgement_(Winged_Altar)_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.208,
    "poi": [
      0.65,
      0.14
    ]
  },
  {
    "keys": [
      "prayer:consagracion-sagrado-corazon-leon-xiii"
    ],
    "src": "/art/prayer-consagracion-sagrado-corazon-leon-xiii.webp",
    "title": "Alegoría de la Eucaristía",
    "artist": "Miguel Cabrera",
    "year": "1750",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Miguel_Cabrera_-_Allegory_of_the_Holy_Eucharist_-_1750.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.077
    ]
  },
  {
    "keys": [
      "prayer:consagracion-a-maria-montfort"
    ],
    "src": "/art/prayer-consagracion-a-maria-montfort.webp",
    "title": "La Virgen de las Cuevas",
    "artist": "Francisco de Zurbarán",
    "year": "1655",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_Zurbar%C3%A1n_(1598-1664)_-_La_Virgen_de_las_Cuevas_(1655)_-_Sevilla_Bellas_Artes_22-03-2011_12-14-30.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.277,
    "poi": [
      0.49,
      0.24
    ]
  },
  {
    "keys": [
      "prayer:consagracion-a-san-jose"
    ],
    "src": "/art/prayer-consagracion-a-san-jose.webp",
    "title": "San José y el Niño Jesús",
    "artist": "Guido Reni",
    "year": "h. 1635",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Guido_Reni_-_Saint_Joseph_and_the_Christ_Child_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.83,
    "poi": [
      0.45,
      0.35
    ]
  },
  {
    "keys": [
      "prayer:coronilla-san-miguel"
    ],
    "src": "/art/prayer-coronilla-san-miguel.webp",
    "title": "San Miguel Arcángel",
    "artist": "Luca Giordano",
    "year": "h. 1663",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:1663_Giordano_Der_Heilige_Michael_anagoria.JPG",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.58,
      0.15
    ]
  },
  {
    "keys": [
      "prayer:coronilla-siete-dolores"
    ],
    "src": "/art/prayer-coronilla-siete-dolores.webp",
    "title": "La Virgen Dolorosa",
    "artist": "Tiziano",
    "year": "h. 1555",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Titian_-_Mater_Dolorosa_with_her_Hands_apart.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.44,
      0.27
    ]
  },
  {
    "keys": [
      "prayer:coronilla-llagas"
    ],
    "src": "/art/prayer-coronilla-llagas.webp",
    "title": "Cristo, varón de dolores",
    "artist": "Andrea Mantegna",
    "year": "h. 1500",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:1492_Mantegna_Christus_als_Schmerzensmann_Statens_Museum_for_Kunst,_Kopenhagen_anagoria.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.47,
      0.167
    ]
  },
  {
    "keys": [
      "prayer:letania-sagrado-corazon"
    ],
    "src": "/art/prayer-letania-sagrado-corazon.webp",
    "title": "El Sagrado Corazón de Jesús",
    "artist": "Pintor del s. XVIII",
    "year": "1770",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sacred_Heart_1770.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.817,
    "poi": [
      0.39,
      0.08
    ]
  },
  {
    "keys": [
      "prayer:letania-santo-nombre"
    ],
    "src": "/art/prayer-letania-santo-nombre.webp",
    "title": "El triunfo del Nombre de Jesús",
    "artist": "Baciccio",
    "year": "1676-1679",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Triumph_of_the_Name_of_Jesus,_by_Il_Baciccio_(Giovanni_Battista_Gaulli),_1676-1679,_oil_on_paper,_study_for_ceiling_of_Il_Gesu_in_Rome_-_Princeton_University_Art_Museum_-_DSC06514.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.55,
      0.294
    ]
  },
  {
    "keys": [
      "prayer:letania-preciosisima-sangre"
    ],
    "src": "/art/prayer-letania-preciosisima-sangre.webp",
    "title": "La fuente de la vida",
    "artist": "Taller de Jan van Eyck",
    "year": "s. XV",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Fountain_of_Life_after_van_Eyck_2.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.41,
      0.703
    ]
  },
  {
    "keys": [
      "prayer:letania-de-la-humildad"
    ],
    "src": "/art/prayer-letania-de-la-humildad.webp",
    "title": "El lavatorio de los pies",
    "artist": "Tintoretto",
    "year": "h. 1575",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jacopo_Tintoretto_-_Christ_Washing_the_Feet_of_His_Disciples_-_WGA22427.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.714,
      0.37
    ]
  },
  {
    "keys": [
      "prayer:letania-de-la-misericordia"
    ],
    "src": "/art/prayer-letania-de-la-misericordia.webp",
    "title": "Paisaje con el buen samaritano",
    "artist": "Rembrandt",
    "year": "1638",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Landscape_with_the_Good_Samaritan_-_Rembrandt.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333
  },
  {
    "keys": [
      "prayer:ante-studium"
    ],
    "src": "/art/prayer-ante-studium.webp",
    "title": "San Jerónimo en su estudio",
    "artist": "Antonello da Messina",
    "year": "h. 1475",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Antonello_da_Messina_-_St_Jerome_in_his_study_-_National_Gallery_LondonFXD.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.58,
      0.514
    ]
  },
  {
    "keys": [
      "prayer:suscipe-san-ignacio"
    ],
    "src": "/art/prayer-suscipe-san-ignacio.webp",
    "title": "La gloria de san Ignacio de Loyola",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1617-1618",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens33.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.43,
      0.258
    ]
  },
  {
    "keys": [
      "prayer:itinerarium"
    ],
    "src": "/art/prayer-itinerarium.webp",
    "title": "Los discípulos de Emaús",
    "artist": "Rembrandt",
    "year": "1648",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Supper_at_Emmaus,_by_Rembrandt.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.106
  },
  {
    "keys": [
      "prayer:oracion-inicio-de-la-jornada-de-trabajo"
    ],
    "src": "/art/prayer-oracion-inicio-de-la-jornada-de-trabajo.webp",
    "title": "Las espigadoras",
    "artist": "Jean-François Millet",
    "year": "1857",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jean-Fran%C3%A7ois_Millet_-_Gleaners_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333
  },
  {
    "keys": [
      "prayer:oracion-de-quien-busca-trabajo"
    ],
    "src": "/art/prayer-oracion-de-quien-busca-trabajo.webp",
    "title": "Los obreros de la viña",
    "artist": "Rembrandt",
    "year": "1637",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_The_parable_of_the_Labourers_in_the_Vineyard.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.552,
      0.52
    ]
  },
  {
    "keys": [
      "prayer:oracion-de-quien-dirige"
    ],
    "src": "/art/prayer-oracion-de-quien-dirige.webp",
    "title": "El juicio de Salomón",
    "artist": "Nicolas Poussin",
    "year": "1649",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Le_Jugement_de_Salomon_-_1649_-_Nicolas_Poussin_-_Louvre_-_INV_7277_;_MR_2316_(2).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.59,
      0.56
    ]
  },
  {
    "keys": [
      "prayer:oracion-del-estudiante"
    ],
    "src": "/art/prayer-oracion-del-estudiante.webp",
    "title": "San Jerónimo en su estudio",
    "artist": "Alberto Durero",
    "year": "1514",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer,_Saint_Jerome_in_His_Study,_1514,_NGA_35095.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.799
  },
  {
    "keys": [
      "prayer:oracion-antes-del-examen"
    ],
    "src": "/art/prayer-oracion-antes-del-examen.webp",
    "title": "Niño con peonza",
    "artist": "Jean-Siméon Chardin",
    "year": "1738",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:L%27Enfant_au_toton_-_Jean_Baptiste_Sim%C3%A9on_Chardin_-_Mus%C3%A9e_du_Louvre_Peintures_RF_1705.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.144,
    "poi": [
      0.61,
      0.31
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-maestros"
    ],
    "src": "/art/prayer-oracion-por-los-maestros.webp",
    "title": "Santa Ana enseña a leer a la Virgen",
    "artist": "Antonio Gherardi",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Antonio_Gherardi_-_Saint_Anne_Teaching_the_Virgin_to_Read_-_1957.125_-_Fogg_Museum.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.244,
    "poi": [
      0.54,
      0.5
    ]
  },
  {
    "keys": [
      "prayer:oracion-despues-del-deporte"
    ],
    "src": "/art/prayer-oracion-despues-del-deporte.webp",
    "title": "San Sebastián cuidado por santa Irene",
    "artist": "Georges de La Tour",
    "year": "h. 1649",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Georges_de_La_Tour_003.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.286
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-abuelos"
    ],
    "src": "/art/prayer-oracion-por-los-abuelos.webp",
    "title": "Un anciano y su nieto",
    "artist": "Domenico Ghirlandaio",
    "year": "h. 1490",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ghirlandaio,_Domenico_-_An_Old_Man_and_His_Grandson_-_Louvre_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.4,
      0.532
    ]
  },
  {
    "keys": [
      "prayer:oracion-de-los-novios"
    ],
    "src": "/art/prayer-oracion-de-los-novios.webp",
    "title": "La novia judía",
    "artist": "Rembrandt",
    "year": "h. 1665",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_-_Portret_van_een_paar_als_oudtestamentische_figuren,_genaamd_%27Het_Joodse_bruidje%27_-_Google_Art_ProjectFXD.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.468,
      0.23
    ]
  },
  {
    "keys": [
      "prayer:oracion-de-los-esposos-en-una-crisis"
    ],
    "src": "/art/prayer-oracion-de-los-esposos-en-una-crisis.webp",
    "title": "Ana y Tobit ciego",
    "artist": "Rembrandt",
    "year": "h. 1630",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_160.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.91,
      0.808
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-amigos"
    ],
    "src": "/art/prayer-oracion-por-los-amigos.webp",
    "title": "La Visitación",
    "artist": "Pontormo",
    "year": "1528-1529",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jacopo_Pontormo_037.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.265
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-un-embarazo"
    ],
    "src": "/art/prayer-oracion-por-un-embarazo.webp",
    "title": "La Madonna del Parto",
    "artist": "Piero della Francesca",
    "year": "h. 1460",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Madonna_del_parto_piero_della_Francesca.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.952,
    "poi": [
      0.5,
      0.27
    ]
  },
  {
    "keys": [
      "prayer:oracion-aniversario-de-boda"
    ],
    "src": "/art/prayer-oracion-aniversario-de-boda.webp",
    "title": "El cenador de madreselva",
    "artist": "Pedro Pablo Rubens",
    "year": "h. 1609",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_-_Rubens_and_Isabella_Brant_in_the_honeysuckle_bower.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.53,
      0.202
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-la-tentacion"
    ],
    "src": "/art/prayer-oracion-en-la-tentacion.webp",
    "title": "La tentación de Cristo",
    "artist": "Ary Scheffer",
    "year": "1854",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ary_Scheffer_-_The_Temptation_of_Christ_(1854).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.218
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-la-tristeza"
    ],
    "src": "/art/prayer-oracion-en-la-tristeza.webp",
    "title": "Cristo Consolador",
    "artist": "Carl Heinrich Bloch",
    "year": "1875",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Carl_Heinrich_Bloch_-_Consolator.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.146
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-paciencia"
    ],
    "src": "/art/prayer-oracion-por-la-paciencia.webp",
    "title": "Job",
    "artist": "Léon Bonnat",
    "year": "1880",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:L%C3%A9on_Bonnat_-_Job.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.883,
    "poi": [
      0.49,
      0.26
    ]
  },
  {
    "keys": [
      "prayer:oracion-de-gratitud"
    ],
    "src": "/art/prayer-oracion-de-gratitud.webp",
    "title": "Los diez leprosos curados",
    "artist": "James Tissot",
    "year": "1886-1894",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Brooklyn_Museum_-_The_Healing_of_Ten_Lepers_(Gu%C3%A9rison_de_dix_l%C3%A9preux)_-_James_Tissot_-_overall.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.227,
      0.8
    ]
  },
  {
    "keys": [
      "prayer:oracion-para-perdonar"
    ],
    "src": "/art/prayer-oracion-para-perdonar.webp",
    "title": "Cristo y la mujer adúltera",
    "artist": "Rembrandt",
    "year": "1644",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Christ_and_the_Woman_Taken_in_Adultery.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.653
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-humildad"
    ],
    "src": "/art/prayer-oracion-por-la-humildad.webp",
    "title": "Jesús lava los pies a Pedro",
    "artist": "Ford Madox Brown",
    "year": "1852-1856",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jesus_washing_Peter%27s_feet.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.134,
    "poi": [
      0.66,
      0.1
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-la-soledad"
    ],
    "src": "/art/prayer-oracion-en-la-soledad.webp",
    "title": "El monje junto al mar",
    "artist": "Caspar David Friedrich",
    "year": "1808-1810",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Monk_by_the_Sea.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333
  },
  {
    "keys": [
      "prayer:oracion-del-conductor"
    ],
    "src": "/art/prayer-oracion-del-conductor.webp",
    "title": "Paisaje con el descanso en la huida a Egipto",
    "artist": "Rembrandt",
    "year": "1647",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_van_Rijn,_Landscape_with_the_Rest_on_the_Flight_into_Egypt.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.289,
      0.74
    ]
  },
  {
    "keys": [
      "prayer:oracion-nuevo-proyecto"
    ],
    "src": "/art/prayer-oracion-nuevo-proyecto.webp",
    "title": "La torre de Babel",
    "artist": "Pieter Bruegel el Viejo",
    "year": "1563",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder_-_The_Tower_of_Babel_(Vienna)_-_Google_Art_Project_-_edited.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.332,
    "poi": [
      0.203,
      0.74
    ]
  },
  {
    "keys": [
      "prayer:oracion-antes-de-una-conversacion-dificil"
    ],
    "src": "/art/prayer-oracion-antes-de-una-conversacion-dificil.webp",
    "title": "San Pablo predicando en Atenas",
    "artist": "Rafael Sanzio",
    "year": "1515-1516",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Raphael_-_St_Paul_Preaching_at_Athens_c.1515-6.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.294,
    "poi": [
      0.28,
      0.28
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-buenas-noticias"
    ],
    "src": "/art/prayer-oracion-por-buenas-noticias.webp",
    "title": "El anuncio a los pastores",
    "artist": "Rembrandt",
    "year": "1634",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_Annunciation_to_the_shepherds.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.845
  },
  {
    "keys": [
      "prayer:oracion-en-la-incertidumbre"
    ],
    "src": "/art/prayer-oracion-en-la-incertidumbre.webp",
    "title": "Jesús camina sobre el mar de Galilea",
    "artist": "Paul Bril",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bril_Jesus_walking_on_the_Sea_of_Galilee.JPG",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.333,
    "poi": [
      0.425,
      0.75
    ]
  },
  {
    "keys": [
      "prayer:oracion-al-despertar"
    ],
    "src": "/art/prayer-oracion-al-despertar.webp",
    "title": "Noli me tangere",
    "artist": "Tiziano",
    "year": "h. 1514",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Titian_-_Noli_me_Tangere_-_Google_Art_ProjectFXD.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.834,
    "poi": [
      0.44,
      0.57
    ]
  },
  {
    "keys": [
      "prayer:oracion-para-dormir"
    ],
    "src": "/art/prayer-oracion-para-dormir.webp",
    "title": "El Niño Jesús dormido",
    "artist": "Bartolomé Esteban Murillo",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Murillo-ni%C3%B1o_jesus_dormido-luton.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.326,
    "poi": [
      0.27,
      0.51
    ]
  },
  {
    "keys": [
      "prayer:oracion-antes-de-una-operacion"
    ],
    "src": "/art/prayer-oracion-antes-de-una-operacion.webp",
    "title": "La lección de anatomía del doctor Tulp",
    "artist": "Rembrandt",
    "year": "1632",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_The_Anatomy_Lesson_of_Dr_Nicolaes_Tulp.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.328,
    "poi": [
      0.43,
      0.46
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-la-nueva-casa"
    ],
    "src": "/art/prayer-oracion-por-la-nueva-casa.webp",
    "title": "La Sagrada Familia con san Juanito",
    "artist": "Bartolomé Esteban Murillo",
    "year": "h. 1650",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bartolom%C3%A9_Esteban_Perez_Murillo_007.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.811,
    "poi": [
      0.47,
      0.79
    ]
  },
  {
    "keys": [
      "prayer:oracion-en-un-cumpleanos"
    ],
    "src": "/art/prayer-oracion-en-un-cumpleanos.webp",
    "title": "La Adoración de los Reyes Magos",
    "artist": "Diego Velázquez",
    "year": "1619",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vel%C3%A1zquez_-_Adoraci%C3%B3n_de_los_Reyes_(Museo_del_Prado,_1619).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.799,
    "poi": [
      0.29,
      0.581
    ]
  },
  {
    "keys": [
      "prayer:oracion-por-los-gobernantes"
    ],
    "src": "/art/prayer-oracion-por-los-gobernantes.webp",
    "title": "La rendición de Breda",
    "artist": "Diego Velázquez",
    "year": "1634-1635",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Velazquez-The_Surrender_of_Breda.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.212,
    "poi": [
      0.56,
      0.46
    ]
  },
  {
    "keys": [
      "saint:hilario-de-poitiers"
    ],
    "src": "/art/saint-hilario-de-poitiers.webp",
    "title": "San Hilario de Poitiers",
    "artist": "PravoslavnyChristianin",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hilary_of_Poitiers.png",
    "license": "CC0",
    "focus": "43% 55%",
    "ratio": 0.846,
    "poi": [
      0.5,
      0.28
    ]
  },
  {
    "keys": [
      "saint:antonio-abad"
    ],
    "src": "/art/saint-antonio-abad.webp",
    "title": "San Antonio abad",
    "artist": "Michael Damaskinos",
    "year": "1550",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Anthony_(Damaskinos).png",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.257
    ]
  },
  {
    "keys": [
      "saint:fabian-papa"
    ],
    "src": "/art/saint-fabian-papa.webp",
    "title": "San Fabián",
    "artist": "Giovanni di Paolo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Fabian1.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.59,
      0.302
    ]
  },
  {
    "keys": [
      "saint:sebastian"
    ],
    "src": "/art/saint-sebastian.webp",
    "title": "San Sebastián",
    "artist": "Giacomo Raibolini",
    "year": "1520",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giacomo_Francia,_San_Sebastian,_Google_Arts_and_Culture.jpg",
    "license": "Public domain",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.178
    ]
  },
  {
    "keys": [
      "saint:ines-de-roma"
    ],
    "src": "/art/saint-ines-de-roma.webp",
    "title": "Santa Inés",
    "artist": "Alonso Cano",
    "year": "1635",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Alonso_Cano_-_Saint_Agnes_-_c._1624%E2%80%931638.jpg",
    "license": "Public domain",
    "focus": "43% 31%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.267
    ]
  },
  {
    "keys": [
      "saint:vicente-de-zaragoza"
    ],
    "src": "/art/saint-vicente-de-zaragoza.webp",
    "title": "San Vicente de Zaragoza",
    "artist": "Anónimo",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vicente_de_Zaragoza_(School_of_Francisco_Ribalta)_XVII_century.jpeg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.186
    ]
  },
  {
    "keys": [
      "saint:francisco-de-sales"
    ],
    "src": "/art/saint-francisco-de-sales.webp",
    "title": "San Francisco de Sales",
    "artist": "Benjamin Gavaudo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ch%C3%A2teau_de_Bussy-Rabutin_-_Saint_Fran%C3%A7ois_de_Sales,_%C3%A9v%C3%AAque_de_Gen%C3%A8ve_(bgw19_0375)_(cropped).jpg",
    "license": "Public domain",
    "focus": "43% 28%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.342
    ]
  },
  {
    "keys": [
      "saint:pablo-de-tarso"
    ],
    "src": "/art/saint-pablo-de-tarso.webp",
    "title": "San Pablo, apóstol",
    "artist": "Guercino",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giovanni_Francesco_Barbieri_-_Saint_Paul.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.236
    ]
  },
  {
    "keys": [
      "saint:tomas-de-aquino"
    ],
    "src": "/art/saint-tomas-de-aquino.webp",
    "title": "Santo Tomás de Aquino",
    "artist": "Carlo Crivelli",
    "year": "1476",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St-thomas-aquinasFXD.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.177
    ]
  },
  {
    "keys": [
      "saint:juan-bosco"
    ],
    "src": "/art/saint-juan-bosco.webp",
    "title": "San Juan Bosco",
    "artist": "Carlo Felice Deasti",
    "year": "1887",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Giovanni_Bosco.jpg",
    "license": "Public domain",
    "focus": "50% 22%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.315
    ]
  },
  {
    "keys": [
      "saint:blas-de-sebaste"
    ],
    "src": "/art/saint-blas-de-sebaste.webp",
    "title": "San Blas",
    "artist": "Vicente Carducho",
    "year": "1601",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Blas,_Vicente_Carducho.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.194
    ]
  },
  {
    "keys": [
      "saint:agueda-de-catania"
    ],
    "src": "/art/saint-agueda-de-catania.webp",
    "title": "Santa Águeda",
    "artist": "Francisco de Zurbarán",
    "year": "1630",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santa_Agueda_-_Zurbar%C3%A1n_(detalle).png",
    "license": "Public domain",
    "focus": "56% 43%",
    "ratio": 1.203,
    "poi": [
      0.49,
      0.26
    ]
  },
  {
    "keys": [
      "saint:tito"
    ],
    "src": "/art/saint-tito.webp",
    "title": "San Tito",
    "artist": "Jacques Callot",
    "year": "1636",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Titus,_Bishop_Met_DP890793.jpg",
    "license": "CC0",
    "focus": "65% 28%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.617
    ]
  },
  {
    "keys": [
      "saint:felipe-de-jesus"
    ],
    "src": "/art/saint-felipe-de-jesus.webp",
    "title": "San Felipe de Jesús",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Felipe_de_Jes%C3%BAs,_m%C3%A1rtir_del_Jap%C3%B3n.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.133
    ]
  },
  {
    "keys": [
      "saint:pablo-miki-y-companeros"
    ],
    "src": "/art/saint-pablo-miki-y-companeros.webp",
    "title": "San Pablo Miki y compañeros",
    "artist": "Eustaquio Maria de Nenclares (1862)",
    "year": "1862",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Calvary-of-Nagasaki-1597-by-Eustaquio-Maria-de-Nenclares-(1862).png",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 1.333,
    "poi": [
      0.547,
      0.67
    ]
  },
  {
    "keys": [
      "saint:jeronimo-emiliani"
    ],
    "src": "/art/saint-jeronimo-emiliani.webp",
    "title": "San Jerónimo Emiliani",
    "artist": "Didier Descouens",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ca%27_Rezzonico_-_Cappella_di_Zianigo_-_San_Girolamo_Miani_-_Giandomenico_Tiepolo.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 1.216,
    "poi": [
      0.49,
      0.27
    ]
  },
  {
    "keys": [
      "saint:josefina-bakhita"
    ],
    "src": "/art/saint-josefina-bakhita.webp",
    "title": "Santa Josefina Bakhita",
    "artist": "Beloved female saints",
    "year": "1910",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Photograph_of_Saint_Josephine_Bakhita_(c._1910).jpg",
    "license": "CC0",
    "focus": "50% 50%",
    "ratio": 1,
    "poi": [
      0.61,
      0.33
    ]
  },
  {
    "keys": [
      "saint:escolastica"
    ],
    "src": "/art/saint-escolastica.webp",
    "title": "Santa Escolástica",
    "artist": "Andrea Mantegna",
    "year": "1453",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Andrea_Mantegna_019.jpg",
    "license": "Public domain",
    "focus": "37% 22%",
    "ratio": 0.8,
    "poi": [
      0.32,
      0.318
    ]
  },
  {
    "keys": [
      "saint:cirilo-y-metodio"
    ],
    "src": "/art/saint-cirilo-y-metodio.webp",
    "title": "Santos Cirilo y Metodio",
    "artist": "Jan Matejko",
    "year": "1885",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cyril_and_Methodius.jpg",
    "license": "Public domain",
    "focus": "35% 53%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.213
    ]
  },
  {
    "keys": [
      "saint:pedro-damian"
    ],
    "src": "/art/saint-pedro-damian.webp",
    "title": "San Pedro Damián",
    "artist": "Andrea Barbiani",
    "year": "1750-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pierodamiani2.JPG",
    "license": "Public domain",
    "focus": "40% 47%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.3
    ]
  },
  {
    "keys": [
      "saint:pedro-apostol"
    ],
    "src": "/art/saint-pedro-apostol.webp",
    "title": "San Pedro, apóstol",
    "artist": "Peter Paul Rubens",
    "year": "1610",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pope-peter_pprubens.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.179
    ]
  },
  {
    "keys": [
      "saint:policarpo-de-esmirna"
    ],
    "src": "/art/saint-policarpo-de-esmirna.webp",
    "title": "San Policarpo de Esmirna",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Polycarp.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.235
    ]
  },
  {
    "keys": [
      "saint:casimiro-de-polonia"
    ],
    "src": "/art/saint-casimiro-de-polonia.webp",
    "title": "San Casimiro",
    "artist": "Anónimo",
    "year": "1520",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%C5%A0ventasis_Kazimieras,_1520.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.31,
      0.156
    ]
  },
  {
    "keys": [
      "saint:perpetua-y-felicidad"
    ],
    "src": "/art/saint-perpetua-y-felicidad.webp",
    "title": "Santas Perpetua y Felicidad",
    "artist": "Anónimo",
    "year": "1280",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Perpetua.jpg",
    "license": "Public domain",
    "focus": "50% 37%",
    "ratio": 0.816,
    "poi": [
      0.52,
      0.47
    ]
  },
  {
    "keys": [
      "saint:juan-de-dios"
    ],
    "src": "/art/saint-juan-de-dios.webp",
    "title": "San Juan de Dios",
    "artist": "Claudio Coello",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Juan_de_Dios_con_un_%C3%A1ngel_-_Claudio_Coello.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.859,
    "poi": [
      0.57,
      0.37
    ]
  },
  {
    "keys": [
      "saint:francisca-romana"
    ],
    "src": "/art/saint-francisca-romana.webp",
    "title": "Santa Francisca Romana",
    "artist": "Giovanni Antonio Galli detto Spadarino (1585 - 1652)",
    "year": "1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giovanni_Antonio_Galli_-_Santa_Francesca_Romana_con_l%E2%80%99angelo.jpg",
    "license": "Public domain",
    "focus": "43% 34%",
    "ratio": 0.799,
    "poi": [
      0.53,
      0.442
    ]
  },
  {
    "keys": [
      "saint:patricio-de-irlanda"
    ],
    "src": "/art/saint-patricio-de-irlanda.webp",
    "title": "San Patricio",
    "artist": "Beloved female saints",
    "year": "1925",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Harry_Clarke,_Saint_Patrick_(detail)_(1925).jpg",
    "license": "CC0",
    "focus": "43% 37%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.323
    ]
  },
  {
    "keys": [
      "saint:cirilo-de-jerusalen"
    ],
    "src": "/art/saint-cirilo-de-jerusalen.webp",
    "title": "San Cirilo de Jerusalén",
    "artist": "Anónimo",
    "year": "1350-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Cyril_of_Jerusalem.jpg",
    "license": "Public domain",
    "focus": "59% 55%",
    "ratio": 1.137,
    "poi": [
      0.5,
      0.22
    ]
  },
  {
    "keys": [
      "saint:toribio-de-mogrovejo"
    ],
    "src": "/art/saint-toribio-de-mogrovejo.webp",
    "title": "Santo Toribio de Mogrovejo",
    "artist": "MNBAArgentina",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santo_Toribio_Alfonso_de_Mogrovejo,_Arzobispo_de_Lima.jpg",
    "license": "Public domain",
    "focus": "59% 55%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.342
    ]
  },
  {
    "keys": [
      "saint:oscar-romero"
    ],
    "src": "/art/saint-oscar-romero.webp",
    "title": "San Óscar Arnulfo Romero",
    "artist": "Arzobispado de San Salvador; Congregatio de Causis Sanctorum",
    "year": "1978",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Monse%C3%B1or_Romero_(colour).jpg",
    "license": "Public domain",
    "focus": "50% 28%",
    "ratio": 0.879,
    "poi": [
      0.54,
      0.27
    ]
  },
  {
    "keys": [
      "saint:francisco-de-paula"
    ],
    "src": "/art/saint-francisco-de-paula.webp",
    "title": "San Francisco de Paula",
    "artist": "Bartolomé Esteban Murillo",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Francisco_de_Paula,_de_Bartolom%C3%A9_Esteban_Murillo_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "35% 53%",
    "ratio": 0.8,
    "poi": [
      0.44,
      0.165
    ]
  },
  {
    "keys": [
      "saint:isidoro-de-sevilla"
    ],
    "src": "/art/saint-isidoro-de-sevilla.webp",
    "title": "San Isidoro de Sevilla",
    "artist": "Bartolomé Esteban Murillo",
    "year": "1655",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Isidor_von_Sevilla.jpeg",
    "license": "Public domain",
    "focus": "46% 55%",
    "ratio": 0.899,
    "poi": [
      0.41,
      0.26
    ]
  },
  {
    "keys": [
      "saint:juan-bautista-de-la-salle"
    ],
    "src": "/art/saint-juan-bautista-de-la-salle.webp",
    "title": "San Juan Bautista de La Salle",
    "artist": "Pierre Léger",
    "year": "1600",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:DeLasalle_Leger.jpg",
    "license": "Public domain",
    "focus": "59% 37%",
    "ratio": 0.8,
    "poi": [
      0.66,
      0.467
    ]
  },
  {
    "keys": [
      "saint:estanislao-de-cracovia"
    ],
    "src": "/art/saint-estanislao-de-cracovia.webp",
    "title": "San Estanislao de Cracovia",
    "artist": "Anónimo",
    "year": "1490",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sanctus_Stanislaus.JPG",
    "license": "Public domain",
    "focus": "56% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.151
    ]
  },
  {
    "keys": [
      "saint:martin-i"
    ],
    "src": "/art/saint-martin-i.webp",
    "title": "San Martín I",
    "artist": "Oleografia Panigati e Meneghini Milano",
    "year": "1879",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Martinus_I._Martino_I,_santo_e_papa.jpg",
    "license": "CC0",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.453
    ]
  },
  {
    "keys": [
      "saint:anselmo-de-canterbury"
    ],
    "src": "/art/saint-anselmo-de-canterbury.webp",
    "title": "San Anselmo de Canterbury",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Anselm-CanterburyVit.jpg",
    "license": "Public domain",
    "focus": "46% 38%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.5
    ]
  },
  {
    "keys": [
      "saint:jorge-martir"
    ],
    "src": "/art/saint-jorge-martir.webp",
    "title": "San Jorge",
    "artist": "Bernat Martorell",
    "year": "1434",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bernat_Martorell_-_Saint_George_Killing_the_Dragon_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "65% 34%",
    "ratio": 0.8,
    "poi": [
      0.23,
      0.077
    ]
  },
  {
    "keys": [
      "saint:fidel-de-sigmaringa"
    ],
    "src": "/art/saint-fidel-de-sigmaringa.webp",
    "title": "San Fidel de Sigmaringa",
    "artist": "Photo: Andreas Praefcke",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pf%C3%A4rrenbach_Wandmalerei_Fidelis_von_Sigmaringen.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.246
    ]
  },
  {
    "keys": [
      "saint:marcos-evangelista"
    ],
    "src": "/art/saint-marcos-evangelista.webp",
    "title": "San Marcos, evangelista",
    "artist": "Emmanuel Tzanes",
    "year": "1657",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Emmanuel_Tzanes_-_St._Mark_the_Evangelist_-_1657.jpg",
    "license": "Public domain",
    "focus": "35% 25%",
    "ratio": 0.808
  },
  {
    "keys": [
      "saint:maria-guadalupe-garcia-zavala"
    ],
    "src": "/art/saint-maria-guadalupe-garcia-zavala.webp",
    "title": "Santa María Guadalupe García Zavala",
    "artist": "Anónimo",
    "year": "1946-10",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Mar%C3%ADa_Lupita_Garc%C3%ADa_Zavala_(1946).png",
    "license": "Public domain",
    "focus": "50% 22%",
    "ratio": 0.816,
    "poi": [
      0.49,
      0.19
    ]
  },
  {
    "keys": [
      "saint:pedro-chanel"
    ],
    "src": "/art/saint-pedro-chanel.webp",
    "title": "San Pedro Chanel",
    "artist": "Claude Nicolet",
    "year": "1885",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Illustration_de_Pierre_Chanel_jeune_-_Nicolet_1885_(cropped).png",
    "license": "Public domain",
    "focus": "53% 28%",
    "ratio": 0.8,
    "poi": [
      0.57,
      0.426
    ]
  },
  {
    "keys": [
      "saint:catalina-de-siena"
    ],
    "src": "/art/saint-catalina-de-siena.webp",
    "title": "Santa Catalina de Siena",
    "artist": "Joseph Hasslwander",
    "year": "1838",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Joseph_Hasslwander_-_Die_heilige_Katharina_mit_Monstranz_-_4506_-_%C3%96sterreichische_Galerie_Belvedere.jpg",
    "license": "Public domain",
    "focus": "46% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.299
    ]
  },
  {
    "keys": [
      "saint:pio-v"
    ],
    "src": "/art/saint-pio-v.webp",
    "title": "San Pío V",
    "artist": "Bartolomeo Passarotti and workshop",
    "year": "1566",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bartolomeo_Passarotti_-_Pius_V.jpg",
    "license": "Public domain",
    "focus": "43% 55%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.213
    ]
  },
  {
    "keys": [
      "saint:atanasio-de-alejandria"
    ],
    "src": "/art/saint-atanasio-de-alejandria.webp",
    "title": "San Atanasio de Alejandría",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ikone_Athanasius_von_Alexandria.jpg",
    "license": "Public domain",
    "focus": "56% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.206
    ]
  },
  {
    "keys": [
      "saint:felipe-apostol"
    ],
    "src": "/art/saint-felipe-apostol.webp",
    "title": "San Felipe, apóstol",
    "artist": "La Tour, Georges de",
    "year": "1624",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Georges_de_La_Tour_053.jpg",
    "license": "Public domain",
    "focus": "46% 55%",
    "ratio": 0.818,
    "poi": [
      0.5,
      0.34
    ]
  },
  {
    "keys": [
      "saint:santiago-el-menor"
    ],
    "src": "/art/saint-santiago-el-menor.webp",
    "title": "Santiago el Menor, apóstol",
    "artist": "Didier Descouens",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:(Albi)_Saint_Jacques_le_Mineur_1620_-_Georges_de_La_Tour_Inv.169.jpg",
    "license": "Public domain",
    "focus": "56% 53%",
    "ratio": 0.802,
    "poi": [
      0.46,
      0.25
    ]
  },
  {
    "keys": [
      "saint:matias-apostol"
    ],
    "src": "/art/saint-matias-apostol.webp",
    "title": "San Matías, apóstol",
    "artist": "Taller de Simone Martini",
    "year": "1317",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Matthias_MET_DP168805.jpg",
    "license": "CC0",
    "focus": "35% 25%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.29
    ]
  },
  {
    "keys": [
      "saint:juan-de-avila"
    ],
    "src": "/art/saint-juan-de-avila.webp",
    "title": "San Juan de Ávila",
    "artist": "Taller de El Greco",
    "year": "1580",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Attributed_to_el_Greco_-_Portrait_of_Juan_de_%C3%81vila_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "46% 27%",
    "ratio": 0.806,
    "poi": [
      0.5,
      0.3
    ]
  },
  {
    "keys": [
      "saint:bernardino-de-siena"
    ],
    "src": "/art/saint-bernardino-de-siena.webp",
    "title": "San Bernardino de Siena",
    "artist": "Anónimo",
    "year": "1450-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Bernardino_of_Siena_(15._century,_National_Museum_of_Serbia).jpg",
    "license": "Public domain",
    "focus": "40% 25%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.344
    ]
  },
  {
    "keys": [
      "saint:beda-el-venerable"
    ],
    "src": "/art/saint-beda-el-venerable.webp",
    "title": "San Beda el Venerable",
    "artist": "James Doyle Penrose",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:James_Doyle_Penrose_-_The_last_chapter_(Bonhams_2010).jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 1.247,
    "poi": [
      0.6,
      0.4
    ]
  },
  {
    "keys": [
      "saint:pablo-vi"
    ],
    "src": "/art/saint-pablo-vi.webp",
    "title": "San Pablo VI",
    "artist": "Fotografia Felici",
    "year": "1969",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pope_Paul_VI_1969_Portrait_(4x5_cropped).jpg",
    "license": "Public domain",
    "focus": "50% 46%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.33
    ]
  },
  {
    "keys": [
      "saint:mariana-de-jesus-paredes"
    ],
    "src": "/art/saint-mariana-de-jesus-paredes.webp",
    "title": "Santa Mariana de Jesús Paredes",
    "artist": "Antonio Salas",
    "year": "1845",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Retrato_de_Mariana_de_Jes%C3%BAs.jpg",
    "license": "Public domain",
    "focus": "46% 27%",
    "ratio": 0.859,
    "poi": [
      0.51,
      0.3
    ]
  },
  {
    "keys": [
      "saint:nereo-y-aquileo"
    ],
    "src": "/art/saint-nereo-y-aquileo.webp",
    "title": "Santos Nereo y Aquileo",
    "artist": "Man vyi",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:V%C3%A8rrinne_%C3%A9glyise_d%C3%A9_Saint_Thomas_J%C3%A8rri_33.jpg",
    "license": "Public domain",
    "focus": "65% 37%",
    "ratio": 0.8,
    "poi": [
      0.74,
      0.311
    ]
  },
  {
    "keys": [
      "saint:juan-i-papa"
    ],
    "src": "/art/saint-juan-i-papa.webp",
    "title": "San Juan I, papa y mártir",
    "artist": "Oleografia Panigati e Meneghini Milano",
    "year": "1879",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ioannes_I._Giovanni_I,_santo_e_papa.jpg",
    "license": "CC0",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.418
    ]
  },
  {
    "keys": [
      "saint:eugenio-de-mazenod"
    ],
    "src": "/art/saint-eugenio-de-mazenod.webp",
    "title": "San Eugenio de Mazenod",
    "artist": "Véronique PAGNIER",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_de_Mazenod.JPG",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.57,
      0.232
    ]
  },
  {
    "keys": [
      "saint:rita-de-casia"
    ],
    "src": "/art/saint-rita-de-casia.webp",
    "title": "Santa Rita de Casia",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:S.Rita_da_Cascia.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.394
    ]
  },
  {
    "keys": [
      "saint:gregorio-vii"
    ],
    "src": "/art/saint-gregorio-vii.webp",
    "title": "San Gregorio VII",
    "artist": "Giovanni Battista de'Cavalieri",
    "year": "1580",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Gregorius_VII._Gregorio_VII.jpg",
    "license": "CC0",
    "focus": "37% 55%",
    "ratio": 0.8,
    "poi": [
      0.41,
      0.308
    ]
  },
  {
    "keys": [
      "saint:maria-magdalena-de-pazzi"
    ],
    "src": "/art/saint-maria-magdalena-de-pazzi.webp",
    "title": "Santa María Magdalena de Pazzi",
    "artist": "Alonso Cano",
    "year": "1628",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santa_Mar%C3%ADa_Magdalena_de_Pazzi_(detalle),_Alonso_Cano.jpg",
    "license": "Public domain",
    "focus": "53% 55%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.425
    ]
  },
  {
    "keys": [
      "saint:agustin-de-cantorbery"
    ],
    "src": "/art/saint-agustin-de-cantorbery.webp",
    "title": "San Agustín de Cantorbery",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Augustinus_von_Canterbury.jpg",
    "license": "Public domain",
    "focus": "46% 37%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.254
    ]
  },
  {
    "keys": [
      "saint:isidro-labrador"
    ],
    "src": "/art/saint-isidro-labrador.webp",
    "title": "San Isidro Labrador",
    "artist": "Anónimo",
    "year": "1750-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%C5%9Aw._Izydor_Oracz.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.36,
      0.232
    ]
  },
  {
    "keys": [
      "saint:justino-martir"
    ],
    "src": "/art/saint-justino-martir.webp",
    "title": "San Justino, mártir",
    "artist": "André Thévet",
    "year": "1550-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Justin_Martyr.jpg",
    "license": "Public domain",
    "focus": "46% 55%",
    "ratio": 0.828,
    "poi": [
      0.4,
      0.19
    ]
  },
  {
    "keys": [
      "saint:bernabe-apostol"
    ],
    "src": "/art/saint-bernabe-apostol.webp",
    "title": "San Bernabé, apóstol",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Barnaba.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.799,
    "poi": [
      0.52,
      0.25
    ]
  },
  {
    "keys": [
      "saint:luis-gonzaga"
    ],
    "src": "/art/saint-luis-gonzaga.webp",
    "title": "San Luis Gonzaga",
    "artist": "Didier Descouens",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Collection_Motais_de_Narbonne_-_Saint_Louis_de_Gonzague_adorant_le_crucifix_-_Mazzanti.jpg",
    "license": "Public domain",
    "focus": "40% 44%",
    "ratio": 0.8,
    "poi": [
      0.38,
      0.303
    ]
  },
  {
    "keys": [
      "saint:juan-bautista"
    ],
    "src": "/art/saint-juan-bautista.webp",
    "title": "San Juan Bautista",
    "artist": "Titian",
    "year": "1540",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Accademia_-_St_John_the_Baptist_by_Titian_Cat314.jpg",
    "license": "Public domain",
    "focus": "50% 37%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.19
    ]
  },
  {
    "keys": [
      "saint:tomas-moro"
    ],
    "src": "/art/saint-tomas-moro.webp",
    "title": "Santo Tomás Moro",
    "artist": "Hans Holbein the Younger",
    "year": "1527",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hans_Holbein,_the_Younger_-_Sir_Thomas_More_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "62% 25%",
    "ratio": 0.804,
    "poi": [
      0.58,
      0.25
    ]
  },
  {
    "keys": [
      "saint:juan-fisher"
    ],
    "src": "/art/saint-juan-fisher.webp",
    "title": "San Juan Fisher",
    "artist": "Copia de Hans Holbein the Younger",
    "year": "1497",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:John_Fisher_(painting).jpg",
    "license": "Public domain",
    "focus": "46% 37%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.363
    ]
  },
  {
    "keys": [
      "saint:ireneo-de-lyon"
    ],
    "src": "/art/saint-ireneo-de-lyon.webp",
    "title": "San Ireneo de Lyon",
    "artist": "Exanx777",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Irenaeus_of_Lyons.png",
    "license": "Public domain",
    "focus": "35% 28%",
    "ratio": 0.8
  },
  {
    "keys": [
      "saint:marcelino-y-pedro"
    ],
    "src": "/art/saint-marcelino-y-pedro.webp",
    "title": "Santos Marcelino y Pedro",
    "artist": "Frater Rufillus",
    "year": "1170",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Codex_Bodmer_127_073r_Detail_1.jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 1.333,
    "poi": [
      0.796,
      0.23
    ]
  },
  {
    "keys": [
      "saint:bonifacio"
    ],
    "src": "/art/saint-bonifacio.webp",
    "title": "San Bonifacio",
    "artist": "Cornelis Bloemaert",
    "year": "1630",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cornelis_Bloemaert_-_S._Bonifacius.jpg",
    "license": "Public domain",
    "focus": "46% 55%",
    "ratio": 0.8,
    "poi": [
      0.54,
      0.252
    ]
  },
  {
    "keys": [
      "saint:norberto-de-xanten"
    ],
    "src": "/art/saint-norberto-de-xanten.webp",
    "title": "San Norberto",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Norbert_siegreich_ca1750.JPG",
    "license": "Public domain",
    "focus": "65% 43%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.221
    ]
  },
  {
    "keys": [
      "saint:efren-de-nisibis"
    ],
    "src": "/art/saint-efren-de-nisibis.webp",
    "title": "San Efrén",
    "artist": "Anónimo",
    "year": "1050-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ephrem_the_Syrian_(mosaic_in_Nea_Moni).jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 1.024,
    "poi": [
      0.53,
      0.31
    ]
  },
  {
    "keys": [
      "saint:romualdo"
    ],
    "src": "/art/saint-romualdo.webp",
    "title": "San Romualdo",
    "artist": "Fra Angelico",
    "year": "1441",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fra_Angelico_032.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.816,
    "poi": [
      0.44,
      0.43
    ]
  },
  {
    "keys": [
      "saint:paulino-de-nola"
    ],
    "src": "/art/saint-paulino-de-nola.webp",
    "title": "San Paulino de Nola",
    "artist": "Tiroler Glasmalerei",
    "year": "1910",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Linz_Dom_Fenster_09_img03.jpg",
    "license": "Public domain",
    "focus": "46% 49%",
    "ratio": 0.883,
    "poi": [
      0.48,
      0.43
    ]
  },
  {
    "keys": [
      "saint:cirilo-de-alejandria"
    ],
    "src": "/art/saint-cirilo-de-alejandria.webp",
    "title": "San Cirilo de Alejandría",
    "artist": "User:Erud",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rousanu16.jpg",
    "license": "Public domain",
    "focus": "35% 28%",
    "ratio": 0.8,
    "poi": [
      0.41,
      0.428
    ]
  },
  {
    "keys": [
      "saint:junipero-serra"
    ],
    "src": "/art/saint-junipero-serra.webp",
    "title": "San Junípero Serra",
    "artist": "Detroit Publishing Company",
    "year": "1913",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jun%C3%ADpero_Serra.jpg",
    "license": "Public domain",
    "focus": "59% 28%",
    "ratio": 1.12,
    "poi": [
      0.61,
      0.35
    ]
  },
  {
    "keys": [
      "saint:tomas-apostol"
    ],
    "src": "/art/saint-tomas-apostol.webp",
    "title": "Santo Tomás, apóstol",
    "artist": "Caravaggio",
    "year": "1601-1602",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Incredulity_of_Saint_Thomas-Caravaggio_(1601-2).jpg",
    "license": "Public domain",
    "focus": "35% 50%",
    "ratio": 1.333,
    "poi": [
      0.457,
      0.3
    ]
  },
  {
    "keys": [
      "saint:buenaventura-de-bagnoregio"
    ],
    "src": "/art/saint-buenaventura-de-bagnoregio.webp",
    "title": "San Buenaventura",
    "artist": "Claude François",
    "year": "1655",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fran%C3%A7ois,_Claude_(dit_Fr%C3%A8re_Luc)_-_Saint_Bonaventure.jpg",
    "license": "Public domain",
    "focus": "37% 55%",
    "ratio": 1.098,
    "poi": [
      0.54,
      0.3
    ]
  },
  {
    "keys": [
      "saint:maria-magdalena"
    ],
    "src": "/art/saint-maria-magdalena.webp",
    "title": "Santa María Magdalena",
    "artist": "Philippe de Champaigne",
    "year": "1648",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Philippe_de_Champaigne_-_The_Repentant_Magdalen_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "40% 50%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.26
    ]
  },
  {
    "keys": [
      "saint:brigida-de-suecia"
    ],
    "src": "/art/saint-brigida-de-suecia.webp",
    "title": "Santa Brígida de Suecia",
    "artist": "Hermann Rode (late 15th century)",
    "year": "1480",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Heliga_Birgitta_p%C3%A5_ett_altarsk%C3%A5p_i_Salems_kyrka.jpg",
    "license": "Public domain",
    "focus": "37% 55%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.453
    ]
  },
  {
    "keys": [
      "saint:santiago-apostol"
    ],
    "src": "/art/saint-santiago-apostol.webp",
    "title": "Santiago, apóstol",
    "artist": "Tilman Riemenschneider (Umkreis)",
    "year": "1520",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Heiliger_Jakobus,_um_1520_01.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.257
    ]
  },
  {
    "keys": [
      "saint:joaquin-y-ana"
    ],
    "src": "/art/saint-joaquin-y-ana.webp",
    "title": "Santos Joaquín y Ana",
    "artist": "Giotto",
    "year": "1303",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Giotto_-_Expulsion_of_Joachim_from_the_Temple_detail3_Joachim_-_Cappella_degli_Scrovegni.jpg",
    "license": "Public domain",
    "focus": "37% 55%",
    "ratio": 0.853,
    "poi": [
      0.4,
      0.48
    ]
  },
  {
    "keys": [
      "saint:ignacio-de-loyola"
    ],
    "src": "/art/saint-ignacio-de-loyola.webp",
    "title": "San Ignacio de Loyola",
    "artist": "Jacopino del Conte",
    "year": "1556",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Ignatius_by_del_Conte.jpg",
    "license": "Public domain",
    "focus": "43% 31%",
    "ratio": 0.819,
    "poi": [
      0.53,
      0.37
    ]
  },
  {
    "keys": [
      "saint:francisco-solano"
    ],
    "src": "/art/saint-francisco-solano.webp",
    "title": "San Francisco Solano",
    "artist": "Anónimo",
    "year": "1800-01",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Francis_Solano.png",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.293
    ]
  },
  {
    "keys": [
      "saint:teresa-de-los-andes"
    ],
    "src": "/art/saint-teresa-de-los-andes.webp",
    "title": "Santa Teresa de los Andes",
    "artist": "Anónimo",
    "year": "1919",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Teresa_de_Los_Andes_con_habito_de_Carmelita_Descalza.jpg",
    "license": "Public domain",
    "focus": "56% 50%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.289
    ]
  },
  {
    "keys": [
      "saint:isabel-de-portugal"
    ],
    "src": "/art/saint-isabel-de-portugal.webp",
    "title": "Santa Isabel de Portugal",
    "artist": "Manuel Maria de Macedo",
    "year": "1877",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Queen_Isabel,_passing_between_the_ranks_of_the_king_and_the_prince,_prevents_the_battle_of_Alvalade,_1323.jpg",
    "license": "Public domain",
    "focus": "65% 40%",
    "ratio": 0.8,
    "poi": [
      0.36,
      0.569
    ]
  },
  {
    "keys": [
      "saint:enrique-ii-emperador"
    ],
    "src": "/art/saint-enrique-ii-emperador.webp",
    "title": "San Enrique II, emperador",
    "artist": "Anónimo",
    "year": "1002-1014",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Kronung_Heinrich_II.jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.286
    ]
  },
  {
    "keys": [
      "saint:camilo-de-lelis"
    ],
    "src": "/art/saint-camilo-de-lelis.webp",
    "title": "San Camilo de Lelis",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Lellis2.jpg",
    "license": "Public domain",
    "focus": "53% 22%",
    "ratio": 0.8,
    "poi": [
      0.57,
      0.231
    ]
  },
  {
    "keys": [
      "saint:apolinar-de-ravena"
    ],
    "src": "/art/saint-apolinar-de-ravena.webp",
    "title": "San Apolinar de Rávena",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Apollenaris.jpg",
    "license": "Public domain",
    "focus": "43% 37%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.182
    ]
  },
  {
    "keys": [
      "saint:lorenzo-de-brindis"
    ],
    "src": "/art/saint-lorenzo-de-brindis.webp",
    "title": "San Lorenzo de Brindis",
    "artist": "Anónimo",
    "year": "1750-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Slorenzo5.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.801,
    "poi": [
      0.72,
      0.248
    ]
  },
  {
    "keys": [
      "saint:kateri-tekakwitha"
    ],
    "src": "/art/saint-kateri-tekakwitha.webp",
    "title": "Santa Kateri Tekakwitha",
    "artist": "Beloved female saints",
    "year": "1943",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jan_Henryk_de_Rosen,_Saint_Kateri_Tekakwitha_(detail)_(1943).webp",
    "license": "CC0",
    "focus": "65% 47%",
    "ratio": 0.799,
    "poi": [
      0.49,
      0.108
    ]
  },
  {
    "keys": [
      "saint:alfonso-maria-de-ligorio"
    ],
    "src": "/art/saint-alfonso-maria-de-ligorio.webp",
    "title": "San Alfonso María de Ligorio",
    "artist": "Heinrich Windhausen",
    "year": "1920",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:De_Volks-Missionaris_vol_057_no_009_p_259_De_Heilige_Alfonsus.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.237
    ]
  },
  {
    "keys": [
      "saint:eusebio-de-vercelli"
    ],
    "src": "/art/saint-eusebio-de-vercelli.webp",
    "title": "San Eusebio de Vercelli",
    "artist": "Richard de Montbaston",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:EusebiodiVercelli.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.64,
      0.311
    ]
  },
  {
    "keys": [
      "saint:cayetano-de-thiene"
    ],
    "src": "/art/saint-cayetano-de-thiene.webp",
    "title": "San Cayetano",
    "artist": "Giovanni Battista Tiepolo",
    "year": "1710",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Tiepolo_-_S%C3%A3o_Caetano_de_Tiene.jpg",
    "license": "Public domain",
    "focus": "65% 34%",
    "ratio": 0.807,
    "poi": [
      0.43,
      0.21
    ]
  },
  {
    "keys": [
      "saint:sixto-ii-y-companeros"
    ],
    "src": "/art/saint-sixto-ii-y-companeros.webp",
    "title": "San Sixto II y compañeros",
    "artist": "Sandro Botticelli",
    "year": "1480",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sandro_Botticelli_%E2%80%93_Sixtus_II.jpg",
    "license": "Public domain",
    "focus": "40% 55%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.25
    ]
  },
  {
    "keys": [
      "saint:domingo-de-guzman"
    ],
    "src": "/art/saint-domingo-de-guzman.webp",
    "title": "Santo Domingo de Guzmán",
    "artist": "Claudio Coello",
    "year": "1685",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:SaintDominic.jpg",
    "license": "Public domain",
    "focus": "53% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.161
    ]
  },
  {
    "keys": [
      "saint:edith-stein"
    ],
    "src": "/art/saint-edith-stein.webp",
    "title": "Santa Teresa Benedicta de la Cruz",
    "artist": "Anónimo",
    "year": "1938",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Edith_Stein_(ca._1938-1939).jpg",
    "license": "Public domain",
    "focus": "53% 37%",
    "ratio": 0.879,
    "poi": [
      0.56,
      0.33
    ]
  },
  {
    "keys": [
      "saint:lorenzo-de-roma"
    ],
    "src": "/art/saint-lorenzo-de-roma.webp",
    "title": "San Lorenzo, diácono y mártir",
    "artist": "Luis Lagarto",
    "year": "1616",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Lorenzo_-_1616_-_Luis_Lagarto.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.189
    ]
  },
  {
    "keys": [
      "saint:clara-de-asis"
    ],
    "src": "/art/saint-clara-de-asis.webp",
    "title": "Santa Clara de Asís",
    "artist": "Simone Martini",
    "year": "1322–1326",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Simone_Martini_047.jpg",
    "license": "Public domain",
    "focus": "46% 37%",
    "ratio": 0.82,
    "poi": [
      0.54,
      0.36
    ]
  },
  {
    "keys": [
      "saint:juana-francisca-de-chantal"
    ],
    "src": "/art/saint-juana-francisca-de-chantal.webp",
    "title": "Santa Juana Francisca de Chantal",
    "artist": "Copia de Philippe de Champaigne",
    "year": "1850-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Joanna_de_Chantal.jpg",
    "license": "Public domain",
    "focus": "43% 50%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.374
    ]
  },
  {
    "keys": [
      "saint:ponciano-e-hipolito"
    ],
    "src": "/art/saint-ponciano-e-hipolito.webp",
    "title": "Santos Ponciano e Hipólito",
    "artist": "Oleografia Panigati e Meneghini Milano",
    "year": "1879",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pontianus._Ponziano,_santo_e_papa.jpg",
    "license": "CC0",
    "focus": "56% 55%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.373
    ]
  },
  {
    "keys": [
      "saint:maximiliano-kolbe"
    ],
    "src": "/art/saint-maximiliano-kolbe.webp",
    "title": "San Maximiliano María Kolbe",
    "artist": "Anónimo",
    "year": "1940",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fr.Maximilian_Kolbe_1939.jpg",
    "license": "Public domain",
    "focus": "50% 43%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.404
    ]
  },
  {
    "keys": [
      "saint:esteban-de-hungria"
    ],
    "src": "/art/saint-esteban-de-hungria.webp",
    "title": "San Esteban de Hungría",
    "artist": "Anónimo",
    "year": "1930",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:StefanIHongarije.jpeg",
    "license": "Public domain",
    "focus": "65% 28%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.29
    ]
  },
  {
    "keys": [
      "saint:bernardo-de-claraval"
    ],
    "src": "/art/saint-bernardo-de-claraval.webp",
    "title": "San Bernardo de Claraval",
    "artist": "Juan Carreño de Miranda",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_Virgen_lactante_con_san_Bernardo_-_Juan_Carre%C3%B1o_de_Miranda.jpg",
    "license": "Public domain",
    "focus": "60% 34%",
    "ratio": 0.8,
    "poi": [
      0.6,
      0.382
    ]
  },
  {
    "keys": [
      "saint:pio-x"
    ],
    "src": "/art/saint-pio-x.webp",
    "title": "San Pío X",
    "artist": "Anónimo",
    "year": "1914",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pius_X,_by_Ernest_Walter_Histed_(retouched).jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.43,
      0.268
    ]
  },
  {
    "keys": [
      "saint:bartolome-apostol"
    ],
    "src": "/art/saint-bartolome-apostol.webp",
    "title": "San Bartolomé, apóstol",
    "artist": "Jusepe de Ribera",
    "year": "1643",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Circle_of_Jusepe_de_Ribera_-_Saint_Bartholomew,_1961.1.52,_1643.jpg",
    "license": "Public domain",
    "focus": "62% 55%",
    "ratio": 0.831,
    "poi": [
      0.47,
      0.29
    ]
  },
  {
    "keys": [
      "saint:jose-de-calasanz"
    ],
    "src": "/art/saint-jose-de-calasanz.webp",
    "title": "San José de Calasanz",
    "artist": "Francisco Jover y Casanova",
    "year": "1879",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Jos%C3%A9_de_Calasanz_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "43% 34%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.42
    ]
  },
  {
    "keys": [
      "saint:luis-ix-de-francia"
    ],
    "src": "/art/saint-luis-ix-de-francia.webp",
    "title": "San Luis de Francia",
    "artist": "Anónimo",
    "year": "1250-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saintlouis.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.439
    ]
  },
  {
    "keys": [
      "saint:monica-de-hipona"
    ],
    "src": "/art/saint-monica-de-hipona.webp",
    "title": "Santa Mónica",
    "artist": "Piero della Francesca",
    "year": "1455",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Piero,_santa_monaca.jpg",
    "license": "Public domain",
    "focus": "59% 55%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.245
    ]
  },
  {
    "keys": [
      "saint:agustin-de-hipona"
    ],
    "src": "/art/saint-agustin-de-hipona.webp",
    "title": "San Agustín de Hipona",
    "artist": "Philippe de Champaigne",
    "year": "1645",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Augustine_by_Philippe_de_Champaigne.jpg",
    "license": "Public domain",
    "focus": "40% 55%",
    "ratio": 0.8,
    "poi": [
      0.56,
      0.194
    ]
  },
  {
    "keys": [
      "saint:gregorio-magno"
    ],
    "src": "/art/saint-gregorio-magno.webp",
    "title": "San Gregorio Magno",
    "artist": "Anónimo",
    "year": "1150-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pope_Gregory_I_illustration.jpg",
    "license": "Public domain",
    "focus": "40% 55%",
    "ratio": 0.799,
    "poi": [
      0.49,
      0.23
    ]
  },
  {
    "keys": [
      "saint:juan-crisostomo"
    ],
    "src": "/art/saint-juan-crisostomo.webp",
    "title": "San Juan Crisóstomo",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Johnchrysostom.jpg",
    "license": "Public domain",
    "focus": "59% 44%",
    "ratio": 0.842,
    "poi": [
      0.51,
      0.16
    ]
  },
  {
    "keys": [
      "saint:cornelio-papa"
    ],
    "src": "/art/saint-cornelio-papa.webp",
    "title": "San Cornelio",
    "artist": "Master of Messkirch",
    "year": "1535",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Heiliger_Cornelius.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.62,
      0.38
    ]
  },
  {
    "keys": [
      "saint:cipriano-de-cartago"
    ],
    "src": "/art/saint-cipriano-de-cartago.webp",
    "title": "San Cipriano de Cartago",
    "artist": "Master of Messkirch",
    "year": "1535",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Heiliger_Cyprianus.jpg",
    "license": "Public domain",
    "focus": "35% 37%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.307
    ]
  },
  {
    "keys": [
      "saint:roberto-belarmino"
    ],
    "src": "/art/saint-roberto-belarmino.webp",
    "title": "San Roberto Belarmino",
    "artist": "Anónimo",
    "year": "1622",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Portret_van_kardinaal_Robertus_Bellarminus,_onbekend,_schilderij,_Museum_Plantin-Moretus_(Antwerpen)_-_MPM_V_IV_110_(cropped).jpg",
    "license": "CC0",
    "focus": "43% 40%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.426
    ]
  },
  {
    "keys": [
      "saint:hildegarda-de-bingen"
    ],
    "src": "/art/saint-hildegarda-de-bingen.webp",
    "title": "Santa Hildegarda de Bingen",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hildegard_von_Bingen.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.4,
      0.278
    ]
  },
  {
    "keys": [
      "saint:andres-kim-y-companeros"
    ],
    "src": "/art/saint-andres-kim-y-companeros.webp",
    "title": "San Andrés Kim Taegon, san Pablo Chong Hasang y compañeros",
    "artist": "Paris Foreign Missions Society",
    "year": "1924-1920",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:V%C3%A9n%C3%A9rable_Andr%C3%A9_Kim,_photographie_d%E2%80%99une_peinture_%C3%A0_l%E2%80%99huile_de_Tjyang_Louis_-_1920.jpg",
    "license": "Public domain",
    "focus": "62% 55%",
    "ratio": 0.8
  },
  {
    "keys": [
      "saint:mateo-apostol"
    ],
    "src": "/art/saint-mateo-apostol.webp",
    "title": "San Mateo, apóstol y evangelista",
    "artist": "Anthony van Dyck",
    "year": "1618",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Anthony_van_Dyck_-_Heilige_Matheus_-_RH.LBI.2016.006.1_-_Rubenshuis.jpg",
    "license": "Public domain",
    "focus": "43% 27%",
    "ratio": 0.819,
    "poi": [
      0.47,
      0.3
    ]
  },
  {
    "keys": [
      "saint:pio-de-pietrelcina"
    ],
    "src": "/art/saint-pio-de-pietrelcina.webp",
    "title": "San Pío de Pietrelcina",
    "artist": "Placido Bux",
    "year": "1919",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Padre-Pio-young.jpg",
    "license": "Public domain",
    "focus": "46% 22%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.266
    ]
  },
  {
    "keys": [
      "saint:vicente-de-paul"
    ],
    "src": "/art/saint-vicente-de-paul.webp",
    "title": "San Vicente de Paúl",
    "artist": "Simon François de Tours (1606-1671)",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Simon_Fran%C3%A7ois_de_Tours_-_Portrait_Vincent_de_Paul_(4x5_cropped).jpeg",
    "license": "Public domain",
    "focus": "46% 37%",
    "ratio": 0.807,
    "poi": [
      0.49,
      0.36
    ]
  },
  {
    "keys": [
      "saint:lorenzo-ruiz-y-companeros"
    ],
    "src": "/art/saint-lorenzo-ruiz-y-companeros.webp",
    "title": "San Lorenzo Ruiz y compañeros",
    "artist": "Judgefloro",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:03973jfCubao_Cathedral_Interior_Quezon_Cityfvf_09_(cropped).jpg",
    "license": "Public domain",
    "focus": "65% 34%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.238
    ]
  },
  {
    "keys": [
      "saint:jeronimo-de-estridon"
    ],
    "src": "/art/saint-jeronimo-de-estridon.webp",
    "title": "San Jerónimo",
    "artist": "Francisco de Zurbarán",
    "year": "1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n_041.jpg",
    "license": "CC0",
    "focus": "46% 28%",
    "ratio": 0.8,
    "poi": [
      0.74,
      0.224
    ]
  },
  {
    "keys": [
      "saint:bruno-de-colonia"
    ],
    "src": "/art/saint-bruno-de-colonia.webp",
    "title": "San Bruno",
    "artist": "Jacques Callot",
    "year": "1636",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Bruno,_Carthusian_Monk_Met_DP891147.jpg",
    "license": "CC0",
    "focus": "56% 40%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.329
    ]
  },
  {
    "keys": [
      "saint:dionisio-y-companeros"
    ],
    "src": "/art/saint-dionisio-y-companeros.webp",
    "title": "San Dionisio y compañeros",
    "artist": "Jean Bourdichon",
    "year": "1475",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:StDenis.jpg",
    "license": "Public domain",
    "focus": "53% 55%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.456
    ]
  },
  {
    "keys": [
      "saint:jenaro"
    ],
    "src": "/art/saint-jenaro.webp",
    "title": "San Jenaro",
    "artist": "Louis Finson",
    "year": "1610",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Januarius.jpg",
    "license": "Public domain",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.41,
      0.229
    ]
  },
  {
    "keys": [
      "saint:cosme-y-damian"
    ],
    "src": "/art/saint-cosme-y-damian.webp",
    "title": "Santos Cosme y Damián",
    "artist": "Jean Bourdichon",
    "year": "1503–1508",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_C%C3%B4me_%26_Saint_Damien_Grandes_Heures_Anne_de_Bretagne_XVIe.jpg",
    "license": "Public domain",
    "focus": "35% 46%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.403
    ]
  },
  {
    "keys": [
      "saint:venceslao"
    ],
    "src": "/art/saint-venceslao.webp",
    "title": "San Venceslao",
    "artist": "Anónimo",
    "year": "1370",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Votivni_obraz_Ocko_-_Vaclav.jpg",
    "license": "Public domain",
    "focus": "43% 44%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.572
    ]
  },
  {
    "keys": [
      "saint:juan-leonardi"
    ],
    "src": "/art/saint-juan-leonardi.webp",
    "title": "San Juan Leonardi",
    "artist": "Emmanuel Laffon",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:SaintJeanLeonardi02.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.61,
      0.396
    ]
  },
  {
    "keys": [
      "saint:luis-beltran"
    ],
    "src": "/art/saint-luis-beltran.webp",
    "title": "San Luis Beltrán",
    "artist": "Francisco de Zurbarán",
    "year": "1640",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Louis_Bertrand.jpg",
    "license": "Public domain",
    "focus": "35% 43%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.163
    ]
  },
  {
    "keys": [
      "saint:juan-xxiii"
    ],
    "src": "/art/saint-juan-xxiii.webp",
    "title": "San Juan XXIII",
    "artist": "De Agostini Editore",
    "year": "1958",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ioannes_XXIII,_by_De_Agostini,_1958%E2%80%931963.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.336
    ]
  },
  {
    "keys": [
      "saint:calixto-i"
    ],
    "src": "/art/saint-calixto-i.webp",
    "title": "San Calixto I",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Fresco_of_Pope_Callixtus_I_-_Basilica_of_Saint_Paul_Outside_the_Walls_(Before_1823).jpg",
    "license": "Public domain",
    "focus": "41% 55%",
    "ratio": 1.009,
    "poi": [
      0.5,
      0.43
    ]
  },
  {
    "keys": [
      "saint:teresa-de-jesus"
    ],
    "src": "/art/saint-teresa-de-jesus.webp",
    "title": "Santa Teresa de Jesús",
    "artist": "Peter Paul Rubens",
    "year": "1615",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Peter_Paul_Rubens_138.jpg",
    "license": "Public domain",
    "focus": "47% 37%",
    "ratio": 1.009,
    "poi": [
      0.48,
      0.29
    ]
  },
  {
    "keys": [
      "saint:ignacio-de-antioquia"
    ],
    "src": "/art/saint-ignacio-de-antioquia.webp",
    "title": "San Ignacio de Antioquía",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hosios_Loukas_(south_west_chapel,_south_side)_-_Ignatios.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.274
    ]
  },
  {
    "keys": [
      "saint:lucas-evangelista"
    ],
    "src": "/art/saint-lucas-evangelista.webp",
    "title": "San Lucas, evangelista",
    "artist": "Petr Ivanov",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Luke_Evangelist.png",
    "license": "Public domain",
    "focus": "35% 50%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.284
    ]
  },
  {
    "keys": [
      "saint:pablo-de-la-cruz"
    ],
    "src": "/art/saint-pablo-de-la-cruz.webp",
    "title": "San Pablo de la Cruz",
    "artist": "Plet philippe",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Paul_de_la_croix.jpg",
    "license": "Public domain",
    "focus": "43% 22%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.309
    ]
  },
  {
    "keys": [
      "saint:laura-montoya"
    ],
    "src": "/art/saint-laura-montoya.webp",
    "title": "Santa Laura Montoya",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:SANTA_LAURA.jpg",
    "license": "Public domain",
    "focus": "46% 27%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.388
    ]
  },
  {
    "keys": [
      "saint:juan-pablo-ii"
    ],
    "src": "/art/saint-juan-pablo-ii.webp",
    "title": "San Juan Pablo II",
    "artist": "Photo by White House",
    "year": "1991",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:George_H_W_Bush_and_Pope_John_Paul_II_(cropped).jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.228
    ]
  },
  {
    "keys": [
      "saint:juan-de-capistrano"
    ],
    "src": "/art/saint-juan-de-capistrano.webp",
    "title": "San Juan de Capistrano",
    "artist": "Anónimo",
    "year": "1470",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:82Johannes_von_Capestrano.jpg",
    "license": "Public domain",
    "focus": "65% 47%",
    "ratio": 0.8,
    "poi": [
      0.33,
      0.37
    ]
  },
  {
    "keys": [
      "saint:antonio-maria-claret"
    ],
    "src": "/art/saint-antonio-maria-claret.webp",
    "title": "San Antonio María Claret",
    "artist": "Cesc2003",
    "year": "1860",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Antonio_Mar%C3%ADa_Claret,_c.1860.jpg",
    "license": "Public domain",
    "focus": "35% 47%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.229
    ]
  },
  {
    "keys": [
      "saint:jose-gregorio-hernandez"
    ],
    "src": "/art/saint-jose-gregorio-hernandez.webp",
    "title": "San José Gregorio Hernández",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jos%C3%A9_Gregorio_Hern%C3%A1ndez.jpg",
    "license": "Public domain",
    "focus": "46% 22%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.203
    ]
  },
  {
    "keys": [
      "saint:carlos-borromeo"
    ],
    "src": "/art/saint-carlos-borromeo.webp",
    "title": "San Carlos Borromeo",
    "artist": "Giovanni Ambrogio Figino",
    "year": "1575",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Carlo_Borromeo.jpg",
    "license": "Public domain",
    "focus": "53% 55%",
    "ratio": 0.867,
    "poi": [
      0.37,
      0.5
    ]
  },
  {
    "keys": [
      "saint:leon-magno"
    ],
    "src": "/art/saint-leon-magno.webp",
    "title": "San León Magno",
    "artist": "Francisco Herrera the Younger",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Herrera_mozo_San_Le%C3%B3n_magno_Lienzo._%C3%93valo._164_x_105_cm._Museo_del_Prado.png",
    "license": "Public domain",
    "focus": "46% 22%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.389
    ]
  },
  {
    "keys": [
      "saint:martin-de-tours"
    ],
    "src": "/art/saint-martin-de-tours.webp",
    "title": "San Martín de Tours",
    "artist": "Simone Martini",
    "year": "1322-1326",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Simone_Martini_040.jpg",
    "license": "Public domain",
    "focus": "37% 22%",
    "ratio": 0.816,
    "poi": [
      0.42,
      0.43
    ]
  },
  {
    "keys": [
      "saint:josafat-kuncewicz"
    ],
    "src": "/art/saint-josafat-kuncewicz.webp",
    "title": "San Josafat Kuncewicz",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:JKuncewicz.jpg",
    "license": "Public domain",
    "focus": "46% 22%",
    "ratio": 0.865,
    "poi": [
      0.48,
      0.31
    ]
  },
  {
    "keys": [
      "saint:alberto-magno"
    ],
    "src": "/art/saint-alberto-magno.webp",
    "title": "San Alberto Magno",
    "artist": "Tommaso da Modena",
    "year": "1352",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Tommaso_da_modena,_ritratti_di_domenicani_(vescovo)_1352_150cm,_treviso,_ex_convento_di_san_niccol%C3%B2,_sala_del_capitolo.jpg",
    "license": "Public domain",
    "focus": "56% 47%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.245
    ]
  },
  {
    "keys": [
      "saint:isabel-de-hungria"
    ],
    "src": "/art/saint-isabel-de-hungria.webp",
    "title": "Santa Isabel de Hungría",
    "artist": "Rhenish Master ca. 1330",
    "year": "1330",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Wings_of_the_Altenberg_Altarpiece_(SM_sg358-361)_(Elizabeth_of_Thuringia).png",
    "license": "PDM-owner",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.254
    ]
  },
  {
    "keys": [
      "saint:cecilia-de-roma"
    ],
    "src": "/art/saint-cecilia-de-roma.webp",
    "title": "Santa Cecilia",
    "artist": "Simon Vouet",
    "year": "1626",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Vouet,_Simon_-_Saint_Cecilia_-_c._1626.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.208
    ]
  },
  {
    "keys": [
      "saint:miguel-agustin-pro"
    ],
    "src": "/art/saint-miguel-agustin-pro.webp",
    "title": "Beato Miguel Agustín Pro",
    "artist": "Anónimo",
    "year": "1927-11",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Miguel_Agustin_Pro_(1891-1927).jpg",
    "license": "Public domain",
    "focus": "40% 22%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.412
    ]
  },
  {
    "keys": [
      "saint:catalina-de-alejandria"
    ],
    "src": "/art/saint-catalina-de-alejandria.webp",
    "title": "Santa Catalina de Alejandría",
    "artist": "Caravaggio",
    "year": "1595-1596",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Michelangelo_Caravaggio_060.jpg",
    "license": "Public domain",
    "focus": "53% 31%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.198
    ]
  },
  {
    "keys": [
      "saint:andres-apostol"
    ],
    "src": "/art/saint-andres-apostol.webp",
    "title": "San Andrés, apóstol",
    "artist": "Peter Paul Rubens",
    "year": "1611",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rubens_apostel_andreas_grt.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.4,
      0.184
    ]
  },
  {
    "keys": [
      "saint:gertrudis-la-grande"
    ],
    "src": "/art/saint-gertrudis-la-grande.webp",
    "title": "Santa Gertrudis la Grande",
    "artist": "Miguel Cabrera",
    "year": "1763",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Miguel_Cabrera,_Santa_Gertrudis,_1763_Mexico.jpg",
    "license": "Public domain",
    "focus": "56% 55%",
    "ratio": 0.816,
    "poi": [
      0.53,
      0.29
    ]
  },
  {
    "keys": [
      "saint:clemente-i"
    ],
    "src": "/art/saint-clemente-i.webp",
    "title": "San Clemente I",
    "artist": "Anónimo",
    "year": "1000",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Clemens_Romanus.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.28
    ]
  },
  {
    "keys": [
      "saint:columbano"
    ],
    "src": "/art/saint-columbano.webp",
    "title": "San Columbano",
    "artist": "Anónimo",
    "year": "1850-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Colombano.jpg",
    "license": "Public domain",
    "focus": "43% 55%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.205
    ]
  },
  {
    "keys": [
      "saint:francisco-javier"
    ],
    "src": "/art/saint-francisco-javier.webp",
    "title": "San Francisco Javier",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Franciscus_de_Xabier.jpg",
    "license": "Public domain",
    "focus": "65% 28%",
    "ratio": 0.8,
    "poi": [
      0.41,
      0.306
    ]
  },
  {
    "keys": [
      "saint:juan-damasceno"
    ],
    "src": "/art/saint-juan-damasceno.webp",
    "title": "San Juan Damasceno",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Athonite_Fresco_Icon_of_Saint_John_of_Damascus_2.jpg",
    "license": "Public domain",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.169
    ]
  },
  {
    "keys": [
      "saint:nicolas-de-bari"
    ],
    "src": "/art/saint-nicolas-de-bari.webp",
    "title": "San Nicolás de Mira",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St_Nicholas_Icon_Sinai_13th_century.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.349
    ]
  },
  {
    "keys": [
      "saint:damaso-i"
    ],
    "src": "/art/saint-damaso-i.webp",
    "title": "San Dámaso I",
    "artist": "Anónimo",
    "year": "1150",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pope_Damasus.jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 0.8
  },
  {
    "keys": [
      "saint:lucia-de-siracusa"
    ],
    "src": "/art/saint-lucia-de-siracusa.webp",
    "title": "Santa Lucía de Siracusa",
    "artist": "Francisco de Zurbarán",
    "year": "1625",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francisco_de_Zurbar%C3%A1n,_Saint_Lucy,_c._1625-1630,_NGA_12209.jpg",
    "license": "CC0",
    "focus": "35% 55%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.221
    ]
  },
  {
    "keys": [
      "saint:juan-de-la-cruz"
    ],
    "src": "/art/saint-juan-de-la-cruz.webp",
    "title": "San Juan de la Cruz",
    "artist": "Anónimo",
    "year": "1656",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Zurbar%C3%A1n_(atribuido)-John_of_the_Cross-1656.jpg",
    "license": "Public domain",
    "focus": "43% 31%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.183
    ]
  },
  {
    "keys": [
      "saint:pedro-canisio"
    ],
    "src": "/art/saint-pedro-canisio.webp",
    "title": "San Pedro Canisio",
    "artist": "Anónimo",
    "year": "1699",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Petrus_Canisius.jpg",
    "license": "Public domain",
    "focus": "40% 22%",
    "ratio": 0.8,
    "poi": [
      0.36,
      0.538
    ]
  },
  {
    "keys": [
      "saint:esteban-protomartir"
    ],
    "src": "/art/saint-esteban-protomartir.webp",
    "title": "San Esteban, protomártir",
    "artist": "Carlo Crivelli",
    "year": "1476",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Stephen_(Carlo_Crivelli).jpg",
    "license": "Public domain",
    "focus": "37% 31%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.355
    ]
  },
  {
    "keys": [
      "saint:juan-evangelista"
    ],
    "src": "/art/saint-juan-evangelista.webp",
    "title": "San Juan, apóstol y evangelista",
    "artist": "Peter Paul Rubens",
    "year": "1610",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Rubens_apostel_johannes_grt.jpg",
    "license": "Public domain",
    "focus": "65% 50%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.221
    ]
  },
  {
    "keys": [
      "saint:santos-inocentes"
    ],
    "src": "/art/saint-santos-inocentes.webp",
    "title": "Los santos Inocentes",
    "artist": "Creator:Kerald (Meister des Codex Egberti)",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Kerald_(Meister_des_Codex_Egberti)_001.jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 1.292,
    "poi": [
      0.35,
      0.57
    ]
  },
  {
    "keys": [
      "saint:silvestre-i"
    ],
    "src": "/art/saint-silvestre-i.webp",
    "title": "San Silvestre I",
    "artist": "Anónimo",
    "year": "1247",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Unknown_painter_-_The_Donation_of_Constantine_-_WGA23883.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 1.334,
    "poi": [
      0.428,
      0.27
    ]
  },
  {
    "keys": [
      "saint:sebastian-de-aparicio"
    ],
    "src": "/art/saint-sebastian-de-aparicio.webp",
    "title": "Beato Sebastián de Aparicio",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:La_visi%C3%B3n_de_Sebasti%C3%A1n_de_Aparicio,_de_Mariano_Salvador_Maella_(Museo_del_Prado).jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.69,
      0.466
    ]
  },
  {
    "keys": [
      "saint:epifania-del-senor"
    ],
    "src": "/art/saint-epifania-del-senor.webp",
    "title": "La Epifanía del Señor",
    "artist": "Domenico Ghirlandaio",
    "year": "1488",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Adoration_of_the_Magi_Spedale_degli_Innocenti.jpg",
    "license": "Public domain",
    "focus": "56% 34%",
    "ratio": 0.844,
    "poi": [
      0.64,
      0.65
    ]
  },
  {
    "keys": [
      "saint:dedicacion-santa-maria-la-mayor"
    ],
    "src": "/art/saint-dedicacion-santa-maria-la-mayor.webp",
    "title": "Dedicación de la Basílica de Santa María la Mayor",
    "artist": "LossRom",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Salus_Populi_Romani_after_restoration.jpg",
    "license": "Public domain",
    "focus": "65% 22%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.3
    ]
  },
  {
    "keys": [
      "saint:nuestra-senora-de-los-dolores"
    ],
    "src": "/art/saint-nuestra-senora-de-los-dolores.webp",
    "title": "Nuestra Señora de los Dolores",
    "artist": "Taller de Dieric Bouts",
    "year": "1468",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Workshop_of_Dirk_Bouts_-_Mater_Dolorosa_NG_711.jpg",
    "license": "Public domain",
    "focus": "59% 22%",
    "ratio": 0.8,
    "poi": [
      0.6,
      0.396
    ]
  },
  {
    "keys": [
      "saint:natividad-de-maria"
    ],
    "src": "/art/saint-natividad-de-maria.webp",
    "title": "Natividad de la Virgen María",
    "artist": "Francesco Solimena",
    "year": "1690",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Birth_of_the_Virgin_MET_DT11676.jpg",
    "license": "CC0",
    "focus": "35% 55%",
    "ratio": 0.829,
    "poi": [
      0.59,
      0.38
    ]
  },
  {
    "keys": [
      "saint:santisimo-nombre-de-maria"
    ],
    "src": "/art/saint-santisimo-nombre-de-maria.webp",
    "title": "Santísimo Nombre de María",
    "artist": "Giovanni Battista Salvi da Sassoferrato",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:The_Virgin_praying_(Sassoferrato_(eg._Giovanni_Battista_Salvi))_-_Nationalmuseum_-_19839.tif",
    "license": "Public domain",
    "focus": "43% 55%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.454
    ]
  },
  {
    "keys": [
      "saint:immaculate-heart"
    ],
    "src": "/art/saint-immaculate-heart.webp",
    "title": "Inmaculado Corazón de María",
    "artist": "Carl Josef Ruff jr., Winklarn, Bayerischer Wald",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Carl_Josef_Ruff_jr_Herz_Mariens_2_c1900.jpg",
    "license": "Public domain",
    "focus": "46% 34%",
    "ratio": 0.813,
    "poi": [
      0.46,
      0.26
    ]
  },
  {
    "keys": [
      "saint:todos-los-santos"
    ],
    "src": "/art/saint-todos-los-santos.webp",
    "title": "Todos los Santos",
    "artist": "Albrecht Dürer",
    "year": "1511",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albrecht_D%C3%BCrer_-_Adoration_of_the_Trinity_(Landauer_Altar)_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "65% 25%",
    "ratio": 0.914,
    "poi": [
      0.54,
      0.59
    ]
  },
  {
    "keys": [
      "saint:dedicacion-basilicas-pedro-y-pablo"
    ],
    "src": "/art/saint-dedicacion-basilicas-pedro-y-pablo.webp",
    "title": "Dedicación de las Basílicas de San Pedro y San Pablo",
    "artist": "El Greco",
    "year": "1592",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_%D0%90%D0%BF%D0%BE%D1%81%D1%82%D0%BE%D0%BB%D1%8B_%D0%9F%D0%B5%D1%82%D1%80_%D0%B8_%D0%9F%D0%B0%D0%B2%D0%B5%D0%BB_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "35% 55%",
    "ratio": 0.854,
    "poi": [
      0.45,
      0.25
    ]
  },
  {
    "keys": [
      "saint:nuestra-senora-de-loreto"
    ],
    "src": "/art/saint-nuestra-senora-de-loreto.webp",
    "title": "Nuestra Señora de Loreto",
    "artist": "Caravaggio",
    "year": "1604-1606",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Madonna_di_Loreto-Caravaggio_(c.1604-6).jpg",
    "license": "Public domain",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.301
    ]
  },
  {
    "keys": [
      "saint:medalla-milagrosa"
    ],
    "src": "/art/saint-medalla-milagrosa.webp",
    "title": "La aparición de la Virgen de la Medalla Milagrosa (París, 1830)",
    "artist": "Alois Gege",
    "year": "s. XIX",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Gege_Erscheinung_der_Hl_Maria_zu_Paris_1830_Hinterglasbild_19Jh.jpg",
    "license": "Public domain",
    "focus": "60% 35%",
    "ratio": 0.8,
    "poi": [
      0.73,
      0.316
    ]
  },
  {
    "keys": [
      "saint:santisimo-nombre-de-jesus"
    ],
    "src": "/art/saint-santisimo-nombre-de-jesus.webp",
    "title": "El Santísimo Nombre de Jesús",
    "artist": "El Greco",
    "year": "h. 1578-1580",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:El_Greco_-_The_Adoration_of_the_Name_of_Jesus_-_WGA10433.jpg",
    "license": "Public domain",
    "focus": "59% 22%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.324
    ]
  },
  {
    "keys": [
      "saint:raimundo-de-penafort"
    ],
    "src": "/art/saint-raimundo-de-penafort.webp",
    "title": "San Raimundo de Peñafort",
    "artist": "José Puiggarí",
    "year": "1861",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Ramon_de_Pe%C3%B1afort_admirms_James_I_of_Aragon_and_Teresa_Vidaure,_c._1255.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 1.333,
    "poi": [
      0.437,
      0.44
    ]
  },
  {
    "keys": [
      "saint:timoteo"
    ],
    "src": "/art/saint-timoteo.webp",
    "title": "San Timoteo",
    "artist": "Jacques Callot",
    "year": "1636",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Timothy_Met_DP890815.jpg",
    "license": "CC0",
    "focus": "35% 55%",
    "ratio": 0.8
  },
  {
    "keys": [
      "saint:jose-sanchez-del-rio"
    ],
    "src": "/art/saint-jose-sanchez-del-rio.webp",
    "title": "San José Luis Sánchez del Río",
    "artist": "OscarM19B",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:SanJoseSanchez.png",
    "license": "CC0",
    "focus": "50% 37%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.499
    ]
  },
  {
    "keys": [
      "saint:toribio-romo-gonzalez"
    ],
    "src": "/art/saint-toribio-romo-gonzalez.webp",
    "title": "Santo Toribio Romo González",
    "artist": "FranchiscoPersuaJal",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santo_Toribio_Romo_Gonzalez.jpg",
    "license": "Public domain",
    "focus": "50% 22%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.206
    ]
  },
  {
    "keys": [
      "saint:luis-maria-grignion-de-montfort"
    ],
    "src": "/art/saint-luis-maria-grignion-de-montfort.webp",
    "title": "San Luis María Grignion de Montfort",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:%D0%9B%D1%8E%D0%B4%D0%BE%D0%B2%D0%B8%D0%BA_%D0%9C%D0%B0%D1%80%D0%B8%D1%8F_%D0%93%D1%80%D0%B8%D0%BD%D1%8C%D0%BE%D0%BD_%D0%B4%D0%B5_%D0%9C%D0%BE%D0%BD%D1%84%D0%BE%D1%80.jpg",
    "license": "Public domain",
    "focus": "40% 30%",
    "ratio": 0.799,
    "poi": [
      0.51,
      0.3
    ]
  },
  {
    "keys": [
      "saint:felipe-neri"
    ],
    "src": "/art/saint-felipe-neri.webp",
    "title": "San Felipe Neri",
    "artist": "Pedro Ruiz González",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Aparici%C3%B3n_de_la_Virgen_con_el_Ni%C3%B1o_a_san_Felipe_Neri_-_Pedro_Ruiz_Gonz%C3%A1lez.jpg",
    "license": "Public domain",
    "focus": "50% 22%",
    "ratio": 1.327,
    "poi": [
      0.44,
      0.11
    ]
  },
  {
    "keys": [
      "saint:pancracio"
    ],
    "src": "/art/saint-pancracio.webp",
    "title": "San Pancracio",
    "artist": "Anónimo",
    "year": "1981",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Pancratius_van_Rome_(tg-uact-1094).jpg",
    "license": "CC0",
    "focus": "65% 22%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.196
    ]
  },
  {
    "keys": [
      "saint:jose-obrero"
    ],
    "src": "/art/saint-jose-obrero.webp",
    "title": "San José Obrero",
    "artist": "Guido Reni",
    "year": "1620",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Reni_-_St_Joseph_and_Child_Jesus,_circa_1635,_%D0%93%D0%AD-58.jpg",
    "license": "Public domain",
    "focus": "40% 47%",
    "ratio": 0.819,
    "poi": [
      0.33,
      0.32
    ]
  },
  {
    "keys": [
      "saint:agustin-zhao-rong-y-companeros"
    ],
    "src": "/art/saint-agustin-zhao-rong-y-companeros.webp",
    "title": "Santos Agustín Zhao Rong y compañeros, mártires",
    "artist": "Judgefloro",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Augustine_Tchao.png",
    "license": "CC0",
    "focus": "59% 31%",
    "ratio": 1.038,
    "poi": [
      0.56,
      0.33
    ]
  },
  {
    "keys": [
      "saint:simon-el-zelote"
    ],
    "src": "/art/saint-simon-el-zelote.webp",
    "title": "San Simón, apóstol",
    "artist": "Jusepe de Ribera",
    "year": "1630",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ribera-san_simon.jpg",
    "license": "Public domain",
    "focus": "40% 22%",
    "ratio": 0.826,
    "poi": [
      0.46,
      0.2
    ]
  },
  {
    "keys": [
      "saint:john-henry-newman"
    ],
    "src": "/art/saint-john-henry-newman.webp",
    "title": "San John Henry Newman",
    "artist": "Herbert Rose Barraud",
    "year": "1887",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cardinal_Newman_Portrait_(cropped).jpg",
    "license": "Public domain",
    "focus": "62% 34%",
    "ratio": 0.8,
    "poi": [
      0.68,
      0.382
    ]
  },
  {
    "keys": [
      "saint:luisa-de-marillac"
    ],
    "src": "/art/saint-luisa-de-marillac.webp",
    "title": "Santa Luisa de Marillac",
    "artist": "Anónimo",
    "year": "1660",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Anonymous_-_Portrait_de_Louise_Legras,_n%C3%A9e_de_Marillac_(1591-1622)._-_P849_-_Mus%C3%A9e_Carnavalet.jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.388
    ]
  },
  {
    "keys": [
      "saint:vicente-ferrer"
    ],
    "src": "/art/saint-vicente-ferrer.webp",
    "title": "San Vicente Ferrer",
    "artist": "Alonso Cano",
    "year": "1644",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Alonso_Cano_Valencia.JPG",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.368
    ]
  },
  {
    "keys": [
      "saint:adalberto-de-praga"
    ],
    "src": "/art/saint-adalberto-de-praga.webp",
    "title": "San Adalberto de Praga",
    "artist": "Wojciech Gerson",
    "year": "1887",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Wojciech_Gerson_-_%C5%9Awi%C4%99ty_Wojciech_1887.jpg",
    "license": "Public domain",
    "focus": "53% 50%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.132
    ]
  },
  {
    "keys": [
      "saint:marta-maria-y-lazaro"
    ],
    "src": "/art/saint-marta-maria-y-lazaro.webp",
    "title": "Santos Marta, María y Lázaro",
    "artist": "Johannes Vermeer",
    "year": "1654",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Johannes_(Jan)_Vermeer_-_Christ_in_the_House_of_Martha_and_Mary_-_Google_Art_Project.jpg",
    "license": "Public domain",
    "focus": "43% 41%",
    "ratio": 0.865,
    "poi": [
      0.66,
      0.18
    ]
  },
  {
    "keys": [
      "saint:juan-maria-vianney"
    ],
    "src": "/art/saint-juan-maria-vianney.webp",
    "title": "San Juan María Vianney",
    "artist": "George Desvallières",
    "year": "1920",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Jean-Marie_Vianney.png",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.319
    ]
  },
  {
    "keys": [
      "saint:alberto-hurtado"
    ],
    "src": "/art/saint-alberto-hurtado.webp",
    "title": "San Alberto Hurtado",
    "artist": "Anónimo",
    "year": "1923",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Padre_Alberto_Hurtado_en_el_noviciado_de_Chill%C3%A1n,_ca._1923.jpg",
    "license": "CC0",
    "focus": "65% 22%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.482
    ]
  },
  {
    "keys": [
      "saint:ambrosio-de-milan"
    ],
    "src": "/art/saint-ambrosio-de-milan.webp",
    "title": "San Ambrosio de Milán",
    "artist": "Matthias Stom",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Matthias_Stom_-_St_Ambrose_-_WGA21804.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 1.333,
    "poi": [
      0.455,
      0.35
    ]
  },
  {
    "keys": [
      "saint:tomas-becket"
    ],
    "src": "/art/saint-tomas-becket.webp",
    "title": "Santo Tomás Becket",
    "artist": "Thomas Stothard",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Thomas_Stothard_(1755-1834)_-_The_Martyrdom_of_St_Thomas_Becket_-_CANCM-1988.51_-_Canterbury_Museums_and_Galleries.jpg",
    "license": "Public domain",
    "focus": "35% 40%",
    "ratio": 0.822,
    "poi": [
      0.46,
      0.4
    ]
  },
  {
    "keys": [
      "saint:juan-de-brebeuf-isaac-jogues-y-companeros"
    ],
    "src": "/art/saint-juan-de-brebeuf-isaac-jogues-y-companeros.webp",
    "title": "Santos Juan de Brébeuf e Isaac Jogues y compañeros",
    "artist": "J. Boyes",
    "year": "1907",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St_Isaac_Jogues.jpg",
    "license": "Public domain",
    "focus": "50% 31%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.431
    ]
  },
  {
    "keys": [
      "saint:margarita-de-escocia"
    ],
    "src": "/art/saint-margarita-de-escocia.webp",
    "title": "Santa Margarita de Escocia",
    "artist": "Karl Parsons",
    "year": "1915-01",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Karl_Parsons_St._Margaret_window,_St_Giles_Cathedral.jpg",
    "license": "Public domain",
    "focus": "65% 44%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.363
    ]
  },
  {
    "keys": [
      "saint:gregorio-de-narek"
    ],
    "src": "/art/saint-gregorio-de-narek.webp",
    "title": "San Gregorio de Narek",
    "artist": "MarshallBagramyan",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Grigor_Narekatsi_1.jpg",
    "license": "Public domain",
    "focus": "65% 53%",
    "ratio": 0.801,
    "poi": [
      0.54,
      0.217
    ]
  },
  {
    "keys": [
      "saint:gregorio-nacianceno"
    ],
    "src": "/art/saint-gregorio-nacianceno.webp",
    "title": "San Gregorio Nacianceno",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Sv_Gr_Bogoslov_Simonopetra_kr18v.jpg",
    "license": "Public domain",
    "focus": "65% 55%",
    "ratio": 0.799
  },
  {
    "keys": [
      "saint:basilio-magno"
    ],
    "src": "/art/saint-basilio-magno.webp",
    "title": "San Basilio Magno",
    "artist": "Anónimo",
    "year": "1050-00",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Basil_of_Caesarea.jpg",
    "license": "Public domain",
    "focus": "53% 46%",
    "ratio": 0.8,
    "poi": [
      0.51,
      0.271
    ]
  },
  {
    "keys": [
      "saint:charbel-makhluf"
    ],
    "src": "/art/saint-charbel-makhluf.webp",
    "title": "San Charbel Makhlouf",
    "artist": "Anónimo",
    "year": "1898",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Charbel.jpg",
    "license": "Public domain",
    "focus": "35% 44%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.545
    ]
  },
  {
    "keys": [
      "saint:juan-eudes"
    ],
    "src": "/art/saint-juan-eudes.webp",
    "title": "San Juan Eudes",
    "artist": "Anónimo",
    "year": "1673",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:JeanEudes.png",
    "license": "Public domain",
    "focus": "40% 22%",
    "ratio": 0.8,
    "poi": [
      0.45,
      0.286
    ]
  },
  {
    "keys": [
      "saint:angela-merici"
    ],
    "src": "/art/saint-angela-merici.webp",
    "title": "Santa Ángela Merici",
    "artist": "Pietro Calzavacca (1855-1890)",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Angela_Merici.jpg",
    "license": "Public domain",
    "focus": "65% 40%",
    "ratio": 0.8,
    "poi": [
      0.42,
      0.428
    ]
  },
  {
    "keys": [
      "saint:pedro-julian-eymard"
    ],
    "src": "/art/saint-pedro-julian-eymard.webp",
    "title": "San Pedro Julián Eymard",
    "artist": "Anónimo",
    "year": "1868",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Eymard.jpg",
    "license": "Public domain",
    "focus": "46% 43%",
    "ratio": 0.801,
    "poi": [
      0.52,
      0.418
    ]
  },
  {
    "keys": [
      "saint:anacleto-gonzalez-flores"
    ],
    "src": "/art/saint-anacleto-gonzalez-flores.webp",
    "title": "Beato Anacleto González Flores y compañeros",
    "artist": "Anónimo",
    "year": "1919",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Anacleto_Gonz%C3%A1lez_Flores_(1919).jpg",
    "license": "Public domain",
    "focus": "35% 22%",
    "ratio": 0.846,
    "poi": [
      0.52,
      0.2
    ]
  },
  {
    "keys": [
      "saint:gianna-beretta-molla",
      "novena:por-la-vida-y-por-las-madres"
    ],
    "src": "/art/saint-gianna-beretta-molla.webp",
    "title": "Santa Gianna Beretta Molla con su hijo",
    "artist": "Fotografía anónima",
    "year": "1957",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:GiannaBerettaMolla-2.jpg",
    "license": "Public domain",
    "focus": "60% 40%",
    "ratio": 0.844,
    "poi": [
      0.54,
      0.45
    ]
  },
  {
    "keys": [
      "saint:carlo-acutis"
    ],
    "src": "/art/saint-carlo-acutis.webp",
    "title": "San Carlo Acutis (relieve del santuario, iglesia del Corpus Christi, Covent Garden)",
    "artist": "AndyScott",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Covent_Garden,_Corpus_Christi_Catholic_Church,_Carlo_Acutis_memorial_(cropped).jpg",
    "license": "CC BY-SA 4.0",
    "focus": "50% 25%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.427
    ]
  },
  {
    "keys": [
      "saint:pedro-crisologo"
    ],
    "src": "/art/saint-pedro-crisologo.webp",
    "title": "San Pedro Crisólogo",
    "artist": "Escuela de Guercino",
    "year": "s. XVII",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Peter_Chrysologus.jpg",
    "license": "Public domain",
    "focus": "50% 25%",
    "ratio": 0.8,
    "poi": [
      0.63,
      0.421
    ]
  },
  {
    "keys": [
      "saint:cristobal-magallanes-y-companeros"
    ],
    "src": "/art/saint-cristobal-magallanes-y-companeros.webp",
    "title": "San Cristóbal Magallanes",
    "artist": "Fotografía anónima",
    "year": "antes de 1927",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cristobal.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.801,
    "poi": [
      0.53,
      0.417
    ]
  },
  {
    "keys": [
      "saint:andres-dung-lac-y-companeros"
    ],
    "src": "/art/saint-andres-dung-lac-y-companeros.webp",
    "title": "Mártires de Vietnam (arresto de tres mártires, Ninh Bình)",
    "artist": "Anónimo",
    "year": "1838",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Arrest_of_three_martyrs,_Ninh_B%C3%ACnh.png",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.57,
      0.379
    ]
  },
  {
    "keys": [
      "saint:anscario"
    ],
    "src": "/art/saint-anscario.webp",
    "title": "San Anscario",
    "artist": "Hans Bornemann",
    "year": "1457",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bornemann,_Hans_-_St._Ansgar_-_Google_Arts_Project.jpg",
    "license": "CC0",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.336
    ]
  },
  {
    "keys": [
      "saint:antonio-maria-zaccaria"
    ],
    "src": "/art/saint-antonio-maria-zaccaria.webp",
    "title": "San Antonio María Zaccaria",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Antonio_Maria_Zaccaria.jpg",
    "license": "Public domain",
    "focus": "52% 35%",
    "ratio": 0.801,
    "poi": [
      0.52,
      0.351
    ]
  },
  {
    "keys": [
      "saint:eduvigis-de-silesia"
    ],
    "src": "/art/saint-eduvigis-de-silesia.webp",
    "title": "Santa Eduvigis de Silesia (Códice de Eduvigis)",
    "artist": "Taller de la corte de Luis I de Liegnitz",
    "year": "1353",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hedwig_von_Schlesien.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.354
    ]
  },
  {
    "keys": [
      "saint:josemaria-escriva"
    ],
    "src": "/art/saint-josemaria-escriva.webp",
    "title": "San Josemaría Escrivá (altar de la Peterskirche, Viena)",
    "artist": "Fotografía: Jebulon",
    "year": "2012",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Detail_autel_Jose_Maria_Escriva_de_Balaguer_Peterskirche_Vienna.jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.315
    ]
  },
  {
    "keys": [
      "saint:juan-de-kety"
    ],
    "src": "/art/saint-juan-de-kety.webp",
    "title": "Milagro de san Juan de Kety",
    "artist": "Tadeusz Kuntze",
    "year": "h. 1767",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Tadeusz_Kuntze_-_Miracle_of_St_Jan_Kanty_-_MNK_II-a-448_(377412).jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.54,
      0.265
    ]
  },
  {
    "keys": [
      "saint:maria-goretti"
    ],
    "src": "/art/saint-maria-goretti.webp",
    "title": "Fotografía atribuida a santa María Goretti con su familia",
    "artist": "Fotografía anónima",
    "year": "1902",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Photograph_of_Saint_Maria_Goretti,_1902.jpg",
    "license": "Public domain",
    "focus": "45% 20%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.141
    ]
  },
  {
    "keys": [
      "saint:pedro-claver"
    ],
    "src": "/art/saint-pedro-claver.webp",
    "title": "San Pedro Claver (vitral de la iglesia de San José, Macon)",
    "artist": "Mayer & Co., Múnich",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Joseph_Church_(Macon,_GA)_-_stained_glass,_St._Peter_Claver_%26_St._Vincent_de_Paul,_detail_-_St._Peter_Claver.jpg",
    "license": "CC0",
    "focus": "50% 55%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.282
    ]
  },
  {
    "keys": [
      "saint:siete-fundadores-servitas"
    ],
    "src": "/art/saint-siete-fundadores-servitas.webp",
    "title": "La Virgen con los siete fundadores de los Siervos de María",
    "artist": "Agostino Masucci",
    "year": "1728",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Agostino_Masucci_-_The_Madonna_with_the_Seven_Founders_of_the_Servite_Order_-_1977.485_-_Art_Institute_of_Chicago.jpg",
    "license": "Public domain",
    "focus": "50% 60%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.43
    ]
  },
  {
    "keys": [
      "saint:teresa-de-calcuta"
    ],
    "src": "/art/saint-teresa-de-calcuta.webp",
    "title": "Santa Teresa de Calcuta en Liverpool",
    "artist": "Fotografía: Noble36",
    "year": "1980",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Kay_Kelly_of_Liverpool_%26_Mother_Teresa_in_1980_(cropped).jpg",
    "license": "CC0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.52,
      0.401
    ]
  },
  {
    "keys": [
      "saint:protomartires-de-roma"
    ],
    "src": "/art/saint-protomartires-de-roma.webp",
    "title": "Las antorchas de Nerón",
    "artist": "Henryk Siemiradzki",
    "year": "1882",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Henryk_Siemiradzki_-_Pochodnie_Nerona.jpg",
    "license": "Public domain",
    "focus": "80% 45%",
    "ratio": 1.333,
    "poi": [
      0.718,
      0.45
    ]
  },
  {
    "keys": [
      "saint:pedro-de-betancur"
    ],
    "src": "/art/saint-pedro-de-betancur.webp",
    "title": "Santo Hermano Pedro (iglesia de Santa Úrsula, Adeje)",
    "artist": "Fotografía: CanaryIslands",
    "year": "2025",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Santo_Hermano_Pedro_de_Adeje.jpg",
    "license": "CC0",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.44,
      0.23
    ]
  },
  {
    "keys": [
      "saint:rafael-guizar-y-valencia"
    ],
    "src": "/art/saint-rafael-guizar-y-valencia.webp",
    "title": "San Rafael Guízar y Valencia (catedral de Córdoba, Veracruz)",
    "artist": "Fotografía: Isaacvp",
    "year": "2019",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Escultura_de_San_Rafael_Gu%C3%ADzar_y_Valencia_en_exterior_de_la_Catedral_de_C%C3%B3rdoba,_Veracruz_01.jpg",
    "license": "CC BY-SA 4.0",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.49,
      0.373
    ]
  },
  {
    "keys": [
      "saint:carlos-lwanga-y-companeros"
    ],
    "src": "/art/saint-carlos-lwanga-y-companeros.webp",
    "title": "San Carlos Lwanga bautiza a san Kizito (santuario de Munyonyo)",
    "artist": "Fotografía: Wulman83",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:St._Kizito_being_baptised_by_St._Charles_Lwanga_at_Munyonyo.jpg",
    "license": "CC BY-SA 4.0",
    "focus": "60% 35%",
    "ratio": 0.8,
    "poi": [
      0.66,
      0.181
    ]
  },
  {
    "keys": [
      "saint:bartolome-gutierrez"
    ],
    "src": "/art/saint-bartolome-gutierrez.webp",
    "title": "Beato Bartolomé Gutiérrez (templo de San Agustín, San Luis Potosí)",
    "artist": "Fotografía: EnchiladasyZacahuil",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Beato_Fray_Bartolom%C3%A9_Gutierrez,_Templo_de_San_Agust%C3%ADn_S.L.P.jpg",
    "license": "CC BY-SA 4.0",
    "focus": "50% 40%",
    "ratio": 0.87,
    "poi": [
      0.55,
      0.2
    ]
  },
  {
    "keys": [
      "saint:facundo-y-primitivo"
    ],
    "src": "/art/saint-facundo-y-primitivo.webp",
    "title": "Santos Facundo y Primitivo (imágenes procesionales, Las Quintanillas)",
    "artist": "Fotografía: Parroquia de San Facundo y San Primitivo, Las Quintanillas",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Ss._facundo_y_primitivo.jpg",
    "license": "CC BY 3.0",
    "focus": "50% 45%",
    "ratio": 0.801,
    "poi": [
      0.5,
      0.34
    ]
  },
  {
    "keys": [
      "saint:maria-de-jesus-sacramentado"
    ],
    "src": "/art/saint-maria-de-jesus-sacramentado.webp",
    "title": "Santa María de Jesús Sacramentado Venegas",
    "artist": "Fotografía anónima",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Maria_de_Jesus_Sacramentado_Venegas_de_la_Torre.jpg",
    "license": "Public domain",
    "focus": "45% 35%",
    "ratio": 0.839,
    "poi": [
      0.38,
      0.21
    ]
  },
  {
    "keys": [
      "saint:luis-y-celia-martin"
    ],
    "src": "/art/saint-luis-y-celia-martin.webp",
    "title": "Santos Luis Martin y Celia Guérin",
    "artist": "Fotografía anónima",
    "year": "s. XIX",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Collagelouiszeliemartin.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 1.308,
    "poi": [
      0.5,
      0.28
    ]
  },
  {
    "keys": [
      "saint:domingo-savio"
    ],
    "src": "/art/saint-domingo-savio.webp",
    "title": "Santo Domingo Savio",
    "artist": "Anónimo",
    "year": "s. XIX",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Life_of_Dominic_Savio_(page_6_crop).jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.412
    ]
  },
  {
    "keys": [
      "saint:pier-giorgio-frassati"
    ],
    "src": "/art/saint-pier-giorgio-frassati.webp",
    "title": "San Pier Giorgio Frassati",
    "artist": "Fotografía anónima",
    "year": "h. 1920",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:PierGiorgioFrassati-Pr%C3%A9sentation.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.47,
      0.331
    ]
  },
  {
    "keys": [
      "saint:jose-moscati"
    ],
    "src": "/art/saint-jose-moscati.webp",
    "title": "San José Moscati",
    "artist": "Fotografía: Inviaggio",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Giuseppe_Moscati.jpg",
    "license": "CC BY-SA 3.0",
    "focus": "50% 40%",
    "ratio": 0.885,
    "poi": [
      0.52,
      0.33
    ]
  },
  {
    "keys": [
      "saint:claudio-de-la-colombiere"
    ],
    "src": "/art/saint-claudio-de-la-colombiere.webp",
    "title": "San Claudio de la Colombière",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:ClaudedelaColombiere.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.66,
      0.423
    ]
  },
  {
    "keys": [
      "saint:gaspar-del-bufalo"
    ],
    "src": "/art/saint-gaspar-del-bufalo.webp",
    "title": "San Gaspar del Búfalo",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:GasparddelBuffalo.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.268
    ]
  },
  {
    "keys": [
      "saint:bernardita-soubirous"
    ],
    "src": "/art/saint-bernardita-soubirous.webp",
    "title": "Santa Bernardita Soubirous",
    "artist": "Auguste Billard-Perrin",
    "year": "1863",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Bernadette_Soubirous_en_1863_photo_Billard-Perrin_4.jpg",
    "license": "Public domain",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.48,
      0.305
    ]
  },
  {
    "keys": [
      "saint:maximo-el-confesor"
    ],
    "src": "/art/saint-maximo-el-confesor.webp",
    "title": "San Máximo el Confesor con escenas de su vida",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Maksim_ispovednik.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.29
    ]
  },
  {
    "keys": [
      "saint:luis-orione"
    ],
    "src": "/art/saint-luis-orione.webp",
    "title": "San Luis Orione",
    "artist": "Fotografía anónima",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Cara_Don_Orione.jpg",
    "license": "Public domain",
    "focus": "50% 45%",
    "ratio": 0.884,
    "poi": [
      0.5,
      0.38
    ]
  },
  {
    "keys": [
      "saint:catalina-laboure"
    ],
    "src": "/art/saint-catalina-laboure.webp",
    "title": "Santa Catalina Labouré",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Catherine_Laboure.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.799,
    "poi": [
      0.5,
      0.471
    ]
  },
  {
    "keys": [
      "saint:isabel-ana-seton"
    ],
    "src": "/art/saint-isabel-ana-seton.webp",
    "title": "Santa Isabel Ana Seton",
    "artist": "Amabilia Filicchi",
    "year": "1888 (reproducción)",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Elizabeth_Ann_Seton_portrait_by_Amabilia_Filicchi.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.55,
      0.282
    ]
  },
  {
    "keys": [
      "saint:francisca-javier-cabrini"
    ],
    "src": "/art/saint-francisca-javier-cabrini.webp",
    "title": "Santa Francisca Javier Cabrini",
    "artist": "Fotografía anónima",
    "year": "h. 1880",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Francesca_Cabrini.JPG",
    "license": "Public domain",
    "focus": "45% 35%",
    "ratio": 0.844,
    "poi": [
      0.45,
      0.27
    ]
  },
  {
    "keys": [
      "saint:katharine-drexel"
    ],
    "src": "/art/saint-katharine-drexel.webp",
    "title": "Santa Catalina Drexel",
    "artist": "Fotografía anónima",
    "year": "h. 1915",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Katharine_Drexel.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.181
    ]
  },
  {
    "keys": [
      "saint:damian-de-molokai"
    ],
    "src": "/art/saint-damian-de-molokai.webp",
    "title": "San Damián de Molokai",
    "artist": "Henry L. Chase",
    "year": "1878",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Father_Damien_in_1878,_HSA.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.864,
    "poi": [
      0.52,
      0.22
    ]
  },
  {
    "keys": [
      "saint:isabel-de-la-trinidad"
    ],
    "src": "/art/saint-isabel-de-la-trinidad.webp",
    "title": "Santa Isabel de la Trinidad",
    "artist": "Fotografía: Willuconquer",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Visage_d%27Elisabeth_de_la_Trinit%C3%A9.jpg",
    "license": "CC BY-SA 3.0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.448
    ]
  },
  {
    "keys": [
      "saint:maravillas-de-jesus"
    ],
    "src": "/art/saint-maravillas-de-jesus.webp",
    "title": "Santa Maravillas de Jesús (catedral de la Almudena, Madrid)",
    "artist": "Fotografía: José Luiz",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Saint_Maravillas_de_Jes%C3%BAs_-_Catedral_de_la_Almudena.JPG",
    "license": "CC BY-SA 3.0",
    "focus": "50% 25%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.114
    ]
  },
  {
    "keys": [
      "saint:narcisa-de-jesus-martillo-moran"
    ],
    "src": "/art/saint-narcisa-de-jesus-martillo-moran.webp",
    "title": "Santa Narcisa de Jesús",
    "artist": "Anónimo",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Narcisa.jpg",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.5,
      0.178
    ]
  },
  {
    "keys": [
      "saint:miguel-febres-cordero"
    ],
    "src": "/art/saint-miguel-febres-cordero.webp",
    "title": "San Miguel Febres Cordero",
    "artist": "Autor sin identificar",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hermanomiguel.png",
    "license": "CC BY 4.0",
    "focus": "50% 40%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.405
    ]
  },
  {
    "keys": [
      "saint:jose-maria-de-yermo-y-parres"
    ],
    "src": "/art/saint-jose-maria-de-yermo-y-parres.webp",
    "title": "San José María de Yermo y Parres",
    "artist": "Fotografía anónima",
    "year": "1904",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:San_Jos%C3%A9_de_Yermo_y_los_hermanos_Tritschler.JPG",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.799,
    "poi": [
      0.54,
      0.251
    ]
  },
  {
    "keys": [
      "saint:carlos-de-foucauld"
    ],
    "src": "/art/saint-carlos-de-foucauld.webp",
    "title": "San Carlos de Foucauld",
    "artist": "Fotografía anónima",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Charles_de_Foucauld.jpg",
    "license": "Public domain",
    "focus": "50% 35%",
    "ratio": 0.8,
    "poi": [
      0.53,
      0.257
    ]
  },
  {
    "keys": [
      "saint:juana-de-arco"
    ],
    "src": "/art/saint-juana-de-arco.webp",
    "title": "Santa Juana de Arco",
    "artist": "Albert Lynch",
    "year": "1901",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Albert_Lynch_-_Jeanne_d%27Arc.png",
    "license": "Public domain",
    "focus": "50% 30%",
    "ratio": 0.8,
    "poi": [
      0.46,
      0.249
    ]
  }
];
// </GENERADO>

// En una subcarpeta (yeisen.dev/lux) las imágenes de public/ llevan el prefijo.
for (const e of ENTRIES) e.src = withBase(e.src);

const BY_KEY = new Map<string, Art>();
for (const { keys, ...art } of ENTRIES) for (const k of keys) BY_KEY.set(k, { ...art, artist: cleanArtist(art.artist) });

/** Todas las claves con imagen propia (para pruebas). */
export const ART_KEYS: string[] = [...BY_KEY.keys()];

/** Una o varias claves por orden de preferencia (la primera que tenga imagen gana). */
export type ArtKey = string | string[];

/** Clave de grupo cuando una novena no tiene imagen propia. */
function novenaGroup(id: string): string {
  if (/^(san|santa)-/.test(id)) return 'category:santos';
  if (id.startsWith('virgen-')) return 'category:virgen-maria';
  return 'category:novenas';
}

/** ¿Tiene esta clave una imagen propia (sin alias ni respaldos)? */
export function hasOwnArt(key: string): boolean {
  return BY_KEY.has(key);
}

/** Búsqueda con alias (misterio → conjunto, novena → grupo), sin el respaldo final. */
function lookup(key: string): Art | null {
  const direct = BY_KEY.get(key);
  if (direct) return direct;
  const mystery = /^mystery:([a-z]+)-\d+$/.exec(key);
  if (mystery) return BY_KEY.get(`set:${mystery[1]}`) ?? null;
  if (key.startsWith('novena:')) return BY_KEY.get(novenaGroup(key.slice('novena:'.length))) ?? null;
  return null;
}

/** Primera imagen disponible entre varias claves; si ninguna, `home:default` (salvo para libros: respaldo genérico del tipo). */
export function artForAny(keys: ArtKey): Art | null {
  for (const k of Array.isArray(keys) ? keys : [keys]) {
    const a = lookup(k);
    if (a) return a;
  }
  return null;
}

export function artFor(key: ArtKey): Art | null {
  const found = artForAny(key);
  if (found) return found;
  const first = (Array.isArray(key) ? key[0] : key) ?? '';
  if (first.startsWith('book:')) return BY_KEY.get(/^book:bible[.:]?/.test(first) ? 'book:bible' : 'book:doc') ?? null;
  if (first.startsWith('novena:') || first.startsWith('prayer:') || first.startsWith('category:')) return BY_KEY.get('home:default') ?? null;
  return null;
}

/** Claves de arte de un libro de la Biblioteca: el propio y el genérico de su tipo. */
export function bookArtKeys(id: string, kind?: string): string[] {
  return [`book:${id}`, kind === 'bible' || id.startsWith('bible.') ? 'book:bible' : 'book:doc'];
}

/** Créditos sin duplicados (una entrada por cuadro), para «Fuentes y licencias». */
export const ART_CREDITS: Art[] = ENTRIES.map(({ keys: _keys, ...art }) => art);

/** URL del archivo original (máxima resolución) de una obra de Commons; fuera de Commons, su página de origen. */
export function fullResUrl(art: Pick<Art, 'sourceUrl'>): string {
  const m = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/.exec(art.sourceUrl);
  return m ? `https://commons.wikimedia.org/wiki/Special:FilePath/${m[1]}` : art.sourceUrl;
}

export type GalleryCategory = 'Jesucristo' | 'Virgen María' | 'Santos' | 'Iconos' | 'Rosario' | 'Oraciones' | 'Novenas' | 'Libros' | 'Otras';
export const GALLERY_CATEGORIES: GalleryCategory[] = ['Jesucristo', 'Virgen María', 'Santos', 'Iconos', 'Rosario', 'Oraciones', 'Novenas', 'Libros', 'Otras'];

export interface GalleryWork extends Art {
  category: GalleryCategory;
  /** Primera clave de arte de la obra (sirve de `artKey` en `ArtCard`). */
  key: string;
  /** Id del fondo de pantalla con la misma obra (en el catálogo de fondos), si lo hay. */
  wallpaperId?: string;
}

function categoryOf(keys: string[]): GalleryCategory {
  const k = keys[0] ?? '';
  if (k.startsWith('mystery:') || k.startsWith('set:')) return 'Rosario';
  if (k.startsWith('prayer:')) return 'Oraciones';
  if (k.startsWith('novena:')) return 'Novenas';
  if (k.startsWith('saint:')) return 'Santos';
  if (k.startsWith('virgen:')) return 'Virgen María';
  if (k.startsWith('icono:')) return 'Iconos';
  if (k.startsWith('book:')) return 'Libros';
  return 'Otras';
}

/** Todas las obras de la app, una por imagen (sin duplicados por `src`), para la Galería. */
export const GALLERY: GalleryWork[] = (() => {
  const seen = new Set<string>();
  const out: GalleryWork[] = [];
  for (const { keys, ...art } of ENTRIES) {
    if (seen.has(art.src)) continue;
    seen.add(art.src);
    out.push({ ...art, artist: cleanArtist(art.artist), category: categoryOf(keys), key: keys[0] ?? '' });
  }
  return out;
})();
