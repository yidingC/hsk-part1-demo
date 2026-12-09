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
      assert.ok(await link("直接看看样课").isVisible());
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
      await link("自己学").click();
      await button("Part 1 · 饭店对话 生词 · 语法 · 课文").click();
      await link("生词").click();
      await button("播放出租车").click();
      assert.match(await page.locator("#sample").getAttribute("src"), /read-chuzuche-0.wav$/);
      await capture("self-study");
      await link("语法").click();
      const order = page.locator("details").nth(4);
      await order.locator("summary").click();
      for (const tile of ["他", "是", "坐", "地铁", "来", "的", "。"]) {
        await order.getByRole("button", { name: tile, exact: true }).click();
      }
      await order.getByRole("button", { name: "提交", exact: true }).click();
      assert.equal(await order.getByRole("status").textContent(), "答对了。");
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1")));
      assert.deepEqual(saved, { mode: "self", section: "grammar" });
      await page.goto(url);
      await button("HSK 中文学习").click();
      await button("继续上次 · 自己学").click();
      await page.getByRole("heading", { name: "语法", exact: true }).waitFor();
      await page.goto(url);
      await button("HSK 中文学习").click();
      await link("换一种学法").click();
      await button("Part 1 · 饭店对话 生词 · 语法 · 课文").click();
      await page.waitForURL(/part1\/index\.html\?from=hsk$/);
      await button("进入教室").click();
      assert.equal(await page.locator("#app").getAttribute("data-screen"), "overview");
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("HSK entry verified in 390px light/dark and 320px: questions, recommendations, both modes, and resume.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
