import { STATUS_ORDER, statusRank } from "../schemas/career-schema.js";
import type { Pipeline, Application, ApplicationStatus } from "../schemas/career-schema.js";
import { ACTIVE_STATUSES, computeStats } from "../pipeline-stats.js";
import { daysSinceLastContact } from "../last-contact.js";

/**
 * Zero-build "lite" dashboard.
 *
 * Renders the pipeline into a single self-contained HTML document — all CSS and
 * JS inlined, no external assets, no build step. This is what ships in the npm
 * package so `career-compass-mcp dashboard` works without the Next.js standalone
 * (which is source-build only). The lite server (server.ts) re-reads the YAML on
 * every request and calls this, so the page is always live, never prerendered.
 *
 * Design note: in a plain browser there is no Claude chat bridge, so the
 * "Ask Claude" affordances copy a ready-to-paste prompt to the clipboard rather
 * than dispatching it.
 */

// The board's column order is the funnel order declared on the schema, shared
// with `pipeline_view sortBy=status` so the two surfaces cannot disagree about
// which stage comes first.
const STAGE_ORDER: readonly ApplicationStatus[] = STATUS_ORDER;
// The same live-stage list the stats use, so the chart cannot show a stage the
// "Active" KPI is not counting.
const ACTIVE = ACTIVE_STATUSES;
/**
 * Stage colours as a temperature ramp, not a rainbow.
 *
 * These were the stock Tailwind hues — slate, sky, violet, amber, emerald, red.
 * Six fully-saturated colours from three different families, dropped into a page
 * built on warm neutrals and one clay accent: the board and the chart read as a
 * different product than the frame around them, and in dark mode the violet and
 * sky went neon.
 *
 * The replacement encodes the funnel instead of decorating it. Cool ash at the
 * top where nothing has happened yet, warming through brass and clay as a
 * conversation heats up, resolving to green when it lands. Everything is
 * desaturated enough to sit inside a warm neutral system and to hold contrast
 * on both the cream and the bark background. Terminal states are muted on
 * purpose — a rejection should not be the brightest thing on the page.
 */
const STAGE_COLOR: Record<ApplicationStatus, string> = {
  discovered: "#8e887d",   // ash — noticed, not acted on
  applied: "#7c8fa1",      // cool steel — sent, waiting
  screening: "#a2894f",    // brass — someone replied
  interviewing: "#c2603c", // clay — the product's accent, the hottest live stage
  offer: "#4f8a6d",        // sage — it landed
  negotiating: "#3f7f74",  // deep teal — landed, still moving
  accepted: "#3d7a52",     // forest — done, good
  rejected: "#a85a4a",     // muted brick — done, not good. Deliberately not red.
  withdrawn: "#8a8278",    // faded ash — done, your call
  ghosted: "#6f6a63",      // dim — done, no answer
};

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/**
 * Serialize a value for interpolation into a `<script>` body.
 *
 * HTML-escaping is wrong inside a script element — the parser does not decode
 * entities there, so `&quot;` would arrive as six literal characters and break
 * the JSON. What actually has to be neutralised is any byte sequence that ends
 * the script element early or opens an HTML comment, because the HTML parser
 * scans for those without understanding JavaScript at all.
 *
 * Today the only caller passes enum-derived labels and colours from a fixed map,
 * so nothing user-controlled reaches it. That is precisely why this exists: the
 * page renders a user's whole job search from an unauthenticated local origin,
 * and the distance between "safe by coincidence" and "stored XSS" was one line
 * — someone putting company names into the chart. `esc()` covers every other
 * interpolation on this page; this covers the last one.
 */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

interface NextAction { app: Application; label: string; urgency: "overdue" | "soon" | "info"; }

/** Derive next actions from follow-up dates, upcoming interviews, and expiring offers. */
export function deriveNextActions(apps: Application[], today = new Date()): NextAction[] {
  const out: NextAction[] = [];
  // Compare CALENDAR DAYS in the user's own timezone, not timestamps.
  // `new Date("2026-07-24")` is parsed as UTC midnight, while `Date.now()` is
  // local — so west of UTC a follow-up due today came out negative and rendered
  // as "overdue by 1d", and east of UTC tomorrow's reminder fired a day early.
  // A date-only field has no time in it; treating it as one is the bug.
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const days = (iso?: string) => {
    if (!iso) return NaN;
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return NaN;
    return Math.round((new Date(y, m - 1, d).getTime() - midnight) / 86400000);
  };
  for (const app of apps) {
    if (["accepted", "rejected", "withdrawn", "ghosted"].includes(app.status)) continue;
    const fu = days(app.followUpDue);
    if (!Number.isNaN(fu)) {
      if (fu < 0) out.push({ app, label: `Follow-up overdue by ${Math.abs(fu)}d — ${app.company}`, urgency: "overdue" });
      else if (fu <= 2) out.push({ app, label: `Follow-up due ${fu === 0 ? "today" : `in ${fu}d`} — ${app.company}`, urgency: "soon" });
    }
    // A future-dated round on an application that has already reached offer or
    // negotiating is a leftover, not a plan — the process moved past it.
    // Filtering rounds by date alone put "Interview in 2d" beside an offer
    // under review, in the demo, on the panel that is supposed to say what to
    // do next.
    const stillInterviewing = statusRank(app.status) <= statusRank("interviewing");
    const nextInterview = !stillInterviewing ? undefined : (app.interviewRounds ?? [])
      .map((r) => days(r.date)).filter((d) => !Number.isNaN(d) && d >= 0).sort((a, b) => a - b)[0];
    if (nextInterview != null && nextInterview <= 7) {
      out.push({ app, label: `Interview ${nextInterview === 0 ? "today" : `in ${nextInterview}d`} — ${app.company}`, urgency: nextInterview <= 2 ? "soon" : "info" });
    }
    if (app.offer?.expiresDate) {
      const exp = days(app.offer.expiresDate);
      if (!Number.isNaN(exp) && exp >= 0 && exp <= 14)
        out.push({ app, label: `Offer expires ${exp === 0 ? "today" : `in ${exp}d`} — ${app.company}`, urgency: exp <= 4 ? "overdue" : "soon" });
    }
  }
  const rank = { overdue: 0, soon: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.urgency] - rank[b.urgency]);
}


/**
 * One KPI card. A `null` value renders as an em dash, not a zero.
 *
 * "Prefer a blank to a zero" is not a style preference here, it is accuracy. A
 * rate over an empty denominator is undefined, and printing `0%` for it states
 * something false in the most discouraging possible place: a brand-new user's
 * very first screen said `0% response rate` before they had applied to
 * anything, which reads as *you are failing* rather than *you have not started*.
 */
function kpi(n: string | number | null, label: string, foot = ""): string {
  const value = n === null ? "—" : String(n);
  const undefinedClass = n === null ? " is-undefined" : "";
  return `<div class="kpi${undefinedClass}"><div class="n">${esc(value)}</div><div class="l">${esc(label)}</div>${foot ? `<div class="foot">${esc(foot)}</div>` : ""}</div>`;
}

function jobCard(a: Application, now: Date = new Date()): string {
  const color = STAGE_COLOR[a.status];
  const pr = a.priority ? `<span class="pill p-${esc(a.priority)}">${esc(a.priority)}</span>` : "";
  const exc = a.excitement != null ? `<span class="exc">🔥 ${esc(a.excitement)}/10</span>` : "";
  const prompt = `Give me a full status on my ${a.company} application (${a.role}) — where it stands, what's next, and anything I'm at risk of dropping.`;

  // Detail drawer content — only if there's something to show
  const details: string[] = [];
  // Days since the last real contact (applied, a past round, a status change),
  // the same clock the next-actions rules use. It used to read `dateUpdated`,
  // which a note edit resets, so a quiet process looked fresh.
  if (a.dateUpdated || a.dateApplied) {
    const d = daysSinceLastContact(a, now);
    details.push(`<div class="dd-row"><b>${a.status === "discovered" ? "Found" : "Last contact"}</b> ${d === 0 ? "today" : `${d}d ago`}${a.dateApplied ? ` · applied ${esc(a.dateApplied)}` : ""}</div>`);
  }
  if (a.followUpDue) details.push(`<div class="dd-row"><b>Follow-up</b> ${esc(a.followUpDue)}</div>`);
  // `postingUrl` is an unvalidated string that a model wrote after reading an
  // untrusted job posting. Only http(s) becomes a live link; anything else is
  // shown as text so a `javascript:` scheme can never ride into an href.
  if (a.postingUrl) {
    details.push(/^https?:\/\//i.test(a.postingUrl)
      ? `<div class="dd-row"><b>Posting</b> <a href="${esc(a.postingUrl)}" target="_blank" rel="noopener noreferrer">link ↗</a></div>`
      : `<div class="dd-row"><b>Posting</b> ${esc(a.postingUrl)}</div>`);
  }
  if (a.source) details.push(`<div class="dd-row"><b>Source</b> ${esc(a.source)}</div>`);
  if (a.contacts && a.contacts.length > 0) {
    details.push(`<div class="dd-row"><b>Contacts</b> ${a.contacts.map(c => esc(c.name + (c.title ? ` (${c.title})` : ""))).join(", ")}</div>`);
  }
  if (a.interviewRounds && a.interviewRounds.length > 0) {
    details.push(`<div class="dd-row"><b>Interviews</b> ${a.interviewRounds.map(r => esc(`${r.type}${r.date ? ` ${r.date}` : ""}`)).join(", ")}</div>`);
  }
  const lastNote = a.notes && a.notes.length > 0 ? a.notes[a.notes.length - 1] : null;
  if (lastNote) details.push(`<div class="dd-row dd-note"><b>Latest note</b> ${esc(lastNote)}</div>`);

  const drawer = details.length > 0
    ? `<div class="dd">${details.join("")}<button class="btn dd-ask" data-prompt="${esc(prompt)}"><span class="v-copy">📋 Copy prompt</span><span class="v-ask">✦ Ask Claude</span></button></div>`
    : `<div class="dd"><div class="dd-row" style="color:var(--muted)">No details recorded yet.</div><button class="btn dd-ask" data-prompt="${esc(prompt)}"><span class="v-copy">📋 Copy prompt</span><span class="v-ask">✦ Ask Claude</span></button></div>`;

  return `<div class="jc" style="--stage:${color}" data-id="${esc(a.id)}" data-company="${esc(a.company)}" data-role="${esc(a.role)}" role="button" tabindex="0" aria-expanded="false" title="Click to expand">
    <span class="chev" aria-hidden="true">▸</span>
    <div class="co">${esc(a.company)}</div>
    <div class="ro">${esc(a.role)}</div>
    <div class="meta">${pr}${exc}</div>
    ${drawer}
  </div>`;
}

/**
 * Render the full self-contained HTML document.
 *
 * `dataDir` is passed in rather than read here so this module stays free of the
 * store (and of node-only APIs — the Next dashboard imports from this tree).
 * When it is absent the footer simply does not name a folder, which is the one
 * honest thing to say without knowing it: the footer used to print
 * `~/.career-compass` unconditionally, so anyone running with CAREER_DATA_PATH
 * set was told their data was somewhere it wasn't.
 */
export function renderLiteDashboard(
  pipeline: Pipeline,
  dataDir?: string,
  now: Date = new Date(),
  hasCareerKB: boolean = true,
  ask?: { token: string },
): string {
  // Every prompt-bearing control has two voices: "Copy: …" when the page can
  // only hand you the words, "Ask: …" when the Ask bridge is on and the click
  // runs Claude Code for you. Same prompt either way — see ask-bridge.ts.
  const verb = ask ? "Ask Claude" : "Copy";
  const apps = [...(pipeline.applications ?? [])].sort((a, b) => (b.dateUpdated ?? "").localeCompare(a.dateUpdated ?? ""));
  const s = computeStats(apps);
  const actions = deriveNextActions(apps, now);
  const lastUpdated = pipeline.lastUpdated ? new Date(pipeline.lastUpdated).toLocaleString() : "—";

  // Staleness. A store nobody has written to in a long time must not keep
  // presenting itself as "in play right now" with fresh-looking KPIs — an aged
  // pipeline read back after a two-month gap looked identical to one touched an
  // hour ago, which is the P2-10 honesty defect. Past the threshold the page
  // says so once, plainly, and softens the "active" framing rather than leaving
  // a false present tense on the busiest number.
  const STALE_AFTER_DAYS = 30;
  const lastWriteMs = pipeline.lastUpdated ? Date.parse(pipeline.lastUpdated) : NaN;
  const daysSinceWrite = Number.isNaN(lastWriteMs)
    ? null
    : Math.floor((now.getTime() - lastWriteMs) / 86400000);
  // Only meaningful once there is something in the pipeline; an empty store has
  // its own first-run state and "stale" would be noise there.
  const isStale = apps.length > 0 && daysSinceWrite != null && daysSinceWrite > STALE_AFTER_DAYS;
  const staleBanner = isStale
    ? `<div class="stale-banner">⚠ Last updated ${daysSinceWrite} days ago — this pipeline may be stale. The numbers below reflect its last saved state, not live activity.</div>`
    : "";

  // With nothing in the pipeline every one of these is either zero or undefined,
  // and six cards saying so is a worse first impression than no cards at all —
  // it tells a new user six times that they have nothing. The empty state below
  // says it once, warmly, with the action attached.
  const kpis = apps.length === 0
    ? ""
    : [
        kpi(s.total, "Total applications"),
        kpi(s.active, "Active", isStale ? `as of ${daysSinceWrite}d ago` : "in play right now"),
        kpi(s.inConversation, "In conversation", "screening + interviewing"),
        kpi(s.offers, "Offers", s.offers > 0 ? "🎉 decision time" : ""),
        // A rate needs a denominator. Until something has been sent and had time
        // to come back, these are unknown rather than zero.
        kpi(s.sent > 0 ? `${s.responseRate}%` : null, "Response rate", s.sent > 0 ? "" : "no replies due yet"),
        kpi(s.sent > 0 ? `${s.ghostRate}%` : null, "Ghost rate", s.sent > 0 ? "" : "no replies due yet"),
      ].join("");

  // Only show a stage that has something in it, plus the handful of early
  // stages that read as "nothing here yet" rather than as clutter. Rendering
  // every active stage regardless meant a small pipeline still produced six
  // columns, several of them just "0 —".
  // The live funnel is the thing you scan every day; closed applications are
  // reference. Giving them equal column weight pushed the board onto a second
  // ragged row and made "Rejected" as loud as "Interviewing". Terminal stages
  // now collapse behind one disclosure.
  const CLOSED: ApplicationStatus[] = ["accepted", "rejected", "withdrawn", "ghosted"];
  const ALWAYS_SHOW: ApplicationStatus[] = ["applied", "screening", "interviewing"];

  const stageCol = (st: ApplicationStatus) => {
    const items = apps.filter((a) => a.status === st);
    return `<div class="col">
      <div class="h"><span class="sw" style="background:${STAGE_COLOR[st]}"></span> ${st} <span class="count">${items.length}</span></div>
      <div class="stack">${items.map((a) => jobCard(a, now)).join("") || '<div class="none">Nothing here yet</div>'}</div>
    </div>`;
  };

  const liveStages = STAGE_ORDER.filter(
    (st) => !CLOSED.includes(st) && (apps.some((a) => a.status === st) || ALWAYS_SHOW.includes(st)),
  );
  const closedStages = STAGE_ORDER.filter((st) => CLOSED.includes(st) && apps.some((a) => a.status === st));
  const closedCount = apps.filter((a) => CLOSED.includes(a.status)).length;

  const board = liveStages.map(stageCol).join("");
  const closedBoard = closedCount
    ? `<details class="closed">
        <summary>Closed <span class="count">${closedCount}</span>
          <span class="dots">${closedStages
            .map((st) => `<span class="sw" style="background:${STAGE_COLOR[st]}" title="${st}"></span>`)
            .join("")}</span>
        </summary>
        <div class="board">${closedStages.map(stageCol).join("")}</div>
      </details>`
    : "";

  const actionsHtml = actions.length
    ? actions.map((x) => {
        const actionPrompt = `Help me with this: ${x.label}. Look up my ${x.app.company} application (${x.app.role}, ID: ${x.app.id}) and tell me exactly what to do next.`;
        return `<div class="action ${x.urgency}" data-prompt="${esc(actionPrompt)}" role="button" tabindex="0" title="${ask ? "Ask Claude about this" : "Copy a prompt for Claude"}"><span class="dot"></span><div class="t"><b>${esc(x.label)}</b><span>${esc(x.app.role)}</span></div><span class="hint" aria-hidden="true">${ask ? "✦ ask" : "📋 copy"}</span></div>`;
      }).join("")
    : `<div class="none-lg">✅ Nothing overdue. Follow-ups, upcoming interviews, and expiring offers surface here.</div>`;

  const emptyState = hasCareerKB
    ? `<div class="panel"><div class="state">
    <h3>Your pipeline is empty — let's fix that</h3>
    <div>Your Career KB is set up. Now add your first opportunity and this dashboard lights up.</div>
    <div class="btns">
      <button class="btn primary" data-prompt="I found a job posting I want to track. Here it is: [paste posting]. Add it to my pipeline and give me a fit analysis." data-needs-paste="1">${verb}: track a job posting</button>
      <button class="btn" data-prompt="Add an application to my pipeline — I'll give you the company and role." data-needs-paste="1">${verb}: add manually</button>
    </div>
  </div></div>`
    : `<div class="panel"><div class="state">
    <h3>Welcome to Career Compass 🧭</h3>
    <div>Two things to get started: build your Career Knowledge Base (your profile, experience, and skills), then add your first pipeline entry.</div>
    <div class="btns">
      <button class="btn primary" data-prompt="I'm new to Career Compass. Let's set up my Career Knowledge Base — start with my profile and walk me through the process." data-needs-paste="1">${verb}: set up my Career KB</button>
      <button class="btn" data-prompt="I found a job posting I want to track. Here it is: [paste posting]. Add it to my pipeline and give me a fit analysis." data-needs-paste="1">${verb}: track a job posting</button>
    </div>
  </div></div>`;

  const chartData = jsonForScript(
    ACTIVE.filter((st) => apps.some((a) => a.status === st))
      .map((st) => ({ label: st[0].toUpperCase() + st.slice(1), value: apps.filter((a) => a.status === st).length, color: STAGE_COLOR[st] })),
  );

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Career Compass — Pipeline</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231f1e1d'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23c2603c'/%3E%3Cpath d='M20.5 10.5 L14.5 17.5 L11.5 21.5 L17.5 14.5 Z' fill='%231f1e1d'/%3E%3C/svg%3E">
<style>
/* Warm neutrals + clay accent, so the page sits inside Claude rather than
   next to it, and follows the host's light/dark preference instead of
   blinding anyone running Claude Desktop in dark mode. */
:root{color-scheme:light dark;--bg:#faf9f5;--card:#fff;--ink:#1f1e1d;--muted:#6b675f;--line:#e8e5dd;--accent:#c2603c;--accent-soft:#f6ece7;--sunk:#f5f3ed;--shadow:0 1px 2px rgba(31,30,29,.05),0 4px 14px rgba(31,30,29,.04)}
@media(prefers-color-scheme:dark){:root{--bg:#1f1e1d;--card:#262624;--ink:#f2efe8;--muted:#a5a096;--line:#37352f;--accent:#e08560;--accent-soft:#33241d;--sunk:#221f1d;--shadow:0 1px 2px rgba(0,0,0,.3),0 4px 14px rgba(0,0,0,.22)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:1180px;margin:0 auto;padding:20px 20px 64px}
header.top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
h1{font-size:20px;margin:0 0 2px;letter-spacing:-.01em}.sub{color:var(--muted);font-size:12.5px}
.chip{display:inline-flex;align-items:center;gap:6px;background:var(--accent-soft);color:var(--accent);border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:20px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:var(--shadow)}
.kpi .n{font-size:26px;font-weight:700;letter-spacing:-.02em}
.kpi.is-undefined .n{color:var(--muted);font-weight:500}.kpi .l{color:var(--muted);font-size:12px;margin-top:2px}.kpi .foot{font-size:11.5px;margin-top:6px;color:var(--muted)}
/* minmax(0,…) is load-bearing, not decoration. A grid item's default
   min-width is auto — its min-content — so a bare 1fr track is a *floor*,
   not a cap: one long unbreakable token in a company name or a follow-up
   label grows its own rail past its share, and the sibling rail is squeezed
   to whatever is left. Measured on the sample pipeline at 1512px, the rails
   went 1263px / 175px, the chart track collapsed to 3px, and the page ran
   135px off the right edge. minmax(0,1fr) lets the item shrink; the
   overflow-wrap below is what keeps the token itself inside the card once
   the box stops growing to fit it. */
.grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}@media(max-width:900px){.grid2{grid-template-columns:minmax(0,1fr)}}
.grid2>*,.board>*{min-width:0}
.action .t b,.jc .co,.jc .ro{overflow-wrap:anywhere}
.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow)}
.panel h2{font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:0;padding:14px 16px;border-bottom:1px solid var(--line)}
.panel .body{padding:14px 16px}.chart-box{position:relative;display:flex;gap:10px}
.bar-row{display:flex;flex-direction:column;gap:9px;width:100%}
.bar{display:flex;align-items:center;gap:10px}.bar .lab{width:96px;font-size:12px;color:var(--muted);text-align:right;flex:0 0 auto}
.bar .track{flex:1;background:var(--sunk);border-radius:6px;height:22px;overflow:hidden}
/* display:block is load-bearing. These are <span>s, and width has no effect on
   an inline box — so every bar in this chart rendered as an empty track. */
.bar .fill{display:block;height:100%;border-radius:6px;min-width:3px;transition:width .3s ease}
.bar .val{font-size:12px;font-weight:600;width:22px}
.action{display:flex;gap:10px;padding:11px 0;border-bottom:1px dashed var(--line)}.action:last-child{border-bottom:0}
.action .dot{width:8px;height:8px;border-radius:50%;margin-top:6px;flex:0 0 auto;background:var(--accent)}
.action.overdue .dot{background:#ef4444}.action.soon .dot{background:#f59e0b}
.action .t{flex:1}.action .t b{display:block;font-size:13.5px}.action .t span{color:var(--muted);font-size:12px}
.board{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px;align-items:start}
.col{background:var(--sunk);border:1px solid var(--line);border-radius:12px;min-height:80px}
.col .h{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line);font-weight:600;font-size:12.5px;text-transform:capitalize}
.col .h .sw{width:9px;height:9px;border-radius:50%}.col .h .count{margin-left:auto;background:var(--sunk);color:var(--muted);border:1px solid var(--line);border-radius:999px;font-size:11px;padding:1px 8px}
.col .stack{padding:10px;display:flex;flex-direction:column;gap:9px}.none{color:var(--muted);font-size:11.5px;padding:4px 2px}.none-lg{color:var(--muted);font-size:13px}
.jc{background:var(--card);border:1px solid var(--line);border-left:3px solid var(--stage,#ccc);border-radius:10px;padding:10px 11px;cursor:pointer;transition:.12s}
.jc:hover{box-shadow:var(--shadow);transform:translateY(-1px)}.jc .co{font-weight:650;font-size:13px}.jc .ro{color:var(--muted);font-size:12px;margin-top:1px}
.jc .meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}
.pill{font-size:10.5px;padding:2px 7px;border-radius:999px;font-weight:600}.p-high{background:color-mix(in srgb,#ef4444 16%,transparent);color:#c04a3a}.p-medium{background:color-mix(in srgb,#f59e0b 18%,transparent);color:#a06a1b}.p-low{background:color-mix(in srgb,var(--muted) 16%,transparent);color:var(--muted)}
.exc{font-size:11px;color:var(--muted);margin-left:auto}
.btn{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:9px;padding:7px 12px;font-size:12.5px;font-weight:600;cursor:pointer;transition:.12s}
.btn:hover{border-color:var(--accent);color:var(--accent)}.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}.btn.primary:hover{filter:brightness(.93)}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.state{text-align:center;padding:48px 20px;color:var(--muted)}.state h3{color:var(--ink);font-size:16px;margin:0 0 6px}.state .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px}
.foot-note{color:var(--muted);font-size:11.5px;margin-top:22px;text-align:center}
#toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--ink);color:var(--card);padding:10px 16px;border-radius:10px;font-size:13px;opacity:0;transition:.2s;pointer-events:none}
#toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.closed{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}
.closed summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:var(--muted);padding:4px 2px;border-radius:8px}
.closed summary::-webkit-details-marker{display:none}
.closed summary::before{content:"▸";display:inline-block;transition:transform .15s;color:var(--muted);font-size:11px}
.closed[open] summary::before{transform:rotate(90deg)}
.closed summary:hover{color:var(--ink)}
.closed .dots{display:inline-flex;gap:4px;margin-left:2px}
.closed .dots .sw{width:8px;height:8px;border-radius:50%}
.closed .board{margin-top:10px}
.hidden{display:none!important}
/* Aged-store honesty. A muted amber notice, not an alarm — the data is real,
   just old, so it warns without shouting. Sits between the toolbar and the KPIs
   so it is read before the numbers it qualifies. */
.stale-banner{display:flex;gap:8px;align-items:flex-start;background:color-mix(in srgb,#f59e0b 12%,var(--card));border:1px solid color-mix(in srgb,#f59e0b 38%,var(--line));color:var(--ink);border-radius:12px;padding:11px 14px;margin:0 0 16px;font-size:12.5px;line-height:1.45}
/* Detail drawer — collapsed by default, toggled by JS adding .open */
.dd{display:none;margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);font-size:12px;color:var(--muted)}
.jc.open .dd{display:block}.jc.open{box-shadow:var(--shadow);border-color:var(--accent)}
.dd-row{padding:3px 0}.dd-row b{color:var(--ink);margin-right:6px}.dd-row a{color:var(--accent);text-decoration:none}
.dd-note{max-height:3.6em;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.dd-ask{margin-top:8px;width:100%;font-size:11.5px}
/* Expand affordance on cards — a chevron that turns when the drawer opens */
.jc{position:relative}.jc .chev{position:absolute;top:9px;right:10px;color:var(--muted);font-size:11px;transition:transform .15s,color .12s}
.jc:hover .chev{color:var(--accent)}.jc.open .chev{transform:rotate(90deg);color:var(--accent)}
.jc .co{padding-right:16px}
/* Search/filter — hugs the right of the toolbar, never wider than it needs */
.search-wrap{margin-left:auto;display:flex;align-items:center;gap:8px;flex:0 1 320px;min-width:180px}
.search{flex:1;min-width:0;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:9px;padding:7px 12px;font-size:12.5px;outline:none;transition:.12s}
.search-count{color:var(--muted);font-size:11.5px;white-space:nowrap;min-width:0}.search-count:empty{display:none}
@media(max-width:700px){.search-wrap{flex:1 1 100%;margin-left:0}}
/* Hover hint on clickable next actions */
.action .hint{display:none;align-self:center;color:var(--accent);font-size:11px;font-weight:600;white-space:nowrap}
.action[data-prompt]:hover .hint,.action[data-prompt]:focus-visible .hint{display:inline}
.search:focus{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 20%,transparent)}
.search::placeholder{color:var(--muted)}
/* Mobile horizontal scroll for kanban */
@media(max-width:700px){.board{display:flex!important;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory;gap:12px;padding-bottom:8px}.board>.col{min-width:220px;flex:0 0 220px;scroll-snap-align:start}}
/* Clickable action items */
.action[data-prompt]{cursor:pointer;border-radius:8px;padding-left:10px;padding-right:10px;margin:0 -10px;transition:.1s}.action[data-prompt]:hover{background:var(--sunk)}
/* Ask bridge — the copy/ask label pair on the drawer button, and the answer panel */
.dd-ask .v-ask{display:none}body.ask-on .dd-ask .v-copy{display:none}body.ask-on .dd-ask .v-ask{display:inline}
.ask{position:fixed;right:20px;bottom:20px;width:min(480px,calc(100vw - 40px));max-height:min(72vh,720px);display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:14px;box-shadow:0 12px 40px rgba(31,30,29,.18),var(--shadow);z-index:50;font-size:13.5px;line-height:1.5}
.ask.done{border-left-color:#4f8a6d}.ask.failed{border-left-color:#c04a3a}
.ask-head{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid var(--line);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.ask-head .glyph{color:var(--accent);font-size:14px;display:inline-block}
.ask.working .glyph{animation:ask-spin 1.6s linear infinite}
@keyframes ask-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ask.working .glyph{animation:none;opacity:.6}}
.ask-x{margin-left:auto;border:0;background:transparent;color:var(--muted);font-size:18px;line-height:1;cursor:pointer;padding:0 4px}.ask-x:hover{color:var(--ink)}
.ask-q{padding:8px 14px;font-size:12px;color:var(--muted);font-style:italic;border-bottom:1px dashed var(--line);max-height:3.2em;overflow:hidden}
.ask-body{padding:10px 14px;overflow:auto;flex:1;min-height:48px}
.ask-body p{margin:0 0 8px}.ask-body b{font-weight:650}.ask-body code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;background:var(--sunk);padding:1px 5px;border-radius:4px}
.ask-h{font-weight:650;margin:10px 0 4px;color:var(--ink)}.ask-li{padding-left:14px;position:relative;margin:2px 0}.ask-li::before{content:"•";position:absolute;left:2px;color:var(--accent)}.ask-li.n::before{content:""}
.ask-err{color:#c04a3a}.ask-detail{color:var(--muted);font-size:12px}
.ask-foot{display:flex;gap:8px;align-items:center;padding:10px 14px;border-top:1px solid var(--line);flex-wrap:wrap}
.ask-cost{margin-left:auto;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;color:var(--muted)}
@media(max-width:700px){.ask{right:0;bottom:0;width:100vw;max-height:80vh;border-radius:14px 14px 0 0}}
/* Accessibility — focus rings for keyboard users */
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
.jc:focus-visible{outline-offset:0;border-radius:10px}
</style></head>
<body${ask ? ' class="ask-on"' : ""}><div class="wrap">
<header class="top">
  <div><h1>🧭 Career Compass — Pipeline</h1>
  <div class="sub">Live view of your job search · re-read from disk on every load · last write ${esc(lastUpdated)}</div></div>
  <div class="chip">● local</div>
</header>
<div class="toolbar">
  <button class="btn primary" data-prompt="What should I focus on in my job search today? Look at my pipeline and give me the 3 highest-leverage moves.">${ask ? "✦" : "🎯"} ${verb}: what should I do today?</button>
  <button class="btn" data-prompt="Review my whole pipeline and flag anything stale, single-threaded, or at risk of going cold.">${ask ? "✦" : "🔍"} ${verb}: health check</button>
${apps.length === 0 ? "" : `  <div class="search-wrap"><input type="search" class="search" id="filter" placeholder="Filter by company or role…  ( / )" aria-label="Filter applications"><span class="search-count" id="filter-count" aria-live="polite"></span></div>`}
</div>
${staleBanner}
${kpis ? `<div class="kpis">${kpis}</div>` : ""}
${apps.length === 0 ? emptyState : `
<div class="panel" style="margin-bottom:16px">
  <h2>Pipeline by stage</h2>
  <div class="body"><div class="board">${board}</div>${closedBoard}</div>
</div>
<div class="grid2">
  <div class="panel"><h2>Next actions</h2><div class="body">${actionsHtml}</div></div>
  <div class="panel"><h2>Stage distribution</h2><div class="body"><div id="chart" class="chart-box"></div></div></div>
</div>`}
<div class="foot-note">${dataDir ? `Data stays local (<code>${esc(dataDir)}</code>).` : "Data stays local on this machine."} Click cards to expand details${ask ? "; buttons ask Claude Code directly and the answer appears here" : ", or click buttons to copy prompts for Claude"}. Refresh to re-read from disk.</div>
</div>
<div id="toast"></div>
${ask ? `<aside id="ask-panel" class="ask" hidden aria-live="polite" aria-label="Claude's answer">
  <div class="ask-head"><span class="glyph" aria-hidden="true">✦</span><span id="ask-status">Asking Claude…</span><button class="ask-x" id="ask-close" aria-label="Close">×</button></div>
  <div class="ask-q" id="ask-q"></div>
  <div class="ask-body" id="ask-body"></div>
  <div class="ask-foot"><button class="btn primary" id="ask-reload" hidden>↻ Reload the board</button><button class="btn" id="ask-copy">📋 Copy this prompt instead</button><span class="ask-cost" id="ask-cost"></span></div>
</aside>` : ""}
<script>
const CHART=${chartData};
const ASK=${jsonForScript(ask ? { token: ask.token } : null)};
(function(){
  const box=document.getElementById("chart");
  if(box&&CHART.length){
    const max=Math.max(...CHART.map(d=>d.value),1);
    // Escaped on the way into innerHTML for the same reason jsonForScript exists:
    // these values are enum-derived today and this is the only place on the page
    // that builds markup from data at runtime.
    const h=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    box.innerHTML='<div class="bar-row">'+CHART.map(d=>
      '<div class="bar"><span class="lab">'+h(d.label)+'</span><span class="track"><span class="fill" style="width:'+(Number(d.value)/max*100)+'%;background:'+h(d.color)+'"></span></span><span class="val">'+h(d.value)+'</span></div>'
    ).join("")+'</div>';
  } else if(box){ box.innerHTML='<div class="none-lg">No active applications yet.</div>'; }
  const toast=document.getElementById("toast"); let tmr;
  function flash(m){ toast.textContent=m; toast.classList.add("show"); clearTimeout(tmr); tmr=setTimeout(()=>toast.classList.remove("show"),1900); }
  function copyPrompt(p){ if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(p).then(()=>flash("Prompt copied — paste it to Claude 🧭")).catch(()=>flash(p)); } else { flash("Copy this: "+p); } }
  // Card drawer toggle — click the card to expand/collapse, NOT copy
  document.querySelectorAll(".jc[data-id]").forEach(card=>{
    function toggle(e){
      // Don't toggle if clicking a link or the inner copy button
      if(e.target.closest("a,button")) return;
      const open=card.classList.toggle("open");
      card.setAttribute("aria-expanded",open?"true":"false");
    }
    card.addEventListener("click",toggle);
    card.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggle(e); } });
  });
  // ── The Ask bridge (only when the server switched it on) ─────────────────
  // POST the prompt to /ask, read the server-sent events, render the answer in
  // the side panel. Everything Claude does happens in Claude Code with the
  // career-compass tools; this page only shows the transcript.
  const panel=document.getElementById("ask-panel");
  let lastPrompt="";
  function md(s){
    const h=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    return h(s).split("\\n").map(line=>{
      let l=line.replace(/\\*\\*(.+?)\\*\\*/g,"<b>$1</b>").replace(/\`([^\`]+)\`/g,"<code>$1</code>");
      if(/^#{1,3}\\s/.test(l)) return "<div class=\\"ask-h\\">"+l.replace(/^#{1,3}\\s/,"")+"</div>";
      if(/^\\s*[-*•]\\s/.test(l)) return "<div class=\\"ask-li\\">"+l.replace(/^\\s*[-*•]\\s/,"")+"</div>";
      if(/^\\s*\\d+[.)]\\s/.test(l)) return "<div class=\\"ask-li n\\">"+l+"</div>";
      return l?"<p>"+l+"</p>":"";
    }).join("");
  }
  // Tool names are for the machine; the status line is for the person.
  const TOOL_PHRASES={pipeline_view:"Reading your pipeline…",pipeline_add:"Adding to your pipeline…",pipeline_update:"Updating your pipeline…",check_setup:"Checking your setup…",tailor_resume:"Working on your résumé…",generate_cover_letter:"Drafting the cover letter…",explore_opportunity:"Weighing the fit…",research_company:"Researching the company…",prepare_interview:"Building your interview prep…",interview_arc:"Reading the interview so far…",evaluate_offer:"Weighing the offer…",save_career_section:"Saving to your Career KB…",ingest_document:"Reading the document…",capture_insight:"Writing to your journal…",harvest_evidence:"Reading the project history…",format_for_ats:"Formatting for the ATS…",classify_email:"Reading the email…",generate_rejection_response:"Drafting the reply…"};
  function toolPhrase(n){ return TOOL_PHRASES[n]||"Reading your data…"; }
  let t0=0;
  async function askClaude(prompt){
    if(!ASK||!panel) return copyPrompt(prompt);
    lastPrompt=prompt; t0=Date.now();
    const body=document.getElementById("ask-body"), status=document.getElementById("ask-status"), q=document.getElementById("ask-q"), reload=document.getElementById("ask-reload"), cost=document.getElementById("ask-cost");
    panel.hidden=false; panel.classList.add("working"); panel.classList.remove("done","failed");
    status.textContent="Asking Claude…"; q.textContent=prompt; body.innerHTML=""; reload.hidden=true; cost.textContent="";
    let text="";
    try{
      const r=await fetch("/ask",{method:"POST",headers:{"content-type":"application/json","x-cc-ask-token":ASK.token},body:JSON.stringify({prompt})});
      if(!r.ok){ throw new Error(await r.text()); }
      const reader=r.body.getReader(), dec=new TextDecoder(); let buf="";
      for(;;){
        const {value,done}=await reader.read(); if(done) break;
        buf+=dec.decode(value,{stream:true});
        let i; while((i=buf.indexOf("\\n\\n"))>=0){
          const frame=buf.slice(0,i); buf=buf.slice(i+2);
          if(!frame.startsWith("data: ")) continue;
          const ev=JSON.parse(frame.slice(6));
          if(ev.type==="text"){ text+=(text?"\\n":"")+ev.text; body.innerHTML=md(text); status.textContent="Claude is writing…"; }
          else if(ev.type==="tool"){ status.textContent=toolPhrase(ev.name); }
          else if(ev.type==="done"){ if(!text&&ev.text){ text=ev.text; body.innerHTML=md(text); } panel.classList.remove("working"); panel.classList.add(ev.isError?"failed":"done"); status.textContent=ev.isError?"Claude hit a problem":"Done"; reload.hidden=false; cost.textContent=Math.round((Date.now()-t0)/1000)+" s"; if(ev.isError&&!text){ body.innerHTML+="<p class=\\"ask-err\\">Claude couldn't finish this one. Use <b>Copy this prompt instead</b> and paste it into your Claude app.</p>"; } }
          else if(ev.type==="error"){ panel.classList.remove("working"); panel.classList.add("failed"); status.textContent="Couldn't reach Claude"; body.innerHTML+="<p class=\\"ask-err\\">Something went wrong asking Claude directly. Use <b>Copy this prompt instead</b> and paste it into your Claude app.</p><p class=\\"ask-detail\\">"+md(ev.message)+"</p>"; }
          body.scrollTop=body.scrollHeight;
        }
      }
      if(panel.classList.contains("working")){ panel.classList.remove("working"); panel.classList.add("failed"); status.textContent="Claude stopped early"; }
    }catch(err){
      panel.classList.remove("working"); panel.classList.add("failed"); status.textContent="Couldn't reach Claude";
      body.innerHTML+="<p class=\\"ask-err\\">Something went wrong asking Claude directly. Use <b>Copy this prompt instead</b> and paste it into your Claude app.</p><p class=\\"ask-detail\\">"+md(String(err&&err.message||err))+"</p>";
    }
  }
  if(panel){
    document.getElementById("ask-close").addEventListener("click",()=>{ panel.hidden=true; });
    document.getElementById("ask-copy").addEventListener("click",()=>copyPrompt(lastPrompt));
    document.getElementById("ask-reload").addEventListener("click",()=>location.reload());
    document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&!panel.hidden&&!(e.target instanceof HTMLInputElement)) panel.hidden=true; });
  }
  // Buttons and actions with data-prompt — ask on click when the bridge is on,
  // otherwise copy. Prompts that contain a "[paste posting]" slot can't be run
  // as-is, so those always copy; Claude would only ask for the posting anyway.
  document.querySelectorAll("[data-prompt]").forEach(el=>{
    // Skip cards — they use the drawer toggle above
    if(el.classList.contains("jc")) return;
    function go(){ const p=el.getAttribute("data-prompt"); if(ASK&&!el.hasAttribute("data-needs-paste")) askClaude(p); else copyPrompt(p); }
    el.addEventListener("click",go);
    el.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } });
  });
  // Search/filter — hides non-matching cards, re-counts every column badge so
  // the numbers describe what is on screen, and says "N of M" beside the box.
  // "/" focuses it from anywhere; Esc clears it.
  const filterInput=document.getElementById("filter");
  const filterCount=document.getElementById("filter-count");
  if(filterInput){
    const cards=[...document.querySelectorAll(".jc[data-id]")];
    function applyFilter(){
      const q=filterInput.value.trim().toLowerCase();
      let shown=0;
      cards.forEach(card=>{
        const co=(card.getAttribute("data-company")||"").toLowerCase();
        const ro=(card.getAttribute("data-role")||"").toLowerCase();
        const hit=!q||co.includes(q)||ro.includes(q);
        card.style.display=hit?"":"none"; if(hit) shown++;
      });
      document.querySelectorAll(".col").forEach(col=>{
        const n=[...col.querySelectorAll(".jc[data-id]")].filter(c=>c.style.display!=="none").length;
        const badge=col.querySelector(".count"); if(badge) badge.textContent=String(n);
        const none=col.querySelector(".none-match");
        if(q&&n===0&&col.querySelector(".jc[data-id]")){ if(!none){ const d=document.createElement("div"); d.className="none none-match"; d.textContent="No matches"; col.querySelector(".stack").appendChild(d);} }
        else if(none) none.remove();
      });
      if(filterCount) filterCount.textContent=q?(shown+" of "+cards.length):"";
      document.body.classList.toggle("filtering",!!q);
    }
    filterInput.addEventListener("input",applyFilter);
    filterInput.addEventListener("keydown",e=>{ if(e.key==="Escape"){ filterInput.value=""; applyFilter(); filterInput.blur(); } });
    document.addEventListener("keydown",e=>{
      if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement)){ e.preventDefault(); filterInput.focus(); filterInput.select(); }
    });
  }
})();
</script>
</body></html>`;
}
