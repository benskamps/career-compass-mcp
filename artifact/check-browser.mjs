// Run after npm run build:artifact (use PLAYWRIGHT_CHANNEL=msedge for installed Edge).
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
const artifact = new URL("./dist/index.html", import.meta.url).href;
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route(/^https?:/, (route) => route.abort());
    await page.goto(artifact);
    const resume = page.locator("#resumeText");
    const posting = page.locator("#postingText");
    const submit = page.locator("#checkFit");
    await page.locator("#startHint").getByText(/available/).waitFor();
    const bounds = await submit.boundingBox();
    assert.ok(bounds.y + bounds.height <= viewport.height, "Fit button is below the fold");
    await resume.fill("Engineering at Fictional Labs");
    await posting.fill("Platform engineer at Example Co");
    await submit.click();
    assert.equal(await resume.inputValue(), "Engineering at Fictional Labs");
    assert.equal(await posting.inputValue(), "Platform engineer at Example Co");

    await page.addInitScript(() => {
      window.testRequests = [];
      const sample = async (messages, options) => {
        window.testRequests.push({ messages, tools: options.tools.map(({ name }) => name) });
        if (messages.at(-1).content.includes("Test save approvals")) {
          const add = options.tools.find(({ name }) => name === "pipeline_add");
          await add.execute({ company: "Second Co", role: "Analyst" });
          await add.execute({ company: "Third Co", role: "Analyst" });
          return { text: "Done checking approvals." };
        }
        return { text: "**Stretch**. Platform ownership is unclear." };
      };
      sample.limits = async () => ({ images: false });
      window.claude = { use: async (capability) => capability === "sample" ? sample : null };
    });
    await page.reload();
    await page.locator('#saveState[title*="browser only"]').waitFor();
    assert.ok(!(await page.evaluate(() => window.CC_DATA.skills["fit-check"])).startsWith("---"));
    await resume.fill("Engineering at Fictional Labs");
    await posting.fill("https://example.com/jobs/1");
    await submit.click();
    await page.getByRole("status").getByText("Paste the full job posting text.").waitFor();
    assert.equal(await page.evaluate(() => window.testRequests.length), 0);
    const example = page.getByRole("button", { name: "See an example" });
    await example.click();
    await page.getByRole("heading", { name: "Example fit check" }).waitFor();
    assert.equal(await page.evaluate(() => window.testRequests.length), 0);
    assert.equal(await resume.inputValue(), "Engineering at Fictional Labs");
    await example.click();
    assert.equal(await page.locator("#fitExample").isVisible(), false);
    await posting.fill("Platform engineer at Example Co");
    await submit.click();
    await page.getByText("Platform ownership is unclear.", { exact: false }).waitFor();
    const [request] = await page.evaluate(() => window.testRequests);
    assert.equal(await page.evaluate(() => window.testRequests.length), 1);
    assert.match(request.messages.at(-1).content, /Engineering at Fictional Labs/);
    assert.match(request.messages.at(-1).content, /Platform engineer at Example Co/);
    assert.match(request.messages.at(-1).content, /only the résumé supplied in this message/);
    assert.deepEqual(request.tools, []);
    await page.getByRole("tab", { name: "Board" }).click();
    await page.locator("#addRole").click();
    assert.equal(await page.getByLabel("Stage").inputValue(), "discovered");
    assert.equal(await page.getByLabel("Date found (optional)").inputValue(), "");
    await page.locator("#aCo").fill("Example Co");
    await page.locator("#aRole").fill("Platform engineer");
    await page.locator("#aGo").click();
    await page.getByText("Platform engineer", { exact: true }).waitFor();
    await page.waitForFunction(() => {
      const snapshot = JSON.parse(localStorage.getItem("career-compass-artifact-v1"));
      return snapshot?.store?.pipeline?.applications?.length === 1;
    });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("career-compass-artifact-v1")).store.pipeline.applications[0]);
    assert.equal(saved.status, "discovered");
    assert.equal(saved.dateApplied, undefined);
    assert.equal(saved.dateDiscovered, undefined);
    await page.getByRole("tab", { name: "Ask" }).click();
    await page.locator("#input").fill("Test save approvals");
    await page.locator("#sendBtn").click();
    await page.getByRole("button", { name: "Allow", exact: true }).click();
    await page.getByRole("button", { name: "Don't allow", exact: true }).click();
    await page.getByText("Done checking approvals.").waitFor();
    await page.getByRole("tab", { name: "Board" }).click();
    await page.getByText("Second Co", { exact: true }).waitFor();
    assert.equal(await page.getByText("Third Co", { exact: true }).count(), 0);

    await page.getByRole("tab", { name: "Ask" }).click();
    await page.locator("#newChat").click();
    const chooser = page.waitForEvent("filechooser");
    await page.locator('[data-attach="resume"]').click();
    await (await chooser).setFiles({ name: "resume.png", mimeType: "image/png", buffer: Buffer.from([1, 2, 3]) });
    await page.locator("#resumeFiles").getByText("resume.png", { exact: false }).waitFor();
    await posting.fill("Platform engineer at Example Co");
    await submit.click();
    await page.getByText(/Image attachments are unavailable/).waitFor();
    assert.equal(await page.evaluate(() => window.testRequests.length), 2);

    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Artifact flow passed at desktop and mobile widths.");
} finally {
  await browser.close();
}
