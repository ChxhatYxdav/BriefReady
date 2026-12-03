"use client";

import * as React from "react";
import {
  createEmptyBriefReadyState,
  type BriefReadyState,
} from "@/lib/schemas";
import {
  addManualPointInState,
  updatePointInState,
  type AddManualPointInput,
  type UpdatePointInput,
} from "@/lib/state-mutations";
import {
  clearStoredBriefReadyData,
  loadBriefReadyState,
  loadDraftInputText,
  saveBriefReadyState,
  saveDraftInputText,
} from "@/lib/storage";

interface BriefReadyContextValue {
  hydrated: boolean;
  state: BriefReadyState;
  draftInputText: string;
  analysisNotice: string | null;
  setDraftInputText: (text: string) => void;
  setAnalysisNotice: (notice: string | null) => void;
  applyNewAnalysis: (nextState: BriefReadyState, notice: string | null) => void;
  setState: (
    updater: BriefReadyState | ((prev: BriefReadyState) => BriefReadyState),
  ) => void;
  updatePoint: (input: UpdatePointInput) => void;
  addManualPoint: (input: AddManualPointInput) => void;
  clearAll: () => void;
}

const BriefReadyContext = React.createContext<BriefReadyContextValue | null>(
  null,
);

interface StoreSnapshot {
  state: BriefReadyState;
  draftInputText: string;
  analysisNotice: string | null;
}

const SERVER_SNAPSHOT: StoreSnapshot = {
  state: createEmptyBriefReadyState(),
  draftInputText: "",
  analysisNotice: null,
};

let clientSnapshot: StoreSnapshot | null = null;
const storeListeners = new Set<() => void>();

function getClientSnapshot(): StoreSnapshot {
  if (!clientSnapshot) {
    const savedState = loadBriefReadyState();
    const savedInput = loadDraftInputText();
    clientSnapshot = {
      state: savedState,
      draftInputText: savedInput || savedState.originalText,
      analysisNotice: null,
    };
  }
  return clientSnapshot;
}

function getServerSnapshot(): StoreSnapshot {
  return SERVER_SNAPSHOT;
}

function subscribeStore(listener: () => void): () => void {
  storeListeners.add(listener);

  const handleStorage = () => {
    const savedState = loadBriefReadyState();
    const savedInput = loadDraftInputText();
    clientSnapshot = {
      state: savedState,
      draftInputText: savedInput || savedState.originalText,
      analysisNotice: clientSnapshot?.analysisNotice ?? null,
    };
    emitChange();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    storeListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function emitChange(): void {
  for (const listener of storeListeners) {
    listener();
  }
}

const subscribeHydrated = () => () => {};

/**
 * Provides shared BriefReady draft state across /, /review, /brief, and /questions,
 * backed by browser localStorage via useSyncExternalStore for hydration-safe persistence.
 */
export function BriefReadyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = React.useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );

  const snapshot = React.useSyncExternalStore(
    subscribeStore,
    getClientSnapshot,
    getServerSnapshot,
  );

  const setDraftInputText = React.useCallback((text: string) => {
    const current = getClientSnapshot();
    saveDraftInputText(text);
    clientSnapshot = { ...current, draftInputText: text };
    emitChange();
  }, []);

  const setAnalysisNotice = React.useCallback((notice: string | null) => {
    const current = getClientSnapshot();
    clientSnapshot = { ...current, analysisNotice: notice };
    emitChange();
  }, []);

  const setState = React.useCallback(
    (
      updater: BriefReadyState | ((prev: BriefReadyState) => BriefReadyState),
    ) => {
      const current = getClientSnapshot();
      const nextState =
        typeof updater === "function" ? updater(current.state) : updater;
      saveBriefReadyState(nextState);
      clientSnapshot = { ...current, state: nextState };
      emitChange();
    },
    [],
  );

  const applyNewAnalysis = React.useCallback(
    (nextState: BriefReadyState, notice: string | null) => {
      saveBriefReadyState(nextState);
      saveDraftInputText(nextState.originalText);
      clientSnapshot = {
        state: nextState,
        draftInputText: nextState.originalText,
        analysisNotice: notice,
      };
      emitChange();
    },
    [],
  );

  const updatePoint = React.useCallback(
    (input: UpdatePointInput) => {
      setState((prev) => updatePointInState(prev, input));
    },
    [setState],
  );

  const addManualPoint = React.useCallback(
    (input: AddManualPointInput) => {
      setState((prev) => addManualPointInState(prev, input));
    },
    [setState],
  );

  const clearAll = React.useCallback(() => {
    clearStoredBriefReadyData();
    clientSnapshot = {
      state: createEmptyBriefReadyState(),
      draftInputText: "",
      analysisNotice: null,
    };
    emitChange();
  }, []);

  const value = React.useMemo<BriefReadyContextValue>(
    () => ({
      hydrated,
      state: snapshot.state,
      draftInputText: snapshot.draftInputText,
      analysisNotice: snapshot.analysisNotice,
      setDraftInputText,
      setAnalysisNotice,
      applyNewAnalysis,
      setState,
      updatePoint,
      addManualPoint,
      clearAll,
    }),
    [
      hydrated,
      snapshot,
      setDraftInputText,
      setAnalysisNotice,
      applyNewAnalysis,
      setState,
      updatePoint,
      addManualPoint,
      clearAll,
    ],
  );

  return (
    <BriefReadyContext.Provider value={value}>
      {children}
    </BriefReadyContext.Provider>
  );
}

export function useBriefReady(): BriefReadyContextValue {
  const ctx = React.useContext(BriefReadyContext);
  if (!ctx) {
    throw new Error("useBriefReady must be used inside BriefReadyProvider.");
  }
  return ctx;
}
