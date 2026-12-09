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
    for (const [width, height, colorScheme] of [[390, 844, "light"], [390, 844, "dark"], [320, 568, "light"]]) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme, isMobile: true, hasTouch: true });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(url);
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
      await button("HSK 中文学习").click();
      assert.ok(await button("继续").isDisabled());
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
      await page.getByRole("heading", { name: "先试试自己学" }).waitFor();
      await link("返回").click();
      await link("返回").click();
      await choose("12 岁及以下");
      await choose("还没想好", "查看推荐");
      await page.getByRole("heading", { name: "先试试跟 Nancy 学" }).waitFor();
      await capture("recommend");
      await link("返回").click();
      await choose("我想自己安排节奏", "查看推荐");
      await page.getByRole("heading", { name: "先试试自己学" }).waitFor();
      await button("我想跟 Nancy 学").click();
      await page.getByRole("heading", { name: "跟 Nancy 学", exact: true }).waitFor();
      assert.match(page.url(), /#continue$/);
      await button("换成自己学").click();
      await page.getByRole("heading", { name: "自己学", exact: true }).waitFor();
      await capture("done");
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1")));
      assert.deepEqual(saved, { mode: "self" });
      await page.goto(url);
      await button("HSK 中文学习").click();
      await page.getByRole("heading", { name: "自己学", exact: true }).waitFor();
      await link("重新推荐").click();
      await page.getByRole("heading", { name: "你这次想做什么？", exact: true }).waitFor();
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("HSK entry verified in 390px light/dark and 320px: questions, recommendations, both modes, and saved selection.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
