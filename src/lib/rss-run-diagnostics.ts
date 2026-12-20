type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : null;
}
function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((s): s is string => typeof s === "string" && !!s.trim())
    : [];
}
/** Lee registros actuales y heredados sin presentar JSON como si fuera un motivo. */
export function rssRunDiagnostics(detail: unknown, drafts: unknown = []) {
  let metadata = record(detail);
  let invalidDetail = false;
  const legacy: string[] = [];
  if (typeof detail === "string" && detail.trim()) {
    try {
      metadata = record(JSON.parse(detail));
    } catch {
      if (detail.trim().startsWith("{")) invalidDetail = true;
      else
        legacy.push(
          ...detail
            .split(" | ")
            .map((s) => s.trim())
            .filter(Boolean),
        );
    }
  }
  const traces = Array.isArray(metadata?.candidates) ? metadata.candidates : [];
  const savedDrafts = Array.isArray(drafts) ? drafts : [];
  const reviews = [...savedDrafts, ...traces]
    .map(record)
    .filter((r): r is RecordValue => !!r)
    .filter((r) =>
      [
        "pending_review",
        "pending_post_ai",
        "rejected_draft",
        "rejected_post_ai",
        "parse_error",
      ].includes(String(r.status ?? r.outcome)),
    );
  // Saved drafts contain untruncated reasons even for old, truncated detail JSON.
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  const rows = reviews.length ? reviews : traces.map(record).filter((r): r is RecordValue => !!r);
  for (const row of rows) {
    const title = String(row.candidate ?? row.title ?? "");
    for (const reason of strings(row.reasons)) {
      const key = `${title.slice(0, 90)}\n${reason}`;
      if (seen.has(key)) continue;
      seen.add(key);
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
  }
  if (!counts.size)
    for (const reason of [...strings(metadata?.reasons), ...legacy])
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
  return {
    metadata: metadata ?? {},
    invalidDetail,
    topReasons: [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([reason, n]) => `${reason} (${n})`),
  };
}

/** Limita el tamaño conservando JSON válido, contadores y los motivos de revisión. */
export function serializeRssRun(
  counts: Record<string, number>,
  candidates: unknown[],
  extra: RecordValue = {},
  maxLength = 20000,
): string {
  const priority = (value: unknown) =>
    ["pending_review", "rejected_draft", "parse_error", "published"].includes(
      String(record(value)?.outcome),
    )
      ? 0
      : 1;
  const sorted = [...candidates].sort((a, b) => priority(a) - priority(b));
  const payload: RecordValue = {
    counts,
    ...extra,
    candidates: sorted,
    candidatesTotal: candidates.length,
  };
  let json = JSON.stringify(payload);
  // Prioritize editorial causes over verbose source-health snapshots.
  for (const field of [
    "sources",
    "officialSources",
    "pendingCoverage",
    "disabledSources",
    "sourceAlerts",
  ]) {
    if (json.length <= maxLength) break;
    if (!(field in payload)) continue;
    payload[field] = Array.isArray(payload[field]) ? [] : {};
    payload.truncated = true;
    json = JSON.stringify(payload);
  }
  while (json.length > maxLength && sorted.length) {
    sorted.pop();
    payload.truncated = true;
    json = JSON.stringify(payload);
  }
  if (json.length > maxLength) {
    // Full source diagnostics can be large; retain their counts and a bounded cause list.
    const reasons = strings(extra.reasons)
      .slice(0, 10)
      .map((s) => s.slice(0, 500));
    json = JSON.stringify({
      counts,
      engine: extra.engine,
      dailyTarget: extra.dailyTarget,
      reasons,
      candidates: sorted,
      candidatesTotal: candidates.length,
      truncated: true,
    });
  }
  return json;
}

/** A private-role SQL permission failure is operational, not an editorial quality rejection. */
export function isEditorialPermissionError(value: unknown): boolean {
  return typeof value === "string" && /permission denied for function (?:app_private\.)?editorial_access\b/i.test(value);
}
export function hasEditorialPermissionError(run: {error?:unknown;detail?:unknown;drafts?:unknown}|null|undefined):boolean {
  if (!run) return false;
  return [run.error,run.detail,run.drafts].some(value=>{
    if (typeof value === "string") return isEditorialPermissionError(value);
    if (!value) return false;
    try {return isEditorialPermissionError(JSON.stringify(value));}catch{return false;}
  });
}
