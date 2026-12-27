"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

const STORAGE_KEY = "kantong:balancesHidden";

// Balances start hidden every time the app is opened fresh. The choice is
// kept in sessionStorage, not localStorage, so it survives reloads and
// switching tabs within a visit but resets to hidden on the next open.
let fallbackHidden = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): boolean {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    return stored !== null ? stored === "true" : fallbackHidden;
  } catch {
    return fallbackHidden;
  }
}

function getServerSnapshot(): boolean {
  return true;
}

function toggleBalanceVisibility(): void {
  const next = !getSnapshot();
  fallbackHidden = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    // Storage unavailable: the toggle still works for this page view.
  }
  for (const listener of listeners) listener();
}

const BalanceVisibilityContext = createContext<{
  hidden: boolean;
  toggle: () => void;
} | null>(null);

/** Wraps the dashboard so any component can read/toggle the hide-balances state. */
export function BalanceVisibilityProvider({ children }: { children: ReactNode }) {
  const hidden = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <BalanceVisibilityContext.Provider value={{ hidden, toggle: toggleBalanceVisibility }}>
      {children}
    </BalanceVisibilityContext.Provider>
  );
}

export function useBalanceVisibility() {
  const ctx = useContext(BalanceVisibilityContext);
  if (!ctx) {
    throw new Error("useBalanceVisibility must be used within a BalanceVisibilityProvider");
  }
  return ctx;
}
