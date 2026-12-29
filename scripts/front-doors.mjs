#!/usr/bin/env node
/**
 * Does every public front door name the release in package.json?
 *
 * The files inside this repo are held to package.json by docs-truth.test.ts.
 * The doors outside it are not: on 2026-12-29 the package was 2.17.2 while the
 * site page and the latest GitHub release both still said 2.15.1, and nothing
 * noticed for two months.
 *
 * This reads each door over the network and prints one line per door. It is
 * read-only and it is not part of `npm test`: a release makes the outside doors
 * stale for a while, and that must not turn CI red for unrelated work.
 *
 * Usage:
 *   node scripts/front-doors.mjs          # table, exit 1 if any door disagrees
 *   node scripts/front-doors.mjs --json   # the same, as JSON
 *
 * Read it after a release, and whenever a page elsewhere is edited.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const want = JSON.parse(readFileSync(path.join(root, "package.json"), "utf-8")).version;
const UA = { "user-agent": "career-compass-front-doors" };
const SEMVER = /(?<![\d.])v?(\d+\.\d+\.\d+)(?![\d.])/g;

async function text(url) {
  const res = await fetch(url, { headers: UA, redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** Every version-shaped token in a page's visible text, most common first. */
export function versionsIn(html) {
  const visible = html
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const counts = new Map();
  for (const m of visible.matchAll(SEMVER)) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

/** A door agrees when it names the wanted release and nothing else. */
export function verdict(found, wanted) {
  if (found.length === 0) return "names no version";
  if (found.every((v) => v === wanted)) return "ok";
  return found.includes(wanted) ? `also says ${found.filter((v) => v !== wanted).join(", ")}` : "stale";
}

const doors = [
  {
    name: "npm",
    read: async () => [JSON.parse(await text("https://registry.npmjs.org/career-compass-mcp/latest")).version],
  },
  {
    name: "MCP Registry",
    read: async () => {
      const body = JSON.parse(await text("https://registry.modelcontextprotocol.io/v0/servers?search=career-compass-mcp"));
      const mine = (body.servers ?? []).filter((s) => s.server?.name === "io.github.benskamps/career-compass-mcp");
      const latest = mine.find((s) => s._meta?.["io.modelcontextprotocol.registry/official"]?.isLatest) ?? mine.at(-1);
      return latest ? [latest.server.version] : [];
    },
  },
  {
    name: "GitHub latest release",
    read: async () => {
      const tag = JSON.parse(await text("https://api.github.com/repos/benskamps/career-compass-mcp/releases/latest")).tag_name;
      return [String(tag).replace(/^v/, "")];
    },
  },
  {
    name: "Project site (how it works)",
    read: async () => versionsIn(await text("https://benskamps.github.io/career-compass-mcp/how-it-works/")),
  },
  {
    name: "brokenbranch.dev page",
    // The demo on that page was recorded on an earlier release and says so in
    // words, so any version number left on the page is a claim about today.
    read: async () => versionsIn(await text("https://www.brokenbranch.dev/career-compass/")),
  },
  {
    name: "brokenbranch.dev llms.txt",
    read: async () => {
      const body = await text("https://www.brokenbranch.dev/llms.txt");
      const block = body.slice(body.indexOf("### Career Compass"));
      const m = block.slice(0, block.indexOf("###", 4)).match(/^Version:\s*(\S+)/m);
      return m ? [m[1]] : [];
    },
  },
];

async function main() {
  const rows = [];
  for (const door of doors) {
    try {
      const found = await door.read();
      rows.push({ door: door.name, says: found.join(", ") || "(none)", verdict: verdict(found, want) });
    } catch (err) {
      rows.push({ door: door.name, says: "(could not read)", verdict: `unread: ${err.message}` });
    }
  }
  const bad = rows.filter((r) => r.verdict !== "ok");
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ want, rows }, null, 2));
  } else {
    console.log(`package.json says ${want}\n`);
    const w = Math.max(...rows.map((r) => r.door.length));
    for (const r of rows) console.log(`${r.verdict === "ok" ? "ok  " : "MISS"}  ${r.door.padEnd(w)}  ${r.says}${r.verdict === "ok" ? "" : `  (${r.verdict})`}`);
    console.log(bad.length ? `\n${bad.length} of ${rows.length} doors disagree or could not be read.` : `\nAll ${rows.length} doors agree.`);
  }
  process.exit(bad.length ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
