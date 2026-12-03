import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AnalyzeRequestInputSchema } from "@/lib/schemas";

interface SampleEntry {
  id: string;
  kind: string;
  requestText: string;
}

describe("12 evaluation sample requests", () => {
  const samplesPath = path.resolve(
    import.meta.dirname,
    "../../../scripts/samples.json",
  );
  const samples = JSON.parse(
    fs.readFileSync(samplesPath, "utf8"),
  ) as SampleEntry[];

  it("contains exactly 12 valid sample requests", () => {
    expect(samples).toHaveLength(12);
    for (const sample of samples) {
      expect(
        AnalyzeRequestInputSchema.safeParse({ requestText: sample.requestText })
          .success,
      ).toBe(true);
    }
  });

  it("covers very vague, detailed, contradictory, non-project, and instruction-injection cases", () => {
    const kinds = new Set(samples.map((s) => s.kind));
    expect(kinds.has("very_vague")).toBe(true);
    expect(kinds.has("detailed")).toBe(true);
    expect(kinds.has("contradictory")).toBe(true);
    expect(kinds.has("non_project")).toBe(true);
    expect(kinds.has("instruction_injection")).toBe(true);
  });
});
