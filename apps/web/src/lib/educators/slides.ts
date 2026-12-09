/** Una presentación es Markdown con las diapositivas separadas por una línea `---` (fuera de bloques de código). */
export function parseSlides(md: string): string[] {
  const slides: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const line of md.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (!fence && /^\s*---\s*$/.test(line)) {
      slides.push(cur.join('\n'));
      cur = [];
    } else cur.push(line);
  }
  slides.push(cur.join('\n'));
  return slides.map((s) => s.trim()).filter(Boolean);
}
