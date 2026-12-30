// Setup's rules: which files count as a résumé, whose it is, and joining several into one. Everyone here is invented.
//   node artifact/test/setup.test.cjs
const fs = require("fs"), path = require("path"), assert = require("assert"); let n = 0;
for (const f of ["findcore.js", "setup.js"]) new Function(fs.readFileSync(path.join(__dirname, "../src", f), "utf8"))();
const P = globalThis.CCSetupCore;
const t = (name, fn) => { fn(); n++; console.log("PASS " + name); }, T = (x) => ({ content: [{ type: "text", text: typeof x === "string" ? x : JSON.stringify(x) }] });
t("names", () => { for (const y of ["Pat_Doe_Resume.pdf", "PatDoeResume2025.docx", "Résumé – Pat.pdf", "pat cv.pdf"]) assert(P.named(y), y); for (const no of ["Presumed costs.pdf", "CVS receipt.pdf", "Resumed work.docx", "Budget.xlsx"]) assert(!P.named(no), no); });
t("clean text", () => assert.equal(P.cleanDoc("| **Pat Doe** | Boise |\n| :-- | --- |\n\\# Work&#10;\\*\\*Led\\*\\* 31\n\n\n\nEnd"), "Pat Doe\nBoise\nWork\nLed 31\n\nEnd"));
t("drive: newest first, only readable résumés", () => { const f = P.READ.drive(T({ files: [{ id: "a", title: "Pat resume old.pdf", modifiedTime: "2021-01-02T00:00:00Z" }, { id: "b", title: "Pat Resume", mimeType: "application/vnd.google-apps.document", modifiedTime: "2025-03-02T00:00:00Z", viewUrl: "javascript:alert(1)" }, { id: "c", title: "Resume photo.png", mimeType: "image/png" }] })); assert.deepEqual(f.map((x) => x.ref), ["b", "a"]); assert.equal(f[0].view, ""); });
t("gmail: only the résumé attachments", () => assert.deepEqual(P.READ.gmail(T({ messages: [{ id: "m1", date: "2025-04-01T10:00:00Z", subject: "Hi", attachments: [{ filename: "Pat_Resume.pdf" }, { filename: "logo.png" }, { filename: "Cover letter.pdf" }] }] })).map((x) => x.title), ["Pat_Resume.pdf"]));
t("outlook attachments by address", () => assert.equal(P.READ.outlook(T({ attachments: [{ name: "Pat CV.docx", uri: "mail:///messages/1/attachments/2" }, { name: "x.png", uri: "mail:///messages/1/attachments/3" }] })).length, 1));
t("a profile with no text of its own", () => assert.match(P.profileText(T({ profile: { id: 9, name: "Pat Doe", work_history: [{ title: "Ferry Supervisor", company: "Gullwing Lines" }] } })), /Pat Doe\nFerry Supervisor, Gullwing Lines/));
t("whose it is", () => {
  const f = [{ id: 1, name: "Sam Roe", text: "" }, { id: 2, name: "Pat Doe" }, { id: 3, name: "Pat Q. Doe" }, { id: 4, name: "PAT DOE" }]; assert.equal(P.owner(f), ""); assert(P.split(f)); assert.equal(P.pickFirst(f).size, 0); // most files is not proof of whose they are
  assert(!P.split(f.slice(1))); assert.deepEqual([...P.pickFirst(f.slice(1))], [2, 3]);
  assert.deepEqual([...P.pickFirst([{ id: 1, name: "Sam Roe" }, { id: 2, name: "Sam Roe" }, { id: 3, name: "Pat Doe", own: true, thin: true }, { id: 4, name: "Pat Doe" }])], [4]);
  assert.equal(P.pickFirst([{ id: 1, name: "" }]).size, 0);
});
const H = (experience, more = {}) => ({ career: { profile: { name: "Pat Doe" }, experience, ...more }, left: 1 }), J = (role, company, startDate, endDate, ...m) => ({ role, company, startDate, endDate, achievements: m.map((metric) => ({ metric, context: "", impact: "" })) });
t("joining", () => {
  const a = H([J("Ferry Supervisor", "Gullwing Lines", "2018", "2024", "Led a crew of 31 across two routes")], { skills: [{ name: "Radio" }] });
  const b = H([J("Ferry Ops Supervisor", "Gullwing Lines, Inc.", "Mar 2018", "2024", "Led a crew of 31 across both routes", "Led a crew of 12 across two routes", "Ran safety audits"), J("Dock Lead", "Tidewater Boats", "2024", "present", "Built the rota")], { skills: [{ name: "radio" }, { name: "Audits" }], education: [{ degree: "BS", institution: "Boise State" }] });
  const m = P.mergeHistories([a, b]), g = m.career.experience.find((x) => /Gullwing/.test(x.company));
  assert.deepEqual(m.career.experience.map((x) => x.company), ["Tidewater Boats", "Gullwing Lines"]); assert.equal(g.role, "Ferry Supervisor");
  assert.deepEqual(g.achievements.map((x) => x.metric), ["Led a crew of 31 across two routes", "Led a crew of 12 across two routes", "Ran safety audits"]); assert.equal(m.career.skills.length, 2); assert.equal(m.career.education.length, 1); assert.equal(m.left, 2); assert.equal(a.career.experience[0].achievements.length, 1);
});
t("one résumé is left as it is", () => { const a = H([J("A", "B", "2010", "2011"), J("C", "D", "2020", "2021")]); assert.deepEqual(P.mergeHistories([a]), a); });
console.log(n + " passed");
