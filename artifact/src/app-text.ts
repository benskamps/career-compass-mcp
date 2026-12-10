/**
 * The server's words, adjusted for the app.
 *
 * The tool handlers are the published server's, unchanged. A few of their
 * sentences describe the local install (YAML files, .bak copies, check_setup,
 * Claude Code Routines) and would be false in a web app, so tool results,
 * descriptions and the server instructions pass through these replacements on
 * their way to Claude. Facts and logic are untouched.
 */
import { FIRST_APPLICATION_BRIEFING } from "../../src/tools/pipeline.js";

const APP_BRIEFING =
  "**This is the user's first tracked application.** Career Compass offers every new user, once, a morning briefing, " +
  "and this is that moment. After confirming what was added, end with one short line: the app's Today tab shows " +
  "this digest whenever they open Career Compass, and \"Add dates to my calendar\" there gives them a calendar file " +
  "of every interview, follow-up and offer deadline. It's their choice; don't set anything up yourself.";

const RULES: Array<[RegExp | string, string]> = [
  [FIRST_APPLICATION_BRIEFING, APP_BRIEFING],
  [/ to `your Career Compass app storage\/[^`]*`/g, " in the Career Compass app"],
  [/\(nothing in `your Career Compass app storage\/[^`]*`\)/g, "(nothing saved in the app yet)"],
  [/`your Career Compass app storage\/?[^`]*`/g, "the Career Compass app"],
  ["The previous version is kept as a .bak next to it.", "The app keeps the previous version (the last five of each section)."],
  ["It's plain YAML — open it, edit it, or delete it any time. Nothing left your machine.", "They can see or delete it in the app's Your history tab."],
  [/is kept as a new \.bak next to it/g, "is kept as an earlier version"],
  [/The previous version is kept as a timestamped `?\.bak`?\./g, "The app keeps the previous version."],
  [/a backup name that check_setup lists/g, "a backup name that list_backups lists"],
  [/name as check_setup lists it/g, "name as list_backups lists it"],
  [/a backup name from check_setup/g, "a backup name from list_backups"],
  [/Run check_setup to see the backups by time and entry count\./g, "Call list_backups to see the earlier versions."],
  [/Your (\w+)\.yaml is untouched/g, "Your $1 is untouched"],
  [/ to disk\b/g, ""],
  [/Writes to disk either way/g, "Writes either way"],
  [/I'll add it with `pipeline_add`\./g, "I'll add it to your board."],
  [/`?\b(profile|experience|skills|education|projects|testimonials|narrative|stories|people|journal|applications)\.yaml\b`?/g, "$1"],
  [/as local files/g, "in the Career Compass app"],
  [/\n- Broken, or just installed: check_setup\./g, ""],
];

export function appText(text: string): string {
  let out = text;
  for (const [from, to] of RULES) out = typeof from === "string" ? out.split(from).join(to) : out.replace(from, to);
  return out;
}
