// ── Eastern Time utilities ──
// All API deal dates are UTC (no Z suffix)
// All API comment dates are local Eastern time (no offset suffix)
// Display everything in America/New_York

const EASTERN_TZ = "America/New_York";

/** Format a ms timestamp for display in Eastern time */
export function formatEastern(ms: number | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-US", {
    timeZone: EASTERN_TZ,
    ...opts,
  });
}

/** "Feb 28, 7:04 AM" */
export function formatEasternShort(ms: number | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-US", {
    timeZone: EASTERN_TZ,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** "Feb 28, 2026 at 7:04 AM EST" */
export function formatEasternFull(ms: number | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-US", {
    timeZone: EASTERN_TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  });
}

/** "X minutes ago" style relative time, timezone-agnostic */
export function timeAgo(ms: number | undefined): string {
  if (!ms) return "—";
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatEasternShort(ms);
}

/** Format speed-to-lead for display */
export function formatSpeedToLead(minutes: number | undefined): string {
  if (minutes === undefined || minutes === null) return "No response yet";
  if (minutes === 0) return "< 1 min";
  if (minutes < 60) return `${minutes.toFixed(0)}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}
