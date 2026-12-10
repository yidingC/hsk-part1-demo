const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const entry = pathToFileURL(path.join(__dirname, "../index.html")).href;
const classroom = pathToFileURL(path.join(__dirname, "index.html")).href;
const output = path.join(__dirname, "../.cache/hsk-part1");
fs.mkdirSync(output, { recursive: true });

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height, language] of [[390, 844, "en"], [390, 844, "id"], [320, 568, "id"]]) {
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: true, hasTouch: true,
        locale: `${language}-${language === "id" ? "ID" : "US"}`, reducedMotion: "reduce",
      });
      page.setDefaultTimeout(7000);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => {
        if (!localStorage.getItem("ai-chinese-hsk-part1-01")) {
          localStorage.setItem("ai-chinese-hsk-part1-01", JSON.stringify({ version: 4, muted: true }));
        }
        Math.random = () => 0;
      });
      await page.goto(`${entry}#q/0`);
      assert.equal(await page.locator("#preview-language").inputValue(), language);
      if (language === "en") await page.locator("#preview-language").selectOption("id");
      await page.goto(`${classroom}?from=hsk&resume=1&demo=1`);
      const selector = page.locator("#classroom-language");
      assert.equal(await selector.inputValue(), "id");
      await selector.selectOption(language);
      const local = (en, id) => language === "en" ? en : id;
      const button = (name) => page.getByRole("button", { name, exact: true });
      const take = async (name) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const overflow = await page.locator("#app button:visible").evaluateAll((buttons) =>
          buttons.filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.trim()));
        assert.deepEqual(overflow, [], `${width} ${language} ${name}`);
        await page.screenshot({ path: path.join(output, `${width}-${language}-${name}.png`), scale: "css" });
      };
      const jump = async (label) => {
        const options = page.locator("#demo-location option");
        const option = await options.evaluateAll((els, prefix) => els.find((el) => el.text.startsWith(prefix))?.value, label);
        assert.ok(option, label);
        await page.locator("#demo-location").selectOption(option);
        const skip = page.locator("#skip-line");
        for (let i = 0; i < 8 && await skip.isEnabled(); i++) await skip.click();
      };
      await button(local("Choose a course", "Pilih pelajaran")).click();
      await page.getByRole("dialog", { name: local("Courses", "Daftar pelajaran") }).waitFor();
      await take("directory");
      await button(local("Close courses", "Tutup daftar pelajaran")).click();
      await jump(local("Lesson overview", "Gambaran pelajaran"));
      await take("overview");
      await jump(local("Vocabulary · 出租车", "Kosakata · 出租车"));
      assert.equal(await page.locator(".sentence b").textContent(), "出租车");
      assert.equal(await page.locator(".sentence .meaning").textContent(), local("taxi", "taksi"));
      await button(local("Repeat (demo)", "Tirukan (demo)")).click();
      await page.locator("#skip-line").click();
      assert.equal(await page.locator("#practice-heading").textContent(), local("Nancy’s pronunciation tip", "Tips pelafalan Nancy"));
      await take("report");
      await jump(local("Choose the meaning · 出租车", "Pilih arti kata · 出租车"));
      const options = page.locator(".answers strong");
      assert.equal(await options.nth(1).textContent(), local("taxi cab", "taksi"));
      const stage = await page.locator("#demo-location").inputValue();
      await selector.selectOption(language === "id" ? "en" : "id");
      assert.equal(await page.locator("#demo-location").inputValue(), stage);
      assert.equal(await page.locator(".vocab-word").textContent(), "出租车");
      assert.equal(await options.nth(1).textContent(), local("taksi", "taxi cab"));
      await selector.selectOption(language);
      await jump(local("Choose a sentence ·", "Pilih kalimat ·"));
      assert.match(await page.locator(".exercise-prompt").textContent(), local(/airport yesterday/, /ke bandara/));
      assert.equal(await page.locator(".grammar-option strong").nth(1).textContent(), "我是坐地铁去的。");
      await take("grammar-choice");
      await jump(local("Grammar board", "Papan tata bahasa"));
      await take("grammar-board");
      await jump(local("Listen · At the restaurant", "Dengarkan · Di restoran"));
      await button(local("Dialogue text", "Teks dialog")).click();
      await button(local("Translation", "Terjemahan")).click();
      assert.equal(await page.locator("[data-reader-translation]:visible").first().textContent(),
        local("How did you come to the restaurant?", "Kalian datang ke restoran naik apa?"));
      await selector.selectOption(language === "id" ? "en" : "id");
      assert.ok(await page.locator("[data-reader-translation]:visible").first().isVisible());
      await selector.selectOption(language);
      await take("reader");
      await jump(local("Review · Grammar self-check", "Ulasan · Penilaian tata bahasa"));
      await button(local("I need help", "Perlu bantuan")).click();
      await take("review");
      await jump(local("Review · Wrap-up", "Ulasan · Penutup"));
      await button(local("Finish this part", "Selesaikan bagian ini")).click();
      assert.equal(await page.locator("#lesson-heading").textContent(), local("Part 1 complete", "Part 1 selesai"));
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("Classroom locale verified in English and Indonesian at 390px and 320px.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
