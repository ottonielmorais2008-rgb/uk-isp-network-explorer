import { ISPS } from "../lib/isps";
import { hrefFor } from "../lib/route";

export function HomePage() {
  return (
    <>
      <h1 className="govuk-heading-xl" tabIndex={-1}>
        UK ISP Network Explorer
      </h1>
      <p className="govuk-body-l">
        See how the UK&apos;s big broadband providers connect to the rest of the internet, using live routing data from RIPEstat, the public
        data service of the RIPE NCC.
      </p>

      <h2 className="govuk-heading-l">Choose a provider</h2>
      <ul className="govuk-list isp-list">
        {ISPS.map((isp) => (
          <li key={isp.id} className="isp-list__item">
            <a className="govuk-link govuk-link--no-visited-state govuk-!-font-weight-bold govuk-!-font-size-24" href={hrefFor.isp(isp)}>
              {isp.name} <span className="isp-list__asn">(AS{isp.asn})</span>
            </a>
            <p className="govuk-body govuk-!-margin-top-1 govuk-!-margin-bottom-0">{isp.about}</p>
          </li>
        ))}
      </ul>

      <p className="govuk-body">
        <a className="govuk-link" href={hrefFor.compare}>
          Compare all providers side by side
        </a>
      </p>

      <h2 className="govuk-heading-m">What you will see for each provider</h2>
      <ul className="govuk-list govuk-list--bullet">
        <li>who the network is registered to, from RIPEstat as-overview</li>
        <li>how many IPv4 and IPv6 address blocks (prefixes) it announces, and how much of the internet&apos;s routing system can see them</li>
        <li>every prefix seen in the last two weeks</li>
        <li>the networks next to it in routes, and which of them it most often reaches the rest of the internet through</li>
      </ul>
      <p className="govuk-body">
        New to this?{" "}
        <a className="govuk-link" href={hrefFor.about}>
          Read what an ASN and BGP are
        </a>
        .
      </p>
    </>
  );
}
