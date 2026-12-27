/**
 * Weekday/date mismatches in a pasted email, found deterministically.
 *
 * Recruiters write "Tuesday, Dec 12" when Dec 12 is a Saturday more often than
 * one would hope. A model reading that picks one of the two and books the wrong
 * day, and nothing downstream catches it: the interview date it proposes for
 * `pipeline_update` looks perfectly valid. So the simple, unambiguous patterns
 * (a weekday name next to a month name and a day number) are checked here and
 * handed to the model as facts to flag, never to resolve.
 *
 * Numeric dates ("Tue 12/12") are left alone: 12/11 is December 11 in one
 * country and November 12 in another, and guessing would be its own error.
 */

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const DISPLAY_WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DISPLAY_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Tue", "Tues", "Thur", "Thurs" as well as the full names.
const WD = String.raw`(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\.?`;
const MON = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;
const DAY = String.raw`(\d{1,2})(?:st|nd|rd|th)?`;
const YEAR = String.raw`(?:,?\s+(\d{4}))?`;
const SEP = String.raw`,?\s+(?:the\s+)?`;

/** "Tuesday, Dec 12" / "Tue Dec 12th, 2026" */
const WEEKDAY_MONTH_DAY = new RegExp(String.raw`\b${WD}${SEP}${MON}\s+${DAY}\b${YEAR}`, "gi");
/** "Tuesday 12 December" / "Tue, 12th Dec 2026" */
const WEEKDAY_DAY_MONTH = new RegExp(String.raw`\b${WD}${SEP}${DAY}(?:\s+of)?\s+${MON}\b${YEAR}`, "gi");

export interface WeekdayMismatch {
  /** The phrase as it appears in the email. */
  phrase: string;
  /** The calendar date the phrase names, YYYY-MM-DD. */
  date: string;
  /** The weekday the email gives. */
  stated: string;
  /** The weekday that date actually falls on. */
  actual: string;
  /** True when the email gave no year and the nearest one was assumed. */
  yearAssumed: boolean;
}

const weekdayIndex = (s: string) => WEEKDAYS.findIndex((w) => w.startsWith(s.toLowerCase().replace(/\.$/, "").slice(0, 3)));
const monthIndex = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.toLowerCase().replace(/\.$/, "").slice(0, 3)));

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The year that puts month/day closest to `now`, when the email names none. */
function nearestYear(month: number, day: number, now: Date): number {
  const y = now.getFullYear();
  const candidates = [y - 1, y, y + 1].map((year) => new Date(year, month, day));
  candidates.sort((a, b) => Math.abs(a.getTime() - now.getTime()) - Math.abs(b.getTime() - now.getTime()));
  return candidates[0].getFullYear();
}

/** Every weekday-plus-date phrase whose weekday is wrong for its date. */
export function findWeekdayMismatches(text: string, now: Date): WeekdayMismatch[] {
  const out: WeekdayMismatch[] = [];
  const seen = new Set<string>();
  const check = (phrase: string, wd: string, mon: string, dayStr: string, yearStr: string | undefined) => {
    const stated = weekdayIndex(wd);
    const month = monthIndex(mon);
    const day = Number(dayStr);
    if (stated < 0 || month < 0 || day < 1 || day > 31) return;
    const yearAssumed = !yearStr;
    const year = yearStr ? Number(yearStr) : nearestYear(month, day, now);
    const date = new Date(year, month, day);
    // "Feb 30" rolls over into March: not a real date, so not a weekday question.
    if (date.getMonth() !== month) return;
    if (date.getDay() === stated) return;
    const key = `${phrase.toLowerCase()}|${iso(date)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ phrase: phrase.trim(), date: iso(date), stated: DISPLAY_WEEKDAY[stated], actual: DISPLAY_WEEKDAY[date.getDay()], yearAssumed });
  };
  for (const m of text.matchAll(WEEKDAY_MONTH_DAY)) check(m[0], m[1], m[2], m[3], m[4]);
  for (const m of text.matchAll(WEEKDAY_DAY_MONTH)) check(m[0], m[1], m[3], m[2], m[4]);
  return out;
}

/** The mismatches as prompt lines, or "" when there are none. */
export function formatWeekdayMismatches(found: WeekdayMismatch[]): string {
  if (found.length === 0) return "";
  return found.map((f) => {
    const [y, m, d] = f.date.split("-").map(Number);
    const named = `${DISPLAY_MONTH[m - 1]} ${d}, ${y}`;
    return `- "${f.phrase}": the email says ${f.stated}, but ${named} is a ${f.actual}${f.yearAssumed ? ` (no year given; ${y} assumed as the nearest)` : ""}.`;
  }).join("\n");
}
