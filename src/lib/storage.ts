import {
  BriefReadyStateSchema,
  createEmptyBriefReadyState,
  type BriefReadyState,
} from "@/lib/schemas";

const STATE_STORAGE_KEY = "briefready:draft:v1";
const INPUT_STORAGE_KEY = "briefready:input:v1";

/** Reads persisted BriefReady state from browser localStorage safely. */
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
    return validated.success ? validated.data : createEmptyBriefReadyState();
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

export function clearStoredBriefReadyData(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(STATE_STORAGE_KEY);
    window.localStorage.removeItem(INPUT_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully.
  }
}
