// Compare continuous passages, not isolated names or sports terminology.
// A match is a review signal, never proof of infringement.
function tokens(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFC")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}
export function overlap(body: string, source: string) {
  const words = tokens(body),
    original = tokens(source);
  if (words.length < 80 || original.length < 80) return 0;
  const phrases = new Set<string>();
  for (let i = 9; i < original.length; i++) phrases.add(original.slice(i - 9, i + 1).join(" "));
  let same = 0;
  for (let i = 9; i < words.length; i++)
    if (phrases.has(words.slice(i - 9, i + 1).join(" "))) same++;
  return same / (words.length - 9);
}
export function reviewSignals(title: string, body: string, source: string) {
  const reasons: string[] = [];
  const paragraphs = body
    .split(/\n+/)
    .map((x) => tokens(x).join(" "))
    .filter((x) => x.length >= 50);
  if (new Set(paragraphs).size < paragraphs.length) reasons.push("Párrafo repetido en el cuerpo.");
  if (/^(?:¡?bombazo\b|no vas a creer\b|no podrás creer\b)/iu.test(title.trim()))
    reasons.push("Revisar titular sensacionalista.");
  if (/^(?:lee también|te puede interesar|más noticias|ver también)\s*[:|–-]?\s+\S/im.test(body))
    reasons.push("Posible titular ajeno en el cuerpo.");
  const headline = tokens(title);
  const opening = body.trim().replace(/^(?:de acuerdo con|según) [^,\n]{1,90},\s*/iu, "");
  if (
    headline.length >= 8 &&
    tokens(opening).slice(0, headline.length).join(" ") === headline.join(" ") &&
    /^[^\n]{1,260}[.?!]/.test(opening)
  )
    reasons.push("El inicio del cuerpo repite el titular. Revisar la extracción.");
  if (
    /\b(?:inaugurado|inaugurada|celebrado|celebrada|disputado|disputada) el (?:con|en|ante|por)\b/iu.test(
      body,
    )
  )
    reasons.push("Posible fecha incompleta en el cuerpo.");
  if (overlap(body, source) >= 0.7)
    reasons.push(
      "Coincidencia extensa con la fuente. Revisar atribución, derechos y aporte editorial.",
    );
  return reasons;
}
