import { createHmac, randomUUID, timingSafeEqual, createHash } from "node:crypto";
function sign(...fields: string[]) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Convocatoria no disponible");
  return createHmac("sha256", key)
    .update(JSON.stringify(["talento-v1", ...fields]))
    .digest("hex");
}
export function issueProof(email: string, cookie: string) {
  const seed = Date.now() + "." + randomUUID();
  return seed + "." + sign(seed, email, cookie);
}
export function verifyProof(email: string, cookie: string, token: string, counter: number) {
  const [time, id, signature, ...rest] = token.split(".");
  const age = Date.now() - Number(time);
  if (
    !cookie ||
    rest.length ||
    !/^\d{13}$/.test(time) ||
    age < 0 ||
    age > 600000 ||
    !/^[a-f0-9]{64}$/.test(signature ?? "")
  )
    return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(time + "." + id, email, cookie))))
    return null;
  const digest = createHash("sha256")
    .update(token + ":" + counter)
    .digest();
  if (digest.readUInt16BE(0) >= 4) return null;
  return { proof: signature, client_hash: sign("client", cookie) };
}
