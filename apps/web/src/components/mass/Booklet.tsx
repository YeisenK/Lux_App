'use client';
/**
 * Librito de la Misa para imprimir (media carta, 5,5 × 8,5 in). Se usa en /misa/librito/ como vista
 * previa y para generar los PDF (scripts/misa-librito.mjs). Siempre negro sobre blanco.
 */
import { useEffect } from 'react';
import { MASS_SECTIONS, partsOf } from '@/lib/mass/ordinario';
import { POSTURE_LABEL, SPEAKER_LABEL, type MassLine, type MassPart } from '@/lib/mass/types';
import { PostureIcon } from './MisaPage';

const ALMA_DE_CRISTO = 'Alma de Cristo, santifícame. Cuerpo de Cristo, sálvame. Sangre de Cristo, embriágame. Agua del costado de Cristo, lávame. Pasión de Cristo, confórtame. ¡Oh buen Jesús!, óyeme. Dentro de tus llagas, escóndeme. No permitas que me aparte de ti. Del maligno enemigo, defiéndeme. En la hora de mi muerte, llámame y mándame ir a ti, para que con tus santos te alabe por los siglos de los siglos. Amén.';
const COMUNION_ESPIRITUAL = 'Creo, Jesús mío, que estás realmente presente en el Santísimo Sacramento del altar. Te amo sobre todas las cosas y deseo recibirte en mi alma. Ya que ahora no puedo recibirte sacramentalmente, ven al menos espiritualmente a mi corazón. Como si ya hubieras venido, te abrazo y me uno todo a ti. No permitas que jamás me separe de ti. Amén.';

/** Momentos cuyo texto se abrevia en el librito (indicaciones largas). */
const SHORT_RUBRICS: Record<string, MassLine[]> = {
  consagracion: [
    { who: 'R', text: 'El sacerdote dice sobre el pan y el vino las palabras de Jesús en la Última Cena:' },
    { who: 'S', text: '«Tomen y coman todos de él, porque esto es mi Cuerpo, que será entregado por ustedes». … «Tomen y beban todos de él, porque este es el cáliz de mi Sangre… Hagan esto en conmemoración mía».' },
    { who: 'R', text: 'Al elevar la Hostia y el cáliz, míralos y adora en silencio. En tu interior: «¡Señor mío y Dios mío!» (Jn 20,28).' },
  ],
  intercesiones: [{ who: 'R', text: 'El sacerdote ofrece a Cristo al Padre y reza por la Iglesia, el Papa, el obispo, los vivos y los difuntos, unidos a la Virgen María y a los santos. Recuerda a tus difuntos.' }],
  epiclesis: [{ who: 'R', text: 'El sacerdote extiende las manos sobre el pan y el vino y pide que el Espíritu Santo los santifique. Suele sonar una campanilla.' }],
  entrada: [{ who: 'R', text: 'Entra la procesión con la cruz. El sacerdote besa el altar.' }],
  ofrendas: [
    { who: 'R', text: 'Se llevan al altar el pan y el vino; se hace la colecta. Si no hay canto, el sacerdote bendice a Dios por el pan y por el vino, y a cada oración se responde:' },
    { who: 'P', text: 'Bendito seas por siempre, Señor.' },
  ],
  'oracion-universal': [
    { who: 'R', text: 'Un lector propone las peticiones por la Iglesia, el mundo, los que sufren y la comunidad. A cada una se responde:' },
    { who: 'P', text: 'Te rogamos, óyenos. (o la respuesta que se indique)' },
  ],
  homilia: [{ who: 'R', text: 'El sacerdote o el diácono explica las lecturas. Busca una idea para tu semana.' }],
};

/** Momentos largos que pueden partirse entre páginas. */
const FLOW = new Set(['credo', 'gloria', 'padre-nuestro', 'acto-penitencial']);

/** Cita bíblica principal de cada momento, para el librito. */
function mainRef(p: MassPart) {
  return p.bible[0]?.ref;
}

export function Booklet() {
  useEffect(() => {
    document.documentElement.classList.add('booklet-mode');
    return () => document.documentElement.classList.remove('booklet-mode');
  }, []);
  return (
    <div className="booklet" lang="es">
      {/* Portada */}
      <section className="bk-cover">
        <div className="bk-cover-orn" aria-hidden>
          <svg viewBox="0 0 120 120" width="120" height="120">
            <g stroke="#000" strokeWidth="1" fill="none">
              {Array.from({ length: 24 }, (_, i) => {
                const a = (i * Math.PI) / 12;
                const r1 = 30, r2 = i % 2 ? 46 : 56;
                return <line key={i} x1={60 + r1 * Math.cos(a)} y1={60 + r1 * Math.sin(a)} x2={60 + r2 * Math.cos(a)} y2={60 + r2 * Math.sin(a)} />;
              })}
              <circle cx="60" cy="60" r="24" strokeWidth="1.5" />
            </g>
            <path d="M60 44v32M48 56h24" stroke="#000" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
        <p className="bk-cover-eyebrow">Guía para participar</p>
        <h1 className="bk-cover-title">La Santa Misa</h1>
        <p className="bk-cover-sub">Las respuestas del pueblo, las posturas y el sentido de cada momento</p>
        <p className="bk-cover-quote">«Hagan esto en memoria mía»<br /><span>Lucas 22,19</span></p>
        <p className="bk-cover-foot">Lux</p>
      </section>

      {/* Cómo usar */}
      <section className="bk-page-start">
        <h2 className="bk-h2">Cómo usar este librito</h2>
        <p>Llévalo a Misa y síguelo. Está en el orden de la celebración. Lo que dice <b>todo el pueblo</b> va en <b>negrita</b>, precedido de <b className="bk-who">Todos</b>. Lo que dice el sacerdote va en letra normal, precedido de <span className="bk-who bk-who-s">Sacerdote</span>. Las indicaciones van en <i>cursiva</i>.</p>
        <p>Junto a cada momento verás la postura:</p>
        <ul className="bk-legend">
          {(['pie', 'sentado', 'rodillas'] as const).map((p) => (
            <li key={p}><PostureIcon posture={p} size={13} /> {POSTURE_LABEL[p]}</li>
          ))}
        </ul>
        <p className="bk-small">Las costumbres de postura varían un poco entre parroquias. Ante la duda, haz lo que hace la comunidad.</p>

        <h3 className="bk-h3">Antes de empezar</h3>
        <ul className="bk-list">
          <li><b>Llega unos minutos antes</b> y guarda silencio: es tiempo para hablar con Dios.</li>
          <li>Al entrar, santíguate con <b>agua bendita</b>, recuerdo de tu bautismo.</li>
          <li>Ante el <b>sagrario</b> (donde está Jesús en la Eucaristía) dobla la rodilla derecha hasta el suelo. Si no puedes, haz una inclinación profunda.</li>
          <li>Para comulgar hay que guardar <b>una hora de ayuno</b> (se permiten agua y medicinas) y no tener pecado grave sin confesar.</li>
          <li>Apaga o silencia el teléfono.</li>
        </ul>

        <h3 className="bk-h3">La Misa en cuatro partes</h3>
        <ol className="bk-list">
          <li><b>Ritos iniciales:</b> nos reunimos, pedimos perdón y alabamos a Dios.</li>
          <li><b>Liturgia de la Palabra:</b> Dios nos habla en las lecturas.</li>
          <li><b>Liturgia eucarística:</b> el pan y el vino se convierten en el Cuerpo y la Sangre de Cristo.</li>
          <li><b>Comunión y despedida:</b> recibimos a Jesús y somos enviados.</li>
        </ol>
      </section>

      {MASS_SECTIONS.map((s, si) => (
        <section key={s.id} className="bk-section">
          <div className="bk-keep">
            <h2 className="bk-h2 bk-section-title"><span className="bk-section-n">{si + 1}</span> {s.title}</h2>
            <p className="bk-section-sum">{s.summary}</p>
            <BookletPart part={partsOf(s.id)[0]!} />
          </div>
          {partsOf(s.id).slice(1).map((p) => <BookletPart key={p.id} part={p} />)}
        </section>
      ))}

      <section className="bk-section">
        <h2 className="bk-h2">Cómo comulgar</h2>
        <ul className="bk-list">
          <li>Ponte en la fila con recogimiento. Antes de recibir, haz una <b>inclinación de cabeza</b>.</li>
          <li>El ministro dice: «El Cuerpo de Cristo». Responde: <b>«Amén»</b> («sí, creo»).</li>
          <li><b>En la boca:</b> abre la boca y saca un poco la lengua.</li>
          <li><b>En la mano:</b> pon la mano izquierda sobre la derecha, como un trono. Hazte a un lado y, allí mismo, lleva la Hostia a la boca con la mano derecha.</li>
          <li>Vuelve a tu lugar y da gracias en silencio.</li>
        </ul>
        <div className="bk-box">
          <p className="bk-box-title">¿No puedes comulgar?</p>
          <p className="bk-small">Si no eres católico, no has hecho la primera comunión o tienes un pecado grave sin confesar, quédate en tu lugar o acércate con los brazos cruzados sobre el pecho para recibir una bendición (donde se acostumbre). Puedes hacer la <b>comunión espiritual</b>:</p>
          <p className="bk-prayer">{COMUNION_ESPIRITUAL}</p>
        </div>
        <h3 className="bk-h3">Para dar gracias: Alma de Cristo</h3>
        <p className="bk-prayer">{ALMA_DE_CRISTO}</p>
      </section>

      <section className="bk-page-start">
        <h2 className="bk-h2">La Misa de un vistazo</h2>
        <table className="bk-table">
          <thead><tr><th>Momento</th><th>Postura</th></tr></thead>
          <tbody>
            {MASS_SECTIONS.map((s) => (
              <SummaryRows key={s.id} title={s.title} parts={partsOf(s.id)} />
            ))}
          </tbody>
        </table>
      </section>

      <section className="bk-page-start">
        <h2 className="bk-h2">Palabras que oirás</h2>
        <dl className="bk-glossary">
          <dt>Altar</dt><dd>Mesa del sacrificio y del banquete; signo de Cristo.</dd>
          <dt>Ambón</dt><dd>Lugar desde donde se proclama la Palabra de Dios.</dd>
          <dt>Sagrario</dt><dd>Donde se guarda la Eucaristía. Lo señala una lámpara encendida.</dd>
          <dt>Cáliz</dt><dd>Copa donde se consagra el vino.</dd>
          <dt>Patena y copón</dt><dd>Plato y copa con tapa para las hostias.</dd>
          <dt>Hostia</dt><dd>Pan sin levadura que se consagra. Significa «víctima ofrecida».</dd>
          <dt>Consagración</dt><dd>Momento en que, por las palabras de Cristo, el pan y el vino se convierten en su Cuerpo y su Sangre.</dd>
          <dt>Homilía</dt><dd>Explicación de las lecturas.</dd>
          <dt>Amén</dt><dd>Palabra hebrea: «así es», «así sea». Con ella hacemos nuestra la oración.</dd>
          <dt>Aleluya</dt><dd>Hebreo: «alaben a Dios».</dd>
          <dt>Hosanna</dt><dd>Hebreo: «¡sálvanos!», grito de aclamación.</dd>
          <dt>Misa</dt><dd>Del latín «Ite, missa est»: «Vayan, es el envío».</dd>
        </dl>
        <h3 className="bk-h3">Los colores</h3>
        <dl className="bk-glossary">
          <dt>Blanco</dt><dd>Navidad, Pascua, fiestas del Señor, de la Virgen y de los santos.</dd>
          <dt>Rojo</dt><dd>Pasión, Pentecostés, apóstoles y mártires.</dd>
          <dt>Verde</dt><dd>Tiempo Ordinario.</dd>
          <dt>Morado</dt><dd>Adviento y Cuaresma.</dd>
          <dt>Rosa</dt><dd>III domingo de Adviento y IV de Cuaresma.</dd>
        </dl>
      </section>

      {/* Contraportada */}
      <section className="bk-back">
        <p className="bk-back-quote">«Yo soy el pan vivo bajado del cielo; el que coma de este pan vivirá para siempre».</p>
        <p className="bk-back-ref">Juan 6,51</p>
        <div className="bk-back-info">
          <p><b>¿Quieres saber más?</b> En la aplicación <b>Lux</b>, sección «La Santa Misa», cada momento está explicado a fondo: qué significa, de qué pasajes de la Biblia viene, su historia y qué dice el Catecismo.</p>
          <p className="bk-small">Respuestas del pueblo según el Misal Romano en español en uso en México. De las oraciones del sacerdote solo se reproducen los diálogos y palabras de la Escritura. Explicaciones redactadas por Lux a partir del Catecismo de la Iglesia Católica y de la Instrucción General del Misal Romano. Este librito puede imprimirse y repartirse gratuitamente.</p>
        </div>
      </section>
    </div>
  );
}

function BookletPart({ part }: { part: MassPart }) {
  const lines = SHORT_RUBRICS[part.id] ?? part.lines.filter((l) => !(l.who === 'R' && l.text.length > 160));
  const ref = mainRef(part);
  return (
    <article className={FLOW.has(part.id) ? 'bk-part bk-part-flow' : 'bk-part'}>
      <header className="bk-part-head">
        <h3>{part.title}{part.when && <span className="bk-when"> · {part.when}</span>}</h3>
        <span className="bk-posture"><PostureIcon posture={part.posture} size={11} /> {(part.postureText ?? POSTURE_LABEL[part.posture])}</span>
      </header>
      {!SHORT_RUBRICS[part.id] && <p className="bk-brief">{part.brief}{ref && <span className="bk-ref"> ({ref})</span>}</p>}
      <div className="bk-lines">
        {lines.map((l, i) => {
          if (l.who === 'R') return <p key={i} className="bk-rubric">{l.text}</p>;
          const people = l.who === 'P' || l.who === 'T';
          return (
            <p key={i} className={people ? 'bk-line bk-people' : 'bk-line'}>
              <span className={people ? 'bk-who' : 'bk-who bk-who-s'}>{SPEAKER_LABEL[l.who]}</span> {l.text}
            </p>
          );
        })}
      </div>
    </article>
  );
}

function SummaryRows({ title, parts }: { title: string; parts: MassPart[] }) {
  return (
    <>
      <tr className="bk-table-sec"><td colSpan={2}>{title}</td></tr>
      {parts.map((p) => (
        <tr key={p.id}><td>{p.title}</td><td>{(p.postureText ?? POSTURE_LABEL[p.posture])}</td></tr>
      ))}
    </>
  );
}
