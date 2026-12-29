// A job's prep sheet as two sheets of paper: the prep to read that morning, and a page to take in with their questions
// to ask and room to write. Written the way Print Shop (brokenbranch.dev) keeps several sheets together, so a link opens
// both there, ready to print. Nothing is added to the words: every line is the prep sheet's, the job's, or a plain label.
//
//   CCPrint.set({ job: { role, company }, prep: { round, sheet }, date })  -> the text. sheet: what T.readPrep gives. date: "2027-01-14" or ""
//   CCPrint.link(text)                                                     -> the address that opens it. The words sit after the #, which a browser doesn't send
window.CCPrint = (() => {
const SHOP = "https://www.brokenbranch.dev/labs/printshop/shop/";
/** Words as one line that reads as itself: nothing in it is taken for markup, a setting, or the line between two sheets. */
const plain = (s) => String(s ?? "").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/\s+/g, " ").trim();
// Print Shop reads ==this== and ++this++ as its own marks, backslash or not, so a word joiner (it takes no room) goes between two of a kind: C++ stays C++.
const words = (s) => plain(s).replace(/[\\`*_[\]<>|~&]/g, "\\$&").replace(/\((?=(?:c|r|tm|p)\))/gi, "\\(").replace(/([=+])(?=\1)/g, "$1\u2060").replace(/^([-+#=:])/, "\\$1").replace(/^(\d+)([.)])/, "$1\\$2");
/** A sheet's settings. Words go on a line of their own under `|-`, the one place where they are left alone. */
const top = (says, rest) => ["---", ...Object.entries(says).filter(([, v]) => plain(v)).flatMap(([k, v]) => [`${k}: |-`, "  " + plain(v)]), ...Object.entries(rest).map(([k, v]) => `${k}: ${v}`), "---", ""];
const day = (d) => { const x = /^\d{4}-\d\d-\d\d/.test(d || "") ? new Date(d.slice(0, 10) + "T12:00:00") : null; return x && !isNaN(x) ? x.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : ""; };

function set({ job, prep, date }) {
  const s = prep.sheet, name = [job.role, job.company].map(plain).filter(Boolean).join(", ") || "Interview", when = [plain(prep.round), day(date)].filter(Boolean).join(" · ");
  const read = [...top({ title: name, kicker: when, footer: "Prep sheet · " + name }, { theme: "brief", fit: 1 }),
    ...(s.lead ? ["## Get this across", "", words(s.lead), ""] : []),
    "## Likely questions", "",
    ...s.qs.flatMap((q) => ["### " + words(q.q), "", words(q.a), "", ...(q.check ? [`Check “${words(q.check)}” before you say it. It isn’t in your history.`, ""] : [])]),
    ...(s.gaps.length ? ["## If they press on a gap", "", ...s.gaps.flatMap((g) => ["### " + words(g.gap), "", words(g.say), ""])] : [])];
  const take = [...top({ title: "Questions and notes", kicker: when, footer: name }, { theme: "clipboard", fit: 1 }),
    ...(s.ask.length ? ["## Ask them", "", ...s.ask.flatMap((x) => ["- [ ] " + words(x), ""])] : []),
    "## Who I met", "", "<!--lines 3-->", "", "## Notes", "", "<!--lines 12-->", ""];
  return [`=== set: ${plain(name).replace(/^[= ]+|[= ]+$/g, "").slice(0, 80)} ===`, "=== sheet: Prep sheet ===", ...read, "=== sheet: Questions and notes ===", ...take, "=== end of set ==="].join("\n") + "\n";
}
const link = (text) => SHOP + "#pack=" + encodeURIComponent(text).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()) + "&end";
return { set, link, SHOP };
})();
