import { useMemo } from "react";
import { DataBanner } from "../components/DataBanner";
import { LiveTag, SavedTag, ScrollTable } from "../components/ui";
import { useSections, type Section, type SectionSpec } from "../lib/data";
import { formatDay, formatNumber, formatRipeTime, formatShare } from "../lib/format";
import { ISPS } from "../lib/isps";
import { parseRoutingStatus, type RoutingStatus } from "../lib/ripestat";
import { hrefFor } from "../lib/route";

const SPECS: SectionSpec<unknown>[] = ISPS.map((isp) => ({ key: `routing:${isp.asn}`, call: "routing-status", asn: isp.asn, parse: parseRoutingStatus }));

export function ComparePage() {
  const specs = useMemo(() => SPECS, []);
  const { sections, retry, retrying } = useSections(specs);
  const rows = ISPS.map((isp) => ({ isp, section: sections[`routing:${isp.asn}`] as Section<RoutingStatus> | undefined }));
  const all = rows.map((r) => r.section).filter((s) => s !== undefined) as Section<unknown>[];
  const loading = all.length < ISPS.length || all.some((s) => s.status === "loading");
  const ready = rows.flatMap((r) => (r.section?.status === "ready" ? [{ isp: r.isp, value: r.section.value }] : []));
  const maxAddresses = Math.max(1, ...ready.map((r) => r.value.v4.addresses));
  const times = [...new Set(ready.map((r) => r.value.queryTime))];

  return (
    <>
      <h1 className="govuk-heading-xl" tabIndex={-1}>
        Compare providers
      </h1>
      <p className="govuk-body-l">The routes each provider announces right now, side by side, from the RIPEstat routing-status data call.</p>
      <p role="status" className="govuk-visually-hidden">
        {loading ? "Loading routing data for all providers from RIPEstat." : "Routing data for all providers loaded."}
      </p>

      <DataBanner sections={all} retry={retry} retrying={retrying} />

      <p className="govuk-body-s scroll-hint">On a small screen, scroll the table sideways to see every column.</p>
      <ScrollTable label="Routes announced by each provider">
        <table className="govuk-table compare-table" aria-busy={loading}>
          <caption className="govuk-table__caption govuk-table__caption--m">Routes announced now</caption>
          <thead className="govuk-table__head">
            <tr className="govuk-table__row">
              <th scope="col" className="govuk-table__header">
                Provider
              </th>
              <th scope="col" className="govuk-table__header govuk-table__header--numeric">
                IPv4 prefixes
              </th>
              <th scope="col" className="govuk-table__header govuk-table__header--numeric">
                IPv4 addresses
              </th>
              <th scope="col" className="govuk-table__header govuk-table__header--numeric">
                IPv6 prefixes
              </th>
              <th scope="col" className="govuk-table__header">
                IPv4 seen by (RIS peers)
              </th>
              <th scope="col" className="govuk-table__header">
                IPv6 seen by (RIS peers)
              </th>
              <th scope="col" className="govuk-table__header govuk-table__header--numeric">
                Neighbours
              </th>
              <th scope="col" className="govuk-table__header">
                Source
              </th>
            </tr>
          </thead>
          <tbody className="govuk-table__body">
            {rows.map(({ isp, section }) => (
              <tr className="govuk-table__row" key={isp.id} data-testid={`compare-${isp.id}`}>
                <th scope="row" className="govuk-table__header">
                  <a className="govuk-link" href={hrefFor.isp(isp)}>
                    {isp.name}
                  </a>
                  <br />
                  <span className="govuk-body-s">AS{isp.asn}</span>
                </th>
                {section?.status === "ready" ? (
                  <>
                    <td className="govuk-table__cell govuk-table__cell--numeric">{formatNumber(section.value.v4.prefixes)}</td>
                    <td className="govuk-table__cell govuk-table__cell--numeric">{formatNumber(section.value.v4.addresses)}</td>
                    <td className="govuk-table__cell govuk-table__cell--numeric">{formatNumber(section.value.v6.prefixes)}</td>
                    <td className="govuk-table__cell">
                      {section.value.visibility.v4 ? formatShare(section.value.visibility.v4.seeing, section.value.visibility.v4.total) : "Not reported"}
                    </td>
                    <td className="govuk-table__cell">
                      {section.value.visibility.v6 ? formatShare(section.value.visibility.v6.seeing, section.value.visibility.v6.total) : "Not reported"}
                    </td>
                    <td className="govuk-table__cell govuk-table__cell--numeric">
                      {section.value.observedNeighbours !== undefined ? formatNumber(section.value.observedNeighbours) : "Not reported"}
                    </td>
                    <td className="govuk-table__cell">
                      {section.source.kind === "live" ? <LiveTag /> : <SavedTag />}
                      {section.source.kind === "saved" ? <span className="govuk-body-s"> from {formatDay(section.source.savedOn)}</span> : null}
                    </td>
                  </>
                ) : (
                  <td className="govuk-table__cell" colSpan={7}>
                    {section?.status === "failed" ? `Could not be loaded because ${section.reason}.` : "Loading…"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>

      {times.length > 0 && (
        <p className="govuk-body-s" data-testid="compare-times">
          Routing snapshot{times.length > 1 ? "s" : ""}: {times.map((t) => formatRipeTime(t)).join("; ")}.
        </p>
      )}

      {ready.length > 0 && (
        <section aria-labelledby="space-heading">
          <h2 className="govuk-heading-l" id="space-heading">
            IPv4 address space announced
          </h2>
          <p className="govuk-body">Each bar is the number of IPv4 addresses the provider announces, compared with the largest.</p>
          <ul className="govuk-list bars">
            {[...ready]
              .sort((a, b) => b.value.v4.addresses - a.value.v4.addresses)
              .map(({ isp, value }) => (
                <li key={isp.id} className="bars__item">
                  <span className="bars__label">
                    {isp.name}: {formatNumber(value.v4.addresses)} addresses
                  </span>
                  <span className="bars__track" aria-hidden="true">
                    <span className="bars__fill" style={{ width: `${Math.max(1, (value.v4.addresses / maxAddresses) * 100)}%` }} />
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </>
  );
}
