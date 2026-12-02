// Retratos de Padres de la Iglesia que NO están en el santoral (los demás usan `saint:<id>`, ver art.ts).
// Solo dominio público o CC0 de Wikimedia Commons; `fetch-portraits.mjs` comprueba la licencia y se detiene si no lo es.
// id = id de la ficha en tools/ingest/sources/fathers/. title/artist/year se escriben en español.
export const PORTRAITS = [
  { id: 'papias-de-hierapolis', file: 'Papias.png', title: 'Papías de Hierápolis (Crónica de Núremberg)', artist: 'Michael Wolgemut y Wilhelm Pleydenwurff', year: '1493', focus: '50% 30%' },
  { id: 'clemente-de-alejandria', file: 'Clement_alexandrin.jpg', title: 'Clemente de Alejandría (Les vrais pourtraits…)', artist: 'André Thevet', year: '1584', focus: '50% 25%' },
  { id: 'origenes-de-alejandria', file: 'Origen3.jpg', title: 'Orígenes', artist: 'Autor desconocido', focus: '50% 25%' },
  { id: 'gregorio-de-nisa', file: 'Gregory_of_Nyssa.jpg', title: 'San Gregorio de Nisa (Meteora)', artist: 'Teófanes el Griego', year: 's. XIV', focus: '50% 30%' },
  { id: 'teodoro-estudita', file: 'Studite.jpg', title: 'San Teodoro Estudita (mosaico de Nea Moni)', artist: 'Autor desconocido', year: 's. XI', focus: '50% 35%' },
  { id: 'juan-casiano', file: 'John_Cassian.jpeg', title: 'San Juan Casiano', artist: 'Autor desconocido', focus: '50% 20%' },
  { id: 'boecio', file: 'Boethius.jpeg', title: 'Boecio (ilustración medieval)', artist: 'Autor desconocido', year: 'principios del s. XII', focus: '50% 30%' },
];
