// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { json, mockFetch, ripestatResponse, runAxe } from "./helpers";
import { renderAt, settled } from "./ui";

// axe-core WCAG 2.0 and 2.1 A and AA rules plus best practices, on the whole rendered document in jsdom.
// jsdom has no layout, so colour contrast is checked separately on the deployed site.

describe("accessibility (axe-core)", () => {
  it("home page", async () => {
    renderAt("#/");
    expect(await runAxe()).toEqual([]);
  });

  it.each(["bt", "virgin-media", "sky", "vodafone"])("provider page: %s, live data", async (id) => {
    mockFetch(ripestatResponse);
    renderAt(`#/isp/${id}`);
    await settled();
    await waitFor(() => expect(screen.queryByText("Loading name…")).toBeNull());
    expect(await runAxe()).toEqual([]);
  });

  it("provider page with the prefix lists open", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/isp/sky");
    await settled();
    for (const summary of screen.getAllByText(/^Show all/)) fireEvent.click(summary);
    expect(await runAxe()).toEqual([]);
  });

  it("provider page while loading", async () => {
    mockFetch(() => new Promise<Response>(() => {}));
    renderAt("#/isp/bt");
    expect(await runAxe()).toEqual([]);
  });

  it("provider page from the saved copy, with the banner", async () => {
    mockFetch(() => json({}, 503));
    renderAt("#/isp/bt");
    await settled();
    expect(await runAxe()).toEqual([]);
  });

  it("comparison, live", async () => {
    mockFetch(ripestatResponse);
    renderAt("#/compare");
    await waitFor(() => expect(screen.getByTestId("compare-vodafone").textContent).toMatch(/Live/));
    expect(await runAxe()).toEqual([]);
  });

  it("comparison, saved copy", async () => {
    mockFetch(() => Promise.reject(new TypeError("down")));
    renderAt("#/compare");
    await waitFor(() => expect(screen.getByTestId("compare-vodafone").textContent).toMatch(/Saved copy/));
    expect(await runAxe()).toEqual([]);
  });

  it("explainer", async () => {
    renderAt("#/about");
    expect(await runAxe()).toEqual([]);
  });

  it("not found", async () => {
    renderAt("#/nowhere");
    expect(await runAxe()).toEqual([]);
  });
});
