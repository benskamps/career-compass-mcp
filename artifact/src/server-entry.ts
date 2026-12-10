/**
 * The Career Compass MCP server, running inside the artifact page.
 *
 * Same tool registrations as src/server.ts (minus the ones that need a computer:
 * check_setup, harvest_evidence, live file watching), wired to an in-page MCP
 * client over the SDK's in-memory transport. The page hands these tools to Claude,
 * so every tool result Claude sees is the one the published server returns.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { registerCareerResources } from "../../src/resources/career-kb.js";
import { registerOpportunityTools } from "../../src/tools/opportunity.js";
import { registerResumeTools } from "../../src/tools/resume.js";
import { registerPipelineTools } from "../../src/tools/pipeline.js";
import { registerInterviewTools } from "../../src/tools/interview.js";
import { registerCareerKBTools, coerceSectionData } from "../../src/tools/career-kb.js";
import { diffSection, losesData, describeDiff, entryLabel } from "../../src/tools/section-diff.js";
import type { CareerSection } from "../../src/storage/file-store.js";
import { installWelcomeBack } from "../../src/tools/welcome-back.js";
import { appText } from "./app-text.js";
import { SERVER_INSTRUCTIONS } from "../../src/server-instructions.js";
import { PKG_VERSION } from "../../src/version.js";
import { buildTodayDigest } from "../../src/tools/today-digest.js";
import { computeStats } from "../../src/pipeline-stats.js";
import { buildCalendar } from "../../src/tools/pipeline-calendar.js";
import { __getStore, __setStore, __onChange, __rawStore, __emit, loadPipeline, loadCareerData, listCareerBackups, mutatePipeline, saveCareerSection, validateStore } from "./shims/file-store.js";

export async function start() {
  const server = new McpServer({ name: "career-compass", version: PKG_VERSION }, { instructions: SERVER_INSTRUCTIONS });
  installWelcomeBack(server);
  registerCareerResources(server);
  registerOpportunityTools(server);
  registerResumeTools(server);
  registerPipelineTools(server);
  registerInterviewTools(server);
  registerCareerKBTools(server);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "career-compass-artifact", version: PKG_VERSION });
  await Promise.all([server.connect(a), client.connect(b)]);
  const tools = (await client.listTools()).tools.map((t) => ({ ...t, description: appText(t.description ?? ""), inputSchema: JSON.parse(appText(JSON.stringify(t.inputSchema))) }));
  return {
    version: PKG_VERSION,
    instructions: appText(SERVER_INSTRUCTIONS),
    tools,
    async call(name: string, args: Record<string, unknown>) {
      const r = await client.callTool({ name, arguments: args }) as { content?: Array<{ type: string; text?: string }>; isError?: boolean };
      return { ...r, content: (r.content ?? []).map((c) => (c.type === "text" && c.text ? { ...c, text: appText(c.text) } : c)) };
    },
    async readResource(uri: string) {
      const r = await client.readResource({ uri });
      return { ...r, contents: r.contents.map((c) => ("text" in c && typeof c.text === "string" ? { ...c, text: c.text.trim() === "null" ? "Nothing is saved here yet." : appText(c.text) } : c)) };
    },
    async listResources() {
      return client.listResources();
    },
    async digest() {
      const p = await loadPipeline();
      const c = await loadCareerData().catch(() => null);
      const d = buildTodayDigest(p, new Date(), c);
      return { ...d, content: d.content.map((x) => ("text" in x && typeof x.text === "string" ? { ...x, text: appText(x.text) } : x)) };
    },
    async stats() { return computeStats((await loadPipeline()).applications); },
    async calendar() { return buildCalendar(await loadPipeline(), new Date()); },
    backups: () => listCareerBackups(),
    /** The board's "Remove" button: the user's own action, so no tool and no prompt. */
    async remove(id: string) {
      await mutatePipeline((p) => { p.applications = p.applications.filter((a) => a.id !== id); });
    },
    async dropSection(section: string) {
      const cur = __rawStore().career[section];
      if (cur !== undefined) await saveCareerSection(section, cur); // keeps the current version as a backup
      delete __rawStore().career[section];
      __emit("career:" + section);
    },
    /** What a save_career_section call would change, for the Allow card (before the person decides). */
    previewSection(section: string, data: unknown) {
      const c = coerceSectionData(data);
      if (!c.ok) return null;
      const cur = __rawStore().career[section];
      if (section === "profile") {
        const before = (cur && typeof cur === "object" ? cur : {}) as Record<string, unknown>;
        const after = (c.value && typeof c.value === "object" ? c.value : {}) as Record<string, unknown>;
        const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
        const changed = keys.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
        const removed = changed.filter((k) => after[k] === undefined && before[k] !== undefined);
        return { summary: changed.length ? `Changes: ${changed.join(", ")}` : "No change to what's saved", added: [], removed, loses: removed.length > 0, before: keys.filter((k) => before[k] !== undefined).length, after: Object.keys(after).length };
      }
      const d = diffSection(section as CareerSection, cur, c.value);
      if (!d) return null;
      const list = (v: unknown) => (Array.isArray(v) ? v.map((e) => entryLabel(section as CareerSection, (e ?? {}) as Record<string, unknown>)) : []);
      return { summary: describeDiff(d), added: d.added, removed: d.removed, loses: losesData(d), before: d.before, after: d.after, beforeList: list(cur), afterList: list(c.value) };
    },
    validateStore,
    getStore: __getStore,
    setStore: __setStore,
    onChange: __onChange,
  };
}
