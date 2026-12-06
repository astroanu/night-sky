const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** Value for <input type="datetime-local"> in a zone given as offset minutes east of UTC. */
export function toInputValue(ms: number, offsetMin: number): string {
  const d = new Date(ms + offsetMin * 60_000);
  return (
    `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  );
}

/** Inverse of toInputValue. Returns null for unparsable input. */
export function fromInputValue(value: string, offsetMin: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) - offsetMin * 60_000;
}

/** Human readable "6 Dec 2026, 21:04:05" in a zone given as offset minutes. */
export function formatDateTime(ms: number, offsetMin: number): string {
  const d = new Date(ms + offsetMin * 60_000);
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${d.getUTCDate()} ${mon} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}
