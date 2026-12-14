import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { describeError, isAbort } from "./errors";
import { getJson } from "./http";
import { dataUrl, parseOverview, type DataCall } from "./ripestat";

export interface Fallback {
  source: string;
  savedOn: string;
  isps: Record<string, Partial<Record<DataCall, unknown>>>;
  names: Record<string, string>;
}

let fallbackPromise: Promise<Fallback> | undefined;

/** The saved copy is only downloaded when the live API fails. */
export function loadFallback(): Promise<Fallback> {
  fallbackPromise ??= import("../data/fallback.json").then((m) => (m.default ?? m) as unknown as Fallback);
  return fallbackPromise;
}

export type Source = { kind: "live" } | { kind: "saved"; savedOn: string; reason: string };

export type Section<T> =
  | { status: "loading" }
  | { status: "ready"; value: T; source: Source }
  | { status: "failed"; reason: string };

/** Successful live answers, kept for the session so moving between pages does not ask RIPEstat again. */
const liveCache = new Map<string, unknown>();
export const clearLiveCache = () => liveCache.clear();

export async function fetchSection<T>(call: DataCall, asn: number, parse: (body: unknown) => T, signal: AbortSignal): Promise<Section<T>> {
  const url = dataUrl(call, asn);
  if (liveCache.has(url)) return { status: "ready", value: liveCache.get(url) as T, source: { kind: "live" } };
  let reason: string;
  try {
    const value = parse(await getJson(url, { signal }));
    liveCache.set(url, value);
    return { status: "ready", value, source: { kind: "live" } };
  } catch (error) {
    if (isAbort(error)) throw error;
    reason = describeError(error);
  }
  try {
    const fallback = await loadFallback();
    const saved = fallback.isps[String(asn)]?.[call];
    if (saved === undefined) return { status: "failed", reason };
    return { status: "ready", value: parse(saved), source: { kind: "saved", savedOn: fallback.savedOn, reason } };
  } catch {
    return { status: "failed", reason };
  }
}

export interface SectionSpec<T> {
  key: string;
  call: DataCall;
  asn: number;
  parse: (body: unknown) => T;
}

/**
 * Loads several RIPEstat sections at once, each on its own, so one slow or failing call never hides the others.
 * retry() asks again only for sections that are not live, and keeps what is on screen until the new answer arrives.
 */
export function useSections(specs: SectionSpec<unknown>[]) {
  const specKey = specs.map((s) => s.key).join("|");
  const [state, setState] = useState<{ key: string; sections: Record<string, Section<unknown>> }>({ key: "", sections: {} });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const specsRef = useRef(specs);
  specsRef.current = specs;
  const sectionsRef = useRef(state);
  sectionsRef.current = state;

  useEffect(() => {
    const controller = new AbortController();
    const current = sectionsRef.current.key === specKey ? sectionsRef.current.sections : {};
    const todo = specsRef.current.filter((s) => {
      const section = current[s.key];
      return !(section?.status === "ready" && section.source.kind === "live");
    });
    if (sectionsRef.current.key !== specKey) {
      setState({ key: specKey, sections: Object.fromEntries(specsRef.current.map((s) => [s.key, { status: "loading" }])) });
    }
    let pending = todo.length;
    if (pending === 0) setRetrying(false);
    for (const spec of todo) {
      fetchSection(spec.call, spec.asn, spec.parse, controller.signal).then(
        (section) => {
          if (controller.signal.aborted) return;
          setState((prev) => ({ key: specKey, sections: { ...(prev.key === specKey ? prev.sections : {}), [spec.key]: section } }));
          pending -= 1;
          if (pending === 0) setRetrying(false);
        },
        () => {},
      );
    }
    return () => controller.abort();
  }, [specKey, attempt]);

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  }, []);

  const sections = state.key === specKey ? state.sections : {};
  return { sections, retry, retrying };
}

/** Names of a few neighbouring networks, from as-overview. Falls back to saved names, then to no name. */
export function useNames(asns: number[], preferSaved: boolean): Record<number, string | undefined> {
  const key = asns.join(",") + (preferSaved ? ":saved" : "");
  const [names, setNames] = useState<{ key: string; names: Record<number, string | undefined> }>({ key: "", names: {} });
  const list = useMemo(() => (key ? key.split(":")[0].split(",").filter(Boolean).map(Number) : []), [key]);

  useEffect(() => {
    if (list.length === 0) return;
    const controller = new AbortController();
    const done: Record<number, string | undefined> = {};
    const finish = (asn: number, name: string | undefined) => {
      if (controller.signal.aborted) return;
      done[asn] = name;
      setNames({ key, names: { ...done } });
    };
    const fromSaved = async (asn: number) => {
      try {
        return (await loadFallback()).names[String(asn)] || undefined;
      } catch {
        return undefined;
      }
    };
    for (const asn of list) {
      if (preferSaved) {
        fromSaved(asn).then((name) => finish(asn, name));
        continue;
      }
      fetchSection("as-overview", asn, parseOverview, controller.signal).then(
        async (section) => finish(asn, section.status === "ready" && section.value.holder ? section.value.holder : await fromSaved(asn)),
        () => {},
      );
    }
    return () => controller.abort();
  }, [key, list, preferSaved]);

  return names.key === key ? names.names : {};
}
