const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { runInNewContext } = require("node:vm");

const url = pathToFileURL(path.join(__dirname, "index.html")).href;
const demoUrl = `${url}?demo=1`;
const output = path.resolve(__dirname, "../.cache/hsk-part1");
fs.mkdirSync(output, { recursive: true });

async function run() {
  const sandbox = { window: {} };
  runInNewContext(fs.readFileSync(path.join(__dirname, "content.js"), "utf8"), sandbox);
  const { words, examples, lines, vocabularyExercises, reviewWords, grammarBoard, grammarExercises, dialogueDurations, questions, extraQuestions, tracks, voice } = sandbox.window.HskPartOne;
  for (const [id, { durations }] of Object.entries(tracks)) {
    assert.equal(durations.length, voice[id].length);
    for (const [i, duration] of durations.entries()) {
      const wav = fs.readFileSync(path.join(__dirname, `assets/voice/${id}-${i}.wav`));
      let offset = 12;
      while (wav.toString("ascii", offset, offset + 4) !== "data") {
        const length = wav.readUInt32LE(offset + 4);
        offset += 8 + length + (length % 2);
      }
      assert.equal(duration, wav.readUInt32LE(offset + 4) / wav.readUInt32LE(28), "timeline matches the bundled recording");
    }
  }
  for (const q of extraQuestions) assert.equal(new Set(q.options).size, 4);
  assert.deepEqual(Array.from(vocabularyExercises, ({ image }) => Boolean(image)), [true, false]);
  assert.deepEqual(Array.from(grammarExercises, ({ kind }) => kind), ["choice", "choice", "judge", "judge", "order", "order"]);
  for (const item of [...words, ...examples, ...lines.map(({ item }) => item)]) {
    assert.equal(item.pinyin.length, item.zh.match(/\p{Script=Han}/gu).length, item.zh);
    for (const point of item.feedback) assert.ok(item.pinyin[point.at], item.zh);
    if (item.gloss) assert.ok(item.zh.includes(item.gloss.text) && item.gloss.label && item.gloss.en, item.zh);
  }
  for (const [id, clips] of Object.entries(voice)) {
    clips.forEach((_, i) => assert.ok(fs.statSync(path.join(__dirname, `assets/voice/${id}-${i}.wav`)).size > 44));
  }
  const browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  try {
    for (const colorScheme of ["light", "dark"]) {
      const phone = await browser.newPage({ locale: "zh-CN",
        viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
        deviceScaleFactor: 3, colorScheme, reducedMotion: "reduce", offline: true,
      });
      await phone.goto(url);
      await phone.addStyleTag({ content: ".preview-workspace > .part1 { --safe-top: 47px; --safe-bottom: 34px; }" });
      assert.equal(await phone.locator("#demo-panel").isVisible(), false);
      assert.equal(await phone.locator("#course-trigger").isVisible(), false, "first-time visitors keep the welcome flow");
      assert.equal(await phone.locator("#teacher-welcome").getAttribute("src"), null, "reduced motion keeps the welcome pose static");
      assert.deepEqual(await phone.locator("#app").boundingBox(), { x: 0, y: 0, width: 390, height: 844 });
      assert.ok((await phone.locator(".topbar").boundingBox()).y >= 47);
      const action = await phone.getByRole("button", { name: "进入教室", exact: true }).boundingBox();
      assert.ok(action.y + action.height <= 844 - 34);
      await phone.screenshot({ path: path.join(output, `iphone14-${colorScheme}.png`), scale: "css" });
      await phone.goto(demoUrl);
      assert.ok(await phone.locator("#demo-panel").isVisible());
      await phone.close();
    }
    const demoPage = await browser.newPage({ locale: "zh-CN", viewport: { width: 1200, height: 850 }, offline: true, reducedMotion: "reduce" });
    await demoPage.addInitScript(() => {
      const key = "ai-chinese-hsk-part1-01";
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 3, index: 1, muted: true }));
    });
    await demoPage.goto(url);
    const courseTrigger = demoPage.getByRole("button", { name: "换课程：HSK 1 · 第 1 课 · Part 1" });
    const courseDirectory = demoPage.getByRole("dialog", { name: "课程目录" });
    const demoPicker = demoPage.getByRole("combobox", { name: "跳转课堂环节" });
    const demoSkip = demoPage.getByRole("button", { name: "跳过这句" });
    const appBox = await demoPage.locator("#app").boundingBox();
    assert.equal(appBox.width, 390);
    assert.equal(appBox.height, 844);
    const panelBox = await demoPage.locator("#demo-panel").boundingBox();
    assert.ok(panelBox.x > appBox.x + appBox.width, "the desktop tools sit beside the phone stage");
    assert.ok(await demoSkip.isDisabled());
    await courseTrigger.click();
    assert.ok(await courseDirectory.isVisible());
    const directoryBox = await courseDirectory.boundingBox();
    const triggerBox = await courseTrigger.boundingBox();
    assert.ok(Math.abs(directoryBox.x + directoryBox.width / 2 - (triggerBox.x + triggerBox.width / 2)) < 1);
    assert.ok(directoryBox.y >= triggerBox.y + triggerBox.height && directoryBox.y <= triggerBox.y + triggerBox.height + 12);
    assert.equal(await courseDirectory.locator(".course-lesson").count(), 5);
    for (const lesson of await courseDirectory.locator(".course-lesson").all()) {
      assert.equal(await lesson.locator(".course-row").count(), 5);
    }
    assert.equal(await courseDirectory.locator(".course-row .course-unavailable").count(), 24);
    await courseDirectory.getByText("第 5 课", { exact: true }).click();
    assert.equal(await courseDirectory.locator(".course-lesson[open] summary").textContent(), "第 5 课");
    assert.equal(await courseDirectory.getByRole("button", { name: /暂未开放/ }).count(), 5);
    await demoPage.keyboard.press("Escape");
    await courseDirectory.waitFor({ state: "hidden" });
    await courseTrigger.click();
    const savedBeforePreview = await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01"));
    await courseDirectory.getByRole("button", { name: "全部级别" }).click();
    await courseDirectory.getByRole("button", { name: "HSK 2 示例目录" }).click();
    await courseDirectory.getByText("第 1 课", { exact: true }).click();
    await courseDirectory.getByRole("button", { name: "Part 1", exact: true }).click();
    await courseDirectory.waitFor({ state: "hidden" });
    assert.equal(await demoPage.locator(".overview-notes li:visible").count(), 3);
    await demoPage.getByRole("button", { name: "开始上课", exact: true }).click();
    assert.equal(await demoPage.locator("#staged-course-notice").textContent(), "暂未开放");
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "door");
    assert.equal(await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), savedBeforePreview);
    await demoPage.getByRole("button", { name: "选择课程", exact: true }).click();
    await courseDirectory.getByRole("button", { name: "全部级别" }).click();
    await courseDirectory.getByRole("button", { name: "HSK 1", exact: true }).click();
    await courseDirectory.getByText("第 1 课", { exact: true }).click();
    await courseDirectory.getByRole("button", { name: "Part 1 课文：在饭店" }).click();
    await courseDirectory.waitFor({ state: "hidden" });
    assert.equal(await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), savedBeforePreview);
    await demoPage.getByRole("button", { name: "继续上次", exact: true }).click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "word");
    await demoPicker.selectOption({ label: "连词成句 · 5/6" });
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "grammar-order");
    await demoSkip.click();
    assert.ok(await demoPage.getByRole("button", { name: "提交" }).isVisible());
    await demoPage.screenshot({ path: path.join(output, "1200-demo-panel.png") });
    await demoPicker.selectOption({ label: "课文理解 · 第 2 题" });
    await demoSkip.click();
    assert.equal(await demoPage.locator("#lesson-heading").textContent(), "李先生怎么来的？");
    const progressBefore = await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01"));
    await courseTrigger.click();
    await courseDirectory.getByRole("button", { name: "全部级别" }).click();
    await courseDirectory.getByRole("button", { name: "HSK 2 示例目录" }).click();
    await courseDirectory.getByText("第 1 课", { exact: true }).click();
    await courseDirectory.getByRole("button", { name: "Part 1", exact: true }).click();
    assert.equal(await courseDirectory.locator("#course-unavailable").textContent(), "");
    await courseDirectory.getByRole("button", { name: "开始上课", exact: true }).click();
    assert.ok(await courseDirectory.isVisible());
    assert.equal(await courseDirectory.locator("#course-unavailable").textContent(), "暂未开放");
    assert.equal(await demoPage.locator("#lesson-heading").textContent(), "李先生怎么来的？");
    assert.equal(await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), progressBefore);
    await courseDirectory.getByRole("button", { name: "Part 2 暂未开放", exact: true }).click();
    assert.equal(await courseDirectory.locator("#course-unavailable").textContent(), "");
    assert.ok(await courseDirectory.locator("#course-start").isDisabled());
    await courseDirectory.getByRole("button", { name: "全部级别" }).click();
    await courseDirectory.getByRole("button", { name: "HSK 1", exact: true }).click();
    await courseDirectory.getByRole("button", { name: /继续本课/ }).click();
    assert.equal(await demoPage.locator("#lesson-heading").textContent(), "李先生怎么来的？");
    assert.equal(await demoPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01")), progressBefore);
    await demoPicker.selectOption({ label: "下课总结" });
    await demoPage.locator("#subtitle").getByText(/今天我们学了/).waitFor();
    await courseTrigger.click();
    assert.equal(await demoPage.locator("#subtitle").textContent(), "");
    await demoPage.keyboard.press("Escape");
    await demoPage.locator("#subtitle").getByText(/今天我们学了/).waitFor();
    await demoSkip.click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "summary");
    assert.equal(await demoPage.getByRole("button", { name: "完成本节" }).count(), 0);
    await demoPage.getByRole("button", { name: "退出课程" }).click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "summary", "interrupting the summary does not start review");
    await demoPage.getByRole("button", { name: "继续上课", exact: true }).click();
    await demoPage.locator("#subtitle").getByText(/今天我们学了/).waitFor();
    while (await demoSkip.isEnabled()) await demoSkip.click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "review-word", "skipping Nancy's final summary line leads directly to the first review question");
    await demoPicker.selectOption({ label: "复盘 · 语法自评" });
    await demoSkip.click();
    await demoPage.getByRole("button", { name: "会用了" }).click();
    while (await demoSkip.isEnabled()) await demoSkip.click();
    await demoPage.getByRole("button", { name: "完成本节" }).click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "done");
    await demoPicker.selectOption({ label: "选择级别" });
    await demoPage.getByRole("button", { name: "继续上次" }).click();
    assert.equal(await demoPage.locator("#app").getAttribute("data-screen"), "word", "demo does not overwrite saved progress");
    await demoPage.close();

    const topicsPage = await browser.newPage({ locale: "zh-CN", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    try {
      await topicsPage.addInitScript(() => {
        localStorage.setItem("ai-chinese-hsk-part1-01", JSON.stringify({ version: 4, index: 1, muted: true }));
      });
      await topicsPage.goto(`${demoUrl}&from=hsk&resume=1`);
      const button = (name) => topicsPage.getByRole("button", { name, exact: true });
      const action = (name) => topicsPage.locator(`#desk-area [data-action="${name}"]`);
      const section = (name) => topicsPage.locator(`#app[data-screen="${name}"]`).waitFor();
      const topic = (n) => topicsPage.locator(`.topic-toggle[data-option="${n}"]`);
      const boardTopics = () => topicsPage.locator(".overview-notes strong").allTextContents();
      const savedProgress = () => topicsPage.evaluate(() => localStorage.getItem("ai-chinese-hsk-part1-01"));
      const originalProgress = await savedProgress();
      const skip = topicsPage.locator("#skip-line");
      const skipVoice = async () => {
        while (await skip.isEnabled()) await skip.click();
      };
      const choose = (n) => action("choose").filter({ visible: true }).nth(n).click();
      const finishPreview = async () => {
        await section("review-end");
        await skipVoice();
        await button("返回本节预览").click();
        await section("door");
        assert.equal(await savedProgress(), originalProgress);
      };
      await button("选择课程").click();
      await button("Part 1 课文：在饭店").click();
      const startBox = await action("start-selected").boundingBox();
      const teacherBox = await topicsPage.locator(".teacher-idle").boundingBox();
      const courseBox = await action("courses").boundingBox();
      assert.ok(await action("resume").isVisible());
      assert.ok(Math.abs(courseBox.x + courseBox.width / 2 - (startBox.x + startBox.width / 2)) < 1);
      assert.equal(await topicsPage.getByRole("checkbox", { checked: true }).count(), 3);
      assert.equal(await action("start-selected").textContent(), "开始上课");
      assert.equal(await topic(2).evaluate((el) => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
      await topic(1).tap();
      assert.equal(await action("start-selected").textContent(), "开始上课");
      await topic(3).tap();
      assert.equal(await topic(2).getAttribute("aria-checked"), "true");
      assert.equal(await action("resume").count(), 0, "a custom selection cannot resume the previous full lesson");
      const picker = topicsPage.locator("#demo-location");
      const skippedWord = picker.locator("option").filter({ hasText: /^生词 ·/ }).first();
      const wordJump = await skippedWord.getAttribute("value");
      const summaryJump = await picker.locator("option").filter({ hasText: /^下课总结$/ }).getAttribute("value");
      assert.ok(await skippedWord.isDisabled());
      await picker.evaluate((el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, wordJump);
      await section("door");
      assert.equal(await picker.inputValue(), "door");
      assert.equal(await action("start-selected").textContent(), "开始上课");
      assert.deepEqual(await action("start-selected").boundingBox(), startBox);
      assert.deepEqual(await topicsPage.locator(".teacher-idle").boundingBox(), teacherBox);
      assert.ok(await skip.isDisabled(), "sampling topics never starts narration");
      assert.equal(await savedProgress(), originalProgress);
      await topicsPage.screenshot({ path: path.join(output, "390-grammar-selected.png"), scale: "css" });

      await action("start-selected").click();
      await section("overview");
      assert.deepEqual(await boardTopics(), ["语法"]);
      assert.match(await topicsPage.locator("#subtitle").textContent(), /是……的/);
      await skipVoice();
      await button("进入语法").click();
      await section("grammar-intro");
      assert.equal(await topicsPage.locator(".progress-label strong").textContent(), "Part 1 · 1/1");
      assert.ok(await skippedWord.isDisabled());
      await skipVoice();
      for (const step of ["example", "example", "example", "explain"]) {
        await action("next").click();
        await section(step);
        await skipVoice();
      }
      await action("next").click();
      for (const step of grammarExercises) {
        await section(step.type);
        await skipVoice();
        if (step.kind === "order") {
          for (const n of step.order) await topicsPage.locator(`[data-action="add-tile"][data-option="${n}"]`).click();
          await action("submit-tiles").click();
        } else await choose(step.answer);
        if (step === grammarExercises.at(-1)) assert.equal(await action("next").textContent(), "听老师总结");
        await action("next").click();
      }
      await section("summary");
      assert.deepEqual(await boardTopics(), ["语法"]);
      assert.match(await topicsPage.locator("#subtitle").textContent(), /昨天来的/);
      await skipVoice();
      await section("review-grammar");
      await skipVoice();
      await button("懂了但不熟").click();
      for (const step of grammarExercises.slice(0, 2)) {
        await section("review-choice");
        await choose(step.answer);
        await action("next").click();
      }
      await finishPreview();
      assert.equal(await topic(2).getAttribute("aria-checked"), "true");
      assert.equal(await savedProgress(), originalProgress);

      await picker.selectOption(summaryJump);
      await section("summary");
      assert.deepEqual(await boardTopics(), ["语法"], "demo jump keeps the selected topics");
      await skipVoice();
      await section("review-grammar");
      await skipVoice();
      await button("会用了").click();
      await finishPreview();
      assert.equal(await topicsPage.getByRole("checkbox", { checked: true }).count(), 1);
      assert.equal(await topic(2).getAttribute("aria-checked"), "true");

      await topic(2).press("Space");
      assert.equal(await action("start-selected").textContent(), "开始上课");
      assert.ok(await action("start-selected").isDisabled());
      assert.deepEqual(await action("start-selected").boundingBox(), startBox);
      await action("start-selected").evaluate((el) => el.click());
      await section("door");
      assert.equal(await topicsPage.getByRole("checkbox", { checked: true }).count(), 0);
      assert.equal(await savedProgress(), originalProgress);
      await topic(3).tap();
      assert.ok(await action("start-selected").isEnabled());
      await topic(1).tap();
      assert.equal(await action("start-selected").textContent(), "开始上课");
      await action("start-selected").click();
      assert.deepEqual(await boardTopics(), ["生词", "课文"]);
      await skipVoice();
      await action("next").click();
      for (const word of words) {
        await section("word");
        assert.equal(await topicsPage.locator("#lesson-heading").textContent(), word.zh);
        await skipVoice();
        await action("next").click();
      }
      for (const answer of [1, ...vocabularyExercises.map(({ answer }) => answer)]) {
        await skipVoice();
        await choose(answer);
        await action("next").waitFor();
        await skipVoice();
        await action("next").click();
      }
      await section("listen");
      assert.equal(await topicsPage.locator(".progress-label strong").textContent(), "Part 1 · 2/2");
      await skipVoice();
      await action("hear").click();
      await button("收起").click();
      await action("next").click();
      for (const { answer } of [...questions, ...extraQuestions]) {
        await section("question");
        await skipVoice();
        await choose(answer);
        await action("next").waitFor();
        await skipVoice();
        await action("next").click();
      }
      for (const _ of lines) {
        await section("line");
        await skipVoice();
        await action("next").click();
      }
      await section("summary");
      assert.deepEqual(await boardTopics(), ["生词", "课文"]);
      await skipVoice();
      for (const { answer } of reviewWords) {
        await section("review-word");
        await skipVoice();
        await choose(answer);
        await action("review-next-word").waitFor();
        await skipVoice();
        await action("review-next-word").click();
      }
      await section("review-question");
      await skipVoice();
      await button("查看对话原文").click();
      await button("返回题目").click();
      await choose(questions[0].answer);
      await action("next").waitFor();
      await skipVoice();
      await action("next").click();
      await finishPreview();
      assert.equal(await topicsPage.getByRole("checkbox", { checked: true }).count(), 2);
      assert.equal(await topic(2).getAttribute("aria-checked"), "false");

      await topic(2).tap();
      assert.equal(await topicsPage.getByRole("checkbox", { checked: true }).count(), 3);
      assert.ok(await action("resume").isVisible());
      assert.ok(await skippedWord.isEnabled());
      assert.equal(await action("start-selected").textContent(), "开始上课");
      await action("start-selected").click();
      assert.deepEqual(await boardTopics(), ["生词", "语法", "课文"]);
      assert.match(await topicsPage.locator("#subtitle").textContent(), /分三步/);
      assert.equal(await topicsPage.evaluate(() => JSON.parse(localStorage.getItem("ai-chinese-hsk-part1-01")).index), 0);
    } finally {
      await topicsPage.close();
    }

    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      const page = await browser.newPage({ locale: "zh-CN", viewport, offline: true, reducedMotion: "reduce" });
      await page.addInitScript(() => {
        const key = "ai-chinese-hsk-part1-01";
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 4, index: 1, muted: true }));
      });
      await page.goto(url);
      const course = page.locator("#course-trigger");
      const directory = page.getByRole("dialog", { name: "课程目录" });
      const settings = page.getByRole("button", { name: "设置", exact: true });
      const [c, s] = await Promise.all([course.boundingBox(), settings.boundingBox()]);
      assert.ok(Math.abs(c.x + c.width / 2 - viewport.width / 2) < 1, "course button is centered on the phone");
      assert.equal(c.y + c.height / 2, s.y + s.height / 2, "settings and courses share one row");
      assert.ok(s.x >= c.x + c.width && s.x + s.width <= viewport.width);
      await page.screenshot({ path: path.join(output, `${viewport.width}-course-header.png`) });
      await course.click();
      const d = await directory.boundingBox();
      assert.ok(d.y >= c.y + c.height && d.y + d.height <= viewport.height);
      assert.equal(await directory.locator(".course-lesson[open] summary").textContent(), "第 1 课");
      await page.screenshot({ path: path.join(output, `${viewport.width}-course-directory.png`) });
      await directory.getByText("第 5 课", { exact: true }).click();
      const lastPart = directory.getByRole("button", { name: "Part 5 暂未开放" });
      await lastPart.scrollIntoViewIfNeeded();
      const lastPartBox = await lastPart.boundingBox();
      assert.ok(lastPartBox.y + lastPartBox.height <= viewport.height);
      await lastPart.click();
      await directory.waitFor({ state: "hidden" });
      assert.equal(await page.locator("#course-path").textContent(), "HSK 1 · 第 5 课 · Part 5");
      assert.ok(await page.locator('[data-action="start-selected"]').isDisabled());
      await course.click();
      assert.equal(await lastPart.getAttribute("aria-pressed"), "true");
      await course.click();
      await directory.waitFor({ state: "hidden" });
      await course.click();
      await page.mouse.click(viewport.width / 2, viewport.height - 20);
      await directory.waitFor({ state: "hidden" });
      await course.click();
      await settings.click();
      await directory.waitFor({ state: "hidden" });
      assert.equal(await settings.getAttribute("aria-expanded"), "true");
      await page.screenshot({ path: path.join(output, `${viewport.width}-mode-settings.png`) });
      await page.keyboard.press("Escape");
      assert.equal(await settings.getAttribute("aria-expanded"), "false");
      await settings.click();
      await page.getByRole("link", { name: "自己学", exact: true }).click();
      await page.getByRole("heading", { name: "Part 1 · 饭店对话" }).waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1")).mode), "self");
      await page.getByRole("link", { name: "切回 Nancy 课堂" }).click();
      const resume = page.getByRole("button", { name: "继续上次", exact: true });
      await resume.waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("hsk-learning-mode-v1")).mode), "teacher");
      await resume.click();
      await page.locator('#app[data-screen="word"]').waitFor();
      await page.close();
    }

    const motionContext = await browser.newContext({
      offline: true, reducedMotion: "no-preference", viewport: { width: 390, height: 844 }
    });
    const motionPage = await motionContext.newPage();
    await motionPage.addInitScript(() => { Math.random = () => 0; });
    await motionPage.goto(demoUrl);
    await motionPage.waitForFunction(() => {
      const video = document.querySelector("#teacher-welcome");
      return video.closest(".stage").dataset.welcomeVideo === "true" && !video.paused && video.currentTime > 1.5;
    });
    assert.ok(await motionPage.locator("#teacher-welcome").evaluate((video) => video.muted && !video.loop));
    assert.ok(await motionPage.locator("#speech").evaluate((audio) => audio.paused));
    await motionPage.screenshot({ path: path.join(output, "390-nancy-welcome.png") });
    await motionPage.waitForFunction(() => {
      const video = document.querySelector("#teacher-welcome");
      return video.ended && !video.closest(".stage").hasAttribute("data-welcome-video");
    });
    await motionPage.reload();
    await motionPage.waitForFunction(() => document.querySelector("#stage").dataset.welcomeVideo === "true");
    const isMoving = () => motionPage.waitForFunction(() => {
      const video = document.querySelector("#teacher-motion");
      return video.closest(".stage").dataset.teacherVideo === "true" && !video.paused && video.currentTime > 0;
    });
    await motionPage.getByRole("button", { name: "进入教室", exact: true }).click();
    assert.ok(await motionPage.locator("#teacher-welcome").evaluate((video) =>
      video.paused && !video.closest(".stage").hasAttribute("data-welcome-video")
    ), "entering class interrupts the welcome animation");
    await isMoving();
    await motionPage.getByRole("button", { name: "跳过这句", exact: true }).click();
    assert.match(await motionPage.locator("#subtitle").textContent(), /先选一个级别/);
    assert.ok(await motionPage.locator("#speech").evaluate((audio) => audio.src.endsWith("welcome-1.wav")));
    assert.ok(await motionPage.locator("#desk-tray").evaluate((el) => el.inert));
    const motionSettings = motionPage.getByRole("button", { name: "设置", exact: true });
    await motionSettings.click();
    await motionPage.getByRole("button", { name: "静音", exact: true }).click();
    await motionSettings.click();
    await motionPage.getByRole("button", { name: "选择级别", exact: true }).click();
    const center = await motionPage.locator("#teacher-motion").evaluate((video) => video.getBoundingClientRect().toJSON());
    await motionPage.evaluate(() => {
      window.teacherPositions = [];
      const video = document.querySelector("#teacher-motion");
      function sample() {
        if (document.querySelector("#app[data-sideboard]")) {
          window.teacherPositions.push(video.getBoundingClientRect().toJSON());
        }
        if (window.teacherPositions.length < 45) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await motionPage.getByRole("button", { name: "体验 HSK · Part 1", exact: true }).click();
    await isMoving();
    assert.ok(await motionPage.locator("#speech").evaluate((el) => el.paused), "muted narration must not play audio");
    assert.ok(await motionPage.locator("#desk-tray").evaluate((el) => el.inert), "actions wait for the silent narration");
    await motionPage.waitForFunction(() => window.teacherPositions.length === 45);
    const positions = await motionPage.evaluate(() => window.teacherPositions);
    const end = positions.at(-1);
    assert.ok(end.x > center.x + 60, "Nancy moves right to make space for the outline");
    assert.ok(positions.some(({ x }) => x > center.x + 8 && x < end.x - 8), "Nancy passes through intermediate positions");
    assert.ok(positions.every(({ y, width, height }) =>
      Math.abs(y - center.y) < 1 && Math.abs(width - center.width) < 1 && Math.abs(height - center.height) < 1
    ), "Nancy's position changes only along the horizontal axis");
    await motionPage.getByRole("button", { name: "开始学生词", exact: true }).click();
    await motionSettings.click();
    await motionPage.getByRole("button", { name: "开启声音", exact: true }).click();
    await motionSettings.click();
    await motionPage.locator('#desk-tray[data-open="true"]').waitFor();
    await motionPage.getByRole("button", { name: "听范读", exact: true }).click();
    await motionPage.waitForFunction(() => {
      const audio = document.querySelector("#speech");
      return audio.src.endsWith("read-renshi-0.wav") && !audio.paused;
    });
    await motionPage.getByRole("button", { name: "跟读（演示）", exact: true }).click();
    assert.equal(await motionPage.locator(".practice-report").count(), 0);
    await motionPage.getByRole("heading", { name: "Nancy 的发音提示" }).waitFor();
    assert.ok(await motionPage.locator("#speech").evaluate((el) => el.paused));
    await motionPage.evaluate(() => { Math.random = () => 0.99; });
    await motionPage.getByRole("button", { name: "再读一次" }).click();
    assert.equal(await motionPage.locator(".practice-report").count(), 0);
    await motionPage.getByRole("heading", { name: "读音准确" }).waitFor();
    assert.ok(await motionPage.locator("#speech").evaluate((el) => el.paused));
    await motionContext.close();

    const fallbackPage = await browser.newPage({ locale: "zh-CN", reducedMotion: "no-preference", offline: true });
    await fallbackPage.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        return this.tagName === "VIDEO" ? Promise.reject(new Error("No video decoder")) : play.call(this);
      };
    });
    await fallbackPage.goto(url);
    await fallbackPage.getByRole("button", { name: "进入教室", exact: true }).click();
    await fallbackPage.waitForFunction(() => {
      const image = document.querySelector("#teacher-fallback");
      return !image.hidden && image.complete && image.naturalWidth > 0;
    });
    await fallbackPage.close();

    const blankVideoPage = await browser.newPage({ locale: "zh-CN",
      reducedMotion: "no-preference", offline: true, viewport: { width: 390, height: 844 }
    });
    await blankVideoPage.goto(url);
    // Simulate a browser reporting video playback without compositing its image.
    await blankVideoPage.addStyleTag({ content: "#teacher-motion { opacity: 0 !important; }" });
    const idle = await blankVideoPage.locator(".teacher-idle").boundingBox();
    const face = { x: idle.x + idle.width * .39, y: idle.y + idle.height * .14, width: 80, height: 76 };
    await blankVideoPage.getByRole("button", { name: "进入教室", exact: true }).click();
    await blankVideoPage.locator("#stage[data-teacher-video=true]").waitFor();
    const duringPlayback = await blankVideoPage.screenshot({ clip: face });
    await blankVideoPage.locator("#stage").evaluate((stage) => { delete stage.dataset.teacherVideo; });
    const still = await blankVideoPage.screenshot({ clip: face });
    assert.ok(still.equals(duringPlayback), "Nancy remains visible even when a playing video is not drawn");
    await blankVideoPage.evaluate(() => document.querySelector("#teacher-motion").pause());
    await blankVideoPage.locator("#teacher-fallback").waitFor({ timeout: 3000 });
    await blankVideoPage.getByRole("button", { name: "选择级别", exact: true }).click();
    assert.equal(await blankVideoPage.locator("#teacher-fallback").isVisible(), false);
    assert.ok(await blankVideoPage.locator(".teacher-idle").isVisible());
    await blankVideoPage.close();

    await Promise.all([{ width: 390, height: 844 }, { width: 320, height: 568 }].map(async (viewport) => {
      const context = await browser.newContext({ viewport, offline: true, reducedMotion: "reduce", hasTouch: viewport.width === 320 });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("requestfailed", (request) => {
        if (request.failure()?.errorText !== "net::ERR_ABORTED") errors.push(request.url());
      });
      await page.addInitScript(() => {
        window.micCalls = 0;
        navigator.mediaDevices.getUserMedia = () => {
          window.micCalls++;
          return Promise.reject(new Error("Microphone must never be requested"));
        };
        if (!localStorage.getItem("ai-chinese-hsk-part1-01")) {
          localStorage.setItem("ai-chinese-hsk-part1-01", JSON.stringify({ index: null, muted: true }));
        }
        Math.random = () => 0;
      });
      await page.clock.install();
      await page.goto(demoUrl);
      const button = (name) => page.getByRole("button", { name, exact: true });
      const rawClick = async (name) => {
        const settings = button("设置");
        const playback = ["静音", "开启声音", "字幕语言"].includes(name);
        if (playback && await settings.getAttribute("aria-expanded") === "false") await settings.click();
        await button(name).click();
        if (playback && name !== "字幕语言" && await settings.getAttribute("aria-expanded") === "true") await settings.click();
      };
      const advance = () => page.clock.runFor(12000);
      const click = async (name) => { await rawClick(name); await advance(); };
      const section = (id) => page.locator(`#app[data-screen=${id}]`).waitFor();
      const choice = async (i) => { await page.locator(`[data-action=choose][data-option="${i}"]`).click(); await advance(); };
      const addTile = (i) => page.locator(`[data-action=add-tile][data-option="${i}"]`).click();
      const teacherBox = () => page.locator(".teacher-idle").boundingBox();
      const teacherOnstage = async () => {
        assert.ok(await page.locator(".teacher-idle").isVisible());
        const { x, width } = await teacherBox();
        assert.ok(x + width * 0.54 < viewport.width && x + width * 0.54 > 0, "Nancy's face remains in view");
      };
      const sameScaleAndHeight = (first, next) => {
        for (const key of ["y", "width", "height"]) assert.ok(Math.abs(next[key] - first[key]) < 1, `Nancy's ${key} stays fixed at ${viewport.width}px`);
      };
      const capture = async (name) => {
        await page.locator('#desk-tray[data-open="true"]').waitFor();
        const layout = await page.evaluate(() => {
          const frame = (sel) => document.querySelector(sel).getBoundingClientRect();
          const note = document.querySelector("#board-gloss:not([hidden])");
          const player = document.querySelector("#dialogue-player:not([hidden])");
          const teacher = frame(".teacher-idle");
          const face = { left: teacher.left + teacher.width * 0.36, top: teacher.top + teacher.height * 0.15 };
          return [
            document.documentElement.scrollWidth <= innerWidth,
            frame("#desk-area").bottom <= innerHeight + 1,
            frame(".stage-caption").bottom <= frame("#desk-area").top + 1,
            !player || (frame(".stage-caption").bottom <= player.getBoundingClientRect().top + 1 &&
              player.getBoundingClientRect().bottom <= frame("#desk-area").top + 1),
            !document.querySelector("#app:is([data-sideboard], [data-screen=grammar-order])") ||
              frame("#board-copy").bottom <= frame("#desk-area").top + 1,
            !note || note.getBoundingClientRect().right < face.left || note.getBoundingClientRect().bottom < face.top,
          ];
        });
        await page.screenshot({ path: path.join(output, `${viewport.width}-${name}.png`) });
        assert.ok(layout.every(Boolean), `${viewport.width} / ${name}: ${layout}`);
      };

      const entryTeacher = await teacherBox();
      const desk = await page.locator(".student-desk").boundingBox();
      assert.ok(Math.abs(desk.y + desk.height - viewport.height - 18) < 1);
      await rawClick("进入教室");
      await section("welcome");
      assert.equal(await page.locator("#desk-tray").evaluate((el) => el.inert), true);
      await advance();
      await capture("welcome");
      sameScaleAndHeight(entryTeacher, await teacherBox());
      await click("选择级别");
      await section("levels");
      assert.ok(await button("HSK 3").isDisabled());
      await capture("levels");
      sameScaleAndHeight(entryTeacher, await teacherBox());
      await rawClick("体验 HSK · Part 1");
      await section("overview");
      assert.equal(await page.locator(".overview-notes li:visible").count(), 1);
      assert.equal(await page.locator("#desk-tray").evaluate((el) => el.inert), true);
      await page.clock.runFor(4000);
      assert.equal(await page.locator(".overview-notes li:visible").count(), 2);
      const skip = button("跳过这句");
      const skipBox = await skip.boundingBox();
      const appBox = await page.locator("#app").boundingBox();
      assert.ok(skipBox.y + skipBox.height <= appBox.y, "the narrow tools sit above the phone stage");
      assert.equal(await page.locator("#app #skip-line").count(), 0);
      await page.screenshot({ path: path.join(output, `${viewport.width}-skip-line.png`) });
      await rawClick("跳过这句");
      assert.equal(await page.locator(".overview-notes li:visible").count(), 3);
      assert.equal(await page.locator("#desk-tray").evaluate((el) => el.inert), true);
      assert.match(await page.locator("#subtitle").textContent(), /最后听/);
      await rawClick("跳过这句");
      assert.ok(await skip.isDisabled());
      assert.equal(await page.locator("#desk-tray").evaluate((el) => el.inert), false);
      assert.equal(await page.locator("#subtitle").textContent(), "");
      await capture("overview");
      const overviewTeacher = await teacherBox();
      sameScaleAndHeight(entryTeacher, overviewTeacher);
      assert.ok(overviewTeacher.x > entryTeacher.x + 60);
      await click("开始学生词");
      await capture("word");
      const sideTeacher = await teacherBox();
      sameScaleAndHeight(overviewTeacher, sideTeacher);
      assert.ok(Math.abs(sideTeacher.x - overviewTeacher.x) < 1);
      assert.equal(await page.locator(".board-picture").count(), 1);
      assert.equal(await page.locator("#board-gloss, #board-copy [data-action=gloss]").count(), 0);
      assert.equal(voice[words[0].sample].length, 1);

      await rawClick("跟读（演示）");
      assert.match(await page.locator("#subtitle").textContent(), /跟着读/);
      assert.equal(await page.locator("#board-gloss:visible").count(), 0);
      assert.equal(await page.locator(".practice-report").count(), 0);
      await page.clock.runFor(1600);
      assert.equal(await page.locator("#subtitle").textContent(), "");
      await advance();
      const target = page.locator(".pronunciation-cell[data-focus]");
      assert.equal(await target.locator("rt").textContent(), "shi");
      assert.match(await page.locator(".report-tip strong").textContent(), /「识」 · 轻声/);
      assert.equal(await page.locator(".report-tip p").count(), 0, "word feedback does not add a spoken or written explanation");
      assert.equal(await page.locator(".report-gloss").count(), 0);
      await capture("feedback");
      // A different correction draw should still coach the sound from the previous attempt.
      await page.evaluate(() => { Math.random = () => 0.55; });
      await click("再读一次");
      assert.equal(await target.locator("rt").textContent(), "shi");
      assert.equal(await page.evaluate(() => window.micCalls), 0);
      await click("继续");
      await page.evaluate(() => { Math.random = () => 0.99; });
      for (const word of words.slice(1)) {
        assert.equal(await page.locator("#lesson-heading").textContent(), word.zh);
        assert.equal(await page.locator("#board-gloss, #board-copy [data-action=gloss]").count(), 0);
        await rawClick("跟读（演示）");
        await rawClick("跳过等待");
        await page.getByRole("heading", { name: "读音准确" }).waitFor();
        assert.equal(await page.locator(".report-gloss").count(), 0);
        assert.equal(await page.locator("#board-gloss:visible").count(), 0);
        await capture(`word-report-${word.id}`);
        await click("继续");
      }
      await page.evaluate(() => { Math.random = () => 0.55; });
      await section("meaning");
      await choice(0);
      await click("再选一次");
      await choice(1);
      await click("下一题");
      await section("vocab-choice");
      assert.match(await page.locator(".progress-label").textContent(), /生词/);
      assert.equal(await page.locator("#lesson-heading").textContent(), "出租车");
      assert.equal(await page.locator(".vocab-pinyin").textContent(), "chūzūchē");
      assert.deepEqual(await page.locator(".answers strong").allTextContents(), ["hotel; restaurant", "taxi cab", "college; university", "year"]);
      assert.ok(await page.locator(".vocab-picture").evaluate((image) => image.complete && image.naturalWidth > 0));
      assert.equal(await page.locator("#board-copy .meaning").count(), 0);
      const pictureTeacher = await teacherBox();
      const pictureWord = await page.locator(".vocab-word").boundingBox();
      sameScaleAndHeight(sideTeacher, pictureTeacher);
      assert.ok(Math.abs(pictureTeacher.x - sideTeacher.x) < 1);
      await capture("vocab-picture");
      if (viewport.width === 390) {
        await rawClick("开启声音");
        await rawClick("听范读");
        await page.waitForFunction(() => {
          const audio = document.querySelector("#speech");
          return audio.src.endsWith("read-chuzuche-0.wav") && !audio.paused;
        });
        assert.equal(await page.locator("#translation").textContent(), "");
        assert.equal(await page.locator(".answers strong:visible").count(), 4);
        await rawClick("静音");
      }
      await choice(0);
      assert.match(await page.locator(".desk-note").textContent(), /再想一想/);
      await click("再选一次");
      await choice(1);
      assert.match(await page.locator(".desk-note").textContent(), /答对了.*taxi cab/);
      await click("下一题");
      assert.equal(await page.locator("#lesson-heading").textContent(), "饭店");
      assert.equal(await page.locator(".vocab-pinyin").textContent(), "fàndiàn");
      assert.equal(await page.locator(".vocab-picture, #board-copy .meaning").count(), 0);
      const noPictureTeacher = await teacherBox();
      const noPictureWord = await page.locator(".vocab-word").boundingBox();
      sameScaleAndHeight(pictureTeacher, noPictureTeacher);
      assert.ok(Math.abs(noPictureTeacher.x - pictureTeacher.x) < 1, "Nancy stays on the right between vocabulary questions");
      assert.ok(Math.abs(noPictureWord.x - pictureWord.x) < 1 && Math.abs(noPictureWord.y - pictureWord.y) < 1,
        "both vocabulary questions anchor the word to the same point on the board");
      await rawClick("字幕语言");
      await rawClick("仅中文");
      assert.equal(await page.locator(".answers strong[lang=en]:visible").count(), 4);
      await capture("vocab-no-picture");
      await choice(3);
      assert.match(await page.locator(".desk-note").textContent(), /答对了.*hotel; restaurant/);
      assert.ok(Math.abs((await teacherBox()).x - noPictureTeacher.x) < 1, "the last answer feedback keeps Nancy on the right");
      await rawClick("字幕语言");
      await rawClick("中文 + English");
      await click("进入语法");
      const centeredTeacher = await teacherBox();
      sameScaleAndHeight(sideTeacher, centeredTeacher);
      assert.ok(Math.abs(centeredTeacher.x - entryTeacher.x) < 1);
      await click("听第一句");
      await section("example");
      await capture("example");
      assert.equal(await page.locator("#board-gloss, #board-copy [data-action=gloss]").count(), 0);
      await click("跟读（演示）");
      await capture("example-feedback");
      assert.equal(await page.locator(".pronunciation-cell").count(), 8);
      assert.ok(await page.locator(".report-body").evaluate((el) =>
        getComputedStyle(el).overflowY === "auto" && el.nextElementSibling.matches(".report-actions")));
      assert.equal(await page.evaluate(() => window.micCalls), 0);
      if (viewport.width === 390) {
        await rawClick("开启声音");
        await page.locator(".practice-report").getByRole("button", { name: "听范读" }).click();
        await page.waitForFunction(() => document.querySelector("#speech").src.endsWith("read-grammar-0.wav"));
        await rawClick("静音");
        await advance();
      }
      await click("继续");
      await rawClick("跟读（演示）");
      await rawClick("跳过等待");
      assert.match(await page.locator("#subtitle").textContent(), /第二声|读轻一点/);
      assert.equal(await page.locator(".practice-report").count(), 0);
      await rawClick("跳过这句");
      assert.match(await page.locator("#subtitle").textContent(), /我们不是在学校认识的/);
      await rawClick("跳过这句");
      assert.ok(await skip.isDisabled());
      await capture("example2-feedback");
      await click("继续");
      await click("跟读（演示）");
      await capture("example3-feedback");
      await rawClick("继续");
      await section("explain");
      const activeExample = page.locator('.chalk-line[aria-current="true"]');
      const chalkSummary = page.locator(".chalk-summary");
      assert.equal(await activeExample.locator("mark").textContent(), grammarBoard[0].focus);
      assert.equal(await chalkSummary.isVisible(), false);
      await page.screenshot({ path: path.join(output, `${viewport.width}-explain-playing.png`) });
      await rawClick("跳过这句");
      assert.equal(await activeExample.locator("mark").textContent(), grammarBoard[1].focus);
      assert.equal(await chalkSummary.isVisible(), false);
      await rawClick("跳过这句");
      assert.equal(await chalkSummary.isVisible(), false);
      await rawClick("跳过这句");
      await capture("explain");
      assert.equal(await page.locator(".chalk-line:visible").count(), 2);
      assert.equal(await activeExample.count(), 0);
      assert.ok(await chalkSummary.isVisible());
      assert.match(await chalkSummary.textContent(), /否定句要保留/);
      const lectureBox = await page.locator("#deep-board").boundingBox();
      const lectureDesk = await page.locator("#desk-area").boundingBox();
      assert.ok(lectureBox.y + lectureBox.height <= lectureDesk.y + 1);
      assert.ok(await page.locator("#deep-board").evaluate((el) => el.scrollTop <= 1),
        "the formula stays in view with the completed summary");
      await rawClick("再讲一遍");
      assert.equal(await chalkSummary.isVisible(), false);
      assert.equal(await activeExample.locator("mark").textContent(), grammarBoard[0].focus);
      await advance();
      assert.equal(await page.locator(".chalk-line button[data-action=sample]:visible").count(), 2);
      if (viewport.width === 390) {
        await rawClick("开启声音");
        await rawClick("听范读：这是在北京买的。");
        await page.waitForFunction(() => {
          const audio = document.querySelector("#speech");
          return audio.src.endsWith("board-place-0.wav") && !audio.paused;
        });
        await rawClick("静音");
      }
      await click("开始语法练习");
      await section("grammar-choice");
      await teacherOnstage();
      const grammarTeacher = await teacherBox();
      sameScaleAndHeight(sideTeacher, grammarTeacher);
      assert.ok(Math.abs(grammarTeacher.x - sideTeacher.x) < 1);
      assert.ok(await page.locator("#stage > #desk-tray .grammar-answers").isVisible());
      assert.equal(await page.locator(".exercise-prompt").evaluate((el) => getComputedStyle(el).fontSize), "18px");
      await capture("grammar-choice");
      await choice(0);
      assert.match(await page.locator(".grammar-note").textContent(), /再想一想/);
      await click("再试一次");
      await choice(1);
      assert.match(await page.locator(".grammar-note").textContent(), /答对了/);
      await click("下一题");
      await choice(0);
      await click("下一题");
      await section("grammar-judge");
      await teacherOnstage();
      assert.ok(Math.abs((await teacherBox()).x - grammarTeacher.x) < 1);
      assert.ok(await page.locator("#stage > #desk-tray .grammar-answers").isVisible());
      await capture("grammar-judge");
      await choice(0);
      assert.match(await page.locator(".grammar-note").textContent(), /判断正确/);
      await click("下一题");
      await choice(1);
      assert.match(await page.locator(".grammar-note").textContent(), /我们是昨天认识的/);
      assert.ok(await page.locator("#stage > #desk-tray .grammar-note").isVisible());
      assert.ok(Math.abs((await teacherBox()).x - grammarTeacher.x) < 1);
      await capture("grammar-judge-feedback");
      await click("下一题");
      await section("grammar-order");
      assert.ok((await teacherBox()).x > viewport.width, "Nancy leaves the blackboard clear for word ordering");
      assert.ok(await button("提交").isDisabled());
      assert.ok(await button("清空").isDisabled());
      await capture("grammar-order");
      await rawClick("字幕语言");
      await rawClick("仅中文");
      assert.ok(await page.locator(".order-target-chinese").isVisible());
      await rawClick("字幕语言");
      await rawClick("中文 + English");
      assert.ok(await page.locator(".order-target[lang=en]").isVisible());
      await addTile(0);
      assert.deepEqual(await page.locator(".order-line button").allTextContents(), ["他"]);
      await page.locator('[data-action="remove-tile"][data-option="0"]').click();
      assert.equal(await page.locator(".order-line button").count(), 0);
      for (const i of [0, 1, 2, 3, 4, 5, 6]) await addTile(i);
      const analysis = page.getByRole("region", { name: "作答结果" });
      await rawClick("提交");
      await analysis.waitFor();
      assert.ok(await skip.isDisabled(), "answer feedback does not start another narrated explanation");
      assert.equal(await page.evaluate(() => document.activeElement.id), "order-analysis-heading");
      assert.equal(await analysis.locator(".order-analysis-result").textContent(), "顺序再调整一下");
      assert.equal(await analysis.locator(".order-analysis-sentence strong").textContent(), "他是坐地铁来的。");
      assert.equal(await analysis.locator(".order-analysis-tip").count(), 0);
      assert.match(await analysis.evaluate((el) => getComputedStyle(el).backdropFilter), /blur/);
      await capture("grammar-order-retry");
      await click("再试一次");
      assert.equal(await analysis.isVisible(), false);
      assert.equal(await page.locator(".order-line button").count(), 7, "retry preserves the attempt for editing");
      await rawClick("清空");
      assert.ok(await button("提交").isDisabled());
      for (const i of grammarExercises[4].order) await addTile(i);
      await click("提交");
      assert.equal(await analysis.locator(".order-analysis-result").textContent(), "拼对了");
      await click("下一题");
      for (const i of grammarExercises[5].order) await addTile(i);
      await click("提交");
      assert.equal(await analysis.locator(".order-analysis-sentence strong").textContent(), "我们是在大学认识的。");
      await capture("grammar-order-complete");
      await click("进入课文");
      await teacherOnstage();
      const seek = page.getByRole("slider", { name: "对话播放进度" });
      const elapsed = page.locator("#dialogue-elapsed");
      const drag = async (from, to) => {
        const { x, y, width, height } = await seek.boundingBox();
        await page.mouse.move(x + 7 + (width - 14) * from, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + 7 + (width - 14) * to, y + height / 2, { steps: 5 });
        await page.mouse.up();
      };
      const audioAt = (clip, min, max, track = "dialogue") => page.waitForFunction(([clip, min, max, track]) => {
        const audio = document.querySelector("#speech");
        return audio.src.endsWith(`/${track}-${clip}.wav`) && !audio.paused && audio.currentTime >= min && audio.currentTime < max;
      }, [clip, min, max, track]);
      const reader = page.getByRole("region", { name: "课文原文" });
      const readerRows = reader.locator(".reader-line");
      await rawClick("课文原文");
      await reader.waitFor();
      assert.equal(await readerRows.count(), dialogueDurations.length);
      assert.equal(await reader.locator(".reader-aid:visible").count(), 0);
      assert.ok(await button("听全文").isDisabled());
      assert.ok((await teacherBox()).x >= viewport.width);
      await rawClick("拼音");
      assert.equal(await reader.locator('[lang="zh-Latn"]:visible').count(), dialogueDurations.length);
      assert.equal(await reader.locator('[lang="en"]:visible').count(), 0);
      await rawClick("翻译");
      assert.equal(await reader.locator('[lang="en"]:visible').count(), dialogueDurations.length);
      assert.ok(await reader.evaluate((el) => {
        const { top, bottom, left, right } = el.getBoundingClientRect();
        const title = document.querySelector("#lesson-heading").getBoundingClientRect();
        return top >= title.bottom && bottom <= innerHeight && left >= 0 && right <= innerWidth;
      }), "reader stays on the board and inside the viewport");
      await page.screenshot({ path: path.join(output, `${viewport.width}-reader-aids.png`) });
      await rawClick("拼音");
      assert.equal(await reader.locator('[lang="zh-Latn"]:visible').count(), 0);
      assert.equal(await reader.locator('[lang="en"]:visible').count(), dialogueDurations.length);
      await rawClick("翻译");
      await rawClick("收起");
      assert.equal(await reader.isVisible(), false);
      assert.ok(await button("看一遍对话").isVisible(), "opening the reader does not complete the listening task");
      if (viewport.width === 390) {
        await rawClick("开启声音");
        await capture("dialogue-ready");
        assert.equal(await seek.inputValue(), "0");
        await rawClick("听课文");
        await audioAt(0, .3, 1.2);
        await rawClick("课文原文");
        await readerRows.nth(2).getByRole("button").click();
        await audioAt(2, 0, 1.2);
        assert.equal(await readerRows.nth(2).getByRole("button").getAttribute("aria-current"), "true");
        await rawClick("跳过这句");
        assert.equal(await reader.locator("[data-playing]").count(), 0, "single-sentence play does not advance");
        assert.ok(await page.locator("#speech").evaluate((audio) => audio.paused && audio.src.endsWith("dialogue-2.wav")));
        await rawClick("听全文");
        await audioAt(0, 0, 1.2);
        await rawClick("暂停");
        assert.equal(await reader.locator("[data-playing]").count(), 0);
        await rawClick("继续播放");
        for (let i = 0; i < dialogueDurations.length; i++) {
          assert.equal(await readerRows.nth(i).getByRole("button").getAttribute("aria-current"), "true");
          if (i === 1) await page.screenshot({ path: path.join(output, "390-reader-playing.png") });
          await rawClick("跳过这句");
        }
        assert.equal(await reader.locator("[data-playing]").count(), 0);
        await page.keyboard.press("Escape");
        assert.equal(await reader.isVisible(), false);
        assert.ok(Number(await seek.inputValue()) > 0 && Number(await seek.inputValue()) < dialogueDurations[0]);
        await rawClick("听课文");
        await audioAt(0, .25, 2.4);
        assert.ok(await seek.isVisible());
        for (let i = 0; i < 4; i++) {
          assert.ok(await page.locator("#speech").evaluate((audio, index) => audio.src.endsWith(`dialogue-${index}.wav`), i));
          await rawClick("跳过这句");
        }
        assert.equal(await page.locator("#desk-tray").evaluate((el) => el.inert), false);
        await button("开始答题").waitFor({ timeout: 10000 });
        assert.equal(await seek.inputValue(), await seek.getAttribute("max"));
        assert.equal(await elapsed.textContent(), "0:12");
        await capture("dialogue-complete");
        await drag(1, 0.4);
        await audioAt(1, 1.2, 2.8);
        assert.match(await page.locator("#subtitle").textContent(), /坐出租车/);
        await drag(0.4, 0.72);
        await audioAt(3, 0.05, 2);
        assert.match(await page.locator("#subtitle").textContent(), /和朋友一起/);
        await page.screenshot({ path: path.join(output, "390-dialogue-playing.png") });
        await seek.press("End");
        await button("开始答题").waitFor();
        await rawClick("静音");
      } else {
        assert.equal(await seek.isVisible(), false);
        await rawClick("开启声音");
        await rawClick("听课文");
        const { x, y, width, height } = await seek.boundingBox();
        const touch = await context.newCDPSession(page);
        const point = (fraction) => ({ x: x + 7 + (width - 14) * fraction, y: y + height / 2 });
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0.03)] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(0.35)] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForFunction(() => {
          const audio = document.querySelector("#speech");
          return audio.src.endsWith("dialogue-1.wav") && !audio.paused && audio.currentTime > 0.5;
        });
        await touch.detach();
        await rawClick("静音");
        await reader.waitFor();
        assert.equal(await seek.isVisible(), false);
        await page.screenshot({ path: path.join(output, "320-transcript.png") });
        await rawClick("收起");
      }
      await click("开始答题");
      await section("question");
      assert.equal(await button("课文原文").count(), 0, "the full reader is not a question tool");
      await teacherOnstage();
      await choice(0);
      await rawClick("查看对话原文");
      await page.getByRole("region", { name: "对话原文" }).waitFor();
      await rawClick("返回题目");
      assert.match(await page.locator(".desk-note").textContent(), /留意是谁坐出租车/);
      await rawClick("再选一次");
      await rawClick("开启声音");
      assert.equal(await page.locator("#lesson-heading").textContent(), "王一雪他们怎么来的？");
      assert.equal(await seek.inputValue(), "0", "the first question can replay from the start");
      await capture("question");
      await teacherOnstage();
      assert.ok(await page.locator("#stage > #desk-tray .answers").isVisible());
      const questionTeacher = await teacherBox();
      assert.ok(Math.abs(questionTeacher.x - sideTeacher.x) < 1);
      await rawClick("重听对话");
      await audioAt(0, 0, 1.5);
      await drag(0.03, 0.72);
      await audioAt(3, 0.05, 2);
      await drag(0.72, 0.4);
      await audioAt(1, 1.2, 2.8);
      await capture("question-playing");
      assert.equal(await page.locator("#lesson-heading").textContent(), "王一雪他们怎么来的？");
      assert.ok(await page.locator("[data-option='1']").isEnabled());
      assert.deepEqual(await teacherBox(), questionTeacher);
      await rawClick("暂停对话");
      assert.ok(await page.locator("#speech").evaluate((audio) => audio.paused));
      await rawClick("重听对话");
      await audioAt(1, 1.2, 2.95);
      await page.locator("[data-option='1']").click();
      await page.waitForFunction(() => document.querySelector("#speech").src.endsWith("text-ok-0-0.wav"));
      await rawClick("跳过这句");
      const retainedPosition = await seek.inputValue();
      await rawClick("下一题");
      assert.equal(await seek.isVisible(), false, "the player cannot interrupt Nancy's question");
      await rawClick("跳过这句");
      assert.equal(await page.locator("#lesson-heading").textContent(), "李先生怎么来的？");
      assert.equal(await seek.inputValue(), retainedPosition, "both questions use one timeline");
      await capture("question-2");
      await seek.press("End");
      assert.ok(await button("重听对话").isVisible());
      await rawClick("重听对话");
      await audioAt(0, 0, 1.5);
      await rawClick("静音");
      assert.ok(await page.locator(".answers").isVisible());
      await choice(0);
      await click("下一题");
      await rawClick("开启声音");
      const extraTrack = extraQuestions[0].track;
      assert.equal(await page.locator("#lesson-heading").textContent(), extraQuestions[0].zh);
      assert.equal(await seek.inputValue(), "0", "the new recording starts on its own timeline");
      const listeningAnswers = page.locator(".listening-answers .answer");
      const listeningPicture = page.locator(".listening-picture");
      assert.ok(await listeningPicture.evaluate((img) => img.complete && img.naturalWidth > 0));
      assert.deepEqual(await listeningAnswers.locator("strong").allTextContents(), Array.from(extraQuestions[0].options));
      const [a, b, c] = await Promise.all([0, 1, 2].map((i) => listeningAnswers.nth(i).boundingBox()));
      assert.ok(a.y === b.y && a.x < b.x && a.x === c.x && a.y < c.y, "listening answers appear in two columns");
      await capture("listening-date");
      await rawClick("重听对话");
      await audioAt(0, 0, 1.5, extraTrack);
      await drag(0.04, 0.82);
      await audioAt(3, 0.05, 2, extraTrack);
      await capture("listening-date-playing");
      const [pictureBox, listeningCaption] = await Promise.all([
        listeningPicture.boundingBox(), page.locator(".stage-caption").boundingBox(),
      ]);
      assert.ok(pictureBox.y + pictureBox.height <= listeningCaption.y, "the listening image stays above the subtitles");
      await rawClick("暂停对话");
      const savedExtraPosition = await seek.inputValue();
      await rawClick("静音");
      await choice(0);
      assert.match(await page.locator(".desk-note").textContent(), /哪一年、哪个月/);
      await click("再选一次");
      await choice(extraQuestions[0].answer);
      await click("下一题");
      assert.equal(await page.locator("#lesson-heading").textContent(), extraQuestions[1].zh);
      assert.equal(await listeningPicture.getAttribute("src"), `./assets/${extraQuestions[0].image}.webp`);
      assert.deepEqual(await listeningAnswers.locator("strong").allTextContents(), Array.from(extraQuestions[1].options));
      await rawClick("开启声音");
      assert.equal(await seek.inputValue(), savedExtraPosition, "the two extra questions share replay position");
      await capture("listening-place");
      await rawClick("静音");
      await choice(extraQuestions[1].answer);
      await click("逐句听读");
      assert.equal(await seek.isVisible(), false);
      await rawClick("跟读（演示）");
      await rawClick("退出课程");
      await rawClick("返回选课");
      await advance();
      assert.equal(await page.locator(".practice-report").count(), 0);
      if (viewport.width === 390) {
        await page.evaluate((inserted) => {
          const key = "ai-chinese-hsk-part1-01";
          const state = JSON.parse(localStorage.getItem(key));
          localStorage.setItem(key, JSON.stringify({ ...state, version: 2, index: state.index - inserted }));
        }, vocabularyExercises.length + extraQuestions.length);
      }
      await page.reload();
      await click("进入教室");
      await click("选择级别");
      await click("继续上次");
      await section("line");
      assert.equal(await page.locator("[data-action=gloss], #board-gloss").count(), 0);
      await page.evaluate(() => { Math.random = () => 0.99; });
      await click("跟读（演示）");
      await page.getByRole("heading", { name: "读音准确" }).waitFor();
      assert.equal(await page.locator(".report-gloss, .report-body").count(), 0, "no empty explanation on accurate lines without one");
      await capture("line-accurate-no-gloss");
      await click("继续");
      await click("下一句");
      await click("下一句");
      const lineGloss = button("查看讲解：和……一起");
      assert.equal(await lineGloss.getAttribute("aria-expanded"), "false");
      await lineGloss.focus();
      await lineGloss.press("Enter");
      assert.equal(await lineGloss.getAttribute("aria-expanded"), "true");
      const boardEnglish = page.locator("#board-gloss [lang=en]");
      const glossText = await boardEnglish.textContent();
      assert.match(glossText, /together with someone/);
      await lineGloss.click();
      assert.equal(await lineGloss.getAttribute("aria-expanded"), "false");
      await lineGloss.click();
      await capture("line-gloss");
      await rawClick("字幕语言");
      await rawClick("仅中文");
      assert.ok(await boardEnglish.isVisible(), "learner-language explanation is separate from subtitle language");
      assert.equal(await page.locator("#board-copy [data-english]:visible").count(), 0);
      await rawClick("查看讲解：和……一起");
      assert.equal(await page.locator("#board-gloss:visible").count(), 0);
      await rawClick("字幕语言");
      await rawClick("中文 + English");
      assert.ok(await page.locator("#board-copy [data-english]").isVisible());
      await click("跟读（演示）");
      await page.getByRole("heading", { name: "读音准确" }).waitFor();
      assert.equal(await page.locator(".report-gloss [lang=en]").textContent(), glossText);
      assert.equal(await page.locator(".pronunciation-cell[data-focus]").count(), 0);
      await capture("line-accurate-gloss");
      assert.equal(await page.evaluate(() => window.micCalls), 0);
      await rawClick("继续");
      await section("summary");
      await page.clock.runFor(7100);
      assert.equal(await page.locator("[data-action=gloss], #board-gloss, .report-gloss").count(), 0);
      assert.match(await page.locator("#board-copy").textContent(), /我们是坐出租车来的/);
      assert.match(await page.locator("#subtitle").textContent(), /现在一起复习/);
      assert.equal(await button("完成本节").count(), 0);
      await page.screenshot({ path: path.join(output, `${viewport.width}-summary.png`) });
      await advance();
      await section("review-word");
      await capture("review-word");
      const boardHeading = () => page.locator("#lesson-heading").textContent();
      assert.equal(await boardHeading(), "大学");
      assert.equal(await page.locator(".vocab-picture").getAttribute("src"), "./assets/daxue.webp");
      await choice(0);
      assert.match(await page.locator(".desk-note").textContent(), /校园/);
      await capture("review-word-retry");
      await click("继续");
      assert.equal(await boardHeading(), "出租车", "missed words go to the end of the queue");
      if (viewport.width === 390) {
        await rawClick("退出课程");
        await rawClick("返回选课");
        await page.reload();
        await click("进入教室");
        await click("选择级别");
        await click("继续上次");
        await section("review-word");
        assert.equal(await boardHeading(), "出租车", "resume keeps the vocabulary review queue");
      }
      await choice(reviewWords[1].answer);
      await click("继续");
      assert.equal(await boardHeading(), "大学");
      assert.match(await page.locator("#board-copy .eyebrow").textContent(), /再试一次/);
      await choice(0);
      await click("继续");
      assert.equal(await boardHeading(), "饭店", "A missed word is never immediately repeated, even if it is the last one");
      await choice(vocabularyExercises[1].answer);
      await click("继续");
      assert.equal(await boardHeading(), "大学");
      await choice(reviewWords[0].answer);
      await click("继续");
      await section("review-grammar");
      await capture("review-ratings");
      assert.ok(await page.locator(".review-ratings strong").evaluateAll((labels) =>
        labels.every((label) => label.getBoundingClientRect().height <= 25)), "each self-assessment label fits on one line");
      await click("没懂");
      await capture("review-help");
      await click("回看讲解");
      await section("review-explain");
      assert.equal(await page.locator(".chalk-line:visible").count(), 2);
      await capture("review-explain");
      await click("返回复盘");
      await section("review-grammar");
      if (viewport.width === 390) {
        await click("懂了但不熟");
        await section("review-choice");
        await capture("review-choice");
        await choice(0);
        await click("再试一次");
        await choice(grammarExercises[0].answer);
        await click("下一题");
        await choice(grammarExercises[1].answer);
        await click("继续");
      } else {
        await click("没懂");
        await click("先记为待巩固");
        assert.match(await page.locator("#board-copy").textContent(), /待巩固/);
      }
      await capture("review-end");
      await click("完成本节");
      await section("done");
      const finalProgress = await page.evaluate(() => JSON.parse(localStorage.getItem("ai-chinese-hsk-part1-01")));
      assert.equal(finalProgress.index, null);
      assert.equal(finalProgress.lastCompletion.needsGrammar, viewport.width === 320);
      await context.close();
    }));
    assert.deepEqual(errors, []);
    console.log("Part 1 verified at 390×844 and 320×568, including dialogue, vocabulary, pronunciation, grammar, automatic review, review branching, and saved progress.");
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
