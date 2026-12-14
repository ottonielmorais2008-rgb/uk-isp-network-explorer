import { hrefFor } from "../lib/route";

export function AboutPage() {
  return (
    <>
      <h1 className="govuk-heading-xl" tabIndex={-1}>
        What an ASN and BGP are
      </h1>
      <p className="govuk-body-l">A plain-English guide to the words on this site.</p>

      <h2 className="govuk-heading-m" id="internet">The internet is a network of networks</h2>
      <p className="govuk-body">
        The internet is not one network. It is tens of thousands of separate networks run by broadband providers, mobile operators,
        universities, cloud companies and others, all agreeing to pass traffic to each other.
      </p>

      <h2 className="govuk-heading-m" id="asn">Autonomous system number (ASN)</h2>
      <p className="govuk-body">
        Each of those networks is an <strong>autonomous system</strong>, and it gets a unique number, its ASN, from a regional internet
        registry. In Europe that registry is the RIPE NCC. For example, BT&apos;s main UK network is AS2856. A large company can run more than
        one autonomous system.
      </p>

      <h2 className="govuk-heading-m" id="prefix">IP prefix</h2>
      <p className="govuk-body">
        A <strong>prefix</strong> is a block of IP addresses written as an address and a length, such as 81.128.0.0/11. The smaller the
        number after the slash, the bigger the block: a /24 in IPv4 is 256 addresses, a /16 is 65,536. IPv6 blocks are vastly larger, so
        this site counts IPv6 space in blocks of /48, a size often given to a single site.
      </p>

      <h2 className="govuk-heading-m" id="bgp">Border Gateway Protocol (BGP)</h2>
      <p className="govuk-body">
        <strong>BGP</strong> is how networks tell each other which addresses they can reach. When a provider <em>announces</em> a prefix, it
        is saying &quot;send traffic for these addresses to me&quot;. Its neighbours pass that announcement on, adding their own ASN to the
        route, so every route carries the list of networks it went through (the AS path).
      </p>

      <h2 className="govuk-heading-m" id="visibility">Visibility</h2>
      <p className="govuk-body">
        The RIPE NCC runs the Routing Information Service (RIS): route collectors around the world that receive BGP routes from hundreds of
        networks, called <strong>RIS peers</strong>. If 322 of 322 RIS peers see a provider&apos;s routes, its addresses can be reached from all
        of those vantage points. A lower share can mean a routing problem, or simply that some routes are meant to be local.
      </p>

      <h2 className="govuk-heading-m" id="neighbours">Neighbours, upstream and downstream</h2>
      <p className="govuk-body">
        Two networks are <strong>neighbours</strong> when they appear next to each other in an AS path. RIPEstat looks at which side they are
        on. A neighbour that sits between the provider and the route collectors is on the <strong>upstream side</strong>: usually a transit
        provider or a big peer. One further away is on the <strong>downstream side</strong>: usually a customer. When the paths do not make
        it clear, RIPEstat says the side is uncertain. These are inferences from routes, not contracts.
      </p>

      <h2 className="govuk-heading-m" id="limits">What this site does not show</h2>
      <ul className="govuk-list govuk-list--bullet">
        <li>speed, reliability or quality of a provider&apos;s service</li>
        <li>how much traffic flows over any connection</li>
        <li>other networks the same company may run under a different ASN</li>
      </ul>

      <h2 className="govuk-heading-m" id="data">Where the data comes from</h2>
      <p className="govuk-body">
        Every number comes from the public{" "}
        <a className="govuk-link" href="https://stat.ripe.net/docs/data-api/">
          RIPEstat Data API
        </a>{" "}
        at the time the page loads, and each section says when RIPEstat produced it. If RIPEstat cannot be reached, the site shows a saved
        copy instead and labels it clearly.
      </p>
      <p className="govuk-body">
        <a className="govuk-link" href={hrefFor.home}>
          Choose a provider
        </a>
      </p>
    </>
  );
}
