(() => {
  const app = document.querySelector("#hsk");
  const audio = document.querySelector("#sample");
  const icon = window.hskIcon;
  const lesson = window.HskPartOne;
  const resumeKey = "hsk-learning-mode-v1";
  const tools = document.querySelector(".preview-tools");
  const languageSelect = document.querySelector("#preview-language");
  const resetButton = document.querySelector("#reset-progress");
  const strings = {
    zh: {
      tool: "演示辅助工具", language: "界面语言", reset: "重置进度", resetConfirm: "清空问卷答案和已选学法，从第一题重新开始？",
      home: "学习", homeDesc: "找到适合你的学习方式", hsk: "HSK 中文学习", ageNote: "只用于这次推荐，不会保存。", step: (i) => `第 ${i} 题 / 共 4 题`,
      questions: [
        ["你这次想做什么？", ["准备 HSK 考试", "因为兴趣想学中文", "先看看"], ["为考试积累词汇、语法和听读能力", "想听懂更多，也想用中文聊几句", "先了解一下，暂时没有固定目标"]],
        ["你现在会多少中文？", ["刚开始，还不太会", "会一些词和简单句", "能用中文简单聊天"], ["还没学过，或刚接触中文", "能听懂或说出一些常见表达", "能聊日常话题，比如点餐、问路"]],
        ["你的年龄段是？", ["12 岁及以下", "13–17 岁", "18 岁及以上"], []],
        ["你更喜欢怎么学？", ["有人一步步带我学", "我想自己安排节奏", "还没想好"], ["先听示范，再跟着练", "自己决定先学哪一部分", "两种方式都可以试试"]],
      ],
      skipAge: "跳过年龄", next: "继续", recommendButton: "查看推荐", recommended: "为你推荐",
      teacherReason: "你喜欢有人带着学。Nancy 会先示范，再带你跟读和做题。",
      selfReason: "你喜欢自己掌握节奏，可以从想看的生词、语法或课文开始。",
      browseReason: "你想先看看，可以直接挑一个感兴趣的小节试听。",
      childReason: "可以先看配图和 Nancy 的示范，跟着她听一句、读一句。",
      newReason: "刚开始学，可以跟 Nancy 从听和跟读开始，不用自己找起点。",
      examReason: "你已经有一些基础，可以直接练需要巩固的生词、语法和课文。",
      interestReason: "你已经会一些中文，可以按兴趣挑一个小节开始，也能随时回来重听。",
      selected: "已选学法", change: "更换学法", retake: "重新推荐",
      back: "返回", sample: "播放示范", pause: "暂停示范", playFailed: "播放失败，请重试。",
      homeTitle: "学习", resultTitle: (mode) => `试试${mode === "teacher" ? "跟 Nancy 学" : "自己学"}`,
      modeTeacher: "跟 Nancy 学", modeSelf: "自己学", selectedMode: (mode) => `你选择了：${mode}`,
      teacherPreview: "Nancy 的课堂预览：黑板上是「出租车」和配图。",
    },
    en: {
      tool: "Preview controls", language: "Language", reset: "Reset progress", resetConfirm: "Clear your questionnaire answers and selected learning style, and start again?",
      home: "Learning", homeDesc: "Find a way to learn that suits you", hsk: "HSK Chinese", ageNote: "Used only for this recommendation. Not saved.", step: (i) => `Question ${i} of 4`,
      questions: [
        ["What brings you here today?", ["Prepare for an HSK exam", "Learn Chinese for fun", "Just looking around"], ["Build vocabulary, grammar, and listening skills for the exam", "Understand more and chat in Chinese", "Explore first; no fixed goal yet"]],
        ["How much Chinese do you know?", ["I’m just starting out", "I know some words and simple sentences", "I can have simple conversations"], ["I’m new to Chinese or have only just started", "I understand or use some common phrases", "I can talk about everyday topics, like ordering food or asking directions"]],
        ["Which age group are you in?", ["12 or younger", "13–17", "18 or older"], []],
        ["How do you like to learn?", ["With a teacher guiding me step by step", "At my own pace", "I’m not sure yet"], ["Listen to an example, then practice along", "Choose which part to study and when", "I’m open to trying either way"]],
      ],
      skipAge: "Skip age", next: "Continue", recommendButton: "See my recommendation", recommended: "Recommended for you",
      recTeacher: "Try a lesson with Nancy", recSelf: "Try self-study", teacherReason: "You like having guidance. Nancy models each phrase, then leads you through practice.",
      selfReason: "You prefer setting your own pace, so you can focus on the words, grammar, or dialogue you choose.",
      browseReason: "You want to explore first. Self-study lets you start with whichever topic interests you.",
      childReason: "Start with pictures and Nancy’s examples, then listen and practice one phrase at a time.",
      newReason: "Since you’re just starting, Nancy can guide you through listening and speaking without making you find a starting point.",
      examReason: "With some Chinese already, you can focus directly on the vocabulary, grammar, and dialogue you want to strengthen.",
      interestReason: "You already know some Chinese, so you can explore a topic that interests you and replay it whenever you like.",
      selected: "Learning style selected", change: "Change learning style", retake: "Start recommendation again",
      back: "Back", sample: "Play sample", pause: "Pause sample", playFailed: "Could not play audio. Please try again.",
      homeTitle: "Learn", resultTitle: (mode) => mode === "teacher" ? "Try learning with Nancy" : "Try self-study",
      modeTeacher: "Learn with Nancy", modeSelf: "Self-study", selectedMode: (mode) => `Selected: ${mode}`,
      modeTeacherShort: "Teacher-guided", modeSelfShort: "Self-paced",
      teacherPreview: "Nancy’s classroom preview: the Chinese word for taxi and a picture on the board.",
    },
    id: {
      tool: "Kontrol pratinjau", language: "Bahasa", reset: "Atur ulang progres", resetConfirm: "Hapus jawaban dan pilihan cara belajarmu, lalu mulai dari pertanyaan pertama?",
      home: "Belajar", homeDesc: "Temukan cara belajar yang cocok", hsk: "Belajar bahasa Mandarin HSK", ageNote: "Hanya digunakan untuk rekomendasi ini dan tidak disimpan.", step: (i) => `Pertanyaan ${i} dari 4`,
      questions: [
        ["Apa tujuanmu belajar kali ini?", ["Persiapan ujian HSK", "Belajar karena tertarik", "Lihat-lihat dulu"], ["Menambah kosakata, tata bahasa, dan kemampuan menyimak untuk ujian", "Lebih memahami bahasa Mandarin dan mencoba bercakap-cakap", "Melihat-lihat dulu tanpa tujuan khusus"]],
        ["Sejauh mana kemampuan bahasa Mandarinmu?", ["Baru mulai belajar", "Tahu beberapa kata dan kalimat sederhana", "Bisa bercakap-cakap sederhana"], ["Belum pernah belajar atau baru mulai", "Memahami atau menggunakan beberapa ungkapan umum", "Bisa membicarakan hal sehari-hari, seperti memesan makanan atau bertanya arah"]],
        ["Berapa usiamu?", ["12 tahun atau lebih muda", "13–17 tahun", "18 tahun atau lebih"], []],
        ["Kamu lebih suka belajar seperti apa?", ["Belajar dengan bimbingan guru", "Belajar dengan ritmeku sendiri", "Belum yakin"], ["Dengarkan contoh lalu berlatih bersama", "Memilih bagian yang ingin dipelajari dan waktunya", "Terbuka untuk mencoba keduanya"]],
      ],
      skipAge: "Lewati usia", next: "Lanjut", recommendButton: "Lihat rekomendasi", recommended: "Rekomendasi untukmu",
      recTeacher: "Coba belajar bersama Nancy", recSelf: "Coba belajar mandiri", teacherReason: "Kamu suka belajar dengan panduan. Nancy memberi contoh, lalu mengajakmu berlatih.",
      selfReason: "Kamu suka mengatur ritme sendiri, jadi kamu bisa memilih kosakata, tata bahasa, atau dialog yang ingin dipelajari.",
      browseReason: "Kamu ingin melihat-lihat dulu. Belajar mandiri membantumu mulai dari topik yang menarik.",
      childReason: "Mulai dengan gambar dan contoh dari Nancy, lalu dengarkan dan latih satu ungkapan setiap kali.",
      newReason: "Karena kamu baru mulai, Nancy bisa membimbingmu menyimak dan berbicara tanpa perlu mencari titik awal sendiri.",
      examReason: "Karena kamu sudah punya dasar, kamu bisa langsung berlatih kosakata, tata bahasa, dan dialog yang ingin diperkuat.",
      interestReason: "Kamu sudah tahu beberapa hal dalam bahasa Mandarin. Jelajahi topik yang menarik dan dengarkan ulang kapan saja.",
      selected: "Cara belajar dipilih", change: "Ganti cara belajar", retake: "Ulangi rekomendasi",
      back: "Kembali", sample: "Putar contoh", pause: "Jeda contoh", playFailed: "Audio tidak dapat diputar. Silakan coba lagi.",
      homeTitle: "Belajar", resultTitle: (mode) => mode === "teacher" ? "Coba belajar bersama Nancy" : "Coba belajar mandiri",
      modeTeacher: "Belajar bersama Nancy", modeSelf: "Belajar mandiri", selectedMode: (mode) => `Pilihan: ${mode}`,
      modeTeacherShort: "Dengan guru", modeSelfShort: "Mandiri",
      teacherPreview: "Pratinjau kelas Nancy: kosakata Mandarin untuk taksi dan gambarnya di papan tulis.",
    },
  };
  let language = "zh";
  const text = () => strings[language];
  const sections = { words: "生词", grammar: "语法", dialogue: "课文" };
  const steps = [
    { key: "goal", options: [
      ["exam", "📝"],
      ["interest", "💬"],
      ["browse", "👀"],
    ] },
    { key: "level", options: [
      ["new", "🌱"],
      ["some", "📚"],
      ["talk", "💬"],
    ] },
    { key: "age", options: [
      ["child", "🧒"], ["teen", "🎒"], ["adult", "👤"],
    ] },
    { key: "preference", options: [
      ["teacher", "🧑‍🏫"],
      ["self", "📖"],
      ["either", "✨"],
    ] },
  ];
  const answers = {};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(resumeKey)); } catch { /* Optional local storage. */ }
  const validMode = (mode) => mode === "teacher" || mode === "self";
  const save = (mode) => {
    saved = { mode };
    try { localStorage.setItem(resumeKey, JSON.stringify(saved)); } catch { /* Optional local storage. */ }
  };
  function recommend() {
    const { goal, level, age, preference } = answers;
    if (preference === "teacher") return ["teacher", text().teacherReason];
    if (preference === "self") return ["self", text().selfReason];
    if (goal === "browse") return ["self", text().browseReason];
    if (age === "child") return ["teacher", text().childReason];
    if (level === "new") return ["teacher", text().newReason];
    if (goal === "exam") return ["self", text().examReason];
    return ["self", text().interestReason];
  }
  const modeLabel = (mode) => mode === "teacher" ? text().modeTeacher : text().modeSelf;
  const btn = (label, action, cls = "quiet", value = "", extra = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
  const link = (label, href, cls = "cta") => `<a class="${cls}" href="${href}">${label}</a>`;
  const back = (href) => `<a class="icon back" href="${href}" aria-label="${text().back}" title="${text().back}">${icon("arrow")}</a>`;
  const bar = (label, href, meter = "") => `<header class="bar${meter ? " question-bar" : ""}">${href ? back(href) : "<span></span>"}${meter || `<span>${label}</span>`}</header>`;
  const lead = (title, note = "") => `<div class="lead"><h1 tabindex="-1">${title}</h1>${note ? `<p class="muted">${note}</p>` : ""}</div>`;
  const sound = (id, label, i = 0) => btn(icon("audio"), "audio", "icon", `${id}-${i}`, `aria-label="播放${label}" title="播放${label}"`);
  const footer = (buttons) => `<footer class="footer">${buttons}</footer>`;
  const card = (label, glyph, desc, tint, trailing) =>
    `<span class="card-icon" data-tint="${tint}" aria-hidden="true">${glyph}</span>
    <span class="card-copy"><strong>${label}</strong>${desc ? `<small>${desc}</small>` : ""}</span>
    <span class="card-end" aria-hidden="true">${trailing}</span>`;
  const home = () => `<section class="content" data-screen="home"><p class="brand">${icon("spark")} AI Chinese</p>${lead(text().homeTitle)}
    ${btn(card(text().hsk, "📝", text().homeDesc, "amber", icon("chevron")), "hsk", "choice goal-card", "", `aria-label="${text().hsk}"`)}</section>`;
  const hub = () => bar("HSK", "#home") + `<section class="content" data-screen="done">
    <span class="tag">${icon("check")} ${text().selected}</span>${lead(text().selectedMode(modeLabel(saved.mode)))}
    <div class="actions">${btn(text().change, "mode", "cta", saved.mode === "teacher" ? "self" : "teacher")}
    ${link(text().retake, "#q/0", "quiet")}</div></section>`;
  const question = (i) => {
    const step = steps[i];
    const [title, labels, descriptions] = text().questions[i];
    const entry = validMode(saved?.mode) ? "#continue" : "#home";
    const meter = `<div class="steps" aria-hidden="true">${steps.map((_, j) => `<span ${j <= i ? "data-active" : ""}></span>`).join("")}</div>`;
    return bar("", i ? `#q/${i - 1}` : entry, meter) +
      `<section class="content" data-screen="question"><div class="question-head"><p class="step-label">${text().step(i + 1)}</p>${lead(title, step.key === "age" ? text().ageNote : "")}</div>
      <div class="choices" role="group" aria-label="${title}">${step.options.map(([value, glyph], j) => {
        const label = labels[j];
        const desc = descriptions[j] || "";
        return btn(card(label, glyph, desc, ["amber", "teal", "violet"][j],
          `<span class="chevron">${icon("chevron")}</span><span class="check">${icon("check")}</span>`),
          "answer", "choice goal-card", value, `aria-pressed="${answers[step.key] === value}" aria-label="${label}"${desc ? ` aria-description="${desc}"` : ""}`);
      }).join("")}</div></section>` +
      footer(btn(i === 3 ? text().recommendButton : text().next, "next", "cta main", "", answers[step.key] && answers[step.key] !== "skip" ? "" : "disabled") +
        (step.key === "age" ? btn(text().skipAge, "skip-age") : ""));
  };
  const teacherPreview = () => `<div class="classroom-preview" role="img" aria-label="${text().teacherPreview}">
    <div class="preview-board" aria-hidden="true">
      <p class="preview-word" lang="zh-CN">出租车</p>
      <p class="preview-pinyin" lang="zh-Latn">chū zū chē</p>
      <img class="preview-vocabulary" src="./part1/assets/chuzuche.webp" alt="">
    </div>
    <picture class="preview-nancy" aria-hidden="true">
      <source media="(prefers-reduced-motion: no-preference)" srcset="./part1/assets/teacher-talk-fallback.webp">
      <img src="./assets/teacher-idle.png" alt="" width="786" height="1178">
    </picture>
    <div class="preview-desk" aria-hidden="true"></div>
  </div>`;
  const result = () => {
    const [mode, reason] = recommend();
    const alt = mode === "teacher" ? "self" : "teacher";
    const isTeacher = mode === "teacher";
    return bar("HSK", "#q/3") + `<section class="content${isTeacher ? " teacher-result" : ""}" data-screen="result">
      <span class="tag">${text().recommended}</span>${lead(text().resultTitle(mode), reason)}
      ${isTeacher ? teacherPreview() : '<img class="cover" src="./part1/assets/dialogue.webp" alt="">'}
      </section>` + footer(btn(modeLabel(mode), "mode", "cta main", mode) +
        btn(alt === "self" ? text().modeSelf : text().modeTeacher, "mode", "quiet", alt));
  };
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
        link(`${title}${icon("chevron")}`, `#study/${key}`, "choice")).join("")}</div>`;
    }
    return bar("HSK · 自学", section ? "#study" : "#home") +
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
  function route({ focus = true } = {}) {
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
    else if (view === "course") { location.replace(validMode(saved?.mode) ? "#continue" : "#q/0"); return; }
    else if (view === "study") {
      const section = Object.hasOwn(sections, arg) ? arg : undefined;
      html = study(section);
    }
    else if (view === "continue" && validMode(saved?.mode)) html = hub();
    else html = home();
    app.innerHTML = html;
    document.documentElement.lang = language === "zh" ? "zh-CN" : language;
    document.title = text().hsk;
    app.lang = view === "study" ? "zh-CN" : document.documentElement.lang;
    if (!focus) return;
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
    if (action === "mode" && validMode(value)) {
      save(value);
      if (location.hash === "#continue") route();
      else go("#continue");
    }
    if (action === "answer") {
      const i = Number(location.hash.split("/")[1]);
      answers[steps[i].key] = value;
      app.querySelectorAll('[data-action="answer"]').forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
      app.querySelector('[data-action="next"]').disabled = false;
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
  function renderTools() {
    languageSelect.value = language;
    tools.setAttribute("aria-label", text().tool);
    languageSelect.previousElementSibling.textContent = text().language;
    resetButton.innerHTML = `${icon("replay")}<span>${text().reset}</span>`;
  }
  try {
    const storedLanguage = localStorage.getItem("hsk-preview-language");
    if (Object.hasOwn(strings, storedLanguage)) language = storedLanguage;
  } catch { /* Optional local storage. */ }
  renderTools();
  languageSelect.addEventListener("change", () => {
    if (!Object.hasOwn(strings, languageSelect.value)) return;
    language = languageSelect.value;
    try { localStorage.setItem("hsk-preview-language", language); } catch { /* Optional local storage. */ }
    renderTools();
    route({ focus: false });
  });
  resetButton.addEventListener("click", () => {
    if (!window.confirm(text().resetConfirm)) return;
    Object.keys(answers).forEach((key) => delete answers[key]);
    saved = null;
    try {
      localStorage.removeItem(resumeKey);
    } catch { /* Progress reset is best-effort in private browsing. */ }
    if (location.hash === "#q/0") route();
    else location.hash = "#q/0";
  });
  audio.addEventListener("ended", resetAudio);
  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", resetAudio);
  route();
})();
