import type { Section } from "../lib/data";
import { formatDay } from "../lib/format";

/**
 * Shown when any section on the page is not live. It says which data is a saved copy, why, and offers to try again.
 */
export function DataBanner({ sections, retry, retrying }: { sections: Section<unknown>[]; retry: () => void; retrying: boolean }) {
  const saved = sections.filter((s) => s.status === "ready" && s.source.kind === "saved");
  const failed = sections.filter((s) => s.status === "failed");
  if (saved.length === 0 && failed.length === 0) return null;
  const first = saved[0] ?? failed[0];
  const reason = first.status === "ready" && first.source.kind === "saved" ? first.source.reason : first.status === "failed" ? first.reason : "";
  const savedOn = saved[0]?.status === "ready" && saved[0].source.kind === "saved" ? saved[0].source.savedOn : undefined;
  return (
    <div className="govuk-notification-banner" role="region" aria-labelledby="data-banner-title" data-testid="data-banner">
      <div className="govuk-notification-banner__header">
        <h2 className="govuk-notification-banner__title" id="data-banner-title">
          Important
        </h2>
      </div>
      <div className="govuk-notification-banner__content">
        <p className="govuk-notification-banner__heading">Some data could not be loaded live from RIPEstat.</p>
        <p className="govuk-body">
          This happened because {reason}.{" "}
          {savedOn
            ? `Sections marked "Saved copy" show RIPEstat data saved on ${formatDay(savedOn)}, not today's figures.`
            : null}
          {failed.length > 0 ? " Sections with no saved copy are left empty." : null}
        </p>
        <button type="button" className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0" onClick={retry} disabled={retrying} aria-disabled={retrying}>
          {retrying ? "Trying again…" : "Try again"}
        </button>
      </div>
    </div>
  );
}
