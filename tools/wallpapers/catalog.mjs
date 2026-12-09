/**
 * Fondos de pantalla (descargables, no incluidos en la app). Cuadros de dominio público / CC0 de Wikimedia Commons.
 * id → archivo de Commons, categoría, título/artista/año en español y foco del recorte vertical (x, y en %).
 * `maxUpscale` (opcional, ≤ 1,15): permite ampliar un poco una obra única que no llega a 3120 px.
 * `zoom` (opcional, ≥ 1) acerca el recorte sin bajar de 3120 px de alto en el original.
 * Requisito: el recorte vertical 1440×3120 debe salir del original sin ampliar.
 * Versión para computadora (3840×2160, ver desktop.mjs): `desktopCrop` [x, y, ancho, alto] en % recorta antes el original
 * (retablo, marco o bordes blancos de la fotografía); `desktopFocus` y `desktopZoom` para obras apaisadas (≥ 1,5:1).
 */
export const WALLPAPERS = [
  // ── Jesucristo
  { id: 'pantocrator-sinai', cat: 'cristo', file: 'Spas vsederzhitel sinay.jpg', title: 'Cristo Pantocrátor del Sinaí', artist: 'Anónimo (monasterio de Santa Catalina del Sinaí)', year: 'siglo VI', focus: [50, 40] },
  { id: 'deesis-santa-sofia', cat: 'cristo', file: 'Christ Pantocrator Deesis mosaic Hagia Sophia.jpg', title: 'Cristo de la Déesis (mosaico de Santa Sofía)', artist: 'Anónimo (Constantinopla)', year: 'h. 1261', focus: [50, 45], maxUpscale: 1.02 },
  { id: 'zurbaran-cristo-crucificado', cat: 'cristo', file: 'Francisco de Zurbarán - Christ Crucified - Google Art Project.jpg', title: 'Cristo crucificado', artist: 'Francisco de Zurbarán y taller', year: '1655', focus: [50, 45] },
  { id: 'greco-cristo-en-la-cruz', cat: 'cristo', file: 'El Greco (Domenico Theotocopuli) - Christ on the Cross - Google Art Project.jpg', title: 'Cristo en la cruz', artist: 'El Greco', year: 'h. 1600-1610', focus: [50, 45] },
  { id: 'greco-cristo-salvador', cat: 'cristo', file: 'El Greco - Christ as Saviour - Google Art Project.jpg', title: 'Cristo Salvador', artist: 'El Greco', year: 'h. 1610-1614', focus: [50, 45] },
  { id: 'batoni-sagrado-corazon', cat: 'cristo', file: 'Sacred Heart of Jesus, Gesu Church, Rome.jpg', title: 'Sagrado Corazón de Jesús', artist: 'Pompeo Batoni', year: 'h. 1760-1767', focus: [50, 36], zoom: 1.6, desktopCrop: [5, 9, 90, 65] },
  { id: 'murillo-buen-pastor', cat: 'cristo', file: 'Murillo, Bartolomé Estéban - The Infant Christ as the Good Shepherd - Google Art Project.jpg', title: 'El Niño Jesús, Buen Pastor', artist: 'Bartolomé Esteban Murillo', year: 'h. 1650', focus: [50, 50] },
  { id: 'murillo-bautismo', cat: 'cristo', file: 'Bartolomé Esteban Murillo - The Baptism of Christ - Google Art Project.jpg', title: 'El Bautismo de Cristo', artist: 'Bartolomé Esteban Murillo', year: 'siglo XVII', focus: [50, 45] },
  { id: 'murillo-natividad', cat: 'cristo', file: 'Bartolomé Esteban Murillo - The Nativity - Google Art Project.jpg', title: 'La Natividad', artist: 'Bartolomé Esteban Murillo', year: 'h. 1665-1670', focus: [50, 50] },
  { id: 'murillo-adoracion-magos', cat: 'cristo', file: 'Bartolomé Esteban Murillo - Adoration of the Magi - Google Art Project.jpg', title: 'La Adoración de los Magos', artist: 'Bartolomé Esteban Murillo', year: 'h. 1655-1660', focus: [50, 50] },
  { id: 'murillo-huida-egipto', cat: 'cristo', file: 'Bartolomé Esteban Murillo - The Flight into Egypt - Google Art Project.jpg', title: 'La huida a Egipto', artist: 'Bartolomé Esteban Murillo', year: 'h. 1647-1650', focus: [50, 50] },
  // ── Virgen María
  { id: 'virgen-vladimir', cat: 'virgen', file: 'Virgin of Vladimir.jpg', title: 'Virgen de Vladímir', artist: 'Anónimo (Constantinopla)', year: 'siglo XII', focus: [50, 40] },
  { id: 'murillo-inmaculada-venerables', cat: 'virgen', file: 'Immaculate Conception of the Venerable Ones - leveled.jpg', title: 'Inmaculada Concepción de los Venerables', artist: 'Bartolomé Esteban Murillo', year: '1678', focus: [50, 45] },
  { id: 'guadalupe', cat: 'virgen', file: '1531 Nuestra Señora de Guadalupe anagoria.jpg', title: 'Nuestra Señora de Guadalupe', artist: 'Imagen de la tilma de san Juan Diego', year: '1531', focus: [50, 50], desktopCrop: [3, 0, 94, 95] },
  { id: 'rafael-madonna-sixtina', cat: 'virgen', file: 'Raphael - The Sistine Madonna - Google Arts & Culture.jpg', title: 'La Virgen de San Sixto', artist: 'Rafael', year: '1512-1513', focus: [50, 45] },
  { id: 'sassoferrato-virgen-orando', cat: 'virgen', file: 'SASSOFERRATO - Virgen rezando (National Gallery, Londres, 1640-50).jpg', title: 'La Virgen en oración', artist: 'Sassoferrato', year: '1640-1650', focus: [50, 50] },
  { id: 'murillo-virgen-gloria', cat: 'virgen', file: 'Bartolomé Esteban Murillo - Virgin and Child in Glory - Google Art Project.jpg', title: 'La Virgen con el Niño en la gloria', artist: 'Bartolomé Esteban Murillo', year: '1673', focus: [50, 45] },
  { id: 'bouguereau-canto-angeles', cat: 'virgen', file: 'William-Adolphe Bouguereau (1825-1905) - Song of the Angels (1881).jpg', title: 'El canto de los ángeles', artist: 'William-Adolphe Bouguereau', year: '1881', focus: [50, 50] },
  { id: 'greco-anunciacion', cat: 'virgen', file: 'El Greco - The Annunciation - Google Art Project.jpg', title: 'La Anunciación', artist: 'El Greco', year: '1595-1600', focus: [50, 50] },
  { id: 'fra-angelico-anunciacion', cat: 'virgen', file: 'La Anunciación, by Fra Angelico, from Prado in Google Earth - main panel.jpg', title: 'La Anunciación (la Virgen)', artist: 'Fra Angelico', year: '1425-1426', focus: [72, 55] },
  { id: 'bellini-madonna-querubines', cat: 'virgen', file: '(Venice) Madonna dai cherubini rossi - Giovanni Bellini - gallerie Accademia.jpg', title: 'La Virgen de los querubines rojos', artist: 'Giovanni Bellini', year: 'h. 1485-1490', focus: [50, 50] },
  { id: 'veronese-asuncion', cat: 'virgen', file: 'Accademia - Assumption of the Virgin by Veronese cat265.jpg', title: 'La Asunción de la Virgen', artist: 'Paolo Veronese', year: 'h. 1586', focus: [50, 40] },
  // ── Santos
  { id: 'angelico-san-nicolas', cat: 'santos', file: 'Fra Angelico - St Nicholas of Bari.jpg', title: 'San Nicolás de Bari', artist: 'Fra Angelico', year: 'h. 1425-1430', focus: [50, 45] },
  { id: 'toscano-san-nicolas', cat: 'santos', file: 'Anonieme Meester, Italiaans, Toscaans, 1ste kwart 15de eeuw - Heilige Nicolaas van Myra - 177 - Royal Museum of Fine Arts Antwerp.tiff', title: 'San Nicolás de Mira', artist: 'Maestro toscano anónimo', year: 'h. 1395-1405', focus: [50, 45] },
  { id: 'greco-san-martin', cat: 'santos', file: 'El Greco (Domenikos Theotokopoulos), Saint Martin and the Beggar, 1597-1599, NGA 1164.jpg', title: 'San Martín y el mendigo', artist: 'El Greco', year: '1597-1599', focus: [50, 50] },
  { id: 'murillo-santa-rosa', cat: 'santos', file: 'Bartolomé Esteban Murillo - Saint Rose of Lima - Google Art Project.jpg', title: 'Santa Rosa de Lima', artist: 'Bartolomé Esteban Murillo', year: 'h. 1670', focus: [50, 50] },
  { id: 'zurbaran-san-francisco', cat: 'santos', file: 'Francisco de Zurbarán 009.jpg', title: 'San Francisco en meditación', artist: 'Francisco de Zurbarán', year: '1639', focus: [50, 50] },
  { id: 'greco-san-francisco', cat: 'santos', file: 'El Greco - Saint Francis in ecstasy - Google Art Project.jpg', title: 'San Francisco en éxtasis', artist: 'El Greco', year: 'h. 1577-1580', focus: [50, 50] },
  { id: 'caravaggio-san-jeronimo', cat: 'santos', file: 'Saint Jerome Writing-Caravaggio (1605-6).jpg', title: 'San Jerónimo escribiendo', artist: 'Caravaggio', year: '1605-1606', focus: [62, 50] },
  { id: 'champaigne-san-agustin', cat: 'santos', file: 'Saint Augustine by Philippe de Champaigne.jpg', title: 'San Agustín', artist: 'Philippe de Champaigne', year: 'h. 1645-1650', focus: [50, 50] },
  { id: 'greco-san-pedro', cat: 'santos', file: 'El Greco - St. Peter - Google Art Project.jpg', title: 'San Pedro', artist: 'El Greco', year: 'h. 1610-1614', focus: [50, 45] },
  { id: 'greco-san-pablo', cat: 'santos', file: 'El Greco - St. Paul - Google Art Project.jpg', title: 'San Pablo', artist: 'El Greco', year: 'h. 1610-1614', focus: [50, 45] },
  { id: 'zurbaran-santa-isabel', cat: 'santos', file: 'Francisco de Zurbarán - Saint Elizabeth of Thuringia - Google Art Project.jpg', title: 'Santa Isabel de Hungría', artist: 'Francisco de Zurbarán', year: 'h. 1635-1640', focus: [50, 50] },
  { id: 'zurbaran-santa-ursula', cat: 'santos', file: 'Francisco de Zurbarán - Saint Ursula - Google Art Project.jpg', title: 'Santa Úrsula', artist: 'Francisco de Zurbarán', year: 'h. 1635-1640', focus: [50, 50] },
  { id: 'murillo-magdalena', cat: 'santos', file: 'Bartolomé Esteban Murillo - La Magdalena - Google Art Project.jpg', title: 'Santa María Magdalena', artist: 'Bartolomé Esteban Murillo', year: 'h. 1650', focus: [50, 50] },
  { id: 'reni-san-jose', cat: 'santos', file: 'Guido Reni - Saint Joseph and the Christ Child - 96.1565 - Museum of Fine Arts.jpg', title: 'San José con el Niño', artist: 'Guido Reni', year: 'h. 1640', focus: [50, 50] },
  { id: 'rubens-milagros-san-ignacio', cat: 'santos', file: 'Rubens, Sir Peter Paul - The Miracles of Saint Ignatius of Loyola - Google Art Project.jpg', title: 'Los milagros de san Ignacio de Loyola', artist: 'Pedro Pablo Rubens', year: 'h. 1617-1619', focus: [50, 40] },
  // ── Batalla espiritual: san Miguel, la Inmaculada que aplasta a la serpiente (Gn 3,15; Ap 12), san Jorge y el dragón
  { id: 'tiepolo-inmaculada', cat: 'batalla', file: 'The Immaculate Conception, by Giovanni Battista Tiepolo, from Prado in Google EarthFXD.jpg', title: 'La Inmaculada aplasta a la serpiente', artist: 'Giovanni Battista Tiepolo', year: '1767-1768', focus: [50, 50] },
  { id: 'rubens-mujer-apocalipsis', cat: 'batalla', file: 'Peter Paul Rubens - The Virgin as the Woman of the Apocalypse - 85.PB.146 - J. Paul Getty Museum Color Corrected.jpg', title: 'La Virgen, Mujer del Apocalipsis', artist: 'Pedro Pablo Rubens', year: 'h. 1623-1624', focus: [50, 50] },
  { id: 'santa-marina-demonio', cat: 'batalla', file: 'Margaret the Virgin.jpg', title: 'Santa Marina vence al demonio', artist: 'Lázaros (iconógrafo griego)', year: '1857', focus: [42, 45], maxUpscale: 1.1 },
  { id: 'giordano-san-miguel', cat: 'batalla', file: 'Fa Presto - St. Michael - Google Art Project.jpg', title: 'San Miguel vence a Satanás', artist: 'Luca Giordano', year: 'h. 1663', focus: [50, 45] },
  { id: 'vargas-san-miguel', cat: 'batalla', file: 'Saint Michael Archangel (1660) by Baltasar Vargas de Figueroa.jpg', title: 'San Miguel Arcángel', artist: 'Baltasar Vargas de Figueroa', year: '1660', focus: [50, 48], zoom: 1.35, desktopCrop: [4, 3.5, 92, 93] },
  { id: 'granen-san-miguel', cat: 'batalla', file: 'Blasco de Grañén - Saint Michael the Archangel - Google Art Project.jpg', title: 'San Miguel Arcángel', artist: 'Blasco de Grañén', year: 'h. 1435-1445', focus: [50, 45] },
  { id: 'rafael-san-jorge', cat: 'batalla', file: 'Raphael, Saint George and the Dragon, c. 1506, NGA 28.jpg', title: 'San Jorge y el dragón', artist: 'Rafael', year: 'h. 1506', focus: [50, 50] },
  { id: 'martorell-san-jorge', cat: 'batalla', file: 'Bernat Martorell - Saint George Killing the Dragon - Google Art Project.jpg', title: 'San Jorge mata al dragón', artist: 'Bernat Martorell', year: '1434-1435', focus: [50, 45] },
  { id: 'crivelli-san-jorge', cat: 'batalla', file: 'Saint George - Carlo Crivelli.jpg', title: 'San Jorge', artist: 'Carlo Crivelli', year: '1472', focus: [50, 45] },
  { id: 'rafael-gran-san-miguel', cat: 'batalla', file: 'Le Grand Saint Michel, by Raffaello Sanzio, from C2RMFFXD.jpg', title: 'San Miguel Arcángel', artist: 'Rafael', year: '1518', focus: [50, 45] },
  { id: 'zurbaran-san-miguel', cat: 'batalla', file: 'Francisco de Zurbarán and Studio - The Archangel Michael - Google Art Project.jpg', title: 'El arcángel san Miguel', artist: 'Francisco de Zurbarán y taller', year: 'siglo XVII', focus: [50, 45] },
];

export const CATEGORIES = [
  { id: 'batalla', title: 'Batalla espiritual' },
  { id: 'cristo', title: 'Jesucristo' },
  { id: 'virgen', title: 'Virgen María' },
  { id: 'santos', title: 'Santos' },
];
