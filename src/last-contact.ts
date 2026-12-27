import type { Application } from "./schemas/career-schema.js";

/**
 * How long an application has been silent: days since the last real contact event.
 *
 * Silence used to be measured from `dateUpdated`, which moves on every edit: a
 * note, a priority change, the résumé version sent. So an application added
 * today with `dateApplied` two weeks back read as "0 days quiet" and never got
 * a follow-up or gone-quiet item, and any note reset the clock on a process
 * that had heard nothing.
 *
 * A contact event is something that happened between the user and the
 * employer: the day they applied (or found the role, for `discovered`), a dated
 * interview round that has already happened, and a status change recorded by
 * `pipeline_update` (`dateStatusChanged`). Silence runs from the latest of those.
 *
 * Fallback, so older or thinner records stay sane: `dateUpdated` is used only
 * when there is no dated event at all, or when the application is past
 * `applied` with no recorded status change and no dated round. In that case the
 * status itself proves contact happened at some unknown time no later than the
 * last edit, and assuming it was recent is the choice that never nags falsely.
 *
 * Free of node-only APIs: the dashboards import it.
 */

const DAY_MS = 86400000;

/** Whole calendar days from an ISO date to `now`'s day, in local time; NaN if unparseable. */
function calendarDaysAgo(iso: string | undefined, now: Date): number {
  if (!iso) return NaN;
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return NaN;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((midnight - new Date(y, m - 1, d).getTime()) / DAY_MS);
}

/** Whole days since a full timestamp; NaN if unparseable. */
function timestampDaysAgo(ts: string | undefined, now: Date): number {
  if (!ts) return NaN;
  const ms = Date.parse(ts);
  return Number.isNaN(ms) ? NaN : Math.floor((now.getTime() - ms) / DAY_MS);
}

const PAST_APPLIED = new Set(["screening", "interviewing", "offer", "negotiating"]);

/** Days since the last real contact event on this application (0 or more). */
export function daysSinceLastContact(app: Application, now: Date): number {
  const events: number[] = [];
  const start = app.status === "discovered" ? app.dateDiscovered : app.dateApplied ?? app.dateDiscovered;
  events.push(calendarDaysAgo(start, now));
  for (const r of app.interviewRounds ?? []) {
    const d = calendarDaysAgo(r.date, now);
    if (!Number.isNaN(d) && d >= 0) events.push(d);
  }
  const statusChanged = timestampDaysAgo(app.dateStatusChanged, now);
  events.push(statusChanged);

  const known = events.filter((d) => !Number.isNaN(d));
  const datedRound = (app.interviewRounds ?? []).some((r) => {
    const d = calendarDaysAgo(r.date, now);
    return !Number.isNaN(d) && d >= 0;
  });
  const unknownStatusDate = PAST_APPLIED.has(app.status) && Number.isNaN(statusChanged) && !datedRound;
  if (known.length === 0 || unknownStatusDate) {
    const updated = timestampDaysAgo(app.dateUpdated, now);
    if (!Number.isNaN(updated)) known.push(updated);
  }
  if (known.length === 0) return 0;
  return Math.max(0, Math.min(...known));
}
