import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/lib/errors";
import { clearLiveCache, fetchSection } from "../src/lib/data";
import { parseOverview, parseRoutingStatus } from "../src/lib/ripestat";
import { fallback, json, mockFetch, ripestatResponse } from "./helpers";

afterEach(() => {
  clearLiveCache();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const signal = () => new AbortController().signal;

describe("fetchSection", () => {
  it("returns live data and labels it live", async () => {
    const fetchMock = mockFetch(ripestatResponse);
    const section = await fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    expect(section.status === "ready" && section.source).toEqual({ kind: "live" });
    expect(section.status === "ready" && section.value.v4.prefixes).toBe(569);
    expect(fetchMock).toHaveBeenCalledWith("https://stat.ripe.net/data/routing-status/data.json?resource=AS2856&sourceapp=uk-isp-network-explorer", expect.anything());
  });

  it("keeps live answers for the session instead of asking again", async () => {
    const fetchMock = mockFetch(ripestatResponse);
    await fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    await fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an HTTP error", () => json({}, 503), "RIPEstat answered with an error (HTTP 503)"],
    ["a network failure", () => Promise.reject(new TypeError("Failed to fetch")), "RIPEstat could not be reached"],
    ["an unexpected answer", () => json({ status: "ok", data: { nothing: true } }), "RIPEstat sent data in a format this page could not read"],
    ["invalid JSON", () => new Response("<html>", { status: 200 }), "RIPEstat sent data in a format this page could not read"],
  ])("falls back to the saved copy after %s, and says why", async (_label, respond, reason) => {
    mockFetch(respond as () => Response | Promise<Response>);
    const section = await fetchSection("routing-status", 5607, parseRoutingStatus, signal());
    expect(section.status).toBe("ready");
    if (section.status !== "ready") return;
    expect(section.source).toEqual({ kind: "saved", savedOn: fallback.savedOn, reason });
    expect(section.value.asn).toBe(5607);
  });

  it("does not keep saved answers in the live cache", async () => {
    mockFetch(() => json({}, 500));
    await fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    const fetchMock = mockFetch(ripestatResponse);
    const section = await fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(section.status === "ready" && section.source.kind).toBe("live");
  });

  it("falls back after a timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_r, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))))),
    );
    const pending = fetchSection("routing-status", 2856, parseRoutingStatus, signal());
    await vi.advanceTimersByTimeAsync(15_000);
    const section = await pending;
    expect(section.status === "ready" && section.source).toEqual({ kind: "saved", savedOn: fallback.savedOn, reason: "RIPEstat did not answer in time" });
  });

  it("reports a failure when there is no saved copy for that network", async () => {
    mockFetch(() => json({}, 500));
    const section = await fetchSection("as-overview", 64500, parseOverview, signal());
    expect(section).toEqual({ status: "failed", reason: "RIPEstat answered with an error (HTTP 500)" });
  });

  it("passes cancellation on instead of falling back", async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_r, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))))),
    );
    const pending = fetchSection("routing-status", 2856, parseRoutingStatus, controller.signal);
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(ApiError);
  });
});
