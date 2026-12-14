import { describe, expect, it } from "vitest";
import { ISPS, ispByAsn, ispById } from "../src/lib/isps";
import { parseAnnouncedPrefixes, parseNeighbours, parseOverview, parseRoutingStatus, topUpstreams } from "../src/lib/ripestat";
import { parseHash } from "../src/lib/route";
import { fallback } from "./helpers";

describe("provider list", () => {
  it("has BT, Virgin Media, Sky and Vodafone UK with the AS numbers checked against RIPEstat", () => {
    expect(ISPS.map((i) => [i.id, i.asn])).toEqual([
      ["bt", 2856],
      ["virgin-media", 5089],
      ["sky", 5607],
      ["vodafone", 5378],
    ]);
  });

  it("uses unique ids and AS numbers that are safe in a URL", () => {
    expect(new Set(ISPS.map((i) => i.id)).size).toBe(ISPS.length);
    expect(new Set(ISPS.map((i) => i.asn)).size).toBe(ISPS.length);
    for (const isp of ISPS) expect(isp.id).toMatch(/^[a-z0-9-]+$/);
  });

  it("looks providers up by id and AS number", () => {
    expect(ispById("sky")?.asn).toBe(5607);
    expect(ispById("nope")).toBeUndefined();
    expect(ispByAsn(5089)?.name).toBe("Virgin Media");
    expect(ispByAsn(1)).toBeUndefined();
  });
});

describe("saved copy (fallback)", () => {
  it("says when it was saved", () => {
    expect(fallback.savedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(ISPS.map((isp) => [isp.name, isp.asn] as const))("has every data call for %s, and each one parses", (_name, asn) => {
    const saved = fallback.isps[String(asn)];
    expect(parseOverview(saved["as-overview"]).asn).toBe(asn);
    expect(parseRoutingStatus(saved["routing-status"]).asn).toBe(asn);
    expect(parseAnnouncedPrefixes(saved["announced-prefixes"]).asn).toBe(asn);
    const neighbours = parseNeighbours(saved["asn-neighbours"]);
    expect(neighbours.asn).toBe(asn);
    for (const n of topUpstreams(neighbours, 8)) expect(fallback.names[String(n.asn)]).toBeTruthy();
  });

  it("matches the registered holders RIPEstat gave for each AS number", () => {
    const holder = (asn: number) => parseOverview(fallback.isps[String(asn)]["as-overview"]).holder;
    expect(holder(2856)).toMatch(/British Telecommunications/);
    expect(holder(5089)).toMatch(/Virgin Media/);
    expect(holder(5607)).toMatch(/Sky UK/);
    expect(holder(5378)).toMatch(/Vodafone/);
  });
});

describe("parseHash", () => {
  it.each([
    ["", { page: "home" }],
    ["#", { page: "home" }],
    ["#/", { page: "home" }],
    ["#/compare", { page: "compare" }],
    ["#/compare/", { page: "compare" }],
    ["#/about", { page: "about" }],
    ["#/isp/nope", { page: "not-found" }],
    ["#/somewhere", { page: "not-found" }],
    ["#/isp/BT", { page: "not-found" }],
  ])("%s", (hash, expected) => {
    expect(parseHash(hash)).toEqual(expected);
  });

  it("finds a provider page", () => {
    const route = parseHash("#/isp/virgin-media");
    expect(route.page === "isp" && route.isp.asn).toBe(5089);
  });
});
