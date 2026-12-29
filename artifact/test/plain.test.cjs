// How the fit check trims what Claude wrote, in the app and the small page: node artifact/test/plain.test.cjs
const fs = require("fs"), path = require("path"); const root = path.join(__dirname, "../..");
for (const f of ["artifact/src/tools.js", "mini-apps/src/shared.js"]) {
  const src = fs.readFileSync(path.join(root, f), "utf8");
  const plain = new Function(src.match(/const str = .*\n/)[0] + src.match(/const plain = [\s\S]*?\n};\n/)[0] + "return plain")();
  for (const [t, max, want] of [
    ["Reword it. [confirm: any night shifts]", 200, "Reword it. (check: any night shifts)"],
    ["Cut off. [confirm: oven certif", 200, "Cut off. (check: oven certif)"],
    ["Meets it [confirm]", 50, "Meets it"],
    ["One two three four. Five six seven eight nine ten", 30, "One two three four."],
    ["abcdef ghijkl mnopqr stuvwx", 15, "abcdef ghijkl…"],
    ["Ends exactly.", 13, "Ends exactly."], [null, 10, ""],
  ]) { const got = plain(t, max), ok = got === want; console.log(`${ok ? "PASS" : "FAIL"} ${f}: ${JSON.stringify(want)}${ok ? "" : ` got ${JSON.stringify(got)}`}`); if (!ok) process.exitCode = 1; }
}
