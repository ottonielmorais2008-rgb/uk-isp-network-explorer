import axe from "axe-core";
import { vi } from "vitest";
import fallbackJson from "../src/data/fallback.json";
import type { Fallback } from "../src/lib/data";

export const fallback = fallbackJson as unknown as Fallback;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Splits a RIPEstat URL into the data call and the AS number. */
export function parseUrl(url: string): { call: string; asn: number } {
  const u = new URL(url);
  const call = u.pathname.split("/")[2];
  const asn = Number((u.searchParams.get("resource") ?? "").replace(/^AS/i, ""));
  return { call, asn };
}

/** Answers like RIPEstat, using the saved copy in the repository. Unknown networks get an as-overview with the saved name. */
export function ripestatResponse(url: string): Response {
  const { call, asn } = parseUrl(url);
  const saved = fallback.isps[String(asn)]?.[call as keyof Fallback["isps"][string]] as { time: string; data: unknown } | undefined;
  if (saved) return json({ status: "ok", time: saved.time, data: saved.data });
  if (call === "as-overview") return json({ status: "ok", time: "2026-12-14T17:00:00", data: { type: "as", resource: String(asn), holder: fallback.names[String(asn)] ?? "", announced: true } });
  return json({ status: "error" }, 404);
}

export function mockFetch(handler: (url: string) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => handler(String(input)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export async function runAxe() {
  document.documentElement.lang = "en";
  const results = await axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
  });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(" | ")})`);
}
