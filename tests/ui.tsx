import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { App } from "../src/App";
import { clearLiveCache } from "../src/lib/data";

afterEach(() => {
  cleanup();
  clearLiveCache();
  vi.unstubAllGlobals();
  window.location.hash = "";
});

export function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}

/** Waits until every section on a provider page has finished loading. */
export async function settled() {
  await screen.findByTestId("source-asn-neighbours", {}, { timeout: 3000 });
  await screen.findByTestId("source-announced-prefixes");
  await screen.findByTestId("source-routing-status");
  await screen.findByTestId("source-as-overview");
}

export const section = (heading: string) => screen.getByRole("heading", { level: 2, name: heading }).closest("section") as HTMLElement;
export const row = (container: HTMLElement, key: string) => {
  const dt = within(container).getByText(key, { selector: "dt" });
  return (dt.nextElementSibling as HTMLElement).textContent;
};
