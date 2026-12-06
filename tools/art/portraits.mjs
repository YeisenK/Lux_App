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
  { id: 'maximo-el-confesor', file: 'Maximus the Confessor (mosaic).jpg', title: 'San Máximo el Confesor (mosaico)', artist: 'Autor desconocido', year: 's. XI', focus: '50% 40%' },
  { id: 'tertuliano', file: 'Tertullian2.png', title: 'Tertuliano (Les vrais pourtraits…)', artist: 'André Thevet', year: '1584', focus: '50% 25%' },
  { id: 'lactancio', file: 'Lactantius.jpg', title: 'Lactancio', artist: 'Autor desconocido', focus: '50% 30%' },
  { id: 'epifanio-de-salamina', file: 'Epiphanius-Kosovo.jpg', title: 'San Epifanio de Salamina (fresco)', artist: 'Autor desconocido', focus: '50% 25%' },
  { id: 'evagrio-pontico', file: 'Evagrios Pontikos MS 285.jpg', title: 'Evagrio Póntico (manuscrito armenio)', artist: 'Autor desconocido', year: '1430', focus: '50% 25%' },
  { id: 'vicente-de-lerins', file: 'Викентий Леринский.jpg', title: 'San Vicente de Lérins (icono)', artist: 'Autor desconocido', focus: '50% 30%' },
  { id: 'cesareo-de-arles', file: 'Cesaire et sa soeur Césaria.jpg', title: 'San Cesáreo de Arlés y su hermana Cesaria', artist: 'Autor desconocido', year: 's. XIX', focus: '50% 30%' },
  { id: 'venancio-fortunato', file: 'Venantius Fortunatus miniature.JPG', title: 'Venancio Fortunato (miniatura)', artist: 'Autor desconocido', year: 'h. 1100', focus: '50% 40%' },
  { id: 'isaac-de-ninive', file: 'Issac Syrus 1389.jpg', title: 'San Isaac de Nínive (miniatura)', artist: 'Autor desconocido', year: '1389', focus: '50% 25%' },
];
