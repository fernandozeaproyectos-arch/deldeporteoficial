// Nombre compacto para pantallas estrechas: quita la aclaración entre paréntesis
// («Central Córdoba (Santiago del Estero)») solo si el resultado sigue siendo único en la tabla.
export function shortTeamName(name: string, others: readonly string[]): string {
  const short = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!short || short === name) return name;
  const clash = others.some((o) => o !== name && (o === short || o.replace(/\s*\([^)]*\)\s*$/, "").trim() === short));
  return clash ? name : short;
}
