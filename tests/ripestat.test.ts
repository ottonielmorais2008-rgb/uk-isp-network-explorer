import { describe, expect, it } from "vitest";
import overviewRaw from "./fixtures/bt-as-overview.json";
import routingRaw from "./fixtures/bt-routing-status.json";
import prefixesRaw from "./fixtures/bt-announced-prefixes.json";
import neighboursRaw from "./fixtures/bt-asn-neighbours.json";
import vodafoneRaw from "./fixtures/vodafone-routing-status.json";
import { ApiError } from "../src/lib/errors";
import {
  dataUrl,
  parseAnnouncedPrefixes,
  parseNeighbours,
  parseOverview,
  parseRoutingStatus,
  prefixFamily,
  sortPrefixes,
  topUpstreams,
} from "../src/lib/ripestat";

const clone = <T>(value: T): T => structuredClone(value);
const parseError = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return error instanceof ApiError && error.kind === "parse" ? error.message : `wrong error: ${String(error)}`;
  }
  return "no error";
};

describe("dataUrl", () => {
  it("builds a RIPEstat Data API URL with the AS number and sourceapp", () => {
    expect(dataUrl("routing-status", 2856)).toBe("https://stat.ripe.net/data/routing-status/data.json?resource=AS2856&sourceapp=uk-isp-network-explorer");
    expect(dataUrl("asn-neighbours", 5089)).toContain("/data/asn-neighbours/data.json?resource=AS5089");
  });
});

describe("parseOverview (real BT answer)", () => {
  it("reads the holder, announced flag, block and answer time", () => {
    const o = parseOverview(overviewRaw);
    expect(o.asn).toBe(2856);
    expect(o.holder).toBe("BT-UK-AS British Telecommunications Limited");
    expect(o.announced).toBe(true);
    expect(o.block).toEqual({ range: "2830-2879", description: "Assigned by RIPE NCC", registry: "IANA 16-bit Autonomous System (AS) Numbers Registry" });
    expect(o.fetchedAt).toMatch(/^2026-12-14T/);
  });

  it("accepts a network that is not announced and has no block", () => {
    const raw = clone(overviewRaw) as { data: Record<string, unknown> };
    raw.data.announced = false;
    delete raw.data.block;
    raw.data.holder = "  ";
    const o = parseOverview(raw);
    expect(o).toMatchObject({ announced: false, block: undefined, holder: "" });
  });

  it("rejects answers that are not about an AS", () => {
    const raw = clone(overviewRaw) as { data: Record<string, unknown> };
    raw.data.type = "prefix";
    expect(parseError(() => parseOverview(raw))).toMatch(/not an AS/);
  });

  it("rejects a missing announced flag, a bad status and a missing data object", () => {
    const raw = clone(overviewRaw) as { data: Record<string, unknown> };
    delete raw.data.announced;
    expect(parseError(() => parseOverview(raw))).toMatch(/announced/);
    expect(parseError(() => parseOverview({ ...overviewRaw, status: "error" }))).toMatch(/status is error/);
    expect(parseError(() => parseOverview({ status: "ok" }))).toMatch(/no data/);
    expect(parseError(() => parseOverview(null))).toMatch(/not an object/);
    expect(parseError(() => parseOverview([]))).toMatch(/not an object/);
  });

  it("rejects a resource that is not an AS number", () => {
    const raw = clone(overviewRaw) as { data: Record<string, unknown> };
    raw.data.resource = "AS-SET";
    expect(parseError(() => parseOverview(raw))).toMatch(/not an AS number/);
    raw.data.resource = "0";
    expect(parseError(() => parseOverview(raw))).toMatch(/not an AS number/);
  });
});

describe("parseRoutingStatus (real BT answer)", () => {
  const r = parseRoutingStatus(routingRaw);

  it("reads announced space for IPv4 and IPv6", () => {
    expect(r.asn).toBe(2856);
    expect(r.v4).toEqual({ prefixes: 569, addresses: 13963264 });
    expect(r.v6).toEqual({ prefixes: 7, slash48s: 8912900 });
  });

  it("reads visibility from RIS peers", () => {
    expect(r.visibility.v4).toEqual({ seeing: 322, total: 322 });
    expect(r.visibility.v6).toEqual({ seeing: 312, total: 313 });
  });

  it("reads the snapshot time, neighbours and first seen route", () => {
    expect(r.queryTime).toBe("2026-12-14T08:00:00");
    expect(r.observedNeighbours).toBe(235);
    expect(r.firstSeen).toEqual({ prefix: "198.175.76.0/24", time: "2000-08-18T08:00:00" });
  });

  it("parses another network's answer too", () => {
    const v = parseRoutingStatus(vodafoneRaw);
    expect(v.asn).toBe(5378);
    expect(v.v4.prefixes).toBeGreaterThan(0);
  });

  it("leaves out visibility that is missing or impossible instead of guessing", () => {
    const raw = clone(routingRaw) as { data: Record<string, any> };
    raw.data.visibility = { v4: { ris_peers_seeing: 400, total_ris_peers: 322 } };
    const parsed = parseRoutingStatus(raw);
    expect(parsed.visibility).toEqual({ v4: undefined, v6: undefined });
    delete raw.data.visibility;
    expect(parseRoutingStatus(raw).visibility).toEqual({ v4: undefined, v6: undefined });
  });

  it("treats observed neighbours and first seen as optional", () => {
    const raw = clone(routingRaw) as { data: Record<string, any> };
    delete raw.data.observed_neighbours;
    raw.data.first_seen = {};
    const parsed = parseRoutingStatus(raw);
    expect(parsed.observedNeighbours).toBeUndefined();
    expect(parsed.firstSeen).toBeUndefined();
  });

  it("rejects missing or non-numeric announced space and a missing query time", () => {
    const a = clone(routingRaw) as { data: Record<string, any> };
    delete a.data.announced_space;
    expect(parseError(() => parseRoutingStatus(a))).toMatch(/announced_space is missing/);
    const b = clone(routingRaw) as { data: Record<string, any> };
    b.data.announced_space.v4.prefixes = "569";
    expect(parseError(() => parseRoutingStatus(b))).toMatch(/no counts/);
    const c = clone(routingRaw) as { data: Record<string, any> };
    c.data.announced_space.v6.prefixes = -1;
    expect(parseError(() => parseRoutingStatus(c))).toMatch(/no counts/);
    const d = clone(routingRaw) as { data: Record<string, any> };
    delete d.data.query_time;
    expect(parseError(() => parseRoutingStatus(d))).toMatch(/query_time/);
  });
});

describe("parseAnnouncedPrefixes (real BT answer)", () => {
  const p = parseAnnouncedPrefixes(prefixesRaw);

  it("splits the prefixes into IPv4 and IPv6", () => {
    expect(p.asn).toBe(2856);
    expect(p.v4).toHaveLength(572);
    expect(p.v6).toHaveLength(7);
    expect(p.v4.length + p.v6.length).toBe(prefixesRaw.data.prefixes.length);
  });

  it("keeps the time window", () => {
    expect(p.start).toBe("2026-11-30T08:00:00");
    expect(p.end).toBe("2026-12-14T08:00:00");
  });

  it("sorts IPv4 numerically, not as text", () => {
    for (let i = 1; i < p.v4.length; i++) {
      const [a, b] = [p.v4[i - 1], p.v4[i]].map((x) => x.split("/")[0].split(".").reduce((n, o) => n * 256 + Number(o), 0));
      expect(a).toBeLessThanOrEqual(b);
    }
  });

  it("drops duplicates, malformed entries and impossible prefixes, and lower-cases IPv6", () => {
    const raw = {
      status: "ok",
      data: {
        resource: "64500",
        query_starttime: "2026-12-01T00:00:00",
        query_endtime: "2026-12-14T00:00:00",
        prefixes: [
          { prefix: "10.0.0.0/8" },
          { prefix: "10.0.0.0/8" },
          { prefix: "2001:DB8::/32" },
          { prefix: "2001:db8::/32" },
          { prefix: "300.0.0.0/8" },
          { prefix: "10.0.0.0/33" },
          { prefix: "2001:db8::/129" },
          { prefix: "nonsense" },
          { nope: true },
          "10.1.0.0/16",
          null,
        ],
      },
    };
    const parsed = parseAnnouncedPrefixes(raw);
    expect(parsed.v4).toEqual(["10.0.0.0/8"]);
    expect(parsed.v6).toEqual(["2001:db8::/32"]);
  });

  it("accepts an empty list", () => {
    const raw = clone(prefixesRaw) as { data: Record<string, any> };
    raw.data.prefixes = [];
    expect(parseAnnouncedPrefixes(raw)).toMatchObject({ v4: [], v6: [] });
  });

  it("rejects a missing list or window", () => {
    const a = clone(prefixesRaw) as { data: Record<string, any> };
    delete a.data.prefixes;
    expect(parseError(() => parseAnnouncedPrefixes(a))).toMatch(/prefixes is missing/);
    const b = clone(prefixesRaw) as { data: Record<string, any> };
    delete b.data.query_endtime;
    expect(parseError(() => parseAnnouncedPrefixes(b))).toMatch(/window/);
  });
});

describe("prefixFamily and sortPrefixes", () => {
  it.each([
    ["81.128.0.0/11", 4],
    ["0.0.0.0/0", 4],
    ["255.255.255.255/32", 4],
    ["2a00:2300::/24", 6],
    ["::/0", 6],
    ["256.0.0.0/8", undefined],
    ["1.2.3/24", undefined],
    ["1.2.3.4", undefined],
    ["2a00::", undefined],
    ["abcd/32", undefined],
  ])("%s is IPv%s", (prefix, family) => {
    expect(prefixFamily(prefix)).toBe(family);
  });

  it("orders IPv4 by address then length", () => {
    expect(sortPrefixes(["10.0.0.0/16", "9.255.0.0/16", "10.0.0.0/8", "100.0.0.0/8"], 4)).toEqual(["9.255.0.0/16", "10.0.0.0/8", "10.0.0.0/16", "100.0.0.0/8"]);
  });

  it("does not change the list it is given", () => {
    const list = ["2.0.0.0/8", "1.0.0.0/8"];
    sortPrefixes(list, 4);
    expect(list).toEqual(["2.0.0.0/8", "1.0.0.0/8"]);
  });
});

describe("parseNeighbours (real BT answer)", () => {
  const n = parseNeighbours(neighboursRaw);

  it("uses the counts RIPEstat reports", () => {
    expect(n.asn).toBe(2856);
    expect(n.counts).toEqual({ left: 22, right: 214, uncertain: 168, unique: 235 });
    expect(n.time).toBe("2026-12-14T00:00:00");
  });

  it("keeps every neighbour, sorted by power", () => {
    expect(n.neighbours).toHaveLength(neighboursRaw.data.neighbours.length);
    for (let i = 1; i < n.neighbours.length; i++) expect(n.neighbours[i - 1].power).toBeGreaterThanOrEqual(n.neighbours[i].power);
  });

  it("finds the top upstream-side neighbours", () => {
    const top = topUpstreams(n, 3);
    expect(top.map((x) => x.asn)).toEqual([5400, 9002, 13030]);
    expect(top[0]).toEqual({ asn: 5400, side: "left", power: 20580, v4Peers: 191320, v6Peers: 11916 });
    expect(topUpstreams(n, 100)).toHaveLength(neighboursRaw.data.neighbours.filter((x) => x.type === "left").length);
  });

  it("works the counts out from the list only when RIPEstat leaves them out", () => {
    const raw = {
      status: "ok",
      data: {
        resource: "64500",
        latest_time: "2026-12-14T00:00:00",
        neighbours: [
          { asn: 1, type: "left", power: 5 },
          { asn: 2, type: "right", power: 9, v4_peers: 3, v6_peers: 1 },
          { asn: 3, type: "uncertain", power: 1 },
          { asn: 4, type: "sideways", power: 1 },
          { asn: 0, type: "left", power: 1 },
          { asn: 5, type: "left", power: -1 },
          "x",
        ],
      },
    };
    const parsed = parseNeighbours(raw);
    expect(parsed.counts).toEqual({ left: 1, right: 1, uncertain: 1, unique: 3 });
    expect(parsed.neighbours.map((x) => x.asn)).toEqual([2, 1, 3]);
    expect(parsed.neighbours[1]).toMatchObject({ v4Peers: 0, v6Peers: 0 });
  });

  it("rejects a missing list or time", () => {
    const a = clone(neighboursRaw) as { data: Record<string, any> };
    delete a.data.neighbours;
    expect(parseError(() => parseNeighbours(a))).toMatch(/neighbours is missing/);
    const b = clone(neighboursRaw) as { data: Record<string, any> };
    delete b.data.latest_time;
    delete b.data.query_endtime;
    expect(parseError(() => parseNeighbours(b))).toMatch(/time is missing/);
  });
});
