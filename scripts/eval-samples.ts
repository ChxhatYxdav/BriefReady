import fs from "node:fs";
import path from "node:path";
import { analyzeRequestWithLlm, getLlmConfig } from "../src/lib/llm-client";
import type { BriefCategory } from "../src/lib/schemas";

interface SampleExpectation {
  confirmedCategories: BriefCategory[];
  unclearKeywords: string[];
  missingCategories: BriefCategory[];
  expectConflict: boolean;
  forbidConfirmedCategories: BriefCategory[];
}

interface EvalSample {
  id: string;
  kind: string;
  requestText: string;
  expected: SampleExpectation;
}

function loadEnvFileIfExists(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    return;
  }
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    const val = line
      .slice(eqIndex + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function main(): Promise<void> {
  const rootDir = path.resolve(import.meta.dirname, "..");
  loadEnvFileIfExists(path.join(rootDir, ".env.local"));
  loadEnvFileIfExists(path.join(rootDir, ".env"));

  const config = getLlmConfig();
  if (!config) {
    console.error(
      "LLM is not configured. Set LLM_BASE_URL, LLM_API_KEY, and LLM_MODEL in .env.local or your shell before running eval:samples.",
    );
    process.exit(1);
  }

  const samplesPath = path.join(rootDir, "scripts", "samples.json");
  const samples = JSON.parse(
    fs.readFileSync(samplesPath, "utf8"),
  ) as EvalSample[];

  console.log(
    `Running ${samples.length} samples against ${config.model} (${config.baseUrl})...\n`,
  );

  let totalMissed = 0;
  let totalInvented = 0;
  let totalRejected = 0;

  for (let idx = 0; idx < samples.length; idx += 1) {
    const sample = samples[idx];
    if (idx > 0) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    const { state, notice, attempts } = await analyzeRequestWithLlm(
      sample.requestText,
      { config },
    );

    const confirmedCats = new Set(
      state.points
        .filter((p) => p.status === "Confirmed")
        .map((p) => p.category),
    );
    const partialText = state.points
      .filter((p) => p.status === "Partially Specified")
      .map((p) => `${p.label} ${p.quote ?? ""}`.toLowerCase())
      .join(" ");

    const missed: string[] = [];
    for (const cat of sample.expected.confirmedCategories) {
      if (!confirmedCats.has(cat)) {
        missed.push(`confirmed:${cat}`);
      }
    }
    for (const kw of sample.expected.unclearKeywords) {
      if (!partialText.includes(kw.toLowerCase())) {
        missed.push(`partial:${kw}`);
      }
    }
    if (sample.expected.expectConflict && state.conflicts.length === 0) {
      missed.push("conflict:none_detected");
    }

    const invented: string[] = [];
    for (const forbidden of sample.expected.forbidConfirmedCategories) {
      if (confirmedCats.has(forbidden)) {
        invented.push(`confirmed:${forbidden}`);
      }
    }

    const rejected = state.discardedQuotesCount;

    totalMissed += missed.length;
    totalInvented += invented.length;
    totalRejected += rejected;

    console.log(
      `[${sample.id}] (${sample.kind}) mode=${state.mode} attempts=${attempts} | missed=${missed.length} invented=${invented.length} rejected=${rejected}`,
    );
    if (notice) {
      console.log(`  notice: ${notice}`);
    }
    if (missed.length > 0) {
      console.log(`  missed details: ${missed.join(", ")}`);
    }
    if (invented.length > 0) {
      console.log(`  invented details: ${invented.join(", ")}`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Samples run: ${samples.length}`);
  console.log(`Total missed:   ${totalMissed}`);
  console.log(`Total invented: ${totalInvented}`);
  console.log(`Total rejected: ${totalRejected}`);
}

main().catch((err) => {
  console.error("Evaluation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
