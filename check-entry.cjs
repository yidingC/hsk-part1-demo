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
    const desktop = await browser.newPage({ locale: "zh-CN", viewport: { width: 1000, height: 900 } });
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
      const page = await browser.newPage({ locale: "zh-CN", viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true });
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
      await page.getByRole("heading", { name: "Part 1 · 饭店对话", exact: true }).waitFor();
      assert.match(page.url(), /#study$/);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1"))), { mode: "self" });
      await page.goBack();
      await preview.waitFor();
      await link("返回").click();
      await choose("我想自己安排节奏", "查看推荐");
      await page.getByRole("heading", { name: "试试自己学" }).waitFor();
      assert.equal(await page.locator(".classroom-preview").count(), 0);
      assert.equal(await phone.evaluate((el) => getComputedStyle(el).backgroundImage), "none");
      await capture("self-recommend");
      await button("开始自学").click();
      await page.getByRole("heading", { name: "Part 1 · 饭店对话", exact: true }).waitFor();
      await page.goBack();
      await page.getByRole("heading", { name: "试试自己学" }).waitFor();
      await button("跟 Nancy 学").click();
      await page.waitForURL(/\/part1\/index\.html\?from=hsk&resume=1$/);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1"))), { mode: "teacher" });
      await button("继续上次").click();
      await page.waitForFunction(() => document.querySelector("#app").dataset.screen !== "door");
      assert.equal(await page.locator('#app[data-screen="levels"], #app[data-screen="welcome"]').count(), 0);
      const resumedScreen = await page.locator("#app").getAttribute("data-screen");
      await button("退出课程").click();
      await button("返回 Nancy 首页").click();
      await page.locator('#app[data-screen="door"]').waitFor();
      assert.match(page.url(), /\/part1\/index\.html\?from=hsk&resume=1$/);
      await button("继续上次").click();
      assert.equal(await page.locator("#app").getAttribute("data-screen"), resumedScreen);
      await button("退出课程").click();
      await button("返回 Nancy 首页").click();
      await button("选择课程").click();
      await page.getByRole("dialog", { name: "课程目录" }).waitFor();
      assert.equal(await page.getByRole("link", { name: "重新推荐学法" }).count(), 0);
      const courseLink = page.locator(".course-link");
      assert.equal(await courseLink.evaluate((el) => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
      await button("关闭课程目录").click();
      await page.getByRole("dialog", { name: "课程目录" }).waitFor({ state: "hidden" });
      await page.screenshot({ path: path.join(out, `${width}-${colorScheme}-nancy-return.png`) });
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
    const fresh = await browser.newPage({ locale: "zh-CN", viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    await fresh.goto(url);
    for (const [answer, next] of [
      ["因为兴趣想学中文", "继续"], ["刚开始，还不太会", "继续"],
      ["18 岁及以上", "继续"], ["有人一步步带我学", "查看推荐"],
    ]) {
      await fresh.getByRole("button", { name: answer, exact: true }).click();
      await fresh.getByRole("button", { name: next, exact: true }).click();
    }
    await fresh.getByRole("button", { name: "跟 Nancy 开始学习", exact: true }).click();
    await fresh.waitForURL(/\/part1\/index\.html\?from=hsk&resume=1$/);
    await fresh.getByRole("button", { name: "返回 App 首页", exact: true }).waitFor();
    assert.equal(await fresh.getByRole("button", { name: "继续上次", exact: true }).count(), 0);
    assert.equal(await fresh.locator(".hsk-return").count(), 0);
    await fresh.screenshot({ path: path.join(out, "390-nancy-first.png") });
    await fresh.getByRole("button", { name: "选择课程", exact: true }).click();
    const freshDirectory = fresh.getByRole("dialog", { name: "课程目录" });
    await freshDirectory.waitFor();
    assert.equal(await freshDirectory.locator(".course-lesson").count(), 5);
    await fresh.screenshot({ path: path.join(out, "390-nancy-first-courses.png") });
    await freshDirectory.getByRole("button", { name: /开始学习/ }).click();
    await fresh.locator('#app[data-screen="overview"]').waitFor();
    await fresh.screenshot({ path: path.join(out, "390-integrated-overview.png") });
    await fresh.getByRole("button", { name: "退出课程", exact: true }).click();
    await fresh.getByRole("button", { name: "返回 Nancy 首页", exact: true }).click();
    await fresh.locator('#app[data-screen="door"]').waitFor();
    await fresh.reload();
    await fresh.getByRole("button", { name: "继续上次", exact: true }).click();
    await fresh.locator('#app[data-screen="overview"]').waitFor();
    await fresh.goto(`${url}#continue`);
    await fresh.waitForURL(/\/part1\/index\.html\?from=hsk&resume=1$/);
    await fresh.locator('#app[data-screen="door"]').waitFor();
    await fresh.evaluate(() => localStorage.setItem("hsk-learning-mode-v1", JSON.stringify({ mode: "self" })));
    await fresh.goto(`${url}#continue`);
    await fresh.getByRole("heading", { name: "Part 1 · 饭店对话", exact: true }).waitFor();
    assert.match(fresh.url(), /#study$/);
    await fresh.evaluate(() => localStorage.removeItem("ai-chinese-hsk-part1-01"));
    await fresh.getByRole("link", { name: "跟 Nancy 学", exact: true }).click();
    await fresh.getByRole("button", { name: "选择课程", exact: true }).click();
    await fresh.getByRole("dialog", { name: "课程目录" }).getByRole("button", { name: /开始学习/ }).click();
    await fresh.locator('#app[data-screen="overview"]').waitFor();
    await fresh.getByRole("button", { name: "退出课程", exact: true }).click();
    await fresh.getByRole("button", { name: "返回 Nancy 首页", exact: true }).click();
    await fresh.locator('#app[data-screen="door"]').waitFor();
    await fresh.close();

    const controls = await browser.newPage({ locale: "zh-CN", viewport: { width: 1100, height: 900 }, reducedMotion: "reduce" });
    const classroomUrl = `${url.replace("index.html", "part1/index.html")}?from=hsk&resume=1`;
    for (const phase of ["door", "1", "12"]) {
      await controls.goto(classroomUrl);
      await controls.evaluate(() => {
        localStorage.setItem("hsk-learning-mode-v1", JSON.stringify({ mode: "teacher" }));
        localStorage.setItem("ai-chinese-hsk-part1-01", JSON.stringify({ version: 4, index: 1 }));
      });
      if (phase !== "door") await controls.locator("#demo-location").selectOption(phase);
      await controls.getByRole("button", { name: "刷新演示", exact: true }).click();
      await controls.waitForURL(`${url}#q/0`);
      assert.equal(await controls.getByRole("button", { name: "继续", exact: true }).isDisabled(), true);
      assert.equal(await controls.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), null);
      assert.equal(await controls.evaluate(() => localStorage.getItem("hsk-learning-mode-v1")), null);
    }
    for (const hash of ["#q/0", "#study", "#study/words"]) {
      await controls.goto(`${url}${hash}`);
      await controls.locator("#preview-language").selectOption("en");
      if (hash === "#q/0") await controls.getByRole("button", { name: "Prepare for an HSK exam", exact: true }).click();
      await controls.getByRole("button", { name: "Restart demo", exact: true }).click();
      await controls.waitForURL(`${url}#q/0`);
      await controls.getByRole("heading", { name: "What brings you here today?" }).waitFor();
      await controls.getByRole("button", { name: "Continue", exact: true }).waitFor({ state: "visible" });
      await controls.waitForFunction(() => document.querySelector('[data-action="next"]').disabled);
    }
    await controls.goto(`${classroomUrl}&demo=1`);
    await controls.setViewportSize({ width: 320, height: 568 });
    await controls.getByRole("button", { name: "Restart demo", exact: true }).waitFor();
    assert.ok(await controls.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await controls.screenshot({ path: path.join(out, "320-mobile-demo-refresh.png") });
    await controls.close();
    console.log("HSK entry verified in 390px light/dark and 320px: questions, recommendations, both modes, and saved selection.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
