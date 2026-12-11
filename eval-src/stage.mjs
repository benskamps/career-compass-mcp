#!/usr/bin/env node
// Copies the plugin itself (skills, manifest, .mcp.json) into eval-plugin/, next to
// the committed eval suites, so `claude plugin eval eval-plugin ...` runs the suites
// against the plugin in this commit.
//
// The suites used to live inside plugin/, but plugin/ is what the Career Compass
// marketplace installs, so every installer got about 1,450 eval files they never use.
// `claude plugin eval` only reads an eval dir from below the plugin it loads, so the
// suites now sit in eval-plugin/ and this copies the plugin in before each run.
// The copied files are gitignored; run this again after any change under plugin/.
//
// Usage: npm run eval:stage
//   claude plugin eval eval-plugin --eval-dir evals-chat --tag quality ...

import { cpSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(repo, "plugin");
const out = join(repo, "eval-plugin");

for (const entry of ["skills", ".claude-plugin", ".mcp.json", "LICENSE"]) {
  rmSync(join(out, entry), { recursive: true, force: true });
  cpSync(join(src, entry), join(out, entry), { recursive: true });
}
console.log(`${out}: plugin staged next to the eval suites`);
