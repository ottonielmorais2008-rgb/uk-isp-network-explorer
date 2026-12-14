import { useMemo } from "react";
import { DataBanner } from "../components/DataBanner";
import { Details, SectionBody, SourceLine, SummaryList, ScrollTable } from "../components/ui";
import { useNames, useSections, type Section, type SectionSpec } from "../lib/data";
import { formatDay, formatNumber, formatRipeTime, formatShare } from "../lib/format";
import { ISPS, ispByAsn, type Isp } from "../lib/isps";
import {
  parseAnnouncedPrefixes,
  parseNeighbours,
  parseOverview,
  parseRoutingStatus,
  topUpstreams,
  type AnnouncedPrefixes,
  type Neighbours,
  type Overview,
  type RoutingStatus,
} from "../lib/ripestat";
import { hrefFor } from "../lib/route";

export const TOP_NEIGHBOURS = 8;

function specsFor(asn: number): SectionSpec<unknown>[] {
  return [
    { key: `overview:${asn}`, call: "as-overview", asn, parse: parseOverview },
    { key: `routing:${asn}`, call: "routing-status", asn, parse: parseRoutingStatus },
    { key: `prefixes:${asn}`, call: "announced-prefixes", asn, parse: parseAnnouncedPrefixes },
    { key: `neighbours:${asn}`, call: "asn-neighbours", asn, parse: parseNeighbours },
  ];
}

export function IspPage({ isp }: { isp: Isp }) {
  const specs = useMemo(() => specsFor(isp.asn), [isp.asn]);
  const { sections, retry, retrying } = useSections(specs);
  const overview = sections[`overview:${isp.asn}`] as Section<Overview> | undefined;
  const routing = sections[`routing:${isp.asn}`] as Section<RoutingStatus> | undefined;
  const prefixes = sections[`prefixes:${isp.asn}`] as Section<AnnouncedPrefixes> | undefined;
  const neighbours = sections[`neighbours:${isp.asn}`] as Section<Neighbours> | undefined;
  const all = [overview, routing, prefixes, neighbours].filter((s) => s !== undefined) as Section<unknown>[];
  const loading = all.length < 4 || all.some((s) => s.status === "loading");

  const upstreams = neighbours?.status === "ready" ? topUpstreams(neighbours.value, TOP_NEIGHBOURS) : [];
  const names = useNames(
    upstreams.map((n) => n.asn),
    neighbours?.status === "ready" && neighbours.source.kind === "saved",
  );

  return (
    <>
      <span className="govuk-caption-xl">AS{isp.asn}</span>
      <h1 className="govuk-heading-xl" tabIndex={-1}>
        {isp.name}
      </h1>
      <p className="govuk-body-l">{isp.about}</p>
      <p role="status" className="govuk-visually-hidden">
        {loading ? `Loading data for ${isp.name} from RIPEstat.` : `Data for ${isp.name} loaded.`}
      </p>

      <nav aria-label="Other providers" className="isp-switcher">
        <p className="govuk-body govuk-!-margin-bottom-1">Other providers:</p>
        <ul className="govuk-list isp-switcher__list">
          {ISPS.filter((other) => other.id !== isp.id).map((other) => (
            <li key={other.id}>
              <a className="govuk-link" href={hrefFor.isp(other)}>
                {other.name} (AS{other.asn})
              </a>
            </li>
          ))}
          <li>
            <a className="govuk-link" href={hrefFor.compare}>
              Compare all providers
            </a>
          </li>
        </ul>
      </nav>

      <DataBanner sections={all} retry={retry} retrying={retrying} />

      <section aria-labelledby="overview-heading" aria-busy={overview?.status !== "ready" && overview?.status !== "failed"}>
        <h2 className="govuk-heading-l" id="overview-heading">
          Overview
        </h2>
        <SectionBody section={overview} what="overview">
          {(o, source) => (
            <>
              <SummaryList
                rows={[
                  { key: "AS number", value: `AS${o.asn}` },
                  { key: "Registered holder", value: o.holder || "Not given" },
                  { key: "Announcing routes", value: o.announced ? "Yes" : "No" },
                  ...(o.block
                    ? [{ key: "Number block", value: `${o.block.description}${o.block.range ? `, AS${o.block.range.replace("-", " to AS")}` : ""}` }]
                    : []),
                ]}
              />
              <SourceLine source={source} call="as-overview" dataTime={o.fetchedAt ?? ""} dataTimeLabel="Answered" />
            </>
          )}
        </SectionBody>
      </section>

      <section aria-labelledby="routing-heading" aria-busy={routing?.status !== "ready" && routing?.status !== "failed"}>
        <h2 className="govuk-heading-l" id="routing-heading">
          Routes announced now
        </h2>
        <SectionBody section={routing} what="routing status">
          {(r, source) => (
            <>
              <SummaryList
                rows={[
                  { key: "IPv4 prefixes", value: formatNumber(r.v4.prefixes) },
                  { key: "IPv4 addresses covered", value: formatNumber(r.v4.addresses) },
                  { key: "IPv6 prefixes", value: formatNumber(r.v6.prefixes) },
                  { key: "IPv6 space covered", value: `${formatNumber(r.v6.slash48s)} blocks of /48` },
                  { key: "IPv4 routes seen by", value: r.visibility.v4 ? `${formatShare(r.visibility.v4.seeing, r.visibility.v4.total)} RIS peers` : "Not reported" },
                  { key: "IPv6 routes seen by", value: r.visibility.v6 ? `${formatShare(r.visibility.v6.seeing, r.visibility.v6.total)} RIS peers` : "Not reported" },
                  ...(r.observedNeighbours !== undefined ? [{ key: "Neighbouring networks seen", value: formatNumber(r.observedNeighbours) }] : []),
                  ...(r.firstSeen ? [{ key: "First route seen", value: `${formatDay(r.firstSeen.time)} (${r.firstSeen.prefix})` }] : []),
                ]}
              />
              <SourceLine source={source} call="routing-status" dataTime={r.queryTime} dataTimeLabel="Routing snapshot" />
            </>
          )}
        </SectionBody>
      </section>

      <section aria-labelledby="prefixes-heading" aria-busy={prefixes?.status !== "ready" && prefixes?.status !== "failed"}>
        <h2 className="govuk-heading-l" id="prefixes-heading">
          Prefixes seen recently
        </h2>
        <SectionBody section={prefixes} what="announced prefixes">
          {(p, source) => (
            <>
              <p className="govuk-body">
                From {formatRipeTime(p.start)} to {formatRipeTime(p.end)}, RIPEstat saw {isp.name} announce{" "}
                <strong>{formatNumber(p.v4.length)} IPv4</strong> and <strong>{formatNumber(p.v6.length)} IPv6</strong> prefixes. A prefix counts if it
                was seen at any time in that window, so this can be a little higher than the number announced right now.
              </p>
              {p.v4.length > 0 && (
                <Details summary={`Show all ${formatNumber(p.v4.length)} IPv4 prefixes`}>
                  <ul className="govuk-list prefix-list">
                    {p.v4.map((prefix) => (
                      <li key={prefix}>{prefix}</li>
                    ))}
                  </ul>
                </Details>
              )}
              {p.v6.length > 0 && (
                <Details summary={`Show all ${formatNumber(p.v6.length)} IPv6 prefixes`}>
                  <ul className="govuk-list prefix-list">
                    {p.v6.map((prefix) => (
                      <li key={prefix}>{prefix}</li>
                    ))}
                  </ul>
                </Details>
              )}
              <SourceLine source={source} call="announced-prefixes" dataTime={p.end} dataTimeLabel="Window ends" />
            </>
          )}
        </SectionBody>
      </section>

      <section aria-labelledby="neighbours-heading" aria-busy={neighbours?.status !== "ready" && neighbours?.status !== "failed"}>
        <h2 className="govuk-heading-l" id="neighbours-heading">
          Neighbouring networks
        </h2>
        <SectionBody section={neighbours} what="neighbours">
          {(n, source) => (
            <>
              <SummaryList
                rows={[
                  { key: "Upstream side", value: `${formatNumber(n.counts.left)} networks` },
                  { key: "Downstream side", value: `${formatNumber(n.counts.right)} networks` },
                  { key: "Side not clear", value: `${formatNumber(n.counts.uncertain)} networks` },
                  { key: "Total", value: `${formatNumber(n.counts.unique)} networks` },
                ]}
              />
              <p className="govuk-body">
                Upstream-side neighbours appear between {isp.name} and RIPE&apos;s route collectors in observed routes. They are usually the
                transit providers and large networks {isp.name} connects to. Downstream-side neighbours are usually its customers.{" "}
                <a className="govuk-link" href={hrefFor.about}>
                  How neighbours are worked out
                </a>
                .
              </p>
              {upstreams.length > 0 ? (
                <ScrollTable label={`Top upstream-side neighbours of ${isp.name}`}>
                  <table className="govuk-table">
                    <caption className="govuk-table__caption govuk-table__caption--m">
                      Top {upstreams.length} upstream-side neighbours
                    </caption>
                    <thead className="govuk-table__head">
                      <tr className="govuk-table__row">
                        <th scope="col" className="govuk-table__header">
                          Network
                        </th>
                        <th scope="col" className="govuk-table__header">
                          Registered holder
                        </th>
                        <th scope="col" className="govuk-table__header govuk-table__header--numeric">
                          Power
                        </th>
                      </tr>
                    </thead>
                    <tbody className="govuk-table__body">
                      {upstreams.map((u) => {
                        const ours = ispByAsn(u.asn);
                        return (
                          <tr className="govuk-table__row" key={u.asn}>
                            <th scope="row" className="govuk-table__header">
                              {ours ? (
                                <a className="govuk-link" href={hrefFor.isp(ours)}>
                                  AS{u.asn}
                                </a>
                              ) : (
                                `AS${u.asn}`
                              )}
                            </th>
                            <td className="govuk-table__cell">{u.asn in names ? names[u.asn] ?? "Name not available" : "Loading name…"}</td>
                            <td className="govuk-table__cell govuk-table__cell--numeric">{formatNumber(u.power)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </ScrollTable>
              ) : (
                <p className="govuk-body">RIPEstat reported no upstream-side neighbours.</p>
              )}
              <p className="govuk-body-s">
                Power is RIPEstat&apos;s measure of how often a neighbour was seen next to {isp.name} in routes. It is a count of
                observations, not a speed or a share of traffic.
              </p>
              <SourceLine source={source} call="asn-neighbours" dataTime={n.time} dataTimeLabel="Routing snapshot" />
            </>
          )}
        </SectionBody>
      </section>
    </>
  );
}
