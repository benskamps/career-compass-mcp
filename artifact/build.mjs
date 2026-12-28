// Builds the Career Compass artifact: one HTML page that runs the real tool
// handlers in the browser and the real skills as Claude's instructions.
//   node artifact/build.mjs   ->  artifact/dist/index.html (Marked up), and the same app in dist/charted/ and dist/briefing/
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const shim = (f) => join(here, "src/shims", f);

const redirect = {
  plugins: [{
    name: "cc-browser-shims",
    setup(b) {
      const map = [
        [/storage\/file-store\.js$/, shim("file-store.ts")],
        [/storage\/visit-state\.js$/, shim("visit-state.ts")],
        [/storage\/write-claim\.js$/, shim("write-claim.ts")],
        [/(^|\/)sample-data\.js$/, shim("sample-data.ts")],
        [/(^|\/)version\.js$/, shim("version.ts")],
      ];
      b.onResolve({ filter: /.*/ }, (args) => {
        if (args.importer.includes("/artifact/src/shims/")) return undefined;
        if (/^(node:)?(fs|fs\/promises|path|os|url|crypto|child_process)$/.test(args.path)) return { path: shim("node.ts") };
        if (!args.path.startsWith(".")) return undefined;
        for (const [re, to] of map) if (re.test(args.path)) return { path: to };
        return undefined;
      });
    },
  }],
};

const out = await build({
  entryPoints: [join(here, "src/server-entry.ts")],
  bundle: true, format: "iife", globalName: "CareerCompassServer", platform: "browser",
  target: "es2020", minify: true, write: false, legalComments: "none",
  define: { __CC_VERSION__: JSON.stringify(pkg.version) },
  inject: [shim("process.ts")],
  ...redirect,
  logLevel: "warning",
});
const serverJs = out.outputFiles[0].text;

// Skills: the same text the directory build ships (full-only spans removed).
function stripFullOnly(s) {
  return s.replace(/<!-- full-only -->[\s\S]*?<!-- \/full-only -->/g, "");
}
function body(md) { return stripFullOnly(md).replace(/^---[\s\S]*?\n---\n/, "").replace(/\$ARGUMENTS\s*$/, "").trim(); }
const skillsDir = join(root, "plugin/skills");
const skills = {};
for (const name of readdirSync(skillsDir)) {
  skills[name] = body(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"));
}
const evidence = stripFullOnly(readFileSync(join(skillsDir, "career-compass/evidence.md"), "utf8"));
const sample = stripFullOnly(readFileSync(join(skillsDir, "career-compass/sample-profile.md"), "utf8"));

const data = { version: pkg.version, skills, evidence, sample };
const json = JSON.stringify(data).replace(/</g, "\\u003c");
const template = readFileSync(join(here, "template.html"), "utf8");
/**
 * One app, three looks. Each is a folder in looks/: its embedded fonts, a stylesheet that loads last, the first visit,
 * thumbnails, and its mark if it has one. The picture on Today is chart.js for Charted, and signs/ for the other two.
 */
function dressed(look) {
  const read = (f) => readFileSync(join(here, "looks", f), "utf8").trim(), signs = look !== "charted";
  let t = template;
  const put = (at, by) => { if (t.split(at).length !== 2) throw new Error(`${at} must be in template.html once`); t = t.replace(at, () => by); };
  put("<!--__CC_LOOK__-->", `<script>window.CC_LOOK="${look}"</script>\n<style>${read(look + "/fonts.css")}</style>\n<style>${signs ? read("signs/signs.css") + "\n" : ""}${read(look + "/look.css")}</style>`);
  put("<!--__CC_WELCOME__-->", read(look + "/welcome.html"));
  put("<!--__CC_PICTURE__-->", `<script>${read(signs ? "signs/signs.js" : "charted/chart.js")}</script>`);
  if (existsSync(join(here, "looks", look, "brand.svg.html"))) t = t.replace(/<svg width="32" height="32" viewBox="0 0 32 32"[\s\S]*?<\/svg>/, () => read(look + "/brand.svg.html"));
  return t;
}
function page(html, dir, thumbs) {
html = html.replace("/*__CC_DATA__*/", () => `window.CC_DATA=${json};`)
           .replace("/*__CC_SERVER__*/", () => serverJs.replace(/<\/script/gi, "<\\/script"))
           // privacy.js runs first, in <head>, right after the CSP that makes it the page's one HTML door.
           // CC_TT=off builds without Trusted Types enforcement (the sanitizer still runs on every reply).
           .replace("__CC_CSP__", () => (process.env.CC_TT === "off" ? "" : "require-trusted-types-for 'script'; trusted-types default cc-raw; ") + "object-src 'none'; base-uri 'none'; form-action 'none'")
           .replace("/*__CC_PRIVACY__*/", () => readFileSync(join(here, "src/privacy.js"), "utf8").replace(/<\/script/gi, "<\\/script"))
           .replace("/*__CC_APP__*/", () => ["src/markdown.js", "src/loops.js", "src/resume.js", "src/insight.js", "src/tools.js", "src/job.js", "src/app.js"].map((f) => readFileSync(join(here, f), "utf8")).join("\n").replace(/<\/script/gi, "<\\/script"))
           .replaceAll("__CC_VERSION__", pkg.version);
mkdirSync(join(here, dir), { recursive: true });
// claude.ai reads the thumbnail and search tags only in the first 8 KB of the page.
for (const tag of ['<link rel="artifact-thumbnail"', '<meta name="claude:search"']) {
  const at = html.indexOf(tag);
  if (at < 0 || at > 8192 - 300) throw new Error(`${tag} must sit in the first 8 KB of index.html (found at ${at}); keep it above any inlined script.`);
}
writeFileSync(join(here, dir, "index.html"), html);
// Gallery thumbnails (pages that use db get no automatic screenshot). Each look brings its own.
for (const f of ["thumb.png", "thumb-dark.png"]) copyFileSync(join(here, thumbs, f), join(here, dir, f));
console.log(`artifact/${dir}/index.html  ${(html.length / 1024).toFixed(0)} KB  (server ${(serverJs.length / 1024).toFixed(0)} KB, v${pkg.version})`);
}
for (const [look, dir] of [["marked", "dist"], ["charted", "dist/charted"], ["briefing", "dist/briefing"]]) page(dressed(look), dir, "looks/" + look);
