const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export const formatNumber = (value: number) => whole.format(value);

/** "322 of 322 (100%)". Rounds down so that a network missing from one peer never shows as 100%. */
export function formatShare(seeing: number, total: number): string {
  if (total <= 0) return `${formatNumber(seeing)} of ${formatNumber(total)}`;
  const percent = Math.floor((seeing / total) * 1000) / 10;
  return `${formatNumber(seeing)} of ${formatNumber(total)} (${percent}%)`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * RIPEstat gives times in UTC without a zone, for example "2026-12-14T08:00:00" or "2026-12-14T17:12:05.603133".
 * The text is read as it is, so the viewer's own time zone never changes it.
 */
export function formatRipeTime(value: string, withTime = true): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value);
  if (!match) return value;
  const [, y, m, d, hh, mm] = match;
  const month = MONTHS[Number(m) - 1];
  if (!month) return value;
  const date = `${Number(d)} ${month} ${y}`;
  return withTime && hh !== undefined ? `${date}, ${hh}:${mm} UTC` : date;
}

/** "14 December 2026" from "2026-12-14". */
export const formatDay = (value: string) => formatRipeTime(value, false);
