"use client";
import { useCallback, useEffect, useState } from "react";

type State<T> = { status: "loading"; data?: T } | { status: "ready"; data: T } | { status: "failed"; error: unknown; data?: T };

/** Loads data when `load` changes. Old data stays while new data arrives, and a slow old answer never replaces a newer one. */
export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<State<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ status: "loading", data: previous.data }));
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ status: "ready", data }); },
      (error: unknown) => { if (!controller.signal.aborted) setState((previous) => ({ status: "failed", error, data: previous.data })); });
    return () => controller.abort();
  }, [load, attempt]);
  return { ...state, reload: useCallback(() => setAttempt((n) => n + 1), []) };
}
