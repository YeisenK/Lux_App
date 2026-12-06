/**
 * Complementos de la guía de la Misa: qué es, cómo prepararse, gestos, lugares y objetos,
 * colores y preguntas frecuentes. Redacción de Lux con referencias al Catecismo (CIC),
 * a la IGMR y al Código de Derecho Canónico (CDC).
 */

export interface GuideItem {
  term: string;
  text: string;
  /** Citas bíblicas (formato «Lc 2,14»). */
  refs?: string[];
}

export interface GuideTopic {
  id: string;
  title: string;
  summary: string;
  paragraphs?: string[];
  items?: GuideItem[];
  sources?: string;
}

export const MASS_WHAT: GuideTopic = {
  id: 'que-es',
  title: '¿Qué es la Misa?',
  summary: 'El sacrificio de Cristo hecho presente, el banquete del Señor y el corazón de la vida cristiana.',
  paragraphs: [
    'La noche antes de morir, Jesús celebró la cena de Pascua con sus discípulos. Tomó pan y dijo: «Esto es mi cuerpo, que se entrega por ustedes»; tomó el cáliz y dijo: «Esta es mi sangre de la alianza». Y añadió: «Hagan esto en memoria mía» (Lc 22,19-20). Al día siguiente entregó en la cruz ese cuerpo y derramó esa sangre. Tres días después resucitó.',
    'Desde entonces, cada domingo, los cristianos se reúnen para obedecer ese mandato. Los Hechos de los Apóstoles cuentan que la primera comunidad de Jerusalén «perseveraba en la enseñanza de los apóstoles, en la comunión, en la fracción del pan y en las oraciones» (Hch 2,42). Eso es, en esencia, lo que sigue ocurriendo en cada Misa: escuchamos la Palabra, oramos juntos y partimos el pan.',
    'La Iglesia enseña que la Misa es a la vez tres cosas inseparables. Es sacrificio: el mismo y único sacrificio de la cruz se hace presente sacramentalmente (CIC 1362-1367). Es memorial: no un simple recuerdo, sino la actualización de la Pascua de Cristo (CIC 1363-1364). Y es banquete: Cristo se da como alimento real en la comunión (CIC 1382-1384). En ella Cristo está presente de modo único: en el pan y el vino consagrados está verdadera, real y sustancialmente con su cuerpo, su sangre, su alma y su divinidad (CIC 1374).',
    'Por eso la Iglesia la llama «fuente y culmen de toda la vida cristiana» (Lumen gentium 11). Todo lo demás —la oración personal, los sacramentos, la caridad, la misión— sale de la Eucaristía y lleva a ella.',
    'La Misa tiene dos grandes partes, precedidas por unos ritos iniciales y seguidas de una conclusión: la Liturgia de la Palabra, en la que Dios nos habla, y la Liturgia eucarística, en la que Cristo se ofrece y se nos da. Ya san Justino, hacia el año 155, describe esta misma estructura en una carta al emperador Antonino Pío (Apología I, 65-67; CIC 1345).',
  ],
  sources: 'CIC 1322-1419; Concilio Vaticano II, Sacrosanctum Concilium 47-58; Lumen gentium 11.',
};

export const MASS_JUSTIN: { text: string; source: string } = {
  text: 'El día que se llama del sol se celebra una reunión de todos los que habitan en las ciudades o en los campos, y allí se leen, en cuanto el tiempo lo permite, los recuerdos de los Apóstoles o los escritos de los profetas. Luego, cuando el lector termina, el que preside toma la palabra para exhortar e incitar a la imitación de tan bellos ejemplos. Seguidamente, nos levantamos todos a una y elevamos nuestras preces… Se presenta al que preside pan y una copa de agua y vino, y él, tomándolos, tributa alabanzas y gloria al Padre del universo por el nombre de su Hijo y del Espíritu Santo, y pronuncia una larga acción de gracias… Cuando el que preside ha terminado las oraciones y la acción de gracias, todo el pueblo presente aclama diciendo: Amén. Y los que entre nosotros se llaman diáconos dan a cada uno de los asistentes parte del pan y del vino y del agua sobre los que se dijo la acción de gracias, y lo llevan a los ausentes.',
  source: 'San Justino, Apología I, 65-67 (hacia el año 155). Citado en CIC 1345.',
};

export const MASS_TOPICS: GuideTopic[] = [
  {
    id: 'preparacion',
    title: 'Antes de ir a Misa',
    summary: 'Cómo prepararse, el ayuno, cómo vestir, qué hacer al llegar.',
    items: [
      { term: 'El domingo', text: 'Los cristianos celebran la Misa el domingo porque es el día en que resucitó Cristo, el «primer día de la semana» (Mc 16,2), el «día del Señor» (Ap 1,10). Participar en la Misa los domingos y fiestas de precepto es un mandamiento de la Iglesia (CIC 2180-2181; CDC 1247). La Misa de la tarde del sábado (o de la víspera de la fiesta) también cumple el precepto (CDC 1248).', refs: ['Mc 16,2', 'Ap 1,10', 'Hch 20,7'] },
      { term: 'Ayuno eucarístico', text: 'Quien va a comulgar debe abstenerse de cualquier comida o bebida durante al menos una hora antes de la comunión, excepto agua y medicinas. Los ancianos, los enfermos y quienes los cuidan no están obligados (CDC 919).' },
      { term: 'Estar en gracia', text: 'Quien tiene conciencia de haber cometido un pecado grave debe confesarse antes de comulgar (CIC 1385; CDC 916). Si no puedes confesarte antes, participa en la Misa igualmente y haz la comunión espiritual.', refs: ['1 Co 11,27-29'] },
      { term: 'Llegar con tiempo', text: 'Unos minutos antes permiten recogerse, saludar al Señor en el sagrario, buscar las lecturas del día y presentar tus intenciones. El silencio antes de la Misa ayuda a todos a orar (IGMR 45).' },
      { term: 'El vestido', text: 'No hay un uniforme, pero la forma de vestir expresa a quién vamos a ver. Ropa limpia, digna y sencilla, como para una ocasión importante.' },
      { term: 'Agua bendita', text: 'Al entrar, muchos se santiguan con agua bendita: recuerda el bautismo, por el que entramos en la Iglesia.', refs: ['Ez 36,25', 'Jn 3,5'] },
      { term: 'La genuflexión', text: 'Al pasar ante el sagrario donde está el Santísimo se dobla la rodilla derecha hasta el suelo: es el gesto de adoración ante Dios presente. Si no puedes, haz una inclinación profunda (IGMR 274).', refs: ['Flp 2,10'] },
      { term: 'El teléfono', text: 'Apágalo o ponlo en silencio. Si usas Lux para seguir la Misa, baja el brillo y no lo uses durante la consagración ni la comunión.' },
    ],
  },
  {
    id: 'gestos',
    title: 'Posturas y gestos',
    summary: 'De pie, sentados, de rodillas: el cuerpo también reza.',
    paragraphs: [
      'En la Misa rezamos con todo nuestro ser, también con el cuerpo. «La postura común que todos los participantes deben observar es signo de la unidad de los miembros de la comunidad cristiana… expresa y fomenta la intención y los sentimientos de los participantes» (IGMR 42).',
    ],
    items: [
      { term: 'De pie', text: 'Es la postura de la resurrección, de la oración atenta y del respeto. Se está de pie desde el canto de entrada hasta la colecta, en el Aleluya y el Evangelio, en el Credo y la oración de los fieles, desde el «Oren, hermanos» hasta el final de la Plegaria (salvo la consagración) y desde el Padre nuestro hasta la comunión, y en la oración final y la bendición (IGMR 43).', refs: ['Neh 8,5', 'Lc 21,36'] },
      { term: 'Sentados', text: 'Es la postura del discípulo que escucha y medita: en las lecturas antes del Evangelio y el salmo, en la homilía, en la presentación de los dones y en el silencio después de la comunión.', refs: ['Lc 10,39'] },
      { term: 'De rodillas', text: 'Es la postura de la adoración y de la humildad. Se está de rodillas durante la consagración; en México es costumbre arrodillarse desde después del Santo hasta la aclamación que sigue a la consagración, y después del Cordero de Dios. Quien no puede arrodillarse hace una inclinación profunda.', refs: ['Sal 95,6', 'Flp 2,10', 'Hch 7,60'] },
      { term: 'Inclinación', text: 'Se inclina la cabeza al nombrar juntas a las tres Personas divinas, y al nombre de Jesús, de la Virgen María y del santo del día. Se hace inclinación profunda (de cintura) ante el altar y en el Credo, al decir «se encarnó… y se hizo hombre» (IGMR 275).' },
      { term: 'Golpe de pecho', text: 'En el «Yo confieso», al decir «por mi culpa»: como el publicano del Evangelio.', refs: ['Lc 18,13'] },
      { term: 'Las tres cruces', text: 'Al anunciar el Evangelio: en la frente, los labios y el pecho, pidiendo que la Palabra esté en la mente, en la boca y en el corazón.', refs: ['Rm 10,8'] },
      { term: 'Silencio', text: 'También es parte de la Misa: en el acto penitencial, después del «Oremos», después de las lecturas y la homilía, y después de la comunión (IGMR 45). No es tiempo muerto: es oración.', refs: ['Sal 46,11', '1 Re 19,12'] },
    ],
  },
  {
    id: 'personas',
    title: 'Quién hace qué',
    summary: 'Sacerdote, diácono, lectores, acólitos, ministros, coro y asamblea.',
    items: [
      { term: 'La asamblea', text: 'Todos los bautizados que participan. No son espectadores: «celebran» con el sacerdote, ofreciendo el sacrificio y a sí mismos (CIC 1140-1141, 1348). La Iglesia pide una participación «plena, consciente y activa» (Sacrosanctum Concilium 14).', refs: ['1 Pe 2,9'] },
      { term: 'El sacerdote', text: 'Preside en la persona de Cristo cabeza (in persona Christi). Solo un sacerdote ordenado válidamente puede consagrar la Eucaristía (CIC 1348, 1411, 1566).', refs: ['Hb 5,1-6', 'Lc 22,19'] },
      { term: 'El diácono', text: 'Proclama el Evangelio, propone las intenciones, prepara el altar, ayuda con el cáliz, invita a darse la paz y despide al pueblo (IGMR 171).', refs: ['Hch 6,1-6'] },
      { term: 'Lectores y salmista', text: 'Proclaman las lecturas anteriores al Evangelio y el salmo. Prestan su voz a la Palabra de Dios.' },
      { term: 'Acólitos y monaguillos', text: 'Sirven al altar: llevan la cruz y los cirios, presentan el pan, el vino y el agua, sostienen el misal, tocan la campanilla.' },
      { term: 'Ministros extraordinarios de la comunión', text: 'Laicos encargados de ayudar a repartir la comunión cuando hay muchos fieles, y de llevarla a los enfermos (IGMR 162).' },
      { term: 'El coro y los cantores', text: 'Sostienen y animan el canto de todos. No sustituyen a la asamblea, la ayudan a cantar (IGMR 103).' },
    ],
  },
  {
    id: 'lugares',
    title: 'Lugares y objetos',
    summary: 'Altar, ambón, sagrario, cáliz, patena y lo que ves en el presbiterio.',
    items: [
      { term: 'Presbiterio', text: 'La zona elevada donde están el altar, el ambón y la sede.' },
      { term: 'Altar', text: 'Mesa del sacrificio y del banquete del Señor; signo de Cristo mismo. Se besa, se inciensa y se cubre con un mantel blanco (CIC 1182, 1383).', refs: ['Hb 13,10'] },
      { term: 'Ambón', text: 'Lugar elevado desde donde se proclama la Palabra de Dios. No es un atril cualquiera: es la «mesa de la Palabra» (CIC 1184).', refs: ['Neh 8,4'] },
      { term: 'Sede', text: 'La silla del sacerdote que preside: expresa su servicio de guiar la oración (CIC 1184).' },
      { term: 'Sagrario o tabernáculo', text: 'Donde se guarda la Eucaristía después de la Misa para llevarla a los enfermos y para la adoración. Junto a él arde siempre una lámpara (CIC 1183, 1379).', refs: ['Ex 25,8-9', 'Ex 27,20-21'] },
      { term: 'Cáliz', text: 'Copa donde se consagra el vino.', refs: ['1 Co 10,16'] },
      { term: 'Patena', text: 'Plato donde se pone la Hostia grande que consagra el sacerdote.' },
      { term: 'Copón (píxide)', text: 'Copa con tapa donde se ponen las hostias para la comunión de los fieles y se guardan en el sagrario.' },
      { term: 'Corporal', text: 'Lienzo blanco cuadrado que se extiende sobre el altar; sobre él se ponen el cáliz y la patena.' },
      { term: 'Purificador', text: 'Paño para limpiar el cáliz.' },
      { term: 'Vinajeras', text: 'Jarritas con el vino y el agua.' },
      { term: 'Credencia', text: 'Mesita lateral donde se preparan los objetos de la Misa.' },
      { term: 'Misal, Leccionario y Evangeliario', text: 'El Misal contiene las oraciones de la Misa; el Leccionario, las lecturas; el Evangeliario, solo los Evangelios, y puede llevarse en procesión.' },
      { term: 'Cirio pascual', text: 'Gran vela que se enciende en la Vigilia Pascual, signo de Cristo resucitado, luz del mundo. Arde en el tiempo de Pascua, en los bautizos y en los funerales.', refs: ['Jn 8,12'] },
      { term: 'Incienso', text: 'Signo de la oración que sube a Dios y de la honra a lo sagrado.', refs: ['Sal 141,2', 'Ap 8,3-4', 'Mt 2,11'] },
      { term: 'Vestiduras', text: 'El alba (túnica blanca, recuerdo del bautismo), la estola (signo del ministerio ordenado) y la casulla (la vestidura exterior del sacerdote, del color del día). El diácono lleva la estola cruzada y la dalmática.', refs: ['Ap 7,9-14', 'Ga 3,27'] },
    ],
  },
  {
    id: 'colores',
    title: 'Los colores litúrgicos',
    summary: 'Cada color dice qué estamos celebrando.',
    paragraphs: ['«La diversidad de colores en las vestiduras sagradas tiene como fin expresar con más eficacia, aun exteriormente, las características de los misterios de la fe que se celebran y el sentido progresivo de la vida cristiana a lo largo del año litúrgico» (IGMR 345).'],
    items: [
      { term: 'Blanco (o dorado)', text: 'Alegría, pureza, gloria: Navidad y Pascua, fiestas del Señor (que no sean de la Pasión), de la Virgen, de los ángeles, de los santos no mártires.' },
      { term: 'Rojo', text: 'El fuego del Espíritu y la sangre de los mártires: Domingo de Ramos, Viernes Santo, Pentecostés, apóstoles, evangelistas y mártires.' },
      { term: 'Verde', text: 'La esperanza y la vida que crece: el Tiempo Ordinario.' },
      { term: 'Morado', text: 'Penitencia y espera: Adviento y Cuaresma. También puede usarse en las Misas de difuntos.' },
      { term: 'Rosa', text: 'Alegría en medio de la espera: el III domingo de Adviento (Gaudete) y el IV de Cuaresma (Laetare). Es opcional.' },
      { term: 'Negro', text: 'Puede usarse en las Misas de difuntos, donde sea costumbre.' },
    ],
    sources: 'IGMR 345-347.',
  },
  {
    id: 'ano',
    title: 'El año litúrgico',
    summary: 'La Misa cambia con el tiempo: Adviento, Navidad, Cuaresma, Pascua y Tiempo Ordinario.',
    paragraphs: [
      'La Iglesia recorre cada año todo el misterio de Cristo, desde la espera de su venida hasta Pentecostés y la esperanza de su regreso (CIC 1168-1173). Por eso las lecturas, los cantos, el prefacio y el color cambian.',
      'Adviento (cuatro semanas antes de Navidad): espera. Navidad: el nacimiento del Señor, hasta el Bautismo del Señor. Cuaresma (desde el Miércoles de Ceniza, cuarenta días): conversión, sin Gloria ni Aleluya. Triduo Pascual (Jueves Santo por la tarde, Viernes Santo, Vigilia Pascual): el centro de todo el año. Pascua (cincuenta días, hasta Pentecostés): alegría de la resurrección. Tiempo Ordinario (34 semanas en dos tramos): la vida de Cristo y de la Iglesia día a día.',
      'Cada domingo es una pequeña Pascua: por eso el domingo tiene prioridad sobre casi todas las fiestas de los santos (CIC 1193).',
    ],
    sources: 'CIC 1163-1173, 1193; Normas universales sobre el año litúrgico.',
  },
  {
    id: 'preguntas',
    title: 'Preguntas frecuentes',
    summary: 'Dudas de quien empieza.',
    items: [
      { term: '¿Por qué ir a Misa si puedo rezar en casa?', text: 'Porque la Misa no es solo oración: es el sacrificio de Cristo y el banquete en el que él mismo se nos da, y eso no se puede hacer a solas. Jesús no dejó una idea, dejó una comunidad y un mandato: «Hagan esto». Además, la fe se sostiene en comunidad: «No dejemos de asistir a nuestras reuniones» (Hb 10,25). La oración en casa es necesaria, pero brota de la Misa y vuelve a ella.', refs: ['Hb 10,25', 'Lc 22,19'] },
      { term: '¿Por qué siempre es igual?', text: 'Porque es la misma acción de Cristo, que no cambia, y porque la liturgia no es de nadie en particular: es de la Iglesia. La repetición permite que los textos entren en nosotros y que todos podamos participar. Al mismo tiempo, cambian cada día las lecturas, las oraciones, los cantos y los colores: lo esencial se repite y lo propio del día se renueva.' },
      { term: 'No soy católico, ¿puedo ir?', text: 'Sí, todos son bienvenidos a la Misa. Puedes escuchar, orar, cantar, estar de pie y sentado con los demás. Lo que no corresponde es recibir la comunión, porque significa plena comunión de fe con la Iglesia católica (CIC 1398-1401; CDC 844). Puedes quedarte en tu lugar o acercarte con los brazos cruzados para recibir una bendición, si es costumbre.' },
      { term: 'Estoy en pecado grave, ¿qué hago?', text: 'Ve a Misa igualmente: no es solo para los que están bien, y escuchar la Palabra y orar te ayudará. No comulgues hasta que te confieses, y haz la comunión espiritual. Busca la confesión cuanto antes: en Lux tienes una guía de la confesión y un examen de conciencia.' },
      { term: '¿Cuántas veces puedo comulgar?', text: 'Se puede comulgar cada día, y una segunda vez el mismo día solo si es dentro de otra Misa en la que se participa (CDC 917). La Iglesia pide comulgar al menos una vez al año, en tiempo de Pascua (CIC 1389; CDC 920).' },
      { term: '¿Qué es la comunión espiritual?', text: 'Es el deseo ardiente de recibir a Jesús cuando no se puede comulgar sacramentalmente, uniéndose a él con amor. Santo Tomás de Aquino y muchos santos la recomendaban. Puedes rezar: «Creo, Jesús mío, que estás realmente presente en el Santísimo Sacramento del altar…».' },
      { term: 'Llegué tarde, ¿cumplí el precepto?', text: 'La Iglesia pide participar en la Misa completa. Llegar tarde por descuido no es la forma de honrar al Señor; si fue por un imprevisto, Dios lo sabe. Si por descuido te perdiste una parte importante, lo prudente es participar en otra Misa completa. Si tienes dudas de conciencia, consúltalo con un sacerdote.' },
      { term: '¿Por qué el sacerdote da la espalda al pueblo en algunas Misas?', text: 'En la forma antigua, y a veces también hoy, el sacerdote celebra «hacia el oriente» (ad orientem), mirando en la misma dirección que el pueblo: todos juntos, orientados hacia el Señor que viene. No es dar la espalda, sino ir delante. La forma más común hoy es de cara al pueblo (versus populum). Las dos están permitidas.' },
      { term: '¿Por qué se ofrecen Misas por difuntos o intenciones?', text: 'La Misa se ofrece por vivos y difuntos (CIC 1371, 1414). Pedir que se aplique una Misa por una intención es una costumbre antigua, y el estipendio que se da no «paga» la Misa —que no tiene precio—, sino que ayuda al sustento del sacerdote y de la Iglesia (CDC 945-946).', refs: ['2 Mac 12,43-46'] },
    ],
  },
];
