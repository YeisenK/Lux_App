# Ciclo temático del versículo diario — fuente editorial

**Estado: revisado y publicado** (v0.6.0, 30-11-2026) en el catálogo oficial (`content/packs/daily.ciclo-tematico.json.gz`). Viene **incluido en la app** (`apps/web/scripts/sync-bundled-packs.mjs`) y alimenta el widget Android «Versículo del día» (`tools/ingest/src/widget.ts`).

Naturaleza del contenido: `devotional` (ayuda para la oración personal; **no es Magisterio** ni comentario autorizado). El texto bíblico NO se copia aquí: la app lo toma de la Biblia instalada por el usuario.

## Archivos
`ciclo-01-mar.md` (1 ene – 31 mar, incluye 29 feb), `ciclo-04-jun.md`, `ciclo-07-sep.md`, `ciclo-10-dic.md`, y `fiestas-moviles.md`.

## Fiestas móviles
`fiestas-moviles.md` trae entradas con encabezado `## @<id> · Título`, donde `<id>` es el de la celebración en `packages/shared/src/liturgy.ts` (Miércoles de Ceniza, Domingo de Ramos, Lunes a Miércoles Santo, Triduo, octava de Pascua, Divina Misericordia, Ascensión, Pentecostés, Trinidad, Corpus, Sagrado Corazón, Inmaculado Corazón, Sumo y Eterno Sacerdote, Sagrada Familia, Bautismo del Señor y Cristo Rey). Cuando ese día se celebra la fiesta según el calendario elegido en la app (México por defecto), su entrada sustituye a la de `MM-DD` (`getDailyEntry` en `apps/web/src/lib/daily/select.ts`). Las fiestas de fecha fija (Guadalupe, Navidad, Inmaculada…) siguen en su `MM-DD`. Si el calendario traslada una de ellas (Epifanía al domingo en México, Anunciación o San José en Semana Santa, Inmaculada o san Juan Bautista; lista `TRANSFERABLE_FEASTS` en `select.ts`), la app intercambia las entradas: el día en que se celebra muestra la de la fiesta y su fecha original muestra la del día al que se trasladó. La validación rechaza ids que no existan en el calendario; aquí sí se admite repetir una cita del ciclo. El widget de Android incluido en el APK solo lleva los 366 días: la app le envía el de la fiesta al abrirse.

## Formato exacto de cada entrada
```markdown
## 03-19 · San José, esposo de la Virgen María
- Tema: La familia de Nazaret
- Cita: Mt 1,18-24
- Relacionadas: Lc 2,41-52; Sal 112,1-3

### Contexto
Dos o tres frases: dónde está el pasaje en el libro, quién habla, a quién, qué ocurre antes y después.

### Reflexión
Entre 80 y 140 palabras.

### Para meditar
1. Pregunta personal y concreta.
2. Otra pregunta.
3. (opcional) Una tercera.

### Oración
Oración breve (30–70 palabras), dirigida a Dios, en segunda persona, terminada en «Amén».
```
- El encabezado es `## MM-DD · Título del día`. El título es la fiesta si el día la tiene (ver lista), o una frase breve sobre el tema.
- `Cita`: UNA referencia de 1 a 6 versículos, en formato español (`Libro cap,vers-vers`, abreviaturas de la Biblia de Jerusalén: Gn, Ex, Lv, Nm, Dt, Jos, Jue, Rt, 1 S, 2 S, 1 R, 2 R, 1 Cr, 2 Cr, Esd, Ne, Tb, Jdt, Est, 1 M, 2 M, Jb, Sal, Pr, Ecl, Ct, Sab, Si, Is, Jr, Lm, Ba, Ez, Dn, Os, Jl, Am, Abd, Jon, Mi, Na, Ha, So, Ag, Za, Ml, Mt, Mc, Lc, Jn, Hch, Rm, 1 Co, 2 Co, Ga, Ef, Flp, Col, 1 Ts, 2 Ts, 1 Tm, 2 Tm, Tt, Flm, Hb, St, 1 P, 2 P, 1 Jn, 2 Jn, 3 Jn, Jds, Ap).
- **Salmos con numeración hebrea moderna** (la de la Biblia de Jerusalén: «El Señor es mi pastor» = Sal 23). La app la convierte a la numeración de la Vulgata cuando hace falta.
- `Relacionadas`: 1 a 3 referencias separadas por `;`.

## Reglas de contenido (obligatorias)
1. Fidelidad a la fe católica; nada contrario al Catecismo. Ante una cuestión discutida, no tomar partido: limitarse a lo seguro.
2. **No citar** números del Catecismo, documentos, Padres ni santos con frases entre comillas: no se pueden verificar aquí. Se puede mencionar a un santo sin atribuirle palabras («como santa Teresa, que…» sin cita textual).
3. No copiar texto de ninguna traducción bíblica moderna con derechos (Biblia de Jerusalén, Latinoamericana, etc.). Se puede aludir al contenido del versículo con palabras propias.
4. Referencias **reales y exactas**: que el versículo diga lo que la reflexión supone. Ante la duda, elegir un pasaje más conocido.
5. Variedad: no repetir la misma `Cita` en todo el año. Equilibrio entre AT, Salmos, Evangelios y cartas (al menos un tercio de Evangelios).
6. Tono sobrio, cálido y concreto; tuteo («tú»). Sin moralismo ni frases hechas. Español neutro.
7. Las preguntas invitan a examinar la propia vida, no son de examen escolar.

## Fiestas de fecha fija (usarlas en su día)
01-01 Santa María, Madre de Dios · 01-06 Epifanía del Señor · 01-25 Conversión de san Pablo · 02-02 Presentación del Señor · 02-11 Nuestra Señora de Lourdes · 02-22 Cátedra de san Pedro · 03-19 San José · 03-25 Anunciación del Señor · 04-25 San Marcos · 05-01 San José obrero · 05-31 Visitación · 06-24 Natividad de san Juan Bautista · 06-29 San Pedro y san Pablo · 07-22 Santa María Magdalena · 07-25 Santiago apóstol · 07-26 San Joaquín y santa Ana · 08-06 Transfiguración · 08-15 Asunción de la Virgen · 08-22 Santa María Reina · 09-08 Natividad de la Virgen · 09-14 Exaltación de la Santa Cruz · 09-15 Nuestra Señora de los Dolores · 09-29 Santos arcángeles · 10-02 Santos ángeles custodios · 10-04 San Francisco de Asís · 10-07 Nuestra Señora del Rosario · 10-12 Nuestra Señora del Pilar · 10-15 Santa Teresa de Jesús · 11-01 Todos los Santos · 11-02 Fieles difuntos · 11-09 Dedicación de la basílica de Letrán · 12-08 Inmaculada Concepción · 12-12 Nuestra Señora de Guadalupe · 12-14 San Juan de la Cruz · 12-25 Natividad del Señor · 12-26 San Esteban · 12-27 San Juan evangelista · 12-28 Santos Inocentes. (01-01 a 01-06 y 12-17 a 12-31 en clave de Navidad.)

## Plan de temas (semanas aproximadas)
| Fechas | Tema |
|---|---|
| 01-01 – 01-06 | Navidad y Epifanía: Dios con nosotros |
| 01-07 – 01-13 | El Bautismo de Jesús y nuestro bautismo |
| 01-14 – 01-20 | Dios Padre, creador |
| 01-21 – 01-27 | La llamada: vocación y conversión |
| 01-28 – 02-03 | Abraham, padre en la fe |
| 02-04 – 02-10 | Moisés y la Alianza |
| 02-11 – 02-17 | Los Mandamientos, camino de libertad |
| 02-18 – 02-24 | El pecado y la misericordia |
| 02-25 – 03-03 | Conversión, penitencia y ayuno |
| 03-04 – 03-10 | Las parábolas de la misericordia |
| 03-11 – 03-17 | El desierto y la tentación |
| 03-18 – 03-24 | San José y la fidelidad silenciosa |
| 03-25 – 03-31 | La Anunciación y el «sí» de María |
| 04-01 – 04-07 | La Cruz de Cristo |
| 04-08 – 04-14 | La Resurrección |
| 04-15 – 04-21 | Testigos del Resucitado |
| 04-22 – 04-28 | El Buen Pastor |
| 04-29 – 05-05 | El trabajo y la dignidad humana |
| 05-06 – 05-12 | María, Madre de la Iglesia |
| 05-13 – 05-19 | La vid y los sarmientos: permanecer en Cristo |
| 05-20 – 05-26 | El Espíritu Santo |
| 05-27 – 06-02 | La Iglesia, pueblo de Dios |
| 06-03 – 06-09 | La Eucaristía, pan de vida |
| 06-10 – 06-16 | El Sagrado Corazón: el amor de Dios |
| 06-17 – 06-23 | La Palabra de Dios |
| 06-24 – 06-30 | Los apóstoles: Pedro, Pablo y el envío |
| 07-01 – 07-07 | La oración |
| 07-08 – 07-14 | Las Bienaventuranzas |
| 07-15 – 07-21 | El Padrenuestro |
| 07-22 – 07-28 | Discípulos y amigos de Jesús |
| 07-29 – 08-04 | La confianza en la Providencia |
| 08-05 – 08-11 | La Transfiguración: la gloria escondida |
| 08-12 – 08-18 | María asunta: la esperanza del cielo |
| 08-19 – 08-25 | La humildad |
| 08-26 – 09-01 | La sabiduría de Dios |
| 09-02 – 09-08 | La familia |
| 09-09 – 09-15 | La Cruz gloriosa y el sufrimiento |
| 09-16 – 09-22 | La justicia y los pobres |
| 09-23 – 09-29 | Los ángeles y el combate espiritual |
| 09-30 – 10-06 | La creación y su cuidado |
| 10-07 – 10-13 | El Rosario: contemplar con María |
| 10-14 – 10-20 | La fe |
| 10-21 – 10-27 | La misión |
| 10-28 – 11-03 | La santidad y la comunión de los santos |
| 11-04 – 11-10 | La muerte y la vida eterna |
| 11-11 – 11-17 | La esperanza |
| 11-18 – 11-24 | Cristo Rey |
| 11-25 – 12-01 | Estén en vela: la venida del Señor |
| 12-02 – 12-08 | Los profetas y la Inmaculada |
| 12-09 – 12-16 | La alegría que viene: Juan Bautista y Guadalupe |
| 12-17 – 12-24 | «Oh» de Adviento: el Mesías esperado |
| 12-25 – 12-31 | Navidad: el Verbo se hizo carne |

## Numeración de versículos en Salmos y otros libros
Los versículos citados siguen la numeración de las Biblias españolas instaladas (SBLM y BLL, capítulos hebreos): **no cuentan el título del salmo como versículo** y siguen la versificación inglesa en pocos pasajes (p. ej. Is 9,2-4 = «el pueblo que andaba en tinieblas», Mi 5,2 = «Belén Efrata», Os 2,14, Jl 2,28-29, Mal 4,2, Sal 51,1-4 = «Misericordia»). Por eso difieren en 1–2 de la Biblia de Jerusalén. `daily check` coteja cada cita con el texto SBLM. Ojo: la conversión a Vulgata de `@bc/shared` conserva los números de versículo, y los salmos de la Vulgata sí cuentan el título; en los salmos con título la app debería ajustar el versículo al mostrar otra versión.

## Cómo editar y publicar
1. Corrige el `.md` y ejecuta `pnpm --filter @bc/ingest exec tsx src/cli.ts daily check`: debe terminar con 0 errores (referencias existentes en SBLM, 80–140 palabras de reflexión, oración 30–70 con «Amén», 2–3 preguntas, 366 fechas únicas, ninguna Cita repetida).
2. `... daily pack` regenera `content/packs/daily.ciclo-tematico.json.gz` y su entrada en `content/catalog.json` (determinista: si el texto no cambia, el paquete tampoco).
3. `pnpm --filter @bc/ingest exec tsx src/widget.ts` regenera los versículos del widget (`apps/mobile/android/app/src/main/res/raw/versiculos_dia.json`).
4. Compila la app: el paquete incluido se actualiza en los usuarios con la nueva versión.
