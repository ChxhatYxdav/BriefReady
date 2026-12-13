import {
  BRIEF_CATEGORIES,
  BriefReadyStateSchema,
  CATEGORY_KEYS,
  createEmptyBriefReadyState,
  normalizeCategoryKey,
  normalizePointStatus,
  TO_BE_CONFIRMED,
  type BriefReadyState,
} from "@/lib/schemas";

const STATE_STORAGE_KEY = "briefready:draft:v1";
const INPUT_STORAGE_KEY = "briefready:input:v1";
const BASELINE_STORAGE_KEY = "briefready:baseline:v1";

function migrateLegacyV1State(raw: Record<string, unknown>): BriefReadyState | null {
  if (raw.version !== 1) {
    return null;
  }

  const migratedPoints = Array.isArray(raw.points)
    ? raw.points
        .map((p) => {
          if (!p || typeof p !== "object") {
            return null;
          }
          const rec = p as Record<string, unknown>;
          const cat =
            typeof rec.category === "string"
              ? normalizeCategoryKey(rec.category)
              : null;
          if (!cat) {
            return null;
          }
          const status =
            typeof rec.status === "string"
              ? normalizePointStatus(rec.status)
              : "Partially Specified";
          return {
            ...rec,
            category: cat,
            status,
          };
        })
        .filter(Boolean)
    : [];

  const existingFieldByCat = new Map<string, Record<string, unknown>>();
  if (Array.isArray(raw.briefFields)) {
    for (const f of raw.briefFields) {
      if (f && typeof f === "object" && typeof (f as Record<string, unknown>).category === "string") {
        const mapped = normalizeCategoryKey((f as Record<string, unknown>).category as string);
        if (mapped) {
          existingFieldByCat.set(mapped, f as Record<string, unknown>);
        }
      }
    }
  }

  const briefFields = CATEGORY_KEYS.map((key) => {
    const prev = existingFieldByCat.get(key);
    return {
      category: key,
      label: BRIEF_CATEGORIES[key].briefFieldLabel,
      value: typeof prev?.value === "string" ? prev.value : TO_BE_CONFIRMED,
      origin: typeof prev?.origin === "string" ? prev.origin : "to_be_confirmed",
      sourcePointIds: Array.isArray(prev?.sourcePointIds) ? prev.sourcePointIds : [],
      clarificationNote:
        typeof prev?.clarificationNote === "string" ? prev.clarificationNote : null,
    };
  });

  const candidate = {
    ...raw,
    version: 2,
    baselineScopeText: "",
    executiveSummary: "",
    executiveSummaryOrigin: "to_be_confirmed",
    points: migratedPoints,
    risks: [],
    scopeCreepItems: [],
    briefFields,
    answerHistory: [],
    changeHistory: [],
  };

  const validated = BriefReadyStateSchema.safeParse(candidate);
  return validated.success ? validated.data : null;
}

/** Reads persisted BriefReady state from browser localStorage safely (migrating v1 if present). */
export function loadBriefReadyState(): BriefReadyState {
  if (typeof window === "undefined") {
    return createEmptyBriefReadyState();
  }

  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) {
      return createEmptyBriefReadyState();
    }
    const parsedJson: unknown = JSON.parse(raw);
    const validated = BriefReadyStateSchema.safeParse(parsedJson);
    if (validated.success) {
      return validated.data;
    }

    if (parsedJson && typeof parsedJson === "object") {
      const migrated = migrateLegacyV1State(parsedJson as Record<string, unknown>);
      if (migrated) {
        return migrated;
      }
    }

    return createEmptyBriefReadyState();
  } catch {
    return createEmptyBriefReadyState();
  }
}

export function saveBriefReadyState(state: BriefReadyState): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy-mode errors gracefully.
  }
}

export function loadDraftInputText(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    return window.localStorage.getItem(INPUT_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveDraftInputText(text: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(INPUT_STORAGE_KEY, text);
  } catch {
    // Ignore storage quota/privacy-mode errors gracefully.
  }
}

export function loadBaselineScopeText(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    return window.localStorage.getItem(BASELINE_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveBaselineScopeText(text: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(BASELINE_STORAGE_KEY, text);
  } catch {
    // Ignore storage quota/privacy-mode errors gracefully.
  }
}

export function clearStoredBriefReadyData(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(STATE_STORAGE_KEY);
    window.localStorage.removeItem(INPUT_STORAGE_KEY);
    window.localStorage.removeItem(BASELINE_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}
