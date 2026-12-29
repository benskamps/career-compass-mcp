/**
 * scripts/front-doors.mjs reads the public doors over the network, so it is
 * not run here. These cover the two pure functions it decides with.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { versionsIn, verdict } from "../../scripts/front-doors.mjs";

describe("front doors: reading a page", () => {
  it("finds version numbers in visible text, most common first", () => {
    const html = "<p>v2.15.1</p><footer>career-compass-mcp 2.15.1 · since 2.9.0</footer>";
    expect(versionsIn(html)).toEqual(["2.15.1", "2.9.0"]);
  });

  it("ignores scripts, styles and attributes", () => {
    const html = '<script>var v="9.9.9"</script><style>/* 8.8.8 */</style><a href="/x-7.7.7">three.js</a><p>2.17.2</p>';
    expect(versionsIn(html)).toEqual(["2.17.2"]);
  });

  it("does not read part of a longer dotted number as a version", () => {
    expect(versionsIn("<p>192.168.1.28 and 2.15 release</p>")).toEqual([]);
  });
});

describe("front doors: the verdict", () => {
  it("is ok only when the wanted release is the only one named", () => {
    expect(verdict(["2.17.2"], "2.17.2")).toBe("ok");
  });
  it("calls an older release stale", () => {
    expect(verdict(["2.15.1"], "2.17.2")).toBe("stale");
  });
  it("names the extra version when both appear", () => {
    expect(verdict(["2.17.2", "2.15.1"], "2.17.2")).toBe("also says 2.15.1");
  });
  it("does not pass a door that names no version", () => {
    expect(verdict([], "2.17.2")).toBe("names no version");
  });
});
