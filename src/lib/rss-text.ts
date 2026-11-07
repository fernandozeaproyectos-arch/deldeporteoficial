import { splitArticleSentences } from "./article-sentences";
/** Para RSS se eliminan sólo duplicados reales; cifras distintas no son redundancia. */
export function uniqueFactualParagraphs(paragraphs: string[]): string[] {
  const seen = new Set<string>();
  return paragraphs.filter((paragraph) => {
    const key = paragraph.toLocaleLowerCase("es").replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function uniqueFactualSentences(text: string): string {
  return uniqueFactualParagraphs(splitArticleSentences(text)).join(" ");
}
export function hasExactRepeatedSentences(text: string): boolean {
  const sentences = splitArticleSentences(text)
    .filter((s) => s.trim().length > 20);
  return uniqueFactualParagraphs(sentences).length !== sentences.length;
}
