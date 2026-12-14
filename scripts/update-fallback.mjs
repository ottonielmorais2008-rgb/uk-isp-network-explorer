// Refresh the saved copy of RIPEstat data that the app falls back to when the API cannot be reached: npm run fallback
// It keeps only the fields the app reads, plus the time RIPEstat reports for each answer.
import { writeFileSync } from "node:fs";

const ISPS = [2856, 5089, 5607, 5378];
const CALLS = ["as-overview", "routing-status", "announced-prefixes", "asn-neighbours"];
const NAMES_PER_ISP = 10;
const base = (call, asn) => `https://stat.ripe.net/data/${call}/data.json?resource=AS${asn}&sourceapp=uk-isp-network-explorer`;

async function get(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = await response.json();
  if (body.status !== "ok") throw new Error(`${url}: status ${body.status}`);
  return { time: body.time, data: body.data };
}

const isps = {};
const names = {};
for (const asn of ISPS) {
  isps[asn] = {};
  for (const call of CALLS) isps[asn][call] = await get(base(call, asn));
  const top = isps[asn]["asn-neighbours"].data.neighbours
    .filter((n) => n.type === "left")
    .sort((a, b) => b.power - a.power)
    .slice(0, NAMES_PER_ISP);
  for (const n of top) {
    if (names[n.asn] !== undefined) continue;
    names[n.asn] = (await get(base("as-overview", n.asn))).data.holder;
  }
}

const savedOn = new Date().toISOString().slice(0, 10);
writeFileSync(new URL("../src/data/fallback.json", import.meta.url), JSON.stringify({ source: "https://stat.ripe.net/data/", savedOn, isps, names }) + "\n");
console.log("Saved", Object.keys(isps).length, "networks and", Object.keys(names).length, "neighbour names on", savedOn);
