import { useEffect, useLayoutEffect, useRef } from "react";
import { AboutPage } from "./pages/AboutPage";
import { ComparePage } from "./pages/ComparePage";
import { HomePage } from "./pages/HomePage";
import { IspPage } from "./pages/IspPage";
import { hrefFor, routeKey, useRoute, type Route } from "./lib/route";

export const SERVICE = "UK ISP Network Explorer";
const REPO_URL = "https://github.com/ottonielmorais2008-rgb/uk-isp-network-explorer";

export function titleFor(route: Route): string {
  switch (route.page) {
    case "home":
      return SERVICE;
    case "isp":
      return `${route.isp.name} (AS${route.isp.asn}) - ${SERVICE}`;
    case "compare":
      return `Compare providers - ${SERVICE}`;
    case "about":
      return `What an ASN and BGP are - ${SERVICE}`;
    case "not-found":
      return `Page not found - ${SERVICE}`;
  }
}

const NAV: { label: string; href: string; active: (r: Route) => boolean }[] = [
  { label: "Providers", href: hrefFor.home, active: (r) => r.page === "home" || r.page === "isp" },
  { label: "Compare", href: hrefFor.compare, active: (r) => r.page === "compare" },
  { label: "What is BGP?", href: hrefFor.about, active: (r) => r.page === "about" },
];

export function App() {
  const route = useRoute();
  const key = routeKey(route);
  const mainRef = useRef<HTMLElement>(null);
  const shownKey = useRef(key);

  useEffect(() => {
    document.title = titleFor(route);
  });

  // On a page change, start at the top and move focus to the new heading, as a full page load would.
  useLayoutEffect(() => {
    if (shownKey.current === key) return;
    shownKey.current = key;
    window.scrollTo?.(0, 0);
    mainRef.current?.querySelector<HTMLElement>("h1")?.focus();
  }, [key]);

  return (
    <>
      <a href="#main-content" className="govuk-skip-link" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        Skip to main content
      </a>
      <header className="site-header">
        <div className="govuk-width-container">
          <a className="site-header__name" href={hrefFor.home}>
            {SERVICE}
          </a>
        </div>
      </header>
      <nav aria-label="Main" className="site-nav">
        <div className="govuk-width-container">
          <ul className="site-nav__list">
            {NAV.map((item) => {
              const active = item.active(route);
              return (
                <li key={item.href} className={`site-nav__item${active ? " site-nav__item--active" : ""}`}>
                  <a className="govuk-link govuk-link--no-visited-state site-nav__link" href={item.href} aria-current={active ? "page" : undefined}>
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="govuk-width-container">
        <main className="govuk-main-wrapper" id="main-content" tabIndex={-1} ref={mainRef}>
          <div className="govuk-phase-banner">
            <p className="govuk-phase-banner__content">
              <strong className="govuk-tag govuk-phase-banner__content__tag">Independent</strong>
              <span className="govuk-phase-banner__text">
                A portfolio project using public RIPEstat data. It is not affiliated with the RIPE NCC or any provider.
              </span>
            </p>
          </div>
          <div className="govuk-grid-row">
            <div className="govuk-grid-column-two-thirds-from-desktop page-column" key={key}>
              {route.page === "home" && <HomePage />}
              {route.page === "isp" && <IspPage isp={route.isp} />}
              {route.page === "compare" && <ComparePage />}
              {route.page === "about" && <AboutPage />}
              {route.page === "not-found" && (
                <>
                  <h1 className="govuk-heading-xl" tabIndex={-1}>
                    Page not found
                  </h1>
                  <p className="govuk-body">
                    There is no page at this address.{" "}
                    <a className="govuk-link" href={hrefFor.home}>
                      Choose a provider
                    </a>
                    .
                  </p>
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      <footer className="govuk-footer">
        <div className="govuk-width-container">
          <div className="govuk-footer__meta">
            <div className="govuk-footer__meta-item govuk-footer__meta-item--grow">
              <h2 className="govuk-visually-hidden">Support links</h2>
              <ul className="govuk-footer__inline-list">
                <li className="govuk-footer__inline-list-item">
                  <a className="govuk-footer__link" href={REPO_URL}>
                    Source code
                  </a>
                </li>
                <li className="govuk-footer__inline-list-item">
                  <a className="govuk-footer__link" href="https://stat.ripe.net/docs/data-api/">
                    RIPEstat Data API
                  </a>
                </li>
              </ul>
              <p className="govuk-body-s govuk-!-margin-bottom-0">
                Routing data from RIPEstat, a service of the RIPE NCC. An independent project, not affiliated with the RIPE NCC, GOV.UK or any
                provider. Styled with GOV.UK Frontend (MIT).
              </p>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
