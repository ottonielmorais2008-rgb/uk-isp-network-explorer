import type { ReactNode } from "react";
import { formatDay, formatRipeTime } from "../lib/format";
import type { Section, Source } from "../lib/data";

export function SummaryList({ rows }: { rows: { key: string; value: ReactNode }[] }) {
  return (
    <dl className="govuk-summary-list">
      {rows.map((row) => (
        <div className="govuk-summary-list__row" key={row.key}>
          <dt className="govuk-summary-list__key">{row.key}</dt>
          <dd className="govuk-summary-list__value">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function NotificationBanner({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <div className="govuk-notification-banner" role="region" aria-labelledby={titleId}>
      <div className="govuk-notification-banner__header">
        <h2 className="govuk-notification-banner__title" id={titleId}>
          Important
        </h2>
      </div>
      <div className="govuk-notification-banner__content">{children}</div>
    </div>
  );
}

export function WarningText({ children }: { children: ReactNode }) {
  return (
    <div className="govuk-warning-text">
      <span className="govuk-warning-text__icon" aria-hidden="true">
        !
      </span>
      <strong className="govuk-warning-text__text">
        <span className="govuk-visually-hidden">Warning</span>
        {children}
      </strong>
    </div>
  );
}

export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="govuk-details">
      <summary className="govuk-details__summary">
        <span className="govuk-details__summary-text">{summary}</span>
      </summary>
      <div className="govuk-details__text">{children}</div>
    </details>
  );
}

export function SavedTag() {
  return <strong className="govuk-tag govuk-tag--yellow">Saved copy</strong>;
}

export function LiveTag() {
  return <strong className="govuk-tag govuk-tag--green">Live</strong>;
}

/** Where a section's numbers came from and when RIPEstat produced them. */
export function SourceLine({ source, call, dataTime, dataTimeLabel = "Data time" }: { source: Source; call: string; dataTime: string; dataTimeLabel?: string }) {
  return (
    <p className="govuk-body-s source-line" data-testid={`source-${call}`}>
      {source.kind === "live" ? <LiveTag /> : <SavedTag />}{" "}
      {source.kind === "live" ? (
        <>Live from the RIPEstat {call} data call.</>
      ) : (
        <>Saved copy of the RIPEstat {call} data call from {formatDay(source.savedOn)}, shown because {source.reason}.</>
      )}
      {dataTime ? ` ${dataTimeLabel}: ${formatRipeTime(dataTime)}.` : null}
    </p>
  );
}

/** Renders a section's loading and failure states, and its content once ready. */
export function SectionBody<T>({ section, what, children }: { section: Section<T> | undefined; what: string; children: (value: T, source: Source) => ReactNode }) {
  if (!section || section.status === "loading") {
    return <p className="govuk-body loading-text">Loading {what} from RIPEstat…</p>;
  }
  if (section.status === "failed") {
    return (
      <p className="govuk-body" data-testid="section-failed">
        The {what} could not be loaded because {section.reason}, and there is no saved copy.
      </p>
    );
  }
  return <>{children(section.value, section.source)}</>;
}

/** A table that can scroll sideways on a small screen without making the whole page scroll. */
export function ScrollTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
