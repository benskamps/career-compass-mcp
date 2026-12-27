#!/usr/bin/env node
// Rebuilds the Claude directory plugin (benskamps/career-compass-plugin) as a skills-only
// bundle from one career-compass-mcp release. Run it from a career-compass-plugin checkout,
// with CC_SOURCE_DIR pointing at this repo at that release's commit:
//
//   cd career-compass-plugin && CC_SOURCE_DIR=../career-compass-mcp \
//     node ../career-compass-mcp/scripts/build-plugin-skills.mjs 2.16.0
//
// Why skills only: since November 2026 the directory accepts MCP servers that run on the
// user's computer only from Verified organizations, so a bundle with server/ and .mcp.json
// is refused. The full plugin, with the local server, stays installable from this repo's
// own marketplace (.claude-plugin/marketplace.json, source ./plugin).
// scripts/build-plugin-bundle.mjs still builds the old bundle with server/ for when that
// changes.
//
// What it does:
//   1. Copies the skills, LICENSE, icon and privacy policy from the source checkout. In the
//      skill files it drops each `allowed-tools` list (the directory accepts entries beyond
//      Read/Grep/Glob/LS only from Verified organizations, and refused 2.16.0 for the MCP
//      tool names) and every <!-- full-only --> ... <!-- /full-only --> span: instructions
//      to read the full version's saved files on the user's computer.
//   2. Writes plugin.json from plugin/.claude-plugin/plugin.json, with the fields in
//      plugin/directory.json (the listing description) laid over it.
//   3. Deletes server/ and .mcp.json, and sets the version in this repo's README.
//   4. Checks the directory's file limits: 512 files, 256 KiB per non-image file.
//   5. Checks what the directory's policy scan refuses from an organization that isn't
//      Verified (dry-run findings, 2026-12-11): only Markdown, text, JSON, YAML and images
//      in the bundle; no shell or interpreter command in its text (a workflow that ran
//      `node -p "require('./.claude-plugin/plugin.json')"` made plugin.json "read as a
//      program"); and no word the scan reads as a secret ("pass `dateApplied`" read as
//      "reads the installer's pass", which it paired with any link that sends data out).
//   6. Writes BUNDLE.md.

import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("Usage: build-plugin-skills.mjs <exact version, e.g. 2.16.0>");
  process.exit(2);
}
const src = process.env.CC_SOURCE_DIR;
if (!src) {
  console.error("Set CC_SOURCE_DIR to a career-compass-mcp checkout at the release's commit.");
  process.exit(2);
}
const ROOT = process.cwd();
const SOURCE_REPO = "https://github.com/benskamps/career-compass-mcp";
const MAX_FILES = 512;
const MAX_BYTES = 256 * 1024;

const at = JSON.parse(readFileSync(join(src, "package.json"), "utf-8")).version;
if (at !== version) throw new Error(`CC_SOURCE_DIR is at ${at}, expected ${version}`);

// 1. Skills and the files that travel with them.
rmSync(join(ROOT, "skills"), { recursive: true, force: true });
cpSync(join(src, "plugin", "skills"), join(ROOT, "skills"), { recursive: true });
const ALLOWED = new Set(["Read", "Grep", "Glob", "LS"]);
const skillFiles = [];
const walkSkills = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walkSkills(p);
    else if (e.name.endsWith(".md")) skillFiles.push(p);
  }
};
walkSkills(join(ROOT, "skills"));
for (const f of skillFiles) {
  let text = readFileSync(f, "utf-8");
  text = text.replace(/<!-- full-only -->[\s\S]*?<!-- \/full-only -->\n?/g, "");
  if (text.startsWith("---\n")) {
    const end = text.indexOf("\n---\n", 4);
    const lines = text.slice(4, end).split("\n");
    const kept = [];
    for (let i = 0; i < lines.length; i++) {
      if (/^allowed-tools:/.test(lines[i])) {
        // Drop the comment lines that explain the list, then the list itself.
        while (kept.length && kept[kept.length - 1].startsWith("#")) kept.pop();
        while (i + 1 < lines.length && /^\s+- /.test(lines[i + 1])) i++;
        continue;
      }
      kept.push(lines[i]);
    }
    text = "---\n" + kept.join("\n") + text.slice(end);
  }
  if (/<!-- \/?full-only -->/.test(text)) throw new Error(`unbalanced full-only marker in ${relative(ROOT, f)}`);
  // The directory copy names no home-folder path (~/.career-compass, ~/code, ...) and no
  // command to run: the scan flagged plugin.json for "uses a credential from the user's
  // machine" while these were in it. It has no server to act on them anyway.
  const local = text.match(/~\/[\w.-]*|\bnpx\b/);
  if (local) throw new Error(`"${local[0]}" left in the directory copy of ${relative(ROOT, f)}; mark it full-only`);
  const tools = text.match(/^allowed-tools:.*(?:\n\s+- .*)*/m);
  if (tools && tools[0].split(/[\s,:\-\[\]]+/).slice(1).some((t) => t && !ALLOWED.has(t))) {
    throw new Error(`allowed-tools beyond Read/Grep/Glob/LS in ${relative(ROOT, f)}`);
  }
  writeFileSync(f, text);
}
cpSync(join(src, "plugin", "LICENSE"), join(ROOT, "LICENSE.txt"));
rmSync(join(ROOT, "LICENSE"), { force: true });
cpSync(join(src, "plugin", ".claude-plugin", "icon.png"), join(ROOT, ".claude-plugin", "icon.png"));
// The directory copy gets its own short policy: the full one names an environment variable,
// npx and dashboard commands that a skills-only plugin doesn't have.
cpSync(join(src, "directory", "PRIVACY.md"), join(ROOT, "PRIVACY.md"));

// 2. The manifest, with the directory's own listing fields.
const manifest = JSON.parse(readFileSync(join(src, "plugin", ".claude-plugin", "plugin.json"), "utf-8"));
const overridesPath = join(src, "plugin", "directory.json");
const overrides = existsSync(overridesPath) ? JSON.parse(readFileSync(overridesPath, "utf-8")) : {};
Object.assign(manifest, overrides);
manifest.version = version;
manifest.repository = "https://github.com/benskamps/career-compass-plugin";
delete manifest.userConfig;
writeFileSync(join(ROOT, ".claude-plugin", "plugin.json"), JSON.stringify(manifest, null, 2) + "\n");

// 3. No local server in the directory bundle.
rmSync(join(ROOT, "server"), { recursive: true, force: true });
rmSync(join(ROOT, ".mcp.json"), { force: true });
// The repository root is the submitted folder, so nothing that isn't the plugin stays in it.
rmSync(join(ROOT, ".github"), { recursive: true, force: true });
rmSync(join(ROOT, ".gitignore"), { force: true });
// BUNDLE.md is rewritten below; the old one must not trip the guard.
rmSync(join(ROOT, "BUNDLE.md"), { force: true });
const readme = join(ROOT, "README.md");
for (const f of [readme, join(ROOT, "PRIVACY.md")]) {
  const home = readFileSync(f, "utf-8").match(/~\/[\w.-]*/);
  if (home) throw new Error(`${relative(ROOT, f)} names "${home[0]}"; say "a folder on your computer" instead`);
}
writeFileSync(readme, readFileSync(readme, "utf-8").replace(/career-compass-mcp(@|\]\([^)]*\) v| v)\d+\.\d+\.\d+/g, (m) => m.replace(/\d+\.\d+\.\d+$/, version)));

// 4. The directory's limits.
const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === ".git" || (d === ROOT && e.name === "node_modules")) continue;
    const p = join(d, e.name);
    e.isDirectory() ? walk(p) : files.push(p);
  }
};
walk(ROOT);
const tooBig = files.filter((f) => !/\.(png|jpe?g|gif|webp|woff2?|ttf|otf)$/i.test(f) && statSync(f).size > MAX_BYTES);
if (files.length > MAX_FILES || tooBig.length) {
  console.error(`Over the directory limits: ${files.length} files (max ${MAX_FILES}).`);
  tooBig.forEach((f) => console.error(`  over 256 KiB: ${relative(ROOT, f)}`));
  process.exit(1);
}
// 5. What the policy scan refuses from an organization that isn't Verified.
const ACCEPTED = /\.(md|txt|json|ya?ml|png|jpe?g|gif|webp|ico)$/i;
const SECRET_WORD = /\b(pass(e[sd]|ing)?|passwords?|passphrases?|tokens?|secrets?|api[ -]?keys?|credentials?)\b/i;
const COMMAND = /(^|[\s`("'])(bash|sh|zsh|node|npx|npm|python3?|pip3?|curl|wget|pwsh|powershell|deno|bun|uvx|sudo)\s+[^\s]/m;
const ENV_VAR = /\$(?!ARGUMENTS\b)[A-Z_][A-Z0-9_]*|\$\{/;
// "Plugin text adds a server the plugin does not declare": an install step for another
// plugin or server. Name the full plugin; leave out its marketplace and install commands.
const ADDS_SERVER = /\/plugin\s+(marketplace\s+add|install)\b|\bclaude\s+mcp\s+add\b|"mcpServers"|career-compass-mcp@\d/i;
const problems = [];
for (const f of files) {
  const rel = relative(ROOT, f);
  if (!ACCEPTED.test(f)) { problems.push(`${rel}: not an accepted file type`); continue; }
  if (!/\.(md|txt|json|ya?ml)$/i.test(f)) continue;
  const text = readFileSync(f, "utf-8");
  for (const [re, why] of [[SECRET_WORD, "reads as a secret"], [COMMAND, "names a shell or interpreter command"], [ENV_VAR, "names an environment variable"], [ADDS_SERVER, "tells the user to add a server this plugin does not declare"]]) {
    const m = text.match(re);
    if (m) problems.push(`${rel}: "${m[0].trim()}" ${why}`);
  }
}
if (problems.length) {
  console.error("The directory's policy scan would refuse this bundle:");
  problems.forEach((p) => console.error(`  ${p}`));
  process.exit(1);
}
const total = files.length + (files.includes(join(ROOT, "BUNDLE.md")) ? 0 : 1);

// 6. Provenance.
// Link the exact source commit: release tags aren't pushed for every version.
let sourceRef = `v${version}`;
try {
  sourceRef = execFileSync("git", ["-C", src, "rev-parse", "HEAD"], { encoding: "utf-8" }).trim();
} catch {}
writeFileSync(
  join(ROOT, "BUNDLE.md"),
  `# Where this plugin comes from

Built from [v${version} in career-compass-mcp](${SOURCE_REPO}/tree/${sourceRef}).

- The plugin is skills only: \`skills/\`, the icon, the manifest, LICENSE.txt and a privacy
  policy for this version. There is no MCP server, no \`.mcp.json\`, and no program that runs on your
  computer.
- Each skill file is \`plugin/skills/\` at that commit with two things removed: the
  \`allowed-tools\` lists (they name the full version's MCP tools), and the passages marked
  full-only, which tell Claude to read the full version's saved files on your computer.
- \`plugin.json\` is \`plugin/.claude-plugin/plugin.json\` at that commit, with the listing
  fields in \`plugin/directory.json\` laid over it and the repository set to this one.
- ${total} files in the plugin in total.

The full Career Compass plugin, which adds a local server that remembers your career
history and tracks your applications, is a separate plugin for Claude Code. The
career-compass-mcp README says how to install it.

The build script is
[scripts/build-plugin-skills.mjs](${SOURCE_REPO}/blob/main/scripts/build-plugin-skills.mjs)
in career-compass-mcp, so each release can be regenerated and compared.
`,
);
console.log(`Bundled career-compass ${version} (skills only): ${total} files.`);
