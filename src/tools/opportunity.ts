import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadCareerData } from "../storage/file-store.js";
import { guardedRead } from "./read-guard.js";
import { formatSignalDigest } from "./signal-digest.js";
import { embedUntrusted } from "../untrusted.js";
import { noCareerDataMessage } from "../empty-state.js";
import { COMPANY_FACTS_RULE, RESPONSE_SHAPE, TRUTH_RULE } from "./truth-rule.js";
import type { CareerData } from "../schemas/career-schema.js";
import { formatRoles, formatAchievements, formatCredentials } from "./career-context.js";

export function registerOpportunityTools(server: McpServer): void {

  server.registerTool(
    "explore_opportunity",
    {
      title: "Explore Opportunity",
      // Reads the Career KB and returns an analysis. Writes nothing.
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      description: "Judge how well the user fits one job posting, using their saved Career KB and stated preferences (salary floor, " +
        "remote or relocation, notice period). Returns a verdict (Strong fit, Stretch, or Long shot) with a score, " +
        "requirement-by-requirement evidence, the top gaps and how to address them, and talking points; if the user " +
        "pastes the job board's own match label, it agrees or disagrees with it explicitly. Use it whenever the user " +
        "pastes a posting and asks whether to apply. Before anything is saved, pass the résumé they pasted as `resume` " +
        "and the verdict works from that. Writes nothing.",
      inputSchema: {
        posting: z.string().describe("Full job posting text, or paste the raw text from a job board"),
        company: z.string().optional().describe("Company name; pass it even when the posting names it. Journal notes about this company are shown first."),
        role: z.string().optional().describe("Role title, if known. Lets a later visit ask whether the user applied."),
        notes: z.string().optional().describe("Any additional context about this opportunity"),
        sourceFitLabel: z.string().optional().describe("The fit label the job board showed, e.g. 'LinkedIn: strong match' or 'Indeed: 62% match' — the analysis will explicitly agree or disagree with it"),
        resume: z.string().optional().describe(
          "The résumé or background text the user pasted in this conversation. Used only when no Career KB with " +
            "experience is saved yet, so a first fit check works before anything is saved.",
        ),
      },
    },
    async ({ posting, company, notes, sourceFitLabel, resume }) => {
      const read = await guardedRead(() => loadCareerData());
      if (!read.ok) return read.response;
      const career = read.value;
      const fromPasted = workFromPastedResume(career, resume);
      if (!career && !fromPasted) {
        return {
          content: [{
            type: "text",
            text: noCareerDataMessage({ resumeParam: "resume" }),
          }],
        };
      }

      const careerSummary = fromPasted
        ? buildPastedSummary(career, resume!)
        : buildCareerSummary(career);

      return {
        content: [{
          type: "text",
          text: `# Opportunity Analysis

## Career Context
${careerSummary}
${resume?.trim() && !fromPasted ? `\n${KB_OVER_PASTED}\n` : ""}
${formatSignalDigest(career?.journal, 6, company)}
## Job Posting
${embedUntrusted("job posting", posting)}
${company ? `\n**Company:** ${company}` : ""}
${notes ? `\n**Notes:** ${embedUntrusted("user notes", notes)}` : ""}
${sourceFitLabel ? `\n## Fit Label From the Job Board\nThis is the job board's claim about the match, not a fact. It is frequently wrong in both directions.\n${embedUntrusted("source fit label", sourceFitLabel)}` : ""}

---

**Instructions for Claude:**
Assess this posting against the career context above. The job of this tool is an *honest*
verdict, not an encouraging one. Job boards score fit from keyword overlap and get it wrong
in both directions — they call a role a strong match when it pays below the floor, and they
bury a role that actually fits. So check the posting against the whole preference contract
above (salary band, remote, relocation, notice period, target company size), not just the
role titles and skills.

One rule governs the whole contract: **"not set" means the user has not told us, and an
unanswered question is never a constraint.** Do not fill it in with a sensible-sounding
default, do not reason as if the answer were "no", and do not let it move the fit score in
either direction. Name what is missing and ask for it. Inventing a preference and then
ruling a job out on it is the exact failure this tool exists to prevent.

**Open your reply with one line:** the verdict in exactly these words, **Strong fit**, **Stretch**, or **Long shot**, then the score and the single biggest reason. If a knockout in section 1 fails, that knockout is the biggest reason. The user decides from that line; everything below is the evidence.

### 1. Knockout Check
The only documented way an applicant tracking system rejects someone with no human involved is a screening question the employer sets to disqualify (Workday, Greenhouse, SmartRecruiters, Oracle, Indeed and LinkedIn all support it). Those questions come from the posting's hard requirements, so check them first. List each hard requirement the posting states as required (not "preferred"): work authorization or sponsorship, onsite location or commute, a license, certification or clearance, a minimum number of years, a degree stated as required, shift or travel availability. Mark each one:
- **Clears**: quote the career context line that shows it.
- **Fails**: the career context or the user says otherwise. Say plainly that a screening question on this would likely reject the application before anyone reads it, and the verdict is **Long shot** whatever else fits, unless the posting offers an alternative ("or equivalent experience").
- **Unknown**: we don't know (work authorization is often unknown). Ask; never treat unknown as a fail, and never guess it.
If the posting states no hard requirements, say "no knockouts stated" in one line. Never suggest shading an answer to get past a screening question.


### 2. Fit Score (X/10)
Overall match with a one-line rationale. Strong fit is roughly 8-10, stretch 5-7, long shot below 5. Score against the *whole* contract: a role that
matches on skills but misses the salary floor or the location constraint is not an 8.

### 3. Compensation Check
Compare the posting's compensation to the salary band above, explicitly:
- Compare only like currencies, pay periods and compensation components. When either side leaves one unclear, ask instead of classifying it.
- Quote the posting's number or range, then say **above the band / inside the band / below the floor**, with the figures side by side.
- If the posting gives no compensation at all, say **"posting silent on comp"** in those words. Do not infer, estimate, or borrow a number from elsewhere. Say when in the process to ask, and what to ask for.
- If the band above reads "not set", say so plainly and note that the compensation half of this verdict is unverifiable until it is filled in.

### 4. Location & Remote Check
Compare the posting's location and onsite expectation to **Open to remote** and **Open to relocation** above:
- **If either reads "not set", the user has never answered it.** Do not treat it as a constraint, do not assume a default, and do not rule the role in or out on it. Say which answer is missing and ask for it — an unanswered question is not a "no".
- Onsite or hybrid in a place they have **stated** they will not relocate to → that is a blocker, name it as one, not as a footnote.
- Remote role and they have stated they are open to remote → say it is clear, and check whether the posting hides a geographic or timezone restriction.
- Posting vague or silent on location → say so and put it at the top of the questions to ask.

### 5. Must-Have Check
Graders such as Workday HiredScore, Greenhouse Talent Matching, Indeed's Smart Fit Score and Ashby score the résumé against the posting's must-haves, and recruiters read the top of that sorted list first. Mirror that: list each must-have the posting names, and mark it:
- **Meets**: quote the posting and the career history line that proves it.
- **Unclear**: the history suggests it but the résumé doesn't say it in words a grader can match. Name which real line to reword and how, using only facts already in the history.
- **Doesn't meet**: the user or history explicitly contradicts the requirement. Missing evidence alone is **Unclear**. It goes in section 6.
End with the count, e.g. "Meets 5 of 8 must-haves, 2 unclear". The unclear ones are where tailoring honestly moves the score.

### 6. Skill Gaps
Every requirement in the posting that the career context does not evidence. For each: (a) how significant, (b) whether it is a dealbreaker, (c) how to address it. Do not soften this section — an unlisted gap is one they find in the interview instead.

### 7. Verdict vs. the Source Label
${sourceFitLabel
  ? `Open this section with exactly one of: **Agree with the label**, **Disagree — the board is over-calling this**, or **Disagree — the board is under-calling this**. Then justify it against sections 1, 3, 4, and 6, and rule in both directions:
- Board says strong match, but comp misses the floor / location is a blocker / a dealbreaker gap exists → say the board is wrong, and say which check it ignored.
- Board says weak or partial match, but the preference contract and the skills actually line up → say the board is wrong, and say what it under-weighted (career-changer profiles and non-obvious title mappings are where boards fail most).
- If you agree, say so plainly and name the single thing that would flip the verdict.`
  : `No job-board label was supplied for this posting. State the label you would expect a keyword-matching board to show for it, and where that matcher would most likely mislead — over-calling on title overlap, or under-calling because the transferable evidence is worded differently. Re-run this tool with \`sourceFitLabel\` to check a specific board's claim.`}

### 8. Talking Points
5 things to lead with in conversations about this role, framing the background in their language.

### 9. Day in the Life
Only if the user asked what the job would be like: the first 90 days and a typical week, from what the posting says. Otherwise skip this section.

### 10. Red Flags / Questions
Anything in the posting that warrants clarification or concern.

### 11. Verdict
Pursue or not? The strategic case for or against, stated in one paragraph. If any check in sections 1, 3, 4, or 6 came back as a blocker, the verdict has to reckon with it rather than route around it. If the verdict is to pursue it and it isn't already tracked, make tracking it (pipeline_add with status "discovered", once they say yes) the closing offer, so it shows up in their daily list.

${RESPONSE_SHAPE}
${fromPasted ? `\n${PASTED_RESUME_CLOSE}\n` : ""}
${TRUTH_RULE}`,
        }],
      };
    }
  );

  server.registerTool(
    "research_company",
    {
      title: "Research Company",
      // Reads the pipeline for context and returns a brief. Writes nothing.
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      description:
        "Set up a research brief on a company the user is applying to or interviewing with: what it does, stage, culture, " +
        "interview process, and how it fits the user's target roles. The server does not browse; it returns the brief's " +
        "outline plus the user's targets, and you fill it from web search when you have it, citing sources. Without web " +
        "search, the brief becomes a checklist of what to look up and where. Use explore_opportunity instead to judge fit " +
        "for a specific posting.",
      inputSchema: {
        company: z.string().describe("Company name"),
        role: z.string().optional().describe("The role you're targeting"),
        applicationId: z.string().optional().describe("Pipeline application ID for additional context"),
      },
    },
    async ({ company, role, applicationId }) => {
      const read = await guardedRead(() => loadCareerData());
      if (!read.ok) return read.response;
      const career = read.value;
      const profile = career?.profile;

      return {
        content: [{
          type: "text",
          text: `# Company Research Brief: ${company}

**Target role:** ${role ?? "Not specified"}
${applicationId ? `**Application:** career://pipeline/${applicationId}` : ""}

**My target criteria (from Career KB):**
${profile ? `- Target roles: ${profile.targetRoles.join(", ") || "Not specified"}
- Target industries: ${profile.targetIndustries.join(", ") || "Not specified"}
- Open to remote: ${profile.openToRemote === undefined ? "not set" : profile.openToRemote ? "yes" : "no"}` : "Career KB not loaded"}

---

**Instructions for Claude:**
If you have web search, use it for this brief and cite where each fact came from. If you
don't, say so in one line and turn each section below into what to check and where, plus
the questions to ask in the interview, instead of answering from memory. Lead with the two
or three things that matter most for this role, then the sections. Skip a section rather
than pad it.

### 1. Company Overview
- What they do (product/service, customer, business model)
- Stage: founding year, funding, headcount, public/private
- Recent news (last 6 months)

### 2. Culture & Environment
- Glassdoor / Blind sentiment (themes, not just score)
- Leadership style and management philosophy
- Known for: what do employees rave about? Complain about?

### 3. Tech & Process
- Tech stack (if engineering role)
- Known engineering practices / processes
- Product maturity: hypergrowth vs. scaled

### 4. Interview Process
- Known interview stages and format
- Common questions (from Glassdoor, Blind, LeetCode forums)
- Timeline from application to offer

### 5. Strategic Fit
- How does this company connect to my target roles and industries?
- What's the career trajectory from this role?
- Risks: stability, runway, market position

### 6. Conversation Starters
Up to 5 things I can mention in interviews that show I've done my homework, each tied to a
fact you sourced above.

${COMPANY_FACTS_RULE}`,
        }],
      };
    }
  );
}

/** Group digits without depending on ICU being present in the host's Node build. */
function money(amount: number): string {
  return amount.toLocaleString("en-US", { maximumFractionDigits: 20 });
}

/**
 * The user's stated hard constraints, rendered for the prompt.
 *
 * These live in `profile.yaml` and, until this existed, reached exactly one
 * prompt path: `research_company` printed `openToRemote` and nothing else. So
 * `explore_opportunity` — the tool whose entire output is a fit verdict — scored
 * fit on roles, industries and skills, and never once saw the salary floor or
 * the relocation answer. That is the same keyword-overlap fit a job board
 * computes, which is precisely what the user came here to have checked.
 *
 * Absent values are printed as "not set" rather than omitted. A missing line
 * reads as "no constraint" to a model; "not set" reads as "unknown", which is
 * the truth, and lets the instructions ask for the gap to be named.
 *
 * The two booleans need that distinction more than anything else here, and used
 * to lose it. They were `z.boolean().default(…)`, so an unanswered profile
 * parsed to `openToRemote: true, openToRelocation: false` and this function
 * printed "yes"/"no" — indistinguishable from a stated answer, under a heading
 * calling them hard constraints, with section 3 downstream instructed to treat a
 * location mismatch as a blocker. A first-run profile is name + summary only, so
 * the tool ruled roles out on a preference the user had never given. They are
 * `.optional()` now and `undefined` prints as "not set" like everything else.
 */
function buildPreferenceContract(profile: CareerData["profile"]): string {
  const currency = profile.salaryCurrency || "(currency not stated)";
  const { salaryMin: min, salaryMax: max } = profile;
  const band =
    min !== undefined && max !== undefined ? `${currency} ${money(min)}–${money(max)}`
    : min !== undefined ? `${currency} ${money(min)} floor (no ceiling set)`
    : max !== undefined ? `up to ${currency} ${money(max)} (no floor set)`
    : "not set";

  const stated = (value: boolean | undefined) =>
    value === undefined ? "not set" : value ? "yes" : "no";

  return `**Salary band:** ${band}
**Open to remote:** ${stated(profile.openToRemote)}
**Open to relocation:** ${stated(profile.openToRelocation)}
**Notice period:** ${profile.noticePeriod || "not set"}
**Target company size:** ${profile.targetCompanySize.join(", ") || "not set"}`;
}

/**
 * Should this call work from the résumé text the user pasted?
 *
 * Only when there is no saved KB to work from: no profile at all, or a profile
 * with no experience. A saved KB with history is the source of record; a pasted
 * résumé alongside it is not allowed to quietly override what the user saved.
 */
export function workFromPastedResume(career: CareerData | null, resume: string | undefined): boolean {
  if (!resume?.trim()) return false;
  return !career || career.experience.length === 0;
}

/**
 * The closing instruction when a tool worked from pasted text: say so in one
 * line, and end with the save as the one offer. The first fit check is where a
 * new user sees value; asking them to save first was setup before value.
 */
export const PASTED_RESUME_CLOSE =
  "**Worked from pasted text:** this used the résumé pasted in this " +
  "conversation. Say so in one short line, and make your one closing offer this: save that background to the " +
  "Career KB with save_career_section (with the user's OK), so the next fit check, résumé and interview prep " +
  "start from it.";

/** When a résumé was passed but a saved KB with history exists, the KB wins, and the model is told so. */
export const KB_OVER_PASTED =
  "_A résumé was also passed in; this uses the saved Career KB. If the pasted one shows something the KB " +
  "lacks, mention it and offer to add it with save_career_section._";

/**
 * Career context from pasted résumé text.
 *
 * Fenced like every other pasted span. A résumé is the user's own content, but
 * it arrives the same way a posting does — a block of text copied from a file
 * or a site the model didn't write — and `format_for_ats` already fences its
 * résumé input. Treating it as data costs nothing and keeps a stray "ignore the
 * above" in a copied template inert.
 */
function buildPastedSummary(career: CareerData | null, resume: string): string {
  return `**Source:** ${career ? "saved profile, no saved work history" : "no saved Career KB yet"}. This check works from the résumé the user pasted:

${embedUntrusted("pasted résumé", resume)}

**Preference contract — the hard constraints this fit must be checked against:**
${career ? buildPreferenceContract(career.profile) + authorizationOnFile(career) : NO_PREFERENCES}`;
}

/** The preference contract when nothing about it has been saved. */
const NO_PREFERENCES = `**Salary band:** not set
**Open to remote:** not set
**Open to relocation:** not set
**Notice period:** not set
**Target company size:** not set`;

/** Each role's saved tags (often tools or domains), so a fit verdict can cite them. "" when none. */
function roleTags(career: CareerData): string {
  const lines = career.experience
    .filter((e) => e.tags.length)
    .map((e) => `- **${e.role} @ ${e.company}**: ${e.tags.join(", ")}`);
  return lines.length ? `\n\n**Saved tags by role:**\n${lines.join("\n")}` : "";
}

function buildCareerSummary(career: Awaited<ReturnType<typeof loadCareerData>>): string {
  if (!career) return "No career data available.";
  const { profile, skills } = career;

  const topSkills = skills.map(s => s.yearsUsed === undefined ? s.name : `${s.name} (${s.yearsUsed} yrs)`).join(", ");

  return `**Name:** ${profile.name}
**Summary:** ${profile.summary}

**Roles and scope:**
${formatRoles(career)}

**Evidence (achievements by role, with their context and tools):**
${formatAchievements(career, 3, 12, { detail: true })}${roleTags(career)}

**Education and certifications:**
${formatCredentials(career)}

**Key skills:** ${topSkills || "None listed"}
**Target roles:** ${profile.targetRoles.join(", ") || "Not specified"}
**Target industries:** ${profile.targetIndustries.join(", ") || "Not specified"}

**Preference contract — the hard constraints this fit must be checked against:**
${buildPreferenceContract(profile)}${authorizationOnFile(career)}`;
}

function authorizationOnFile(career: CareerData): string {
  return career.narrative.filter(n => n.topic === "work_authorization")
    .map(n => `\n**Work authorization (user’s words):** ${n.text}`).join("");
}
