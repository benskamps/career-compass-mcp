import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../../server.js";
import { saveCareerSection, savePipelineUnlocked, loadPipeline } from "../../storage/file-store.js";
import { buildTodayDigest, recentMomentum } from "../today-digest.js";
import { handleAdd, handleUpdate, applicationsForMatching } from "../pipeline.js";
import { daysSinceLastContact } from "../../last-contact.js";
import { renderLiteDashboard } from "../../dashboard-lite/render.js";
import { findWeekdayMismatches, formatWeekdayMismatches } from "../email-dates.js";
import { Application as ApplicationSchema } from "../../schemas/career-schema.js";
import type { Application, Pipeline } from "../../schemas/career-schema.js";
import type { PipelineAddArgs, PipelineUpdateArgs } from "../../types/tool-args.js";

/**
 * Career Compass never invents facts about the user. Each block here is one
 * place it used to: a silence clock that a note edit reset, an application date
 * nobody gave, market data and feelings in the offer script, a reason for
 * applying in the cover letter, invented STAR situations, a fit check blind to
 * the tools the user has used, an email matched by company name alone with its
 * weekday taken on trust, one contact per update, and a sample name reused as
 * if it were someone the user knew.
 */

const NOW = new Date(2026, 11, 10, 9); // Thu, Dec 10 2026, 9am local

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function daysBefore(n: number): Date {
  return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n, 8);
}

function app(over: Partial<Application>): Application {
  return {
    id: "x", company: "Acme", role: "Engineer", status: "applied", priority: "medium",
    dateUpdated: NOW.toISOString(), remote: "unknown",
    contacts: [], interviewRounds: [], notes: [], coverLetterGenerated: false, ...over,
  } as Application;
}
const pipe = (...apps: Application[]): Pipeline => ({ applications: apps, lastUpdated: NOW.toISOString() });
const digest = (p: Pipeline) => buildTodayDigest(p, NOW).content[0].text;

// ─── 1. Silence runs from the last real contact ───────────────────────────────

describe("follow-up and gone-quiet measure silence from the last contact, not the last edit", () => {
  it("an application added today with a dateApplied ten days back gets its follow-up", () => {
    const out = digest(pipe(app({ id: "new", dateApplied: ymd(daysBefore(10)), dateUpdated: NOW.toISOString() })));
    expect(out).toContain("**Follow up** — Acme / Engineer: applied 10d ago");
  });

  it("an application added today with a dateApplied 40 days back reads as gone quiet", () => {
    const out = digest(pipe(app({ id: "old", dateApplied: ymd(daysBefore(40)), dateUpdated: NOW.toISOString() })));
    expect(out).toContain("Gone quiet");
    expect(out).toContain("applied 40d ago");
  });

  it("adding a note does not reset the clock", async () => {
    const p = pipe(app({ id: "n1", dateApplied: ymd(daysBefore(12)), dateUpdated: daysBefore(12).toISOString() }));
    await handleUpdate({ action: "update", id: "n1", notes: "Looked at their blog" } as PipelineUpdateArgs, p);
    expect(p.applications[0].dateStatusChanged).toBeUndefined();
    expect(digest(p)).toContain("applied 12d ago");
  });

  it("a status change is a contact event, recorded and used", async () => {
    const p = pipe(app({ id: "s1", dateApplied: ymd(daysBefore(30)), dateUpdated: daysBefore(30).toISOString() }));
    await handleUpdate({ action: "update", id: "s1", status: "screening" } as PipelineUpdateArgs, p);
    expect(p.applications[0].dateStatusChanged).toBeDefined();
    expect(daysSinceLastContact(p.applications[0], new Date())).toBe(0);
    // Same status again is not a new event.
    const stamp = p.applications[0].dateStatusChanged;
    await handleUpdate({ action: "update", id: "s1", status: "screening", notes: "n" } as PipelineUpdateArgs, p);
    expect(p.applications[0].dateStatusChanged).toBe(stamp);
  });

  it("a past interview round counts as contact", () => {
    const a = app({
      status: "interviewing", dateApplied: ymd(daysBefore(40)),
      interviewRounds: [{ type: "panel", date: ymd(daysBefore(9)), interviewers: [] }],
    });
    expect(daysSinceLastContact(a, NOW)).toBe(9);
    expect(digest(pipe(a))).toContain("Check status");
  });

  it("with no dateApplied it falls back to dateUpdated, as before", () => {
    expect(daysSinceLastContact(app({ dateUpdated: daysBefore(8).toISOString() }), NOW)).toBe(8);
    expect(daysSinceLastContact(app({ dateUpdated: "not a date" }), NOW)).toBe(0);
  });

  it("a later stage with no recorded status change or round is not called quiet off an old dateApplied", () => {
    const a = app({ status: "interviewing", dateApplied: ymd(daysBefore(60)), dateUpdated: NOW.toISOString() });
    expect(daysSinceLastContact(a, NOW)).toBe(0);
    expect(digest(pipe(a))).not.toContain("Gone quiet");
  });

  it("the dashboard card shows days since last contact, not since the last edit", () => {
    const html = renderLiteDashboard(pipe(app({ id: "d1", dateApplied: ymd(daysBefore(10)), dateUpdated: NOW.toISOString() })), undefined, NOW);
    expect(html).toContain("<b>Last contact</b> 10d ago");
    expect(html).not.toContain("In stage");
  });

  it("the schema accepts records with and without dateStatusChanged", () => {
    expect(ApplicationSchema.safeParse(app({})).success).toBe(true);
    expect(ApplicationSchema.safeParse(app({ dateStatusChanged: NOW.toISOString() })).success).toBe(true);
  });
});

// ─── 2. pipeline_add does not invent a dateApplied ─────────────────────────────

describe("pipeline_add past applied with no date leaves the date unknown", () => {
  it("interviewing with no dateApplied stores none and says so", async () => {
    const p = pipe();
    const r = await handleAdd({ action: "add", company: "Globex", role: "PM", status: "interviewing" } as PipelineAddArgs, p);
    expect(p.applications[0].dateApplied).toBeUndefined();
    expect(r.content[0].text).toContain("Applied: date unknown");
    expect(r.content[0].text).toContain("`pipeline_update` (`dateApplied`");
    // Not counted as sent this week.
    expect(recentMomentum(p.applications, new Date())).toBe("");
  });

  it("applied still defaults to today, and a given date is kept for any stage", async () => {
    const p = pipe();
    await handleAdd({ action: "add", company: "A", role: "R" } as PipelineAddArgs, p);
    await handleAdd({ action: "add", company: "B", role: "R", status: "offer", dateApplied: "2026-10-01" } as PipelineAddArgs, p);
    expect(p.applications[0].dateApplied).toBe(new Date().toISOString().slice(0, 10));
    expect(p.applications[1].dateApplied).toBe("2026-10-01");
  });

  it("pipeline_update can fill the date in later, and refuses a malformed one", async () => {
    const p = pipe(app({ id: "u1", status: "interviewing", dateApplied: undefined }));
    const ok = await handleUpdate({ action: "update", id: "u1", dateApplied: "2026-11-02" } as PipelineUpdateArgs, p);
    expect(p.applications[0].dateApplied).toBe("2026-11-02");
    expect(ok.content[0].text).toContain("Applied: 2026-11-02");
    const bad = await handleUpdate({ action: "update", id: "u1", dateApplied: "last week" } as PipelineUpdateArgs, p);
    expect(bad.isError).toBe(true);
    expect(p.applications[0].dateApplied).toBe("2026-11-02");
  });
});

// ─── 8. Several contacts per update ───────────────────────────────────────────

describe("pipeline_update records several contacts, backward-compatibly", () => {
  it("takes a contacts list alongside the single contactName, and merges by name", async () => {
    const p = pipe(app({ id: "c1", contacts: [{ name: "Dana Lee" }] }));
    const r = await handleUpdate({
      action: "update", id: "c1",
      contactName: "Sam Ortiz", contactTitle: "Recruiter",
      contacts: [{ name: "Jo Park", title: "Hiring Manager", email: "jo@acme.test" }, { name: "dana lee", title: "VP Ops" }],
    } as PipelineUpdateArgs, p);
    expect(p.applications[0].contacts).toEqual([
      { name: "Dana Lee", title: "VP Ops" },
      { name: "Sam Ortiz", title: "Recruiter" },
      { name: "Jo Park", title: "Hiring Manager", email: "jo@acme.test" },
    ]);
    expect(r.content[0].text).toContain("Contacts on file: Dana Lee, Sam Ortiz, Jo Park");
    expect(ApplicationSchema.safeParse(p.applications[0]).success).toBe(true);
  });
});

// ─── 7. classify_email: ids, rounds, weekday checks ───────────────────────────

describe("weekday/date mismatches", () => {
  it("flags 'Tuesday, Dec 12' when Dec 12 2026 is a Saturday", () => {
    const found = findWeekdayMismatches("Can you do Tuesday, Dec 12 at 10am?", NOW);
    expect(found).toEqual([{ phrase: "Tuesday, Dec 12", date: "2026-12-12", stated: "Tuesday", actual: "Saturday", yearAssumed: true }]);
    expect(formatWeekdayMismatches(found)).toContain("the email says Tuesday, but Dec 12, 2026 is a Saturday (no year given; 2026 assumed as the nearest)");
  });

  it("handles day-first, abbreviations, ordinals and explicit years; a correct pair is silent", () => {
    expect(findWeekdayMismatches("Tue 15th December 2026", NOW)).toEqual([]);
    expect(findWeekdayMismatches("Mon, Dec. 15th, 2026", NOW)).toHaveLength(1);
    expect(findWeekdayMismatches("Thurs 12 Dec", NOW)[0]).toMatchObject({ stated: "Thursday", actual: "Saturday" });
    expect(findWeekdayMismatches("We monitor Dec 12 closely; decided 12 May", NOW)).toEqual([]);
    expect(findWeekdayMismatches("Friday, Feb 30", NOW)).toEqual([]);
  });

  it("uses the nearest year when none is given", () => {
    // Jan 5 seen on Dec 10 2026 is next month: Jan 5 2027 is a Tuesday.
    expect(findWeekdayMismatches("Tuesday, Jan 5", NOW)).toEqual([]);
  });
});

describe("classify_email gives Claude what it needs to match the right application", () => {
  it("lists ids, roles, contacts and rounds", () => {
    const list = applicationsForMatching([
      app({ id: "a1", company: "Acme", role: "PM", status: "interviewing", contacts: [{ name: "Jo Park", title: "Recruiter" }],
        interviewRounds: [{ type: "phone_screen", date: "2026-11-30", interviewers: ["Jo Park"], outcome: "moved on" }] }),
      app({ id: "a2", company: "Acme", role: "Senior PM", status: "applied" }),
    ]);
    expect(list).toContain("- `a1` · Acme / PM · interviewing · contacts: Jo Park, Recruiter · rounds: phone screen 2026-11-30 with Jo Park (moved on)");
    expect(list).toContain("- `a2` · Acme / Senior PM · applied");
  });
});

// ─── Through the real server: prompts ─────────────────────────────────────────

let dataDir: string;
let original: string | undefined;
let originalToday: string | undefined;
let client: Client;
let server: ReturnType<typeof createServer>;

async function call(name: string, args: Record<string, unknown>): Promise<string> {
  const r = await client.callTool({ name, arguments: args });
  return ((r.content as Array<{ text?: string }>) ?? []).map((p) => p.text ?? "").join("\n");
}

describe("tool prompts invite no invented facts", () => {
  beforeEach(async () => {
    original = process.env.CAREER_DATA_PATH;
    originalToday = process.env.CAREER_COMPASS_TODAY;
    dataDir = mkdtempSync(path.join(tmpdir(), "cc-no-invent-"));
    process.env.CAREER_DATA_PATH = dataDir;
    process.env.CAREER_COMPASS_TODAY = "2026-12-10";
    server = createServer();
    client = new Client({ name: "no-invent-test", version: "0.0.0" });
    const [c, s] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(s), client.connect(c)]);
    await saveCareerSection("profile", { name: "Alex Rivera", summary: "Operations leader." });
    await saveCareerSection("experience", [{
      role: "Ops Lead", company: "Northwind", startDate: "2020-01", endDate: "2024-01", tags: ["Salesforce", "Lean"],
      achievements: [{
        metric: "Cut intake time 40%", context: "Manual intake across 14 sites", impact: "Freed 3 FTE",
        keywords: ["Zendesk", "process design"],
      }],
    }]);
  });

  afterEach(async () => {
    await client.close();
    await server.close();
    if (original === undefined) delete process.env.CAREER_DATA_PATH;
    else process.env.CAREER_DATA_PATH = original;
    if (originalToday === undefined) delete process.env.CAREER_COMPASS_TODAY;
    else process.env.CAREER_COMPASS_TODAY = originalToday;
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("evaluate_offer: no market comparison without market data, recruiter questions, no invented excitement", async () => {
    const text = await call("evaluate_offer", { company: "Hooli", role: "Director", offerDetails: "Base 180k" });
    expect(text).not.toContain("Compare to market rate");
    expect(text).toContain("No market data was provided, so make no market comparison");
    expect(text).toContain("what I could check");
    expect(text).not.toContain("What's likely moveable vs. fixed?");
    expect(text).toMatch(/questions for the recruiter/);
    expect(text).not.toMatch(/I'm excited about the role/);
    expect(text).toContain("[confirm: one true line on why you want it");
  });

  it("evaluate_offer: with market data, compares against it", async () => {
    const text = await call("evaluate_offer", { company: "Hooli", role: "Director", offerDetails: "Base 180k", marketData: "Levels.fyi median 175k" });
    expect(text).toContain("### 2. Market Comparison");
    expect(text).toContain("Compare this offer to the market data above");
    expect(text).not.toContain("No market data was provided");
  });

  it("generate_cover_letter uses only a stated reason, else a [confirm: why this role] slot", async () => {
    const text = await call("generate_cover_letter", { company: "Hooli", posting: "Director of Operations" });
    expect(text).not.toContain("that connects to why I'm applying");
    expect(text).toContain("[confirm: why this role]");
    expect(text).toContain("[confirm: what draws you to Hooli]");
    expect(text).toContain("my interest in them comes only from what I have said");
  });

  it("prepare_interview builds STAR stories only from the user's evidence, with slots for the rest", async () => {
    const text = await call("prepare_interview", { company: "Hooli", interviewType: "behavioral" });
    expect(text).not.toContain("- **Situation:** Brief context");
    expect(text).toContain("don't invent a situation");
    expect(text).toContain("[confirm: what was the situation?]");
    expect(text).toMatch(/has no matching evidence in my résumé, Career KB or notes, don't build a story for it/);
  });

  it("explore_opportunity shows each achievement's context and tools, and role tags", async () => {
    const text = await call("explore_opportunity", { posting: "Director of Operations. Salesforce required." });
    expect(text).toContain("Cut intake time 40% → Freed 3 FTE (context: Manual intake across 14 sites) [tools/keywords: Zendesk, process design]");
    expect(text).toContain("- **Ops Lead @ Northwind**: Salesforce, Lean");
  });

  it("classify_email lists application ids and rounds and flags a wrong weekday", async () => {
    await savePipelineUnlocked(pipe(
      app({ id: "acme-pm", company: "Acme", role: "PM", status: "screening",
        interviewRounds: [{ type: "phone_screen", date: "2026-12-01", interviewers: [] }] }),
    ));
    expect((await loadPipeline()).applications).toHaveLength(1);
    const text = await call("classify_email", { emailContent: "Subject: Next round\nHi! Are you free Tuesday, Dec 12 for the panel?" });
    expect(text).toContain("- `acme-pm` · Acme / PM · screening · rounds: phone screen 2026-12-01");
    expect(text).toContain("## Weekday/date mismatches in this email");
    expect(text).toContain("but Dec 12, 2026 is a Saturday");
    expect(text).toContain("don't trust either the weekday or the date");
  });

  it("no tool description or prompt carries the sample name Priya", async () => {
    const { tools } = await client.listTools();
    expect(JSON.stringify(tools)).not.toContain("Priya");
    const arc = await call("interview_arc", { company: "Acme" });
    expect(arc).not.toContain("Priya");
  });
});
