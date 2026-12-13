'use client';
/**
 * «Para entender» (/en-memoria/entender/): por qué la Iglesia reza por los difuntos, con sus fuentes.
 * Solo doctrina del Catecismo y del Enchiridion Indulgentiarum; las costumbres populares se rotulan como tales.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { momentHref } from '../seasons/GraceMoment';
import { ScreenHeader, Section } from '../ui';

const CIC = ({ n }: { n: string }) => <Link href={`/catecismo/?n=${n.split(/[-,]/)[0]}`} className="text-accent">CIC {n}</Link>;
const P = ({ children }: { children: ReactNode }) => <p className="mb-3 text-[15.5px] leading-relaxed">{children}</p>;

export function InMemoryAbout() {
  return (
    <div className="mx-auto max-w-read" data-testid="memoria-entender">
      <ScreenHeader back="/en-memoria/" title="Para entender" subtitle="Por qué rezamos por los difuntos" />

      <Section title="La comunión de los santos">
        <P>La Iglesia es una sola familia: los que peregrinamos en la tierra, los difuntos que se purifican y los bienaventurados del cielo. Desde los primeros tiempos honra la memoria de los difuntos y ofrece sufragios por ellos, «pues es una idea santa y provechosa orar por los difuntos para que se vean libres de sus pecados» (2 M 12,46). Nuestra oración por ellos puede no solo ayudarles, sino también hacer eficaz su intercesión en nuestro favor (<CIC n="958" />).</P>
      </Section>

      <Section title="La purificación final">
        <P>Los que mueren en la gracia y la amistad de Dios, pero imperfectamente purificados, tienen asegurada su salvación eterna; después de la muerte pasan por una purificación para obtener la santidad necesaria y entrar en la alegría del cielo. La Iglesia llama <em>purgatorio</em> a esta purificación final, que es completamente distinta del castigo de los condenados (<CIC n="1030-1031" />).</P>
        <P>No sabemos quién está en el purgatorio ni cuánto tiempo: lo dejamos en la misericordia de Dios. Por eso se reza por todos los difuntos con confianza, sin cálculos.</P>
      </Section>

      <Section title="Qué podemos hacer por ellos">
        <ul className="mb-3 list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed">
          <li><strong>Ofrecer la Misa.</strong> Es el sufragio principal: el sacrificio eucarístico se ofrece también por los fieles difuntos (<CIC n="1032" />, <CIC n="1371" />). Por eso es costumbre encargar Misas por ellos, sobre todo en el aniversario.</li>
          <li><strong>Rezar.</strong> El Rosario, el novenario, el «Descanso eterno», el De profundis… cualquier oración hecha con fe.</li>
          <li><strong>Limosnas, obras de penitencia e indulgencias</strong> en su favor (<CIC n="1032" />). Las indulgencias se pueden aplicar a los difuntos a modo de sufragio (<CIC n="1479" />).</li>
        </ul>
        <P>Rezar por ellos no es comprar nada: es pedir a Dios por quienes amamos, confiando en su misericordia. Lux no promete efectos de ninguna oración.</P>
      </Section>

      <Section title="Noviembre">
        <P>El <strong>1 de noviembre</strong> es la solemnidad de Todos los Santos, y el <strong>2</strong>, la Conmemoración de todos los fieles difuntos. La tradición dedica el mes de noviembre a rezar por ellos.</P>
        <P>Del 1 al 8 de noviembre la Iglesia concede indulgencia plenaria, aplicable solo a los difuntos, a quien visite un cementerio y rece por ellos, aunque sea mentalmente. El día 2 se gana también visitando una iglesia u oratorio y rezando el Padre Nuestro y el Credo. Se piden las condiciones habituales: confesión, comunión, oración por las intenciones del Papa y desapego de todo pecado (<em>Enchiridion Indulgentiarum</em>, 2004, conc. 29). <Link href={momentHref('difuntos-octava')} className="text-accent">Cómo ganarla</Link>.</P>
      </Section>

      <Section title="El Día de Muertos">
        <P>En México y en otros países de Latinoamérica, los días 1 y 2 de noviembre se vive el Día de Muertos: se visitan y adornan las tumbas, se pone la ofrenda con fotografías, flores de cempasúchil, velas y lo que gustaba a los difuntos, y se reza por ellos. Es una <strong>costumbre popular</strong>, no un rito litúrgico: se vive bien cuando lleva a la oración, a la Misa y a la esperanza en la resurrección.</P>
      </Section>

      <Section title="El novenario y el Rosario">
        <P>Tras un fallecimiento, en muchos lugares la familia reza durante nueve días, a menudo con el Rosario. Son <strong>costumbres de piedad popular</strong>, buenas y libres: no hay un número de días ni de oraciones que «obligue» a Dios.</P>
      </Section>

      <Section title="En el duelo">
        <P>Llorar a quien se ha ido no es falta de fe: Jesús lloró ante la tumba de su amigo Lázaro (Jn 11,35). La fe no quita el dolor, pero le da esperanza: «Yo soy la resurrección y la vida» (Jn 11,25). Si el duelo pesa demasiado, busca compañía: tu parroquia, un sacerdote o un profesional pueden ayudarte.</P>
      </Section>

      <p className="mt-6 text-[13px] text-muted">Fuentes: Catecismo de la Iglesia Católica, 958, 1030-1032, 1371 y 1479; Penitenciaría Apostólica, <em>Enchiridion Indulgentiarum</em> (4.ª ed., 2004), concesión 29; Biblia: 2 M 12,43-46; Jn 11.</p>
    </div>
  );
}
