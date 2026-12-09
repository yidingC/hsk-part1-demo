(() => {
  const app = document.querySelector("#hsk");
  const audio = document.querySelector("#sample");
  const icon = window.hskIcon;
  const lesson = window.HskPartOne;
  const resumeKey = "hsk-learning-mode-v1";
  const sections = { words: "生词", grammar: "语法", dialogue: "课文" };
  const steps = [
    { key: "goal", title: "你这次想做什么？", options: [
      ["exam", "准备 HSK 考试"], ["interest", "因为兴趣想学中文"], ["browse", "先看看"],
    ] },
    { key: "level", title: "你现在会多少中文？", options: [
      ["new", "刚开始，还不太会"], ["some", "会一些词和简单句"], ["talk", "能用中文简单聊天"],
    ] },
    { key: "age", title: "你的年龄段是？", note: "只用于这次推荐，不会保存。", options: [
      ["child", "12 岁及以下"], ["teen", "13–17 岁"], ["adult", "18 岁及以上"],
    ] },
    { key: "preference", title: "你更喜欢怎么学？", options: [
      ["teacher", "有人一步步带我学"], ["self", "我想自己安排节奏"], ["either", "还没想好"],
    ] },
  ];
  const answers = {};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(resumeKey)); } catch { /* Optional local storage. */ }
  const validMode = (mode) => mode === "teacher" || mode === "self";
  const save = (mode, section) => {
    saved = { mode, section };
    try { localStorage.setItem(resumeKey, JSON.stringify(saved)); } catch { /* Optional local storage. */ }
  };
  function recommend() {
    const { goal, level, age, preference } = answers;
    if (preference === "teacher") return ["teacher", "你喜欢有人带着学。Nancy 会先示范，再带你跟读和做题。"];
    if (preference === "self") return ["self", "你喜欢自己掌握节奏，可以从想看的生词、语法或课文开始。"];
    if (goal === "browse") return ["self", "你想先看看，可以直接挑一个感兴趣的小节试听。"];
    if (age === "child") return ["teacher", "可以先看配图和 Nancy 的示范，跟着她听一句、读一句。"];
    if (level === "new") return ["teacher", "刚开始学，可以跟 Nancy 从听和跟读开始，不用自己找起点。"];
    if (goal === "exam") return ["self", "你已经有一些基础，可以直接练需要巩固的生词、语法和课文。"];
    return ["self", "你已经会一些中文，可以按兴趣挑一个小节开始，也能随时回来重听。"];
  }
  const modeLabel = (mode) => mode === "teacher" ? "跟 Nancy 学" : "自己学";
  const btn = (label, action, cls = "quiet", value = "", extra = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
  const link = (label, href, cls = "cta") => `<a class="${cls}" href="${href}">${label}</a>`;
  const back = (href) => `<a class="icon back" href="${href}" aria-label="返回" title="返回">${icon("arrow")}</a>`;
  const bar = (label, href) => `<header class="bar">${href ? back(href) : "<span></span>"}<span>${label}</span></header>`;
  const lead = (title, note = "") => `<div class="lead"><h1 tabindex="-1">${title}</h1>${note ? `<p class="muted">${note}</p>` : ""}</div>`;
  const sound = (id, label, i = 0) => btn(icon("audio"), "audio", "icon", `${id}-${i}`, `aria-label="播放${label}" title="播放${label}"`);
  const footer = (buttons) => `<footer class="footer">${buttons}</footer>`;
  const teacherUrl = (resume = false) => `./part1/index.html?from=hsk${resume ? "&resume=1" : ""}`;
  const home = () => bar("中文学习") + `<section class="content">${lead("学习")}
    ${btn(`<span>HSK 中文学习</span>${icon("chevron")}`, "hsk", "choice")}</section>`;
  const hub = () => bar("HSK", "#home") + `<section class="content">${lead("继续学中文")}
    <div class="actions">${btn(`继续上次 · ${modeLabel(saved.mode)}`, "resume", "cta main")}
    ${link("换一种学法", `#course/${saved.mode === "teacher" ? "self" : "teacher"}`)}
    ${link("重新推荐", "#q/0", "quiet")}</div></section>`;
  const question = (i) => {
    const step = steps[i];
    const entry = validMode(saved?.mode) ? "#continue" : "#home";
    const meter = `<div class="steps" aria-hidden="true">${steps.map((_, j) => `<span ${j <= i ? "data-active" : ""}></span>`).join("")}</div>`;
    return bar("HSK · 学习推荐", i ? `#q/${i - 1}` : entry) +
      `<section class="content" data-screen="question">${meter}<p class="step-label">第 ${i + 1} 题，共 4 题</p>${lead(step.title, step.note)}
      <div class="choices" role="group" aria-label="${step.title}">${step.options.map(([value, label]) =>
        btn(`${label}<span class="check">${icon("check")}</span>`, "answer", "choice", value, `aria-pressed="${answers[step.key] === value}"`)).join("")}</div></section>` +
      footer(btn(i === 3 ? "查看推荐" : "继续", "next", "cta main", "", answers[step.key] && answers[step.key] !== "skip" ? "" : "disabled") +
        (step.key === "age" ? btn("跳过年龄", "skip-age") : "") +
        (step.key === "goal" && answers.goal === "browse" ? link("直接看看样课", "#course/self", "quiet") : ""));
  };
  const result = () => {
    const [mode, reason] = recommend();
    const alt = mode === "teacher" ? "self" : "teacher";
    const picture = mode === "teacher" ? "./assets/teacher-idle.png" : "./part1/assets/dialogue.webp";
    return bar("HSK · 学习推荐", "#q/3") + `<section class="content" data-screen="result">
      <span class="tag">为你推荐</span>${lead(`先试试${modeLabel(mode)}`, reason)}
      <img class="cover ${mode === "teacher" ? "teacher-cover" : ""}" src="${picture}" alt="">
      </section>` + footer(link(modeLabel(mode), `#course/${mode}`, "cta main") +
        link(alt === "self" ? "我想自己学" : "我想跟 Nancy 学", `#course/${alt}`, "quiet"));
  };
  const course = (mode) => bar("HSK · 选课", answers.preference ? "#result" : validMode(saved?.mode) ? "#continue" : "#q/0") +
    `<section class="content" data-screen="course"><span class="tag">${modeLabel(mode)}</span>${lead("选择一节课")}
    <img class="cover" src="./part1/assets/dialogue.webp" alt="">
    ${btn(`<span>Part 1 · 饭店对话<br><small>生词 · 语法 · 课文</small></span>${icon("chevron")}`, "start", "choice", mode)}
    <p class="muted">目前开放一节体验课，分级课程暂未开放。</p></section>`;
  const row = (zh, py, en, play, image = "") =>
    `<div class="study-row">${image ? `<img src="./part1/assets/${image}.webp" alt="">` : ""}<div><strong>${zh}</strong>
    ${py ? `<small>${py}</small>` : ""}${en ? `<small lang="en">${en}</small>` : ""}<small class="audio-status" role="status"></small></div>${play}</div>`;
  function exercises(items, label) {
    return `<section class="practice"><h2>${label}</h2>${items.map((q, i) => `<details><summary>第 ${i + 1} 题</summary>
      ${q.image ? `<img class="cover" src="./part1/assets/${q.image}.webp" alt="${q.alt || ""}">` : ""}
      <p>${q.kind === "judge" ? "这句话说得对吗？" : ""}${q.zh || `「${q.word.zh}」是什么意思？`}</p>
      ${q.kind === "order" ? `<p class="muted">${q.en}</p><div class="tiles" aria-label="已选词块"></div><div class="tiles">
        ${q.tiles.map((t, j) => btn(t, "tile", "choice", j)).join("")}</div>
        <div class="actions">${btn("撤回最后一个", "undo", "cta", "", "disabled")}${btn("提交", "order", "cta main", q.order.join(","), "disabled")}</div>` :
        `<div class="choices">${q.options.map((option, j) => btn(option, "quiz", "choice", j, `data-correct="${j === q.answer}" aria-pressed="false"`)).join("")}</div>`}
      <p class="feedback" role="status"></p></details>`).join("")}</section>`;
  }
  function study(section) {
    const tabs = `<nav class="study-nav" aria-label="样课小节">${Object.entries(sections).map(([key, title]) =>
      `<a class="quiet" href="#study/${key}" ${key === section ? 'aria-current="page"' : ""}>${title}</a>`).join("")}</nav>`;
    let body = "";
    if (section === "words") {
      body = `<div class="study-list">${lesson.words.map((w) => row(w.zh, w.py, w.en, sound(w.sample, w.zh), w.image)).join("")}</div>${exercises(lesson.vocabularyExercises, "生词练习")}`;
    } else if (section === "grammar") {
      body = `<p>用「是……的」强调时间、地点或方式。肯定句和疑问句里的「是」可以省略，否定句里的「不是」不能省。</p>
        <div class="study-list">${[...lesson.grammarBoard, ...lesson.examples].map((w) =>
          row(w.zh, w.py, w.en, sound(w.sample, w.zh), w.image)).join("")}</div>${exercises(lesson.grammarExercises, "语法练习")}`;
    } else if (section === "dialogue") {
      body = `<img class="cover" src="./part1/assets/dialogue.webp" alt="饭店对话场景">
        <div class="study-list">${lesson.lines.map(({ who, item }, i) =>
          row(`${who}：${item.zh}`, item.py.join(" "), item.en, sound("dialogue", `第 ${i + 1} 句`, i))).join("")}</div>${exercises(lesson.questions, "课文理解")}
        <h2>补充听力</h2><div class="study-list">${lesson.tracks["extra-listen-dialogue"].rows.map((_, i) =>
          row(`第 ${i + 1} 句`, "", "", sound("extra-listen-dialogue", `补充听力第 ${i + 1} 句`, i))).join("")}</div>
        ${exercises(lesson.extraQuestions, "听力练习")}`;
    } else {
      body = `<img class="cover" src="./part1/assets/dialogue.webp" alt="饭店对话场景"><div class="choices">${Object.entries(sections).map(([key, title]) =>
        link(`${title}${icon("chevron")}`, `#study/${key}`, "choice")).join("")}</div>${link("换成跟 Nancy 学", "#course/teacher", "quiet")}`;
    }
    return bar("HSK · 自学", section ? "#study" : "#course/self") +
      `<section class="content" data-screen="study">${lead(section ? sections[section] : "Part 1 · 饭店对话")}${section ? tabs : ""}${body}</section>`;
  }
  let selectedAudio;
  function resetAudio() {
    audio.pause();
    if (selectedAudio) {
      selectedAudio.innerHTML = icon("audio");
      selectedAudio.setAttribute("aria-label", selectedAudio.title);
    }
    selectedAudio = null;
  }
  function route() {
    resetAudio();
    const [view, arg] = location.hash.slice(1).split("/");
    const i = Number(arg);
    let html;
    if (view === "q" && steps[i]) {
      const missing = steps.slice(0, i).findIndex(({ key }) => !answers[key]);
      if (missing !== -1) { location.replace(`#q/${missing}`); return; }
      html = question(i);
    }
    else if (view === "result" && steps.every(({ key }) => answers[key])) html = result();
    else if (view === "result") { location.replace("#q/0"); return; }
    else if (view === "course" && validMode(arg)) html = course(arg);
    else if (view === "study") {
      const section = Object.hasOwn(sections, arg) ? arg : undefined;
      save("self", section);
      html = study(section);
    }
    else if (view === "continue" && validMode(saved?.mode)) html = hub();
    else html = home();
    app.innerHTML = html;
    window.scrollTo(0, 0);
    app.querySelector("h1").focus({ preventScroll: true });
  }
  const go = (hash) => { location.hash = hash; };
  const advance = () => {
    const i = Number(location.hash.split("/")[1]);
    if (steps[i] && answers[steps[i].key]) go(i === 3 ? "#result" : `#q/${i + 1}`);
  };
  const orders = new WeakMap();
  function updateTiles(details, order) {
    const tiles = [...details.querySelectorAll('[data-action="tile"]')];
    tiles.forEach((tile, i) => { tile.disabled = order.includes(i); });
    const selected = details.querySelector('[aria-label="已选词块"]');
    selected.textContent = order.map((i) => tiles[i].textContent).join(" ");
    const undo = details.querySelector('[data-action="undo"]');
    const submit = details.querySelector('[data-action="order"]');
    undo.disabled = !order.length;
    submit.disabled = order.length !== tiles.length;
  }
  function feedback(node, correct) {
    node.toggleAttribute("data-wrong", !correct);
    node.textContent = correct ? "答对了。" : "再试一次。";
  }
  app.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;
    const { action, value } = button.dataset;
    if (action === "hsk") go(validMode(saved?.mode) ? "#continue" : "#q/0");
    if (action === "start") {
      save(value);
      if (value === "teacher") location.href = teacherUrl();
      else go("#study");
    }
    if (action === "resume") {
      if (saved.mode === "teacher") location.href = teacherUrl(true);
      else go(Object.hasOwn(sections, saved.section) ? `#study/${saved.section}` : "#study");
    }
    if (action === "answer") {
      const i = Number(location.hash.split("/")[1]);
      answers[steps[i].key] = value;
      app.querySelectorAll('[data-action="answer"]').forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
      app.querySelector('[data-action="next"]').disabled = false;
      if (i === 0) {
        app.querySelector(".footer .quiet")?.remove();
        if (value === "browse") app.querySelector(".footer").insertAdjacentHTML("beforeend", link("直接看看样课", "#course/self", "quiet"));
      }
    }
    if (action === "next") advance();
    if (action === "skip-age") { answers.age = "skip"; advance(); }
    if (action === "audio") {
      const wasPlaying = selectedAudio === button;
      resetAudio();
      if (wasPlaying) return;
      const label = button.getAttribute("aria-label");
      const status = button.closest(".study-row").querySelector(".audio-status");
      status.textContent = "";
      selectedAudio = button;
      button.innerHTML = icon("pause");
      button.setAttribute("aria-label", label.replace(/^播放/, "暂停"));
      audio.src = `./part1/assets/voice/${value}.wav`;
      try { await audio.play(); } catch {
        if (selectedAudio === button) {
          resetAudio();
          status.textContent = "播放失败，请重试。";
        }
      }
    }
    if (["quiz", "tile", "undo", "order"].includes(action)) {
      const details = button.closest("details");
      const status = details.querySelector(".feedback");
      if (action === "quiz") {
        details.querySelectorAll('[data-action="quiz"]').forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
        feedback(status, button.dataset.correct === "true");
      } else {
        const order = orders.get(details) || [];
        orders.set(details, order);
        if (action === "order") feedback(status, order.join(",") === value);
        else {
          if (action === "undo") order.pop();
          else order.push(Number(value));
          status.textContent = "";
          updateTiles(details, order);
          if (button.disabled) details.querySelector('[data-action="tile"]:not(:disabled), [data-action="order"]:not(:disabled), [data-action="undo"]:not(:disabled)')?.focus();
        }
      }
    }
  });
  audio.addEventListener("ended", resetAudio);
  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", resetAudio);
  route();
})();
