import { ApiError } from "./errors";

export const RIPESTAT_BASE = "https://stat.ripe.net/data/";
export const SOURCE_APP = "uk-isp-network-explorer";

export type DataCall = "as-overview" | "routing-status" | "announced-prefixes" | "asn-neighbours";

/** RIPEstat asks callers to identify themselves with sourceapp. */
export function dataUrl(call: DataCall, asn: number): string {
  return `${RIPESTAT_BASE}${call}/data.json?resource=AS${asn}&sourceapp=${SOURCE_APP}`;
}

/** The part of a RIPEstat answer this app relies on. `time` is when RIPEstat produced the answer (UTC). */
export interface Envelope {
  time?: string;
  status?: string;
  data: unknown;
}

const bad = (call: DataCall, what: string) => new ApiError("parse", `RIPEstat ${call}: ${what}`);

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const str = (value: unknown) => (typeof value === "string" ? value : undefined);

function unwrap(call: DataCall, body: unknown): { data: Obj; time?: string } {
  if (!isObj(body)) throw bad(call, "the answer is not an object");
  if (body.status !== undefined && body.status !== "ok") throw bad(call, `status is ${String(body.status)}`);
  if (!isObj(body.data)) throw bad(call, "there is no data");
  return { data: body.data, time: str(body.time) };
}

function asnOf(call: DataCall, value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (!isCount(n) || n === 0) throw bad(call, "the resource is not an AS number");
  return n;
}

// as-overview ------------------------------------------------------------------------------------------------------

export interface Overview {
  asn: number;
  holder: string;
  announced: boolean;
  block?: { range: string; description: string; registry: string };
  fetchedAt?: string;
}

export function parseOverview(body: unknown): Overview {
  const { data, time } = unwrap("as-overview", body);
  if (data.type !== undefined && data.type !== "as") throw bad("as-overview", "the resource is not an AS");
  if (typeof data.announced !== "boolean") throw bad("as-overview", "announced is missing");
  const block = isObj(data.block)
    ? { range: str(data.block.resource) ?? "", description: str(data.block.desc) ?? "", registry: str(data.block.name) ?? "" }
    : undefined;
  return { asn: asnOf("as-overview", data.resource), holder: str(data.holder)?.trim() ?? "", announced: data.announced, block, fetchedAt: time };
}

// routing-status ---------------------------------------------------------------------------------------------------

export interface Visibility {
  seeing: number;
  total: number;
}

export interface RoutingStatus {
  asn: number;
  /** The RIS snapshot the numbers describe (UTC). */
  queryTime: string;
  v4: { prefixes: number; addresses: number };
  v6: { prefixes: number; slash48s: number };
  visibility: { v4?: Visibility; v6?: Visibility };
  observedNeighbours?: number;
  firstSeen?: { prefix: string; time: string };
  fetchedAt?: string;
}

function visibility(value: unknown): Visibility | undefined {
  if (!isObj(value) || !isCount(value.ris_peers_seeing) || !isCount(value.total_ris_peers)) return undefined;
  if (value.ris_peers_seeing > value.total_ris_peers) return undefined;
  return { seeing: value.ris_peers_seeing, total: value.total_ris_peers };
}

export function parseRoutingStatus(body: unknown): RoutingStatus {
  const call = "routing-status";
  const { data, time } = unwrap(call, body);
  const space = data.announced_space;
  if (!isObj(space) || !isObj(space.v4) || !isObj(space.v6)) throw bad(call, "announced_space is missing");
  const { v4, v6 } = space;
  if (!isCount(v4.prefixes) || !isCount(v4.ips) || !isCount(v6.prefixes) || !isCount(v6["48s"])) throw bad(call, "announced_space has no counts");
  const queryTime = str(data.query_time);
  if (!queryTime) throw bad(call, "query_time is missing");
  const vis = isObj(data.visibility) ? data.visibility : {};
  const first = isObj(data.first_seen) && str(data.first_seen.prefix) && str(data.first_seen.time)
    ? { prefix: data.first_seen.prefix as string, time: data.first_seen.time as string }
    : undefined;
  return {
    asn: asnOf(call, data.resource),
    queryTime,
    v4: { prefixes: v4.prefixes, addresses: v4.ips },
    v6: { prefixes: v6.prefixes, slash48s: v6["48s"] },
    visibility: { v4: visibility(vis.v4), v6: visibility(vis.v6) },
    observedNeighbours: isCount(data.observed_neighbours) ? data.observed_neighbours : undefined,
    firstSeen: first,
    fetchedAt: time,
  };
}

// announced-prefixes -----------------------------------------------------------------------------------------------

export interface AnnouncedPrefixes {
  asn: number;
  /** The window RIPEstat looked at (UTC). A prefix counts if it was seen at any point in it. */
  start: string;
  end: string;
  v4: string[];
  v6: string[];
  fetchedAt?: string;
}

const V4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;
const V6 = /^[0-9a-f:]+\/(\d{1,3})$/i;

export function prefixFamily(prefix: string): 4 | 6 | undefined {
  const m4 = V4.exec(prefix);
  if (m4) return m4.slice(1, 5).every((o) => Number(o) <= 255) && Number(m4[5]) <= 32 ? 4 : undefined;
  const m6 = V6.exec(prefix);
  if (m6 && prefix.includes(":") && Number(m6[1]) <= 128) return 6;
  return undefined;
}

/** Sort key for IPv4: numeric by address, then by prefix length. */
function v4Key(prefix: string): [number, number] {
  const [address, length] = prefix.split("/");
  const value = address.split(".").reduce((acc, octet) => acc * 256 + Number(octet), 0);
  return [value, Number(length)];
}

export function sortPrefixes(prefixes: string[], family: 4 | 6): string[] {
  if (family === 6) return [...prefixes].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return [...prefixes].sort((a, b) => {
    const [av, al] = v4Key(a);
    const [bv, bl] = v4Key(b);
    return av - bv || al - bl;
  });
}

export function parseAnnouncedPrefixes(body: unknown): AnnouncedPrefixes {
  const call = "announced-prefixes";
  const { data, time } = unwrap(call, body);
  if (!Array.isArray(data.prefixes)) throw bad(call, "prefixes is missing");
  const start = str(data.query_starttime);
  const end = str(data.query_endtime);
  if (!start || !end) throw bad(call, "the time window is missing");
  const v4 = new Set<string>();
  const v6 = new Set<string>();
  for (const entry of data.prefixes) {
    const prefix = isObj(entry) ? str(entry.prefix) : undefined;
    if (!prefix) continue;
    const family = prefixFamily(prefix);
    if (family === 4) v4.add(prefix);
    else if (family === 6) v6.add(prefix.toLowerCase());
  }
  return { asn: asnOf(call, data.resource), start, end, v4: sortPrefixes([...v4], 4), v6: sortPrefixes([...v6], 6), fetchedAt: time };
}

// asn-neighbours ---------------------------------------------------------------------------------------------------

export type NeighbourSide = "left" | "right" | "uncertain";

export interface Neighbour {
  asn: number;
  side: NeighbourSide;
  /** RIPEstat's "power": how many RIS peers saw routes with this neighbour next to the network. */
  power: number;
  v4Peers: number;
  v6Peers: number;
}

export interface Neighbours {
  asn: number;
  time: string;
  counts: { left: number; right: number; uncertain: number; unique: number };
  neighbours: Neighbour[];
  fetchedAt?: string;
}

export function parseNeighbours(body: unknown): Neighbours {
  const call = "asn-neighbours";
  const { data, time } = unwrap(call, body);
  if (!Array.isArray(data.neighbours)) throw bad(call, "neighbours is missing");
  const when = str(data.latest_time) ?? str(data.query_endtime);
  if (!when) throw bad(call, "the time is missing");
  const neighbours: Neighbour[] = [];
  for (const entry of data.neighbours) {
    if (!isObj(entry)) continue;
    const side = entry.type;
    if (side !== "left" && side !== "right" && side !== "uncertain") continue;
    if (!isCount(entry.asn) || entry.asn === 0 || !isCount(entry.power)) continue;
    neighbours.push({ asn: entry.asn, side, power: entry.power, v4Peers: isCount(entry.v4_peers) ? entry.v4_peers : 0, v6Peers: isCount(entry.v6_peers) ? entry.v6_peers : 0 });
  }
  neighbours.sort((a, b) => b.power - a.power || a.asn - b.asn);
  // Use the counts RIPEstat reports. Only if they are missing are they worked out from the list.
  const count = (side: NeighbourSide) => neighbours.filter((n) => n.side === side).length;
  const c = isObj(data.neighbour_counts) ? data.neighbour_counts : {};
  const counts = {
    left: isCount(c.left) ? c.left : count("left"),
    right: isCount(c.right) ? c.right : count("right"),
    uncertain: isCount(c.uncertain) ? c.uncertain : count("uncertain"),
    unique: isCount(c.unique) ? c.unique : new Set(neighbours.map((n) => n.asn)).size,
  };
  return { asn: asnOf(call, data.resource), time: when, counts, neighbours, fetchedAt: time };
}

/** The neighbours most often seen between the network and RIPE's route collectors: usually its transit providers and big peers. */
export const topUpstreams = (n: Neighbours, limit: number) => n.neighbours.filter((x) => x.side === "left").slice(0, limit);
