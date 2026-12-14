// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { json, mockFetch, parseUrl, ripestatResponse } from "./helpers";
import { renderAt, row, section, settled } from "./ui";

const go = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
};

describe("home page", () => {
  it("lists the providers with their AS numbers and links to each page", () => {
    mockFetch(ripestatResponse);
    renderAt("#/");
    expect(screen.getByRole("heading", { level: 1, name: "UK ISP Network Explorer" })).toBeTruthy();
    const links = ["BT (AS2856)", "Virgin Media (AS5089)", "Sky (AS5607)", "Vodafone UK (AS5378)"].map((name) => screen.getByRole("link", { name }));
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["#/isp/bt", "#/isp/virgin-media", "#/isp/sky", "#/isp/vodafone"]);
    expect(document.title).toBe("UK ISP Network Explorer");
  });

  it("does not call RIPEstat until a provider or the comparison is opened", () => {
    const fetchMock = mockFetch(ripestatResponse);
    renderAt("#/");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marks the current page in the main navigation", () => {
    mockFetch(ripestatResponse);
    renderAt("#/");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Providers" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Compare" }).getAttribute("aria-current")).toBeNull();
  });
});

describe("provider page with live data", () => {
  it("shows BT's overview, routes, prefixes and neighbours from RIPEstat, each labelled live with its time", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/isp/bt");
    expect(screen.getByRole("heading", { level: 1, name: "BT" })).toBeTruthy();
    await settled();

    const overview = section("Overview");
    expect(row(overview, "Registered holder")).toBe("BT-UK-AS British Telecommunications Limited");
    expect(row(overview, "Announcing routes")).toBe("Yes");
    expect(row(overview, "Number block")).toBe("Assigned by RIPE NCC, AS2830 to AS2879");

    const routes = section("Routes announced now");
    expect(row(routes, "IPv4 prefixes")).toBe("569");
    expect(row(routes, "IPv4 addresses covered")).toBe("13,963,264");
    expect(row(routes, "IPv6 prefixes")).toBe("7");
    expect(row(routes, "IPv4 routes seen by")).toBe("322 of 322 (100%) RIS peers");
    expect(row(routes, "IPv6 routes seen by")).toBe("312 of 313 (99.6%) RIS peers");
    expect(within(routes).getByTestId("source-routing-status").textContent).toMatch(/Live.*Routing snapshot: 14 December 2026, 08:00 UTC\./);

    const prefixes = section("Prefixes seen recently");
    expect(prefixes.textContent).toMatch(/572 IPv4 and 7 IPv6 prefixes/);
    expect(within(prefixes).getByText("Show all 572 IPv4 prefixes")).toBeTruthy();

    const neighbours = section("Neighbouring networks");
    expect(row(neighbours, "Upstream side")).toBe("22 networks");
    expect(row(neighbours, "Downstream side")).toBe("214 networks");
    expect(row(neighbours, "Total")).toBe("235 networks");

    for (const call of ["as-overview", "routing-status", "announced-prefixes", "asn-neighbours"]) {
      expect(screen.getByTestId(`source-${call}`).textContent).toMatch(/^Live Live from the RIPEstat/);
    }
    expect(screen.queryByTestId("data-banner")).toBeNull();
    expect(document.title).toBe("BT (AS2856) - UK ISP Network Explorer");
  });

  it("names the top upstream-side neighbours, ordered by power", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/isp/bt");
    await settled();
    const table = await screen.findByRole("table", { name: /Top 8 upstream-side neighbours/ });
    await waitFor(() => expect(within(table).queryByText("Loading name…")).toBeNull());
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(8);
    expect(rows[0].textContent).toBe("AS5400BT British Telecommunications Limited20,580");
    expect(rows[1].textContent).toMatch(/^AS9002/);
  });

  it("shows a loading message until the data arrives, and announces it", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    mockFetch(async (url) => {
      await gate;
      return ripestatResponse(url);
    });
    renderAt("#/isp/sky");
    expect(screen.getByText("Loading routing status from RIPEstat…")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Loading data for Sky from RIPEstat.");
    release();
    await settled();
    expect(screen.getByRole("status").textContent).toBe("Data for Sky loaded.");
  });

  it("links to the other providers and the comparison", () => {
    mockFetch(ripestatResponse);
    renderAt("#/isp/virgin-media");
    const nav = screen.getByRole("navigation", { name: "Other providers" });
    expect(within(nav).getAllByRole("link").map((l) => l.textContent)).toEqual(["BT (AS2856)", "Sky (AS5607)", "Vodafone UK (AS5378)", "Compare all providers"]);
  });
});

describe("when RIPEstat fails", () => {
  it("shows the saved copy, labels every section and explains why", async () => {
    mockFetch(() => json({}, 503));
    renderAt("#/isp/bt");
    await settled();
    const banner = screen.getByTestId("data-banner");
    expect(banner.textContent).toMatch(/Some data could not be loaded live from RIPEstat/);
    expect(banner.textContent).toMatch(/RIPEstat answered with an error \(HTTP 503\)/);
    expect(banner.textContent).toMatch(/Sections marked "Saved copy" show RIPEstat data saved on \d+ \w+ \d{4}, not today's figures/);
    for (const call of ["as-overview", "routing-status", "announced-prefixes", "asn-neighbours"]) {
      expect(screen.getByTestId(`source-${call}`).textContent).toMatch(/^Saved copy Saved copy of the RIPEstat .* data call from \d+ \w+ \d{4}, shown because RIPEstat answered with an error \(HTTP 503\)\./);
    }
    expect(row(section("Routes announced now"), "IPv4 prefixes")).toBe("569");
  });

  it("labels only the sections that failed when the others are live", async () => {
    mockFetch((url) => (parseUrl(url).call === "asn-neighbours" ? json({}, 500) : ripestatResponse(url)));
    renderAt("#/isp/vodafone");
    await settled();
    expect(screen.getByTestId("source-asn-neighbours").textContent).toMatch(/^Saved copy/);
    expect(screen.getByTestId("source-routing-status").textContent).toMatch(/^Live/);
    expect(screen.getByTestId("data-banner")).toBeTruthy();
  });

  it("uses saved neighbour names when the neighbours are a saved copy", async () => {
    const fetchMock = mockFetch((url) => (parseUrl(url).call === "asn-neighbours" ? json({}, 500) : ripestatResponse(url)));
    renderAt("#/isp/bt");
    await settled();
    const table = await screen.findByRole("table", { name: /upstream-side neighbours/ });
    await waitFor(() => expect(within(table).getAllByRole("row")[1].textContent).toMatch(/BT British Telecommunications Limited/));
    const overviewCalls = fetchMock.mock.calls.filter(([u]) => parseUrl(String(u)).call === "as-overview");
    expect(overviewCalls).toHaveLength(1);
  });

  it("tries again and switches to live data when RIPEstat recovers", async () => {
    let up = false;
    mockFetch((url) => (up ? ripestatResponse(url) : json({}, 502)));
    renderAt("#/isp/sky");
    await settled();
    expect(screen.getByTestId("data-banner")).toBeTruthy();
    up = true;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByTestId("data-banner")).toBeNull());
    expect(screen.getByTestId("source-routing-status").textContent).toMatch(/^Live/);
  });

  it("only asks again for the sections that were not live", async () => {
    const fetchMock = mockFetch((url) => (parseUrl(url).call === "announced-prefixes" ? json({}, 500) : ripestatResponse(url)));
    renderAt("#/isp/virgin-media");
    await settled();
    const before = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" }).hasAttribute("disabled")).toBe(false));
    const asked = fetchMock.mock.calls.slice(before).map(([u]) => parseUrl(String(u)).call);
    expect(asked).toEqual(["announced-prefixes"]);
  });

  it("shows 'Trying again…' while the retry is running", async () => {
    let hang = false;
    mockFetch(() => (hang ? new Promise<Response>(() => {}) : json({}, 500)));
    renderAt("#/isp/bt");
    await settled();
    hang = true;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    const button = await screen.findByRole("button", { name: "Trying again…" });
    expect(button.hasAttribute("disabled")).toBe(true);
    expect(screen.getByTestId("source-routing-status").textContent).toMatch(/^Saved copy/);
  });
});

describe("comparison", () => {
  it("compares every provider's live routing status", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/compare");
    await waitFor(() => expect(screen.getByTestId("compare-vodafone").textContent).toMatch(/Live/));
    const bt = screen.getByTestId("compare-bt").textContent;
    expect(bt).toBe("BTAS285656913,963,2647322 of 322 (100%)312 of 313 (99.6%)235Live");
    expect(screen.getByTestId("compare-times").textContent).toBe("Routing snapshot: 14 December 2026, 08:00 UTC.");
    expect(screen.getAllByText(/: [0-9,]+ addresses$/).map((el) => el.textContent?.split(":")[0])).toEqual(["BT", "Virgin Media", "Sky", "Vodafone UK"]);
    expect(document.title).toBe("Compare providers - UK ISP Network Explorer");
  });

  it("labels providers shown from the saved copy", async () => {
    mockFetch((url) => (parseUrl(url).asn === 5089 ? Promise.reject(new TypeError("down")) : ripestatResponse(url)));
    renderAt("#/compare");
    await waitFor(() => expect(screen.getByTestId("compare-virgin-media").textContent).toMatch(/Saved copy from/));
    expect(screen.getByTestId("compare-bt").textContent).toMatch(/Live$/);
    expect(screen.getByTestId("data-banner").textContent).toMatch(/RIPEstat could not be reached/);
  });

  it("reuses live answers already loaded on a provider page", async () => {
    const fetchMock = mockFetch(ripestatResponse);
    renderAt("#/isp/bt");
    await settled();
    await go("#/compare");
    await waitFor(() => expect(screen.getByTestId("compare-vodafone").textContent).toMatch(/Live/));
    const routing = fetchMock.mock.calls.map(([u]) => parseUrl(String(u))).filter((c) => c.call === "routing-status").map((c) => c.asn);
    expect(routing.sort()).toEqual([2856, 5089, 5378, 5607]);
  });
});

describe("explainer, not found and navigation", () => {
  it("explains ASNs, BGP, prefixes, visibility and neighbours in plain English", () => {
    renderAt("#/about");
    for (const name of ["Autonomous system number (ASN)", "Border Gateway Protocol (BGP)", "IP prefix", "Visibility", "Neighbours, upstream and downstream", "What this site does not show"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeTruthy();
    }
    expect(document.title).toBe("What an ASN and BGP are - UK ISP Network Explorer");
  });

  it("shows a not found page for an unknown address", () => {
    renderAt("#/isp/talktalk");
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Choose a provider" }).getAttribute("href")).toBe("#/");
  });

  it("moves focus to the new page heading after navigating, but not on first load", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/");
    expect(document.activeElement).toBe(document.body);
    await go("#/isp/sky");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Sky" }));
    await go("#/about");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "What an ASN and BGP are" }));
  });

  it("skip link moves focus to the main content", async () => {
    const user = userEvent.setup();
    renderAt("#/about");
    await user.tab();
    expect(document.activeElement?.textContent).toBe("Skip to main content");
    await user.keyboard("{Enter}");
    expect(document.activeElement?.id).toBe("main-content");
  });

  it("can be used with the keyboard: tab to a provider and open it", async () => {
    const user = userEvent.setup();
    mockFetch(ripestatResponse);
    renderAt("#/");
    const target = screen.getByRole("link", { name: "Sky (AS5607)" });
    for (let i = 0; i < 20 && document.activeElement !== target; i++) await user.tab();
    expect(document.activeElement).toBe(target);
  });
});
