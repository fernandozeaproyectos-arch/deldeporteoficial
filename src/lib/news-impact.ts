import { editorialText } from "./editorial-policy";

export type ImpactKind = "retiro" | "fichaje-historico" | "record" | "anuncio-trascendente";
/** Detecta relevancia, no acredita que la afirmación sea verdadera. */
export function newsImpact(text: string): ImpactKind | null {
  const t = editorialText(text);
  if (
    /\b(rumor|rumores|podria|habria|retiraria|se retirara si|sin confirmar|no confirmado|desmiente|niega|no se retira|no anuncio|no ha anunciado|es falso|bulo|hipotetico)\b/.test(
      t,
    )
  )
    return null;
  const figure =
    /\b(cristiano ronaldo|cristiano|cr7|lionel messi|messi|mbappe|lamine yamal|haaland|bellingham|vinicius|harry kane|lebron|curry|doncic|verstappen|hamilton|canelo|djokovic|alcaraz|sinner|ohtani)\b/.test(
      t,
    );
  const institution =
    /\b(real madrid|barcelona|club america|chivas|fifa|uefa|champions league|copa mundial|juegos olimpicos|nba|formula 1|nfl)\b/.test(
      t,
    );
  if (
    figure &&
    /\b(retiro|retira|retiro definitivo|fin a su carrera|cuelga las botas)\b/.test(t) &&
    /\b(seleccion|carrera profesional|fin a su carrera|profesional|futbol|tenis|boxeo|baloncesto|formula 1|deporte)\b/.test(t)
  )
    return "retiro";
  if (
    (figure || institution) &&
    /\b(fichaje|traspaso|contrato)\b/.test(t) &&
    /\b(record|historico|mas caro|mayor de la historia)\b/.test(t)
  )
    return "fichaje-historico";
  if (
    (figure || institution) &&
    /\b(record mundial|record historico|maximo goleador historico|marca mundial|primera vez en la historia)\b/.test(
      t,
    )
  )
    return "record";
  if (
    institution &&
    /\b(cancela|cancelacion|suspension definitiva|nuevo formato|cambio de sede|sede oficial|renuncia definitiva)\b/.test(
      t,
    )
  )
    return "anuncio-trascendente";
  return null;
}

/** El impacto nunca exime de confirmar el hecho antes de publicar. */
export function impactVerificationReason(
  text: string,
  evidence: { official: boolean; status: string; unconfirmed: boolean },
): string | null {
  if (!newsImpact(text)) return null;
  if (evidence.unconfirmed || evidence.status === "conflict")
    return "Acontecimiento de alto impacto sin confirmación consistente.";
  if (!evidence.official && evidence.status !== "verified")
    return "Alto impacto: requiere fuente oficial o corroboración verificada antes de publicar.";
  return null;
}
