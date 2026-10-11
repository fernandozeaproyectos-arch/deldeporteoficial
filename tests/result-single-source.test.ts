import { describe, expect, it } from "bun:test";
import { extraVerificationReason } from "@/lib/news-verification.server";

const base = { status: "single-source" as const, sources: ["marca"], unconfirmed: false };

describe("resultados con una sola fuente", () => {
  it("un medio confiable basta para publicar un resultado final", () => {
    expect(
      extraVerificationReason({ text: "Chivas empató 1-1 con Atlas", official: false, trusted: true, verification: { ...base, resultStage: "final" } as any }),
    ).toBeNull();
  });
  it("una fuente no confiable sigue bloqueada", () => {
    expect(
      extraVerificationReason({ text: "Chivas empató 1-1 con Atlas", official: false, trusted: false, verification: { ...base, resultStage: "final" } as any }),
    ).not.toBeNull();
  });
});
