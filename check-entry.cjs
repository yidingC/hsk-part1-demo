const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const url = pathToFileURL(path.join(__dirname, "index.html")).href;
const out = path.join(__dirname, ".cache", "entry");
fs.mkdirSync(out, { recursive: true });

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const desktop = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    await desktop.goto(url);
    await desktop.waitForURL(`${url}#q/0`);
    const frame = await desktop.locator("#hsk").boundingBox();
    const rail = await desktop.locator(".preview-tools").boundingBox();
    assert.ok(rail.x >= frame.x + frame.width, "desktop tools sit to the right of the phone");
    await desktop.locator("#preview-language").selectOption("en");
    await desktop.getByRole("heading", { name: "What brings you here today?" }).waitFor();
    await desktop.reload();
    await desktop.getByRole("heading", { name: "What brings you here today?" }).waitFor();
    await desktop.screenshot({ path: path.join(out, "desktop-english.png") });
    await desktop.close();
    for (const [width, height, colorScheme] of [[390, 844, "light"], [390, 844, "dark"], [320, 568, "light"]]) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem("ai-chinese-hsk-part1-01", JSON.stringify({ index: 12 })));
      await page.goto(url);
      const phone = page.locator("#hsk");
      const tools = page.locator(".preview-tools");
      const language = page.locator("#preview-language");
      const button = (name) => page.getByRole("button", { name, exact: true });
      const link = (name) => page.getByRole("link", { name, exact: true });
      const choose = async (name, next = "继续") => {
        await button(name).click();
        await button(next).click();
      };
      const capture = async (state) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: path.join(out, `${width}-${colorScheme}-${state}.png`), fullPage: true });
      };
      const expectBlankFirstQuestion = async () => {
        await page.waitForURL(`${url}#q/0`);
        await page.getByRole("heading", { name: "你这次想做什么？", exact: true }).waitFor();
        assert.equal(await phone.locator('[data-action="answer"][aria-pressed="false"]').count(), 3);
        assert.ok(await button("继续").isDisabled());
        assert.equal(await link("返回").count(), 0, "question one has no earlier demo page");
      };
      const appBox = await phone.boundingBox();
      const toolsBox = await tools.boundingBox();
      assert.ok(toolsBox.y + toolsBox.height <= appBox.y, "the auxiliary controls are outside the phone screen");
      await expectBlankFirstQuestion();
      await capture("entry-blank");
      await button("准备 HSK 考试").click();
      await language.selectOption("en");
      assert.equal(await page.getByRole("heading", { name: "What brings you here today?" }).count(), 1);
      assert.equal(await button("Prepare for an HSK exam").getAttribute("aria-pressed"), "true");
      await language.selectOption("id");
      assert.equal(await page.getByRole("heading", { name: "Apa tujuanmu belajar kali ini?" }).count(), 1);
      assert.equal(await button("Persiapan ujian HSK").getAttribute("aria-pressed"), "true");
      await language.selectOption("zh");
      assert.equal(await button("准备 HSK 考试").getAttribute("aria-pressed"), "true");
      await button("先看看").click();
      await button("继续").click();
      await page.getByRole("heading", { name: "你现在会多少中文？" }).waitFor();
      assert.ok(await button("继续").isDisabled());
      await link("返回").click();
      assert.equal(await button("先看看").getAttribute("aria-pressed"), "true");
      await button("继续").click();
      await language.selectOption("en");
      assert.equal(await page.getByRole("heading", { name: "How much Chinese do you know?" }).count(), 1);
      await button("I’m just starting out").click();
      await button("Continue").click();
      await page.getByRole("heading", { name: "Which age group are you in?" }).waitFor();
      await button("Skip age").click();
      await button("I’m not sure yet").click();
      await button("See my recommendation").click();
      await page.getByRole("heading", { name: "Try self-study" }).waitFor();
      await Promise.all([
        page.waitForEvent("dialog").then((dialog) => dialog.dismiss()),
        page.locator("#reset-progress").click(),
      ]);
      assert.match(page.url(), /#result$/);
      page.once("dialog", (dialog) => dialog.accept());
      await page.locator("#reset-progress").click();
      await page.getByRole("heading", { name: "What brings you here today?" }).waitFor();
      assert.equal(await button("Continue").isDisabled(), true);
      assert.equal(await page.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), '{"index":12}');
      await language.selectOption("zh");
      await button("先看看").click();
      assert.equal(await link("直接看看样课").count(), 0);
      await capture("goal");
      await choose("因为兴趣想学中文");
      await choose("会一些词和简单句");
      await capture("age");
      await choose("12 岁及以下");
      await link("返回").click();
      assert.equal(await button("12 岁及以下").getAttribute("aria-pressed"), "true");
      await button("跳过年龄").click();
      await choose("还没想好", "查看推荐");
      await page.getByRole("heading", { name: "试试自己学" }).waitFor();
      await link("返回").click();
      await link("返回").click();
      await choose("12 岁及以下");
      await choose("还没想好", "查看推荐");
      await page.getByRole("heading", { name: "试试跟 Nancy 学" }).waitFor();
      const preview = page.getByRole("img", { name: "Nancy 的课堂预览：黑板上是「出租车」和配图。" });
      const nancy = preview.locator(".preview-nancy img");
      await nancy.evaluate((img) => img.decode());
      assert.match(await nancy.evaluate((img) => img.currentSrc), /teacher-talk-fallback\.webp$/);
      assert.equal(await preview.locator("button, a, audio, video").count(), 0);
      const stage = await preview.boundingBox();
      const nancyFrame = await nancy.boundingBox();
      assert.ok(stage.height > 200 && stage.width === width);
      assert.ok(nancyFrame.x > stage.x && nancyFrame.height > 160);
      assert.match(await phone.evaluate((el) => getComputedStyle(el).backgroundImage), /green-board\.webp/);
      assert.ok(await preview.evaluate((el) => ["::before", "::after"].every((part) =>
        getComputedStyle(el, part).backgroundImage.startsWith("linear-gradient("))));
      const firstFrame = await nancy.screenshot();
      await page.waitForTimeout(360);
      assert.notDeepEqual(await nancy.screenshot(), firstFrame, "Nancy moves without a play interaction");
      if (width === 390) {
        const alternate = await button("自己学").boundingBox();
        assert.ok(alternate.y + alternate.height <= height, "both choices fit on iPhone 14");
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => {
        const img = document.querySelector(".preview-nancy img");
        return img?.complete && img.naturalWidth > 0 && img.currentSrc.endsWith("teacher-idle.png");
      });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await language.selectOption("en");
      await page.getByRole("img", { name: "Nancy’s classroom preview: the Chinese word for taxi and a picture on the board." }).waitFor();
      await language.selectOption("id");
      await page.getByRole("heading", { name: "Coba belajar bersama Nancy" }).waitFor();
      await page.getByRole("img", { name: "Pratinjau kelas Nancy: kosakata Mandarin untuk taksi dan gambarnya di papan tulis." }).waitFor();
      await capture("indonesian");
      await language.selectOption("zh");
      await nancy.evaluate((img) => img.decode());
      await capture("recommend");
      await button("自己学").click();
      await page.getByRole("heading", { name: "你选择了：自己学", exact: true }).waitFor();
      await page.goBack();
      await preview.waitFor();
      await link("返回").click();
      await choose("我想自己安排节奏", "查看推荐");
      await page.getByRole("heading", { name: "试试自己学" }).waitFor();
      assert.equal(await page.locator(".classroom-preview").count(), 0);
      assert.equal(await phone.evaluate((el) => getComputedStyle(el).backgroundImage), "none");
      await button("跟 Nancy 学").click();
      await page.getByRole("heading", { name: "你选择了：跟 Nancy 学", exact: true }).waitFor();
      assert.match(page.url(), /#continue$/);
      await button("更换学法").click();
      await page.getByRole("heading", { name: "你选择了：自己学", exact: true }).waitFor();
      await capture("done");
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1")));
      assert.deepEqual(saved, { mode: "self" });
      await button("重新推荐").click();
      await expectBlankFirstQuestion();
      await page.goto(url);
      await expectBlankFirstQuestion();
      await page.goto(`${url}#home`);
      await expectBlankFirstQuestion();
      page.once("dialog", (dialog) => dialog.accept());
      await page.locator("#reset-progress").click();
      await expectBlankFirstQuestion();
      assert.equal(await page.evaluate(() => localStorage.getItem("hsk-learning-mode-v1")), null);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("HSK entry verified in 390px light/dark and 320px: questions, recommendations, both modes, and saved selection.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
