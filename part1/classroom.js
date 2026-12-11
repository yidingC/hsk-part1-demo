(() => {
  const { words, examples, dialogue, lines, overview, vocabularyExercises, reviewWords, grammarBoard, grammarExercises, questions, extraQuestions, tracks, takeaway, accurateResult, voice } = window.HskPartOne;
  const locale = window.HskLocale;
  const { ui, meaning } = locale;
  const learnerText = (zh, en) => locale.language === "zh" ? zh : meaning(en);
  const get = (id) => document.getElementById(id);
  const icon = window.hskIcon;
  const app = get("app");
  const stage = get("stage");
  const tray = get("desk-tray");
  const desk = get("desk-area");
  const deep = get("deep-board");
  const audio = get("speech");
  const motion = get("teacher-motion");
  const welcomeMotion = get("teacher-welcome");
  const motionFallback = get("teacher-fallback");
  const dialog = get("exit-dialog");
  const directory = get("course-directory");
  const courseList = get("course-lessons");
  const courseTrigger = get("course-trigger");
  const classroom = app.querySelector(".lesson");
  const classControls = get("class-controls");
  const settingsTrigger = get("settings-trigger");
  const classSettings = get("class-settings");
  const menu = get("caption-settings");
  const demoPanel = get("demo-panel");
  const params = new URLSearchParams(location.search);
  const fromHsk = params.get("from") === "hsk";
  const fromStudy = params.get("from") === "study";
  const resumeOnEntry = fromStudy || (fromHsk && params.get("resume") === "1");
  if (fromStudy) {
    try { localStorage.setItem("hsk-learning-mode-v1", JSON.stringify({ mode: "teacher" })); } catch { /* Optional local storage. */ }
  }
  if (fromHsk || fromStudy) get("leave-classroom").dataset.ui = "返回 Nancy 首页";
  demoPanel.parentElement.toggleAttribute("data-mobile-demo", params.get("demo") === "1");
  const demoLocation = get("demo-location");
  const skipButton = get("skip-line");
  const skipLabel = get("skip-label");
  const dialoguePlayer = get("dialogue-player");
  const dialogueSeek = get("dialogue-seek");
  const dialogueToggle = get("dialogue-toggle");
  const dialogueElapsed = get("dialogue-elapsed");
  const dialogueEnd = get("dialogue-total");
  const dialogueActionLabel = get("dialogue-action-label");
  const timelines = Object.fromEntries(Object.entries(tracks).map(([id, track]) => {
    const offsets = track.durations.reduce((times, duration) => [...times, times.at(-1) + duration], [0]);
    return [id, { ...track, offsets, total: offsets.at(-1) }];
  }));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "ai-chinese-hsk-part1-01";
  const courseCatalog = [
    { level: 1, lessons: [5, 5, 5, 5, 5] },
    { level: 2, lessons: [4, 5, 3], preview: true },
  ];
  const sampleCourse = { level: 1, lesson: 1, part: 1 };
  const previewCourse = { level: 2, lesson: 1, part: 1 };
  let directoryLevel = null;
  let directoryOpener = null;
  let pendingCourse = null;
  let stagedCourse = null;
  const allTopics = overview.map((_, i) => i + 1);
  let stagedTopics = new Set(allTopics);
  let focusTopics = null;
  let courseUnavailable = false;
  let directoryUnavailable = false;
  const lessons = [
    { type: "overview", voice: "overview" },
    ...words.map((item, index) => ({ type: "word", voice: item.sample, item, index })),
    { type: "meaning", voice: "meaning", options: ["饭店", "出租车", "大学"], answer: 1 },
    ...vocabularyExercises,
    { type: "grammar-intro", voice: "grammar-intro" },
    ...examples.map((item, index) => ({ type: "example", voice: item.sample, item, index })),
    { type: "explain", voice: "explain" },
    ...grammarExercises,
    { type: "listen", voice: "listen-intro" },
    ...questions.map((q, index) => ({ type: "question", voice: `question-${index}`, index, ...q })),
    ...extraQuestions.map((q, i) => ({ type: "question", index: questions.length + i, ...q })),
    ...lines.map(({ item, who }, index) => ({ type: "line", voice: item.sample, index, item, who })),
    { type: "summary", voice: "summary" },
    { type: "review-word", voice: "vocab-choice-prompt" },
    { type: "review-grammar", voice: "review-grammar" },
    { type: "review-explain", voice: "explain" },
    { type: "review-tip" },
    ...grammarExercises.slice(0, 2).map((step) => ({ ...step, type: "review-choice" })),
    { type: "review-end", voice: "review-end" },
    { ...questions[0], type: "review-question", voice: "question-0", index: 0 },
  ];
  const reviewStart = lessons.findIndex((step) => step.type === "review-word");
  const reviewIndex = (type) => lessons.findIndex((step) => step.type === type);
  const freshReview = () => ({ queue: reviewWords.map(({ word }) => word.id), lastMiss: null, missed: [], needsGrammar: false });
  const reviewById = Object.fromEntries(reviewWords.map((step) => [step.word.id, step]));
  let stored;
  try { stored = JSON.parse(localStorage.getItem(storageKey)); } catch { stored = null; }
  let savedIndex = stored?.index;
  if (stored?.version !== 4 && Number.isInteger(savedIndex)) {
    if (stored?.version !== 3) {
      const oldListenIndex = lessons.indexOf(grammarExercises[0]) - vocabularyExercises.length + 1;
      if (stored?.version !== 2 && savedIndex >= oldListenIndex) savedIndex += grammarExercises.length - 1;
      if (savedIndex >= lessons.indexOf(vocabularyExercises[0])) savedIndex += vocabularyExercises.length;
    }
    if (savedIndex >= lessons.findIndex((step) => step.track)) savedIndex += extraQuestions.length;
  }
  let saved = Number.isInteger(savedIndex) && lessons[savedIndex] ? savedIndex : null;
  let savedReview = saved >= reviewStart && stored?.review ? stored.review : null;
  let review = freshReview();
  let lastCompletion = stored?.lastCompletion;
  let settings = { muted: stored?.muted === true, bilingual: stored?.bilingual !== false, slow: stored?.slow === true };
  let screen = "door";
  let index = 0;
  let selection = null;
  let reviewHelp = false;
  let tileOrder = [];
  let heardText = false;
  let dialoguePosition = 0;
  let dialoguePreview = null;
  let reader = null;
  const readerAids = { pinyin: false, translation: false };
  let returnQuestion = false;
  let revealed = false;
  let explainLine = -1;
  let explainDone = false;
  let overviewLine = -1;
  let overviewFromPreview = false;
  let lastCaption = null;
  let play = null;
  let practiceTimer;
  let practiceState = "";
  let practicePoint = null;
  let moving = false;
  let demoMode = false;
  const current = () => {
    const step = lessons[index];
    if (step.type !== "review-word") return step;
    const id = review.queue[0];
    const spacer = id === review.lastMiss;
    const exercise = spacer ? vocabularyExercises[1] : reviewById[id];
    return { ...exercise, ...step, spacer };
  };
  const trackId = (step = current()) => step?.track || "dialogue";
  const dialogueQuestion = (step) => step.type === "question" || step.type === "review-question";
  const dialogueStep = (step) => step.type === "listen" || dialogueQuestion(step);
  const readStep = () => screen === "lesson" && !!current().item?.feedback;
  const isExplain = (step = current()) => step.type === "explain" || step.type === "review-explain";
  const practiceBusy = () => practiceState === "waiting" || practiceState === "coaching";
  const heading = (title, className = "board-heading") => `<h1 id="lesson-heading" tabindex="-1" class="${className}">${ui(title)}</h1>`;
  const quietHeading = (title) => heading(title, "only-screenreader");
  const translation = (text, tag = "p", className = "meaning") => text
    ? `<${tag} class="${className}" data-english lang="${locale.translationLanguage}">${meaning(text)}</${tag}>` : "";
  const btn = (action, text, style = "primary", glyph = "", extra = "") =>
    `<button type="button" class="${style}" data-action="${action}" ${extra}>${glyph ? icon(glyph) : ""}${ui(text)}</button>`;
  const pair = (...parts) => `<div class="desk-pair">${parts.join("")}</div>`;
  const picture = (slug, css = "", alt = "") => `<img alt="${alt}" class="board-picture ${css}" src="./assets/${slug}.webp">`;
  const sample = (label = "听范读", clip = "") => btn("sample", icon("audio"), "icon-button", "",
    `aria-label="${ui(label)}" title="${ui(label)}"${clip ? ` data-sample="${clip}"` : ""}`);
  const explanation = ({ label, en }) => `<strong lang="zh-CN">${label}</strong><span lang="${locale.translationLanguage}">${meaning(en)}</span>`;
  const glossTrigger = (gloss, id, label = gloss.label) => btn("gloss", gloss.text, "gloss-trigger", "",
    `aria-label="${ui("查看讲解：{label}", { label })}" title="${ui("查看讲解：{label}", { label })}" aria-expanded="false" aria-controls="${id}"`);
  const glossNote = (gloss, id) => `<p class="board-gloss lesson-gloss" id="${id}" hidden>${explanation(gloss)}</p>`;
  const mic = `<svg class="lucide lucide-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/></svg>`;
  const nextText = () => ({
    overview: "开始学生词", meaning: "下一题", "grammar-intro": "听第一句", explain: "开始语法练习",
    "vocab-choice": current().number < vocabularyExercises.length ? "下一题" : "进入语法",
    question: lessons[index + 1]?.type === "question" ? "下一题" : "逐句听读",
    line: current().index === dialogue.length - 1 ? "听老师总结" : "下一句",
    word: current().index === words.length - 1 ? "开始生词练习" : "下一个词",
    example: current().index === examples.length - 1 ? "看黑板" : "下一句",
  })[current().type] || "继续";
  const topicStart = (part) => ["", "开始学生词", "进入语法", "进入课文"][part];
  function nextLessonIndex() {
    if (current().type === "review-question") return reviewIndex("review-end");
    if (!focusTopics) return index + 1;
    if (current().type === "review-choice") {
      return lessons[index + 1]?.type === "review-choice" ? index + 1 : afterGrammarReview();
    }
    return lessons.findIndex((step, i) => i > index && (step.type === "summary" || focusTopics.includes(lessonPart(step))));
  }
  const afterGrammarReview = () => reviewIndex(focusTopics?.includes(3) ? "review-question" : "review-end");
  const afterWordReview = () => !focusTopics || focusTopics.includes(2) ? reviewIndex("review-grammar") : afterGrammarReview();
  function focusNextLabel(fallback) {
    if (!focusTopics) return fallback;
    const next = lessons[nextLessonIndex()];
    if (!next) return fallback;
    if (next.type === "summary") return "听老师总结";
    const part = lessonPart(next);
    return part !== lessonPart(current()) ? topicStart(part) : fallback;
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({ version: 4, index: saved, review: savedReview, lastCompletion, ...settings })); } catch { /* Local progress is optional. */ }
  }
  function setTray(open, animate = true) {
    tray.dataset.motion = String(animate);
    tray.dataset.open = String(open);
    tray.inert = !open;
    const orderControls = app.querySelector(".order-controls");
    if (orderControls) orderControls.inert = !open;
    updateSkipButton();
    updateDialoguePlayer();
  }
  function updateSkipButton() {
    const waiting = practiceState === "waiting";
    skipButton.disabled = !(waiting || play);
    skipLabel.textContent = ui(waiting ? "跳过等待" : "跳过这句");
  }
  const timeLabel = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  function updateDialoguePlayer() {
    const { total } = timelines[trackId()];
    const question = dialogueQuestion(current());
    const playing = !!play?.seek;
    dialoguePlayer.hidden = screen !== "lesson" || !dialogueStep(current()) ||
      deep.hasAttribute("data-transcript") || (question ? tray.inert : settings.muted || (tray.inert && !playing));
    const readerEntry = get("reader-entry");
    if (readerEntry) readerEntry.disabled = tray.inert && !playing;
    dialoguePlayer.toggleAttribute("data-question", question);
    dialoguePlayer.toggleAttribute("data-muted", settings.muted);
    dialogueToggle.hidden = !question;
    dialogueSeek.hidden = dialogueElapsed.hidden = dialogueEnd.hidden = settings.muted;
    if (question) {
      const label = ui(settings.muted ? "查看对话原文" : playing ? "暂停对话" : "重听对话");
      if (dialogueToggle.title !== label) {
        dialogueToggle.title = label;
        dialogueToggle.setAttribute("aria-label", label);
        dialogueToggle.querySelector(".lucide-play").toggleAttribute("hidden", settings.muted || playing);
        dialogueToggle.querySelector(".lucide-pause").toggleAttribute("hidden", settings.muted || !playing);
        dialogueToggle.querySelector(".dialogue-read").hidden = !settings.muted;
        dialogueActionLabel.textContent = ui(settings.muted ? "看原文" : playing ? "暂停" : "听对话");
      }
    }
    const at = dialoguePreview ?? dialoguePosition;
    const max = (Math.ceil(total * 20) / 20).toFixed(2);
    if (dialogueSeek.max !== max) dialogueSeek.max = max;
    if (dialogueEnd.textContent !== timeLabel(total)) dialogueEnd.textContent = timeLabel(total);
    if (dialoguePreview === null) dialogueSeek.value = at >= total ? dialogueSeek.max : at;
    if (dialogueElapsed.textContent !== timeLabel(at)) dialogueElapsed.textContent = timeLabel(at);
    dialogueSeek.setAttribute("aria-valuetext", `${timeLabel(at)} / ${timeLabel(total)}`);
    dialogueSeek.style.setProperty("--played", `${Math.min(at / total, 1) * 100}%`);
  }
  function caption(value) {
    lastCaption = value;
    get("subtitle").textContent = value ? `${value[2] ? value[2] + "：" : ""}${value[0]}` : "";
    get("translation").textContent = value?.[3]
      ? value[3].map((line) => meaning(line[1])).join(" ")
      : meaning(value?.[1] || "");
    get("translation").lang = locale.translationLanguage;
    get("translation").hidden = !settings.bilingual || !value?.[1];
    app.dataset.caption = value ? "true" : "false";
  }
  function stopVoice() {
    if (play) {
      if (play.seek && Number.isFinite(audio.duration) && !audio.paused) trackDialoguePosition();
      clearTimeout(play.timer);
      clearTimeout(play.motionTimer);
      if (play.motionFrame !== undefined) motion.cancelVideoFrameCallback(play.motionFrame);
    }
    play = null;
    audio.onended = audio.onerror = null;
    audio.pause();
    motion.pause();
    delete stage.dataset.teacherVideo;
    motionFallback.onload = null;
    motionFallback.hidden = true;
    stage.dataset.speaking = "false";
    updateSkipButton();
    updateAudioButtons();
    updateDialoguePlayer();
  }
  function stopWelcome() {
    welcomeMotion.pause();
    delete stage.dataset.welcomeVideo;
  }
  function syncWelcome() {
    if (screen !== "door" || stagedCourse || document.hidden || reducedMotion.matches) return stopWelcome();
    if (welcomeMotion.ended || welcomeMotion.error) return;
    welcomeMotion.src ||= welcomeMotion.dataset.src;
    welcomeMotion.play().catch(stopWelcome);
  }
  function trackDialoguePosition() {
    if (!play?.seek || !Number.isFinite(audio.duration)) return;
    const clip = play.i - 1;
    if (clip < 0) return;
    const { offsets, durations } = play.timeline;
    dialoguePosition = offsets[clip] + Math.min(audio.currentTime, durations[clip]);
    updateDialoguePlayer();
  }
  function animateTeacher(job) {
    if (reducedMotion.matches || app.dataset.screen === "grammar-order") return;
    let usingFallback = false;
    const fallback = () => {
      if (play !== job || usingFallback) return;
      usingFallback = true;
      clearTimeout(job.motionTimer);
      if (job.motionFrame !== undefined) {
        motion.cancelVideoFrameCallback(job.motionFrame);
        job.motionFrame = undefined;
      }
      motion.pause();
      delete stage.dataset.teacherVideo;
      const show = () => { if (play === job && motionFallback.naturalWidth) motionFallback.hidden = false; };
      motionFallback.onload = show;
      motionFallback.src ||= "./assets/teacher-talk-fallback.webp";
      if (motionFallback.complete) show();
    };
    const showVideo = () => {
      job.motionFrame = undefined;
      if (play === job && !usingFallback && !motion.paused && motion.readyState >= 2) {
        stage.dataset.teacherVideo = "true";
      }
    };
    let lastTime = motion.currentTime;
    const watchVideo = () => {
      if (play !== job || usingFallback) return;
      const time = motion.currentTime;
      if (motion.paused || Math.abs(time - lastTime) < 0.02) return fallback();
      if (!motion.requestVideoFrameCallback) showVideo();
      else if (stage.dataset.teacherVideo !== "true") return fallback();
      lastTime = time;
      job.motionTimer = setTimeout(watchVideo, 1200);
    };
    motion.play().then(() => {
      if (play !== job || usingFallback) return;
      if (motion.requestVideoFrameCallback) job.motionFrame = motion.requestVideoFrameCallback(showVideo);
    }).catch(fallback);
    job.motionTimer = setTimeout(watchVideo, 1200);
  }
  function speak(id, { onDone, onLine, teacher = true, subtitles = true, startAt = 0, endLine = Infinity, lineIndices } = {}) {
    stopVoice();
    const lines = lineIndices ? lineIndices.map((i) => voice[id][i]) : voice[id];
    const job = { i: 0, timer: null, mute, skip: advanceLine };
    if (timelines[id]) {
      job.seek = seek;
      job.timeline = timelines[id];
    }
    play = job;
    updateAudioButtons();
    function finish(unavailable = false) {
      if (play !== job) return;
      stopVoice();
      if (unavailable && teacher && onDone) {
        onLine?.(lines.length - 1);
        caption(subtitles ? [lines.map((line) => line[0]).join(" "), lines.map((line) => line[1]).join(" "), "", lines] : null);
      } else caption(null);
      onDone?.(unavailable);
    }
    if (settings.muted && !teacher) return finish(true);
    if (teacher) {
      stage.dataset.speaking = "true";
      animateTeacher(job);
    }
    updateSkipButton();
    updateDialoguePlayer();
    function mute() {
      if (!teacher) return finish(true);
      if (audio.onended) job.i = Math.max(0, job.i - 1);
      advanceLine();
    }
    function seek(at) {
      const { offsets, total } = job.timeline;
      if (at >= total) {
        dialoguePosition = total;
        return finish();
      }
      job.i = offsets.findIndex((end) => at < end) - 1;
      advanceLine(at - offsets[job.i]);
    }
    function advanceLine(offset = 0) {
      if (play !== job) return;
      clearTimeout(job.timer);
      audio.onended = audio.onerror = null;
      audio.pause();
      if (job.i >= Math.min(lines.length, endLine)) return finish();
      const i = job.i++;
      const line = lines[i];
      if (job.seek) {
        dialoguePosition = job.timeline.offsets[i] + offset;
        updateDialoguePlayer();
      }
      onLine?.(i);
      caption(subtitles ? line : null);
      if (settings.muted) {
        const duration = Math.min(3500, Math.max(1000, line[0].length * 125));
        job.timer = setTimeout(advanceLine, settings.slow ? duration / 0.75 : duration);
        return;
      }
      audio.src = `./assets/voice/${id}-${lineIndices?.[i] ?? i}.wav`;
      if (offset) audio.currentTime = offset;
      audio.playbackRate = settings.slow ? 0.75 : 1;
      audio.onended = () => {
        clearTimeout(job.timer);
        audio.onended = audio.onerror = null;
        job.timer = setTimeout(advanceLine, 120);
      };
      function failLine() {
        if (play === job && audio.onerror === failLine) finish(true);
      }
      audio.onerror = failLine;
      job.timer = setTimeout(failLine, 18000);
      audio.play().catch(failLine);
    }
    if (job.seek) seek(startAt);
    else advanceLine();
  }
  function readBoard(item, kind, label = "") {
    const { emphasis, zh } = item;
    const gloss = kind === "line" ? item.gloss : null;
    const text = gloss ? zh.replace(gloss.text, glossTrigger(gloss, "board-gloss"))
      : emphasis ? zh.replace(emphasis, `<mark>${emphasis}</mark>`) : zh;
    return `${quietHeading(item.zh)}${label ? `<p class="eyebrow">${label}</p>` : ""}
      <div class="read-board" data-kind="${kind}">
        ${item.image ? picture(item.image) : ""}
        <div class="board-reading"><div class="sentence"><div><b lang="zh-CN">${text}</b>${item.py ? `<p class="roman" lang="zh-Latn">${item.py}</p>` : ""}${translation(item.en)}</div></div>
        ${sample()}</div>
      </div>${gloss ? glossNote(gloss, "board-gloss") : ""}`;
  }
  function setGlossOpen(open, button = app.querySelector('[aria-controls="board-gloss"]')) {
    const note = button && get(button.getAttribute("aria-controls"));
    if (!note) return;
    if (open) {
      app.querySelectorAll('[data-action="gloss"][aria-expanded="true"]').forEach((other) => {
        if (other !== button) setGlossOpen(false, other);
      });
    }
    note.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  }
  function grammarLecture() {
    return `<p class="chalk-formula">${ui("主语")} ＋（是）＋ <mark>${ui("时间")}</mark> ＋ ${ui("动词")} ＋ 的</p>
      <div class="chalk-examples">${grammarBoard.map(({ zh, spoken, py, en, focus, cue, sample: clip }, i) =>
        `<article class="chalk-line"${i === explainLine && !explainDone ? ' aria-current="true"' : ""}>
          <div class="chalk-copy"><p class="chalk-cue">${ui(cue)}</p><p class="roman" lang="zh-Latn">${py}</p>
            <p class="chalk-example" lang="zh-CN">${zh.replace(focus, `<mark>${focus}</mark>`)}</p>${translation(en)}</div>
          ${sample(ui("听范读：{label}", { label: spoken }), clip)}
        </article>`).join("")}</div>
      <section class="chalk-summary" aria-labelledby="chalk-summary-title"${explainDone ? "" : " hidden"}>
        <h2 id="chalk-summary-title">${ui("记住这两点")}</h2>
        <p>${ui("用「是……的」强调时间、地点或方式。")}</p>
        <p>${ui("肯定句、疑问句里的「是」可省略；否定句要保留「不是」。")}</p>
      </section>`;
  }
  function syncGrammarLecture(follow = false) {
    const rows = [...deep.querySelectorAll(".chalk-line")];
    rows.forEach((row, i) => {
      if (!explainDone && explainLine === i) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    });
    const summary = deep.querySelector(".chalk-summary");
    if (!summary) return;
    summary.hidden = !explainDone;
    if (follow) {
      const target = explainDone ? summary : rows[explainLine];
      if (target) {
        const bounds = target.getBoundingClientRect();
        const frame = deep.getBoundingClientRect();
        if (bounds.bottom + 5 > frame.bottom) deep.scrollTop += bounds.bottom + 5 - frame.bottom;
        else if (bounds.top < frame.top) deep.scrollTop -= frame.top - bounds.top + 5;
      }
    }
  }
  function vocabularyBoard(step) {
    const { word, image, alt, number } = step;
    const label = step.type !== "review-word" ? `${ui("选词义")} · ${number} / ${vocabularyExercises.length}`
      : step.spacer ? `${ui("选词义")} · ${ui("对比练习")}` : review.missed.includes(word.id) ? `${ui("选词义")} · ${ui("再试一次")}` : ui("选词义");
    return `<p class="eyebrow">${label}</p>
      <div class="vocab-cue"><div>
        <p class="vocab-pinyin" lang="zh-Latn">${word.py}</p>${heading(word.zh, "vocab-word")}
      </div>${sample()}</div>${image ? picture(image, "vocab-picture", alt) : ""}`;
  }
  function overviewBoard(preview = false, recap = false) {
    const sampleNote = preview && isPreviewCourse(stagedCourse)
      ? `<p class="preview-sample-note">${ui("演示板书 · 来自 HSK 1")}</p>` : "";
    const topics = preview ? allTopics : focusTopics || allTopics;
    return heading(preview ? "选择本次学习内容" : recap ? "下课总结" : "今天学什么") + sampleNote +
      `<ol class="overview-notes"${preview ? ' aria-labelledby="lesson-heading"' : ""}>${topics.map((part, i) => {
        const [title, text, , textEn] = overview[part - 1];
        const copy = `<span><strong>${ui(title)}</strong><span class="overview-detail">${learnerText(text, textEn)}</span></span>`;
        return preview ? `<li class="overview-choice"><button type="button" class="topic-toggle" data-action="toggle-topic" data-option="${part}" role="checkbox" aria-checked="${stagedTopics.has(part)}">
          <span class="topic-check" aria-hidden="true">${icon("check")}</span>${copy}</button></li>` :
          `<li${!recap && !overviewFromPreview && i > overviewLine ? " hidden" : ""}${!recap && i === overviewLine && play ? ' data-current="true"' : ""}><span class="overview-number" aria-hidden="true">0${part}</span>${copy}</li>`;
      }).join("")}</ol>`;
  }
  function practiceReport(item, point, isWord = false) {
    const body = point.accurate
      ? (current().type === "line" && item.gloss ? `<p class="report-body report-gloss lesson-gloss">${explanation(item.gloss)}</p>` : "")
      : correctionDetails(item, point, isWord);
    return `<section class="practice-report"${point.accurate ? " data-accurate" : ""} aria-labelledby="practice-heading">
      <div class="report-head"><div><p>${ui("演示反馈")}</p><h2 id="practice-heading" tabindex="-1">${ui(point.accurate ? "读音准确" : "Nancy 的发音提示")}</h2></div>${sample()}</div>
      ${body}
      <div class="report-actions">${pair(btn("record", "再读一次", "secondary", "replay"), btn("next", focusNextLabel("继续"), "primary", "arrow"))}</div>
    </section>`;
  }
  function correctionDetails(item, point, compact = false) {
    let index = 0;
    const tokens = Array.from(item.zh, (char) => {
      if (!/\p{Script=Han}/u.test(char)) return `<span class="pronunciation-punctuation">${char}</span>`;
      const at = index++;
      return `<span class="pronunciation-cell"${at === point.at ? ' data-focus="true"' : ""}><ruby>${char}<rt lang="zh-Latn">${item.pinyin[at]}</rt></ruby></span>`;
    });
    const target = Array.from(item.zh).filter((char) => /\p{Script=Han}/u.test(char))[point.at];
    return `<div class="report-body" tabindex="0" role="region" aria-label="${ui("逐字发音反馈")}">
      <div class="pronunciation">${tokens.join("")}</div>
      <div class="report-tip"><strong>「${target}」 · ${ui(point.label)}</strong>${compact ? "" : `<p>${learnerText(point.note, point.en)}</p>`}</div>
    </div>`;
  }
  const exerciseHeading = (step, title) => `<div class="exercise-heading">${heading(title)}<span class="exercise-count">${step.number} / ${grammarExercises.length}</span></div>`;
  function orderBoard(step) {
    const tile = (i, action) => btn(action, step.tiles[i], "grammar-tile", "", `data-option="${i}"${selection !== null ? " disabled" : ""}`);
    return exerciseHeading(step, "连词成句") +
      `<div class="order-board">
        ${picture(step.image, "order-picture", step.alt)}
        ${translation(step.en, "p", "order-target")}
        <p class="order-target order-target-chinese">${ui(step.zh)}</p>
        <div class="order-controls"${tray.inert ? " inert" : ""}><div class="order-line" role="group" aria-label="${ui("已选词块")}">
          ${tileOrder.length ? tileOrder.map((i) => tile(i, "remove-tile")).join("") : `<span class="order-placeholder">${ui("在这里拼成一句话")}</span>`}
        </div>
        <div class="order-bank" role="group" aria-label="${ui("待选词块")}"${selection !== null ? " hidden" : ""}>
          ${step.tiles.map((_, i) => tileOrder.includes(i) ? `<span class="grammar-tile tile-used" aria-hidden="true">${step.tiles[i]}</span>` : tile(i, "add-tile")).join("")}
        </div></div>
      </div>`;
  }
  const grammarCorrect = (step) => step.kind === "order" ? selection === true : selection === step.answer;
  const sideExercise = (step) => dialogueQuestion(step) || ["grammar-choice", "grammar-judge", "review-choice"].includes(step.type);
  function orderAnalysis(step, correct) {
    const sentence = step.order.map((i) => step.tiles[i]).join("");
    return `<section class="order-analysis" aria-labelledby="order-analysis-heading">
      <div class="order-analysis-head">
        <h2 id="order-analysis-heading" tabindex="-1">${ui("作答结果")}</h2>
        <span class="order-analysis-result"${correct ? " data-correct" : ""}>${correct ? icon("check") : ""}${ui(correct ? "拼对了" : "顺序再调整一下")}</span>
      </div>
      <p class="order-analysis-sentence"><span>${ui("正确语序")}</span><strong>${sentence}</strong></p>
      ${btn(correct ? "next" : "grammar-retry", correct ? focusNextLabel(step.number === grammarExercises.length ? "进入课文" : "下一题") : "再试一次",
        "primary", correct ? "arrow" : "replay")}
    </section>`;
  }
  function grammarDesk(step) {
    if (selection !== null) {
      const correct = grammarCorrect(step);
      if (step.kind === "order") return orderAnalysis(step, correct);
      const label = correct ? (step.kind === "judge" ? "判断正确" : "答对了") : "再想一想";
      const next = step.type === "review-choice" ? (step.number === 2 ? "继续" : "下一题")
        : focusNextLabel(step.number === grammarExercises.length ? "进入课文" : "下一题");
      const answer = correct ? (step.kind === "choice" ? step.options[step.answer] : step.corrected) : "";
      return `<p class="desk-note grammar-note" role="status"><strong>${ui(label)}</strong>${answer ? `<span>${answer}</span>` : ""}</p>` +
        btn(correct ? "next" : "grammar-retry", correct ? next : "再试一次",
          "primary", correct ? "arrow" : "replay");
    }
    if (step.kind === "order") {
      return pair(btn("reset-tiles", "清空", "secondary", "replay", tileOrder.length ? "" : "disabled"),
        btn("submit-tiles", "提交", "primary", "check", tileOrder.length === step.tiles.length ? "" : "disabled"));
    }
    const buttons = step.options.map((text, i) =>
      `<button type="button" class="answer" data-action="choose" data-option="${i}">
        <span class="answer-glyph" aria-hidden="true">${step.kind === "judge" ? icon(i === 0 ? "check" : "close") : "ABC"[i]}</span>
        <span class="grammar-option">${step.pinyin ? `<small lang="zh-Latn">${step.pinyin[i]}</small>` : ""}<strong>${step.kind === "judge" ? ui(text) : text}</strong></span>${step.kind === "choice" ? `<span class="answer-end">${icon("chevron")}</span>` : ""}
      </button>`).join("");
    return `<div class="answers grammar-answers" data-kind="${step.kind}" role="group" aria-label="${ui("作答")}">${buttons}</div>`;
  }
  const partTitles = ["课堂预告", "生词", "语法点", "课文", "下课总结", "本节复盘"];
  function lessonPart({ type, kind }) {
    if (type.startsWith("review-")) return 5;
    const isGrammar = !!kind || ["grammar-intro", "example", "explain"].includes(type);
    return ["word", "meaning", "vocab-choice"].includes(type) ? 1 : isGrammar ? 2 :
      ["listen", "question", "line"].includes(type) ? 3 : type === "summary" ? 4 : 0;
  }
  function progress() {
    const part = lessonPart(current());
    const topics = focusTopics || allTopics;
    get("progress").innerHTML = screen === "lesson" ? `<div class="progress-label"><span>${ui(partTitles[part])}</span><strong>Part 1${topics.includes(part) ? ` · ${topics.indexOf(part) + 1}/${topics.length}` : ""}</strong></div>
      <div class="progress-track" aria-hidden="true" style="grid-template-columns: repeat(${topics.length}, minmax(0, 1fr))">${topics.map((n) => `<span class="${n < part ? "filled" : n === part ? "active" : ""}"></span>`).join("")}</div>` : "";
  }
  function setupDemoLocations() {
    const labels = {
      overview: () => ui("课堂预告"), word: (step) => `${ui("生词")} · ${step.item.zh}`,
      meaning: () => ui("看图选词"), "vocab-choice": (step) => `${ui("选词义")} · ${step.word.zh}`,
      "grammar-intro": () => ui("语法导入 · 是……的"), example: (step) => `${ui("语法例句")} ${step.index + 1} · ${step.item.zh}`,
      explain: () => ui("语法板书"), "grammar-choice": (step) => `${ui("选一句")} · ${step.number}/${grammarExercises.length}`,
      "grammar-judge": (step) => `${ui("判断正误")} · ${step.number}/${grammarExercises.length}`,
      "grammar-order": (step) => `${ui("连词成句")} · ${step.number}/${grammarExercises.length}`,
      listen: () => ui("听课文 · 在饭店"), question: (step) => `${ui(step.track ? "听力加练" : "课文理解")} · ${ui("第 {n} 题", { n: step.index + 1 })}`,
      line: (step) => `${ui("逐句听读")} · ${ui("第 {n} 句", { n: step.index + 1 })}`, summary: () => ui("下课总结"),
      "review-word": () => `${ui("复盘")} · ${ui("选词义")}`, "review-grammar": () => `${ui("复盘")} · ${ui("语法自评")}`,
      "review-explain": () => `${ui("复盘")} · ${ui("回看语法")}`, "review-tip": () => `${ui("复盘")} · ${ui("练习过渡")}`,
      "review-choice": (step) => `${ui("复盘")} · ${ui("巩固题")} ${step.number}/2`, "review-end": () => `${ui("复盘")} · ${ui("收尾")}`,
      "review-question": () => `${ui("复盘")} · ${ui("课文理解")}`,
    };
    const entry = document.createElement("optgroup");
    entry.label = ui("入场");
    entry.append(new Option(ui("欢迎页"), "door"), new Option(ui("Nancy 欢迎"), "welcome"), new Option(ui("选择级别"), "levels"));
    const groups = partTitles.map((label) => Object.assign(document.createElement("optgroup"), { label: ui(label) }));
    lessons.forEach((step, i) => groups[lessonPart(step)].append(new Option(labels[step.type](step), String(i))));
    const done = new Option(ui("课程已完成"), "done");
    done.disabled = true;
    done.hidden = true;
    demoLocation.replaceChildren(entry, ...groups, done);
  }
  function syncDemoLocation() {
    const topics = demoTopicScope();
    for (const group of demoLocation.querySelectorAll("optgroup")) {
      for (const option of group.children) {
        const step = lessons[option.value];
        if (step) option.hidden = option.disabled = !allowsTopicStep(step, topics);
      }
      group.hidden = Array.from(group.children).every((option) => option.hidden);
    }
    demoLocation.value = screen === "lesson" ? String(index) : screen;
  }
  function demoTopicScope() {
    if (focusTopics) return focusTopics;
    return screen === "door" && isSampleCourse(stagedCourse) && stagedTopics.size < allTopics.length
      ? allTopics.filter((part) => stagedTopics.has(part)) : null;
  }
  function allowsTopicStep(step, topics) {
    if (step.type === "review-question") return !!topics?.includes(3);
    if (topics && step.type.startsWith("review-")) {
      if (step.type === "review-end") return topics.length > 0;
      return topics.includes(step.type === "review-word" ? 1 : 2);
    }
    return !topics || (topics.length > 0 &&
      (step.type === "overview" || step.type === "summary" || topics.includes(lessonPart(step))));
  }
  function renderBoard() {
    const board = get("board-copy");
    const step = current();
    deep.hidden = true;
    deep.removeAttribute("data-transcript");
    deep.removeAttribute("data-reader");
    deep.removeAttribute("data-lecture");
    deep.removeAttribute("tabindex");
    deep.removeAttribute("aria-label");
    deep.innerHTML = "";
    switch (screen === "lesson" ? step.type : screen) {
      case "door":
        board.innerHTML = !stagedCourse
          ? heading("欢迎来到 HSK 中文课堂") + `<p class="description">${ui("Nancy 老师")}</p>`
          : isSampleCourse(stagedCourse) || isPreviewCourse(stagedCourse)
            ? overviewBoard(true) : heading("暂未开放");
        break;
      case "welcome": board.innerHTML = heading("HSK 中文课堂"); break;
      case "levels": board.innerHTML = heading("选择 HSK 级别"); break;
      case "overview": board.innerHTML = overviewBoard(); break;
      case "word": board.innerHTML = readBoard(step.item, "word", `${step.index + 1} / ${words.length}`); break;
      case "example": board.innerHTML = readBoard(step.item, "example", ui("例句 {n} / {total}", { n: step.index + 1, total: examples.length })); break;
      case "meaning": board.innerHTML = heading("图里是什么车？") + picture("chuzuche", "question-pic", "一辆黄色小汽车，车顶有标志"); break;
      case "vocab-choice":
      case "review-word": board.innerHTML = vocabularyBoard(step); break;
      case "grammar-intro": board.innerHTML = heading("是……的"); break;
      case "explain":
      case "review-explain":
        board.innerHTML = heading("是……的");
        deep.hidden = false;
        deep.dataset.lecture = "";
        deep.setAttribute("tabindex", "0");
        deep.setAttribute("aria-label", ui("语法板书"));
        deep.innerHTML = grammarLecture();
        break;
      case "grammar-choice":
        board.innerHTML = exerciseHeading(step, "选一句") + `<p class="exercise-prompt">${ui(step.zh)}</p>`;
        break;
      case "review-choice":
        board.innerHTML = `<div class="exercise-heading">${heading("选一句")}<span class="exercise-count">${step.number} / 2</span></div>` +
          `<p class="exercise-prompt">${ui(step.zh)}</p>`;
        break;
      case "grammar-judge":
        board.innerHTML = exerciseHeading(step, "这句话说得对吗？") +
          `<div class="sentence"><div><b lang="zh-CN">${step.zh}</b><p class="roman" lang="zh-Latn">${step.py}</p>${translation(step.en)}</div></div>`;
        break;
      case "grammar-order": board.innerHTML = orderBoard(step); break;
      case "listen": board.innerHTML = heading("在饭店") +
        btn("reader-open", "课文原文", "reader-entry", "mark", 'id="reader-entry" aria-expanded="false" aria-controls="deep-board"') +
        picture("dialogue", "question-pic"); break;
      case "review-question":
      case "question": board.innerHTML = (step.track ? `<p class="eyebrow">${ui("听课文，做选择")}</p>` : "") + heading(step.zh) +
        (step.image ? picture(step.image, "listening-picture") : ""); break;
      case "line": board.innerHTML = readBoard(step.item, "line", `${step.who} · ${step.index + 1} / ${dialogue.length}`); break;
      case "summary": board.innerHTML = focusTopics ? overviewBoard(false, true) : revealed ? readBoard(takeaway, "example") : quietHeading("下课总结"); break;
      case "review-grammar": {
        const { image, gloss, ...example } = examples[0];
        board.innerHTML = readBoard(example, "example", "你会用「是……的」了吗？");
        break;
      }
      case "review-tip":
        board.innerHTML = heading("「是……的」巩固练习");
        break;
      case "review-end":
      case "done":
        board.innerHTML = heading(screen === "done" ? "Part 1 已完成" : "本节复盘结束") +
          (review.needsGrammar ? `<p class="description">${ui("待巩固：「是……的」")}</p>` : "");
        break;
    }
    applyLanguage();
  }
  function renderDesk() {
    const step = current();
    tray.toggleAttribute("data-tall", !!(screen === "lesson" && (step.options || (step.kind && selection !== null) || step.type === "review-grammar")) || screen === "levels" || practiceState === "report");
    tray.toggleAttribute("data-report", practiceState === "report");
    if (screen === "door") {
      const integratedEntry = fromHsk || fromStudy;
      const hasProgress = resumeOnEntry && saved !== null;
      if (stagedCourse) {
        const playable = isSampleCourse(stagedCourse);
        desk.innerHTML = `<p id="staged-course-notice" class="staged-course-notice" role="status">${courseUnavailable ? ui("暂未开放") : ""}</p>` +
          btn("start-selected", hasTopicPreview(stagedCourse) ? "开始上课" : "暂未开放", "primary", "arrow", canStartStagedCourse() ? "" : "disabled") +
          `<div class="staged-links">${btn("courses", "选择课程", "course-link")}${playable && saved !== null && stagedTopics.size === allTopics.length ? btn("resume", "继续上次", "course-link") : ""}</div>`;
      } else desk.innerHTML = btn(hasProgress ? "resume" : integratedEntry ? "courses" : "welcome",
        hasProgress ? "继续上次" : integratedEntry ? "选择课程" : "进入教室", "primary", "arrow") +
        `<div class="staged-links">${hasProgress ? btn("courses", "选择课程", "course-link") : ""}</div>`;
    }
    else if (screen === "done") desk.innerHTML = btn("start", "再学一遍", "primary", "replay");
    else if (screen === "welcome") desk.innerHTML = btn("levels", "选择级别", "primary", "arrow");
    else if (screen === "levels") {
      desk.innerHTML = `<div class="level-drawer">
        <div class="level-grid" role="group" aria-label="${ui("暂未开放的 HSK 级别")}">
          ${Array.from({ length: 6 }, (_, i) => btn("level", `HSK ${i + 1}`, "level-option", "", "disabled")).join("")}
        </div>
        <p class="level-status">${ui("分级课程暂未开放")}</p>
        ${saved === null
          ? btn("start", "体验 HSK · Part 1", "primary", "arrow")
          : `${btn("resume", "继续上次", "primary", "arrow")}${btn("start", "从本节开头开始", "secondary")}`}
      </div>`;
    } else if (readStep()) {
      if (practiceState === "report") desk.innerHTML = practiceReport(step.item, practicePoint, step.type === "word");
      else if (practiceBusy()) desk.innerHTML = "";
      else desk.innerHTML = pair(btn("record", `${mic}<span>${ui("跟读（演示）")}</span>`, "secondary"), btn("next", focusNextLabel(nextText()), "primary", "arrow"));
    } else if (step.kind) {
      desk.innerHTML = grammarDesk(step);
    } else if (step.type === "review-grammar") {
      const statuses = ["没懂", "懂了但不熟", "会用了"];
      desk.innerHTML = reviewHelp
        ? `<p class="desk-note" role="status">${ui("要再看一次 Nancy 怎么讲吗？")}</p>` +
          pair(btn("review-defer", "先记为待巩固", "secondary"), btn("review-watch", "回看讲解", "primary", "replay"))
        : `<div class="answers review-ratings" role="group" aria-label="${ui("语法自评")}">${statuses.map((status, i) =>
          btn("review-rate", `<strong>${ui(status)}</strong><span class="answer-end">${icon("chevron")}</span>`, "answer", "", `data-option="${i}"`)).join("")}</div>`;
    } else if (isExplain(step)) {
      desk.innerHTML = pair(btn("replay", "再讲一遍", "secondary", "replay"),
        step.type === "review-explain" ? btn("review-return", "返回复盘", "primary", "arrow")
          : btn("next", "开始语法练习", "primary", "arrow"));
    } else if (step.type === "review-tip") {
      desk.innerHTML = btn("next", "做两道练习", "primary", "arrow");
    } else if (returnQuestion) {
      desk.innerHTML = btn("next-question", "返回题目", "primary", "arrow");
    } else if (step.options && selection === null) {
      const optionLanguage = step.word ? ` lang="${locale.translationLanguage}"` : "";
      desk.innerHTML = `<div class="answers${step.pinyin ? " listening-answers" : ""}" role="group" aria-label="${ui("作答")}">${step.options.map((text, i) =>
        `<button type="button" class="answer" data-action="choose" data-option="${i}"><span class="answer-glyph" aria-hidden="true">${"ABCD"[i]}</span>
        ${step.pinyin ? `<span class="grammar-option"><small lang="zh-Latn">${step.pinyin[i]}</small><strong>${text}</strong></span>` :
          `<strong${optionLanguage}>${step.word ? meaning(text) : text}</strong><span class="answer-end">${icon("chevron")}</span>`}</button>`).join("")}</div>`;
    } else if (step.options) {
      const correct = selection === step.answer;
      const reviewWord = step.type === "review-word";
      const feedback = step.word
        ? (correct || step.spacer ? `${ui(correct ? "答对了。" : "正确词义：")}${step.word.zh} · <strong lang="${locale.translationLanguage}">${meaning(step.options[step.answer])}</strong>`
          : reviewWord ? learnerText(...voice[`review-word-retry-${step.word.id}`][0]) : ui("再想一想，也可以听一遍这个词。"))
        : step.track ? learnerText(...(correct ? step.tip : step.hint))
          : (correct ? ui("对，{answer}。", { answer: step.options[selection] }) : ui(dialogueQuestion(step) ? "留意是谁坐出租车、谁和朋友一起开车。" : "看看车顶的灯，再想一想。"));
      desk.innerHTML = `<p class="desk-note" role="status">${feedback}</p>` +
        (reviewWord ? btn("review-next-word", "继续", "primary", "arrow") :
          btn(correct ? "next" : "retry", correct ? focusNextLabel(nextText()) : "再选一次", "primary", correct ? "arrow" : "replay"));
    } else if (step.type === "listen") {
      desk.innerHTML = heardText
        ? pair(btn("hear", "再听对话", "secondary", "replay"), btn("next", "开始答题", "primary", "arrow"))
        : btn("hear", settings.muted ? "看一遍对话" : "听课文", "primary", "audio");
    } else if (step.type === "summary") {
      desk.innerHTML = "";
    } else if (step.type === "review-end") {
      desk.innerHTML = btn("finish", focusTopics ? "返回本节预览" : "完成本节", "primary", "check");
    } else desk.innerHTML = btn("next", focusNextLabel(nextText()), "primary", "arrow");
    updateAudioButtons();
    applyLanguage();
  }
  function applyLanguage() {
    app.querySelectorAll("[data-english]").forEach((el) => { el.hidden = !settings.bilingual; });
    caption(lastCaption);
    menu.querySelector("[data-action=bilingual]").setAttribute("aria-pressed", String(settings.bilingual));
    menu.querySelector("[data-action=chinese]").setAttribute("aria-pressed", String(!settings.bilingual));
  }
  function settingsView() {
    const mute = get("sound");
    mute.innerHTML = icon(settings.muted ? "mute" : "audio");
    mute.title = ui(settings.muted ? "开启声音" : "静音");
    mute.setAttribute("aria-label", mute.title);
    mute.setAttribute("aria-pressed", String(settings.muted));
    get("slow").setAttribute("aria-pressed", String(settings.slow));
    get("replay").disabled = screen === "done" || screen === "levels" || practiceBusy() || !!reader ||
      (screen === "lesson" && (current().type === "review-tip" || (current().kind && selection !== null)));
    updateAudioButtons();
    applyLanguage();
    if (reader) updateReaderControls();
  }
  function updateAudioButtons() {
    app.querySelectorAll("[data-action=sample]").forEach((button) => {
      button.disabled = settings.muted || practiceBusy() || (!!button.dataset.sample && !!play);
      if (settings.muted) button.title = ui("开启声音后可播放");
      else button.title = button.getAttribute("aria-label") || button.textContent;
    });
  }
  function closeMenu() {
    menu.hidden = true;
    get("captions-toggle").setAttribute("aria-expanded", "false");
  }
  function closeSettings(restoreFocus = false) {
    if (classSettings.hidden) return;
    closeMenu();
    classSettings.hidden = true;
    settingsTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) settingsTrigger.focus({ preventScroll: true });
  }
  const hasCurrentCourse = () => screen === "lesson" || screen === "done" || saved !== null || !!lastCompletion;
  const coursePath = (course) => ui("{level} · 第 {lesson} 课 · Part {part}", {
    ...course, level: `HSK ${course.level}`,
  });
  const matchesCourse = (course, target) => course?.level === target.level &&
    course.lesson === target.lesson && course.part === target.part;
  const isSampleCourse = (course) => matchesCourse(course, sampleCourse);
  const isPreviewCourse = (course) => matchesCourse(course, previewCourse);
  const hasTopicPreview = (course) => isSampleCourse(course) || isPreviewCourse(course);
  const canStartStagedCourse = () => hasTopicPreview(stagedCourse) && stagedTopics.size > 0;
  function renderCoursePath() {
    const course = (screen === "door" && stagedCourse) || (hasCurrentCourse() && sampleCourse);
    const path = course ? coursePath(course) : ui("课程目录");
    get("course-path").textContent = path;
    courseTrigger.setAttribute("aria-label", course ? ui("换课程：{path}", { path }) : path);
  }
  function updateCourseSelection() {
    const start = get("course-start");
    const preview = isPreviewCourse(pendingCourse);
    const canConfirm = preview || isSampleCourse(pendingCourse);
    get("course-confirm").hidden = directoryLevel === null || screen === "door";
    get("course-selection").textContent = pendingCourse ? coursePath(pendingCourse) : ui("请选择一个 Part");
    get("course-unavailable").textContent = directoryUnavailable ? ui("暂未开放") : "";
    start.disabled = !canConfirm;
    const label = preview || !pendingCourse ? "开始上课" : !canConfirm ? "暂未开放" :
      screen === "lesson" ? "继续本课" : saved !== null ? "继续上次" : "开始上课";
    start.innerHTML = `${icon("arrow")}${ui(label)}`;
    for (const row of courseList.querySelectorAll('[data-action="select-part"]')) {
      const selected = pendingCourse?.lesson === Number(row.dataset.lesson) &&
        pendingCourse.part === Number(row.dataset.option);
      row.setAttribute("aria-pressed", String(selected));
      row.querySelector(".course-check").hidden = !selected;
    }
  }
  function renderDirectory(expandedLesson = 0) {
    const title = get("course-directory-title");
    const selectedLevel = courseCatalog.find(({ level }) => level === directoryLevel);
    if (!selectedLevel) {
      title.innerHTML = `<h2 tabindex="-1">${ui("选择 HSK 级别")}</h2>`;
      courseList.innerHTML = `<ul class="course-levels">${courseCatalog.map(({ level, preview }) => `<li>
        <button type="button" class="course-row" data-action="course-level" data-option="${level}">
          <strong class="course-copy">HSK ${level}</strong>
          ${preview ? `<span class="course-unavailable">${ui("示例目录")}</span>` : ""}${icon("chevron")}
        </button></li>`).join("")}</ul>`;
      updateCourseSelection();
      return;
    }
    title.innerHTML = `${btn("course-levels", ui("全部级别"), "course-back", "chevron")}
      <h2 tabindex="-1">HSK ${selectedLevel.level}${selectedLevel.preview ? ` <small>${ui("示例目录")}</small>` : ""}</h2>`;
    courseList.innerHTML = selectedLevel.lessons.map((partCount, lessonIndex) => {
      const lesson = lessonIndex + 1;
      const parts = Array.from({ length: partCount }, (_, partIndex) => {
        const part = partIndex + 1;
        const course = { level: selectedLevel.level, lesson, part };
        const available = isSampleCourse(course);
        return `<li>
          <button type="button" class="course-row" data-action="select-part" data-lesson="${lesson}" data-option="${part}"${available && hasCurrentCourse() ? ' aria-current="true"' : ""}>
            ${available ? '<img src="./assets/dialogue.webp" width="48" height="36" alt="">' : ""}
            <span class="course-copy">${available ? `<strong>Part ${part}</strong><small>${ui("课文：在饭店")}</small>` : `Part ${part}`}</span>
            ${available || isPreviewCourse(course) ? "" : `<span class="course-unavailable">${ui("暂未开放")}</span>`}
            <span class="course-check" aria-hidden="true" hidden>${icon("check")}</span>
          </button>
        </li>`;
      }).join("");
      return `<details class="course-lesson" name="directory-lessons" data-lesson="${lesson}"${lesson === expandedLesson ? " open" : ""}>
        <summary><span>${ui("第 {n} 课", { n: lesson })}</span>${icon("chevron")}</summary>
        <ul class="course-parts">${parts}</ul>
      </details>`;
    }).join("");
    updateCourseSelection();
  }
  function showDirectoryLevel(level) {
    directoryLevel = level;
    directoryUnavailable = false;
    const reference = (screen === "door" && stagedCourse) || (hasCurrentCourse() && sampleCourse);
    pendingCourse = reference && reference.level === level ? reference : null;
    renderDirectory(pendingCourse?.lesson || 0);
    courseList.scrollTop = 0;
  }
  function openDirectory(opener = courseTrigger) {
    if (directory.open || dialog.open) return;
    directoryOpener = opener;
    closeSettings();
    if (reader?.active) stopVoice();
    else if (!reader && (play || practiceBusy())) {
      const retryNarration = screen === "lesson" && (["overview", "summary"].includes(current().type) || isExplain()) && tray.inert;
      stopVoice();
      caption(null);
      if (practiceBusy()) {
        clearPractice();
        renderDesk();
        settingsView();
      }
      if (retryNarration) directory.dataset.restartNarration = "";
      else if (tray.inert) unlock();
    }
    showDirectoryLevel((screen === "door" && stagedCourse?.level) || (hasCurrentCourse() ? sampleCourse.level : null));
    directory.show();
    courseList.scrollTop = 0;
    classroom.inert = true;
    courseTrigger.setAttribute("aria-expanded", "true");
  }
  function closeDirectory({ focus = true, restart = true } = {}) {
    if (!directory.open) return;
    const restartNarration = directory.hasAttribute("data-restart-narration");
    directory.removeAttribute("data-restart-narration");
    directory.close();
    classroom.inert = false;
    courseTrigger.setAttribute("aria-expanded", "false");
    if (restart && restartNarration) narrate();
    if (focus) (directoryOpener?.isConnected ? directoryOpener : courseTrigger).focus({ preventScroll: true });
    directoryOpener = null;
  }
  function render(focus = false) {
    const step = current();
    app.dataset.screen = screen === "lesson" ? step.type : screen;
    const sideboard = sideExercise(step) || step.item?.image || (focusTopics && step.type === "summary") || ["overview", "word", "meaning", "vocab-choice", "review-word", "listen"].includes(step.type);
    const preview = screen === "door" && !!stagedCourse;
    app.toggleAttribute("data-course-preview", preview);
    app.toggleAttribute("data-sideboard", preview || (screen === "lesson" && !!sideboard));
    app.querySelector("[data-action=exit]").hidden = screen !== "lesson";
    get("app-home").hidden = screen !== "door";
    courseTrigger.hidden = !(screen === "lesson" || screen === "done" || (screen === "door" && (stagedCourse || saved !== null || fromHsk || fromStudy)));
    renderCoursePath();
    app.querySelector(".topbar .brand").hidden = !courseTrigger.hidden;
    get("settings-playback").hidden = screen === "door";
    progress();
    syncDemoLocation();
    renderBoard();
    renderDesk();
    settingsView();
    syncWelcome();
    if (focus) get("lesson-heading").focus({ preventScroll: true });
  }
  function unlock() {
    if (screen === "lesson" && current().type === "summary" && !revealed) {
      revealed = true;
      renderBoard();
    }
    setTray(true);
  }
  function narrate() {
    if (["door", "done", "levels"].includes(screen)) return;
    const step = current();
    const focusedNarration = screen === "lesson" && focusTopics && ["overview", "summary"].includes(step.type);
    const id = screen === "welcome" ? "welcome" : focusedNarration ? `focus-${step.type}` : step.voice;
    if (!id) return unlock();
    setTray(false);
    if (screen === "lesson" && step.type === "overview") overviewLine = -1;
    if (isExplain(step)) {
      explainLine = -1;
      explainDone = false;
      deep.scrollTop = 0;
      syncGrammarLecture();
    }
    speak(id, {
      lineIndices: focusedNarration ? focusTopics.map((part) => part - 1) : undefined,
      onLine(i) {
        if (screen !== "lesson") return;
        if (step.type === "overview") {
          overviewLine = i;
          renderBoard();
        }
        if (isExplain(step)) {
          explainLine = i;
          syncGrammarLecture(true);
        }
        if (!focusTopics && step.type === "summary" && i === 1 && !revealed) {
          revealed = true;
          renderBoard();
        }
      },
      onDone() {
        if (screen === "lesson" && step.type === "summary") {
          review = freshReview();
          return openStep(!focusTopics || focusTopics.includes(1) ? reviewStart : afterWordReview());
        }
        if (screen === "lesson" && step.type === "overview") renderBoard();
        if (screen === "lesson" && isExplain(step)) {
          explainDone = true;
          unlock();
          syncGrammarLecture(true);
          return;
        }
        unlock();
      }
    });
  }
  function clearPractice() {
    clearTimeout(practiceTimer);
    practiceState = "";
    practicePoint = null;
    updateSkipButton();
  }
  function startPractice() {
    if (!readStep() || practiceBusy()) return;
    const { feedback } = current().item;
    const draw = Math.floor(Math.random() * (feedback.length + 1));
    // A retry can pass; if it still needs work, keep coaching the same sound.
    if (draw === feedback.length) practicePoint = accurateResult;
    else if (!practicePoint || practicePoint.accurate) practicePoint = feedback[draw];
    stopVoice();
    setGlossOpen(false);
    practiceState = "waiting";
    caption(current().type === "word" ? ["跟着读一遍。", "Say it out loud."] : ["等一下，Nancy 马上给你演示点评。", "One moment. Nancy’s demo feedback is coming up."]);
    setTray(false);
    renderDesk();
    settingsView();
    practiceTimer = setTimeout(coachPractice, 1350);
  }
  function coachPractice() {
    if (practiceState !== "waiting") return;
    clearTimeout(practiceTimer);
    const report = () => {
      practiceState = "report";
      caption(null);
      renderDesk();
      settingsView();
      setTray(true);
      get("practice-heading").focus({ preventScroll: true });
    };
    if (current().type === "word") return report();
    practiceState = "coaching";
    speak(practicePoint.voice, { onDone: report });
  }
  function openStep(i, focus = true) {
    const nextQuestion = screen === "lesson" && i === index + 1 &&
      current().type === "question" && lessons[i]?.type === "question" && trackId() === trackId(lessons[i]);
    stopVoice();
    reader = null;
    clearPractice();
    caption(null);
    overviewFromPreview = lessons[i]?.type === "overview" && screen === "door" && isSampleCourse(stagedCourse);
    stagedCourse = null;
    courseUnavailable = false;
    screen = "lesson";
    index = i;
    if (!demoMode && !focusTopics) {
      saved = i;
      savedReview = i >= reviewStart ? structuredClone(review) : null;
      save();
    }
    selection = null;
    reviewHelp = false;
    tileOrder = [];
    heardText = false;
    if (!nextQuestion) dialoguePosition = 0;
    dialoguePreview = null;
    returnQuestion = false;
    revealed = false;
    explainLine = -1;
    explainDone = false;
    overviewLine = -1;
    setTray(false, false);
    render(focus);
    narrate();
  }
  function returnToTopicPreview() {
    stopVoice();
    clearPractice();
    focusTopics = null;
    stagedCourse = sampleCourse;
    screen = "door";
    caption(null);
    render(true);
    setTray(true, false);
  }
  function nextReviewWord() {
    const step = current();
    const correct = selection === step.answer;
    if (step.spacer) review.lastMiss = null;
    else {
      const id = review.queue.shift();
      review.lastMiss = correct ? null : id;
      if (!correct) {
        review.queue.push(id);
        if (!review.missed.includes(id)) review.missed.push(id);
      }
    }
    openStep(review.queue.length ? reviewStart : afterWordReview());
  }
  function dialogueText() {
    app.removeAttribute("data-sideboard");
    const board = get("board-copy");
    board.innerHTML = heading(current().track ? "听力原文" : "在饭店");
    deep.hidden = false;
    deep.setAttribute("data-transcript", "");
    deep.innerHTML = `<div class="transcript" role="region" aria-label="${ui("对话原文")}">${timelines[trackId()].rows.map(([who, zh, en]) =>
      `<p><small lang="zh-CN">${who}</small><span lang="zh-CN">${zh}</span>${translation(en, "span")}</p>`).join("")}</div>`;
    applyLanguage();
  }
  function hear(startAt = 0) {
    setTray(false);
    app.setAttribute("data-sideboard", "");
    renderBoard();
    speak("dialogue", { teacher: false, startAt, onDone(unavailable) {
      if (!unavailable) dialoguePosition = timelines.dialogue.total;
      heardText = true;
      renderDesk();
      if (unavailable) return openReader(settings.muted ? "" : "暂时无法播放音频");
      setTray(true);
    } });
  }
  function openReader(error = "") {
    if (reader || screen !== "lesson" || current().type !== "listen") return;
    stopVoice();
    caption(null);
    reader = { lessonPosition: dialoguePosition, mode: "", line: -1, active: false, error };
    dialoguePosition = 0;
    dialoguePreview = null;
    renderReader();
    setTray(false, false);
    settingsView();
    get("reader-heading").focus({ preventScroll: true });
  }
  function renderReader() {
    get("board-copy").innerHTML = heading("在饭店");
    deep.hidden = false;
    deep.setAttribute("data-transcript", "");
    deep.setAttribute("data-reader", "");
    deep.innerHTML = `<section class="reader" aria-labelledby="reader-heading">
      <div class="reader-head"><h2 id="reader-heading" tabindex="-1">${ui("课文原文")}</h2>
        ${btn("reader-close", "收起", "reader-tool", "close")}</div>
      <div class="reader-tools" role="group" aria-label="${ui("原文工具")}">
        ${btn("reader-play", "听全文", "reader-tool reader-play", "play", 'id="reader-play"')}
        ${btn("reader-pinyin", "拼音", "reader-tool", "", 'aria-pressed="false" aria-controls="reader-lines"')}
        ${btn("reader-translation", "翻译", "reader-tool", "", 'aria-pressed="false" aria-controls="reader-lines"')}
      </div>
      <p class="reader-status" id="reader-status" role="status" hidden></p>
      <ol class="reader-lines" id="reader-lines" aria-label="${ui("课文句子")}">${lines.map(({ who, item }, i) => `
        <li class="reader-line">
          ${btn("reader-line", `<span class="reader-line-copy" lang="zh-CN"><small>${who}</small><strong>${item.zh}</strong></span>
            <span class="reader-line-icon" aria-hidden="true">${icon("audio")}</span>`,
            "reader-line-button", "", `data-option="${i}"`)}
          <p class="reader-aid" data-reader-pinyin lang="zh-Latn" hidden>${item.py}</p>
          <p class="reader-aid" data-reader-translation lang="${locale.translationLanguage}" hidden>${meaning(item.en)}</p>
        </li>`).join("")}</ol>
    </section>`;
    updateReaderControls();
  }
  function closeReader() {
    if (!reader) return;
    stopVoice();
    dialoguePosition = reader.lessonPosition;
    reader = null;
    renderBoard();
    renderDesk();
    settingsView();
    setTray(true, false);
    get("reader-entry").focus({ preventScroll: true });
  }
  function updateReaderControls() {
    get("reader-play").innerHTML = reader.active && reader.mode === "all" ? `${icon("pause")}${ui("暂停")}` :
      `${icon("play")}${ui(reader.mode === "all" ? "继续播放" : "听全文")}`;
    get("reader-play").disabled = settings.muted;
    const status = get("reader-status");
    status.textContent = ui(settings.muted ? "已静音" : reader.error);
    status.hidden = !status.textContent;
    deep.querySelectorAll("[data-action=reader-line]").forEach((button, i) => {
      const playing = reader.active && reader.line === i;
      const pauseLine = playing && reader.mode === "line";
      button.disabled = settings.muted;
      button.closest("li").toggleAttribute("data-playing", playing);
      button.querySelector(".reader-line-icon").innerHTML = icon(pauseLine ? "pause" : "audio");
      button.title = ui(pauseLine ? "暂停这句" : "听这句");
      if (playing) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    for (const [name, show] of Object.entries(readerAids)) {
      deep.querySelector(`[data-action=reader-${name}]`).setAttribute("aria-pressed", String(show));
      deep.querySelectorAll(`[data-reader-${name}]`).forEach((el) => { el.hidden = !show; });
    }
  }
  function playReader(line) {
    if (!reader || settings.muted) return;
    const state = reader;
    const full = line === undefined;
    const pause = state.active && (full ? state.mode === "all" : state.mode === "line" && state.line === line);
    if (pause) {
      stopVoice();
      state.active = false;
      if (!full) state.mode = "";
      updateReaderControls();
      return;
    }
    stopVoice();
    const { offsets, total } = timelines.dialogue;
    const startAt = full ? (state.mode === "all" && dialoguePosition < total ? dialoguePosition : 0) : offsets[line];
    state.mode = full ? "all" : "line";
    state.active = true;
    state.error = "";
    speak("dialogue", { teacher: false, subtitles: false, startAt, endLine: full ? undefined : line + 1,
      onLine(i) {
        state.line = i;
        updateReaderControls();
        if (full) deep.querySelector("[data-playing]")?.scrollIntoView({ block: "nearest" });
      },
      onDone(unavailable) {
        state.active = false;
        if (!unavailable || !settings.muted || !full) state.mode = "";
        state.error = unavailable && !settings.muted ? "暂时无法播放音频" : "";
        updateReaderControls();
      }
    });
  }
  function showQuestionTranscript() {
    returnQuestion = true;
    dialogueText();
    renderDesk();
    updateDialoguePlayer();
    get("lesson-heading").focus({ preventScroll: true });
  }
  function hearInQuestion(startAt) {
    if (settings.muted) return showQuestionTranscript();
    const id = trackId();
    speak(id, { teacher: false, startAt, onDone(unavailable) {
      if (!unavailable) dialoguePosition = timelines[id].total;
      else if (!settings.muted) return showQuestionTranscript();
      updateDialoguePlayer();
    } });
  }
  function answerFeedback() {
    const step = current();
    const correct = grammarCorrect(step);
    if (step.kind) {
      unlock();
      settingsView();
      (get("order-analysis-heading") || desk.querySelector("button"))?.focus({ preventScroll: true });
      return;
    }
    const id = step.type === "review-word" && !correct && !step.spacer ? `review-word-retry-${step.word.id}`
      : step.correctVoice ? (correct ? step.correctVoice : step.retryVoice)
      : dialogueQuestion(step) ? (correct ? `text-ok-${step.index}` : "text-retry") : `meaning-${correct ? "ok" : "retry"}`;
    speak(id, { onDone: unlock });
  }
  async function submitAnswer(value) {
    if (selection !== null) return;
    moving = true;
    if (play?.seek) {
      stopVoice();
      caption(null);
    }
    setTray(false);
    await Promise.allSettled(tray.getAnimations().map((animation) => animation.finished));
    selection = value;
    if (current().kind === "order") renderBoard();
    renderDesk();
    moving = false;
    answerFeedback();
  }
  function editTiles(action, i) {
    const step = current();
    if (step.kind !== "order" || selection !== null || tray.inert) return;
    if (action === "add-tile" && step.tiles[i] && !tileOrder.includes(i)) tileOrder.push(i);
    else if (action === "remove-tile") tileOrder = tileOrder.filter((value) => value !== i);
    else if (action === "reset-tiles") tileOrder = [];
    renderBoard();
    renderDesk();
    const nextTarget = action === "add-tile" ? "remove-tile" : "add-tile";
    (app.querySelector(`[data-action="${nextTarget}"][data-option="${i}"]`) || app.querySelector('[data-action="add-tile"]'))?.focus({ preventScroll: true });
  }

  function localizeStaticUI() {
    document.documentElement.lang = locale.language === "zh" ? "zh-CN" : locale.language;
    document.querySelectorAll("[data-ui]").forEach((el) => { el.textContent = ui(el.dataset.ui); });
    for (const attribute of ["aria-label", "title"]) {
      document.querySelectorAll(`[data-ui-${attribute}]`).forEach((el) => {
        el.setAttribute(attribute, ui(el.getAttribute(`data-ui-${attribute}`)));
      });
    }
    get("classroom-language").value = locale.language;
  }
  get("classroom-language").addEventListener("change", (event) => {
    locale.setLanguage(event.target.value);
    const expandedLesson = Number(courseList.querySelector("details[open]")?.dataset.lesson || 0);
    const courseScroll = courseList.scrollTop;
    const boardScroll = deep.scrollTop;
    const openGloss = app.querySelector('[data-action="gloss"][aria-expanded="true"]')?.getAttribute("aria-controls");
    localizeStaticUI();
    setupDemoLocations();
    renderDirectory(expandedLesson);
    courseList.scrollTop = courseScroll;
    renderCoursePath();
    if (reader) {
      progress();
      syncDemoLocation();
      renderReader();
      settingsView();
    } else {
      render();
      if (returnQuestion) dialogueText();
    }
    if (openGloss) setGlossOpen(true, app.querySelector(`[aria-controls="${openGloss}"]`));
    deep.scrollTop = boardScroll;
    updateSkipButton();
    updateDialoguePlayer();
  });
  localizeStaticUI();
  app.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
  demoPanel.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
  setupDemoLocations();
  demoLocation.addEventListener("change", () => {
    if (moving) return syncDemoLocation();
    const target = demoLocation.value;
    const targetIndex = Number(target);
    const step = target && lessons[targetIndex];
    const topics = demoTopicScope();
    if (step && !allowsTopicStep(step, topics)) return syncDemoLocation();
    if (!step && !["door", "welcome", "levels"].includes(target)) return syncDemoLocation();
    closeSettings();
    closeDirectory({ focus: false, restart: false });
    if (step) {
      demoMode = true;
      focusTopics = topics;
      review = freshReview();
      return openStep(targetIndex, false);
    }
    if (target === "door" && focusTopics) return returnToTopicPreview();
    focusTopics = null;
    stagedTopics = new Set(allTopics);
    stopVoice();
    reader = null;
    clearPractice();
    stagedCourse = null;
    courseUnavailable = false;
    screen = target;
    caption(null);
    setTray(target !== "welcome", false);
    render();
    if (target === "welcome") narrate();
  });
  skipButton.addEventListener("click", () => {
    if (moving || skipButton.disabled) return;
    const focused = document.activeElement === skipButton;
    if (practiceState === "waiting") coachPractice();
    else play?.skip();
    if (focused && skipButton.disabled && !tray.inert && [skipButton, document.body].includes(document.activeElement)) {
      (desk.querySelector("button:not(:disabled)") || get("lesson-heading")).focus({ preventScroll: true });
    }
  });
  audio.addEventListener("timeupdate", trackDialoguePosition);
  dialogueSeek.addEventListener("input", () => {
    dialoguePreview = Number(dialogueSeek.value);
    updateDialoguePlayer();
  });
  dialogueSeek.addEventListener("change", () => {
    const at = Number(dialogueSeek.value);
    dialoguePreview = null;
    if (dialoguePlayer.hidden || dialogueSeek.hidden) return;
    if (play?.seek) play.seek(at);
    else if (dialogueQuestion(current())) hearInQuestion(at);
    else hear(at);
  });
  dialogueSeek.addEventListener("pointercancel", () => {
    dialoguePreview = null;
    updateDialoguePlayer();
  });
  welcomeMotion.addEventListener("playing", () => {
    if (screen !== "door" || stagedCourse || document.hidden || reducedMotion.matches) return stopWelcome();
    stage.dataset.welcomeVideo = "true";
  });
  welcomeMotion.addEventListener("ended", stopWelcome);
  welcomeMotion.addEventListener("error", stopWelcome);
  document.addEventListener("visibilitychange", syncWelcome);
  reducedMotion.addEventListener("change", syncWelcome);
  window.addEventListener("pageshow", syncWelcome);
  render();
  setTray(true, false);
  app.addEventListener("click", (event) => {
    if (event.target.matches(".course-scrim, .topbar")) return closeDirectory();
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled || moving) return;
    if (desk.contains(button) && tray.inert) return;
    const { action, option } = button.dataset;
    if (action === "settings") {
      closeDirectory({ focus: false });
      if (!classSettings.hidden) closeSettings(true);
      else {
        classSettings.hidden = false;
        settingsTrigger.setAttribute("aria-expanded", "true");
      }
    } else if (action === "courses") {
      if (directory.open) closeDirectory();
      else openDirectory(button);
    } else if (action === "close-courses") {
      closeDirectory();
    } else if (action === "course-level") {
      const level = Number(option);
      showDirectoryLevel(level);
      get("course-directory-title").querySelector("h2").focus({ preventScroll: true });
    } else if (action === "course-levels") {
      const previousLevel = directoryLevel;
      showDirectoryLevel(null);
      courseList.querySelector(`[data-option="${previousLevel}"]`)?.focus({ preventScroll: true });
    } else if (action === "select-part" && directory.open) {
      pendingCourse = { level: directoryLevel, lesson: Number(button.dataset.lesson), part: Number(option) };
      directoryUnavailable = false;
      if (screen === "door") {
        if (!matchesCourse(stagedCourse, pendingCourse)) stagedTopics = new Set(allTopics);
        stagedCourse = pendingCourse;
        courseUnavailable = false;
        closeDirectory({ focus: false });
        render(true);
      } else updateCourseSelection();
    } else if (action === "toggle-topic" && screen === "door" && stagedCourse) {
      const part = Number(option);
      if (!allTopics.includes(part)) return;
      if (stagedTopics.has(part)) stagedTopics.delete(part);
      else stagedTopics.add(part);
      button.setAttribute("aria-checked", String(stagedTopics.has(part)));
      renderDesk();
      syncDemoLocation();
    } else if (action === "start-selected" && screen === "door" && canStartStagedCourse()) {
      if (isPreviewCourse(stagedCourse)) {
        courseUnavailable = true;
        get("staged-course-notice").textContent = ui("暂未开放");
      } else if (isSampleCourse(stagedCourse)) {
        demoMode = false;
        focusTopics = stagedTopics.size < allTopics.length ? allTopics.filter((part) => stagedTopics.has(part)) : null;
        review = freshReview();
        openStep(0);
      }
    } else if (action === "confirm-course" && directory.open) {
      if (isPreviewCourse(pendingCourse)) {
        directoryUnavailable = true;
        get("course-unavailable").textContent = ui("暂未开放");
        return;
      }
      if (!isSampleCourse(pendingCourse)) return;
      const inLesson = screen === "lesson";
      closeDirectory({ focus: inLesson, restart: inLesson });
      if (!inLesson) {
        demoMode = false;
        review = savedReview ? structuredClone(savedReview) : freshReview();
        openStep(saved ?? 0);
      }
    } else if (action === "welcome") {
      screen = "welcome";
      setTray(false, false);
      render(true);
      narrate();
    } else if (action === "levels") {
      stopVoice();
      screen = "levels";
      caption(null);
      setTray(false, false);
      render(true);
      setTray(true);
    } else if (action === "start" || action === "resume") {
      demoMode = false;
      focusTopics = null;
      review = action === "resume" && savedReview ? structuredClone(savedReview) : freshReview();
      openStep(action === "resume" ? saved : 0);
    }
    else if (action === "next") openStep(nextLessonIndex());
    else if (action === "review-next-word" && selection !== null) nextReviewWord();
    else if (action === "review-rate") {
      if (option === "0") {
        reviewHelp = true;
        renderDesk();
        desk.querySelector('[data-action="review-watch"]').focus();
      } else if (option === "1") openStep(reviewIndex("review-choice"));
      else openStep(afterGrammarReview());
    } else if (action === "review-watch") openStep(reviewIndex("review-explain"));
    else if (action === "review-return") openStep(reviewIndex("review-grammar"));
    else if (action === "review-defer") {
      review.needsGrammar = true;
      openStep(afterGrammarReview());
    }
    else if (action === "next-question") {
      returnQuestion = false;
      render(true);
      updateDialoguePlayer();
    }
    else if (action === "choose" && current().options?.[Number(option)]) void submitAnswer(Number(option));
    else if (["add-tile", "remove-tile", "reset-tiles"].includes(action)) editTiles(action, Number(option));
    else if (action === "submit-tiles" && current().kind === "order" && tileOrder.length === current().tiles.length) {
      void submitAnswer(current().order.every((tile, i) => tile === tileOrder[i]));
    } else if (action === "grammar-retry") {
      selection = null;
      caption(null);
      renderBoard();
      renderDesk();
      settingsView();
      (app.querySelector('[data-action="remove-tile"], [data-action="choose"]') || get("lesson-heading"))?.focus({ preventScroll: true });
    }
    else if (action === "retry") {
      if (dialogueQuestion(current())) {
        selection = null;
        renderDesk();
        desk.querySelector('[data-action="choose"]')?.focus({ preventScroll: true });
      } else openStep(index);
    } else if (action === "hear") hear(!heardText && dialoguePosition < timelines.dialogue.total ? dialoguePosition : 0);
    else if (action === "reader-open") openReader();
    else if (action === "reader-close") closeReader();
    else if (action === "reader-play") playReader();
    else if (action === "reader-line") playReader(Number(option));
    else if (reader && (action === "reader-pinyin" || action === "reader-translation")) {
      const aid = action.slice(7);
      readerAids[aid] = !readerAids[aid];
      updateReaderControls();
    }
    else if (action === "dialogue-toggle" && !dialoguePlayer.hidden) {
      if (play?.seek) {
        stopVoice();
        caption(null);
      } else hearInQuestion(dialoguePosition >= timelines[trackId()].total ? 0 : dialoguePosition);
    }
    else if (action === "gloss") setGlossOpen(button.getAttribute("aria-expanded") !== "true", button);
    else if (action === "sample" && !play && !practiceBusy()) {
      if (button.dataset.sample) speak(button.dataset.sample, { teacher: false, subtitles: false });
      else if (current().word) speak(current().word.sample, { teacher: false, subtitles: false });
      else if (current().type === "review-grammar") speak(examples[0].sample, { teacher: false, subtitles: false });
      else speak(current().item?.sample || takeaway.sample);
    } else if (action === "record") startPractice();
    else if (action === "replay" && !practiceBusy()) {
      if (practiceState === "report") {
        speak(current().type === "word" ? current().item.sample : practicePoint.voice, { onDone: () => caption(null) });
      } else if (screen === "lesson" && current().type === "listen" && heardText) {
        hear();
      } else if (returnQuestion) {
        get("lesson-heading").focus({ preventScroll: true });
      } else if (screen === "lesson" && selection !== null) {
        setTray(false);
        answerFeedback();
      } else narrate();
    } else if (action === "mute") {
      settings.muted = !settings.muted;
      if (settings.muted) play?.mute();
      if (screen === "lesson" && current().type === "listen" && tray.dataset.open === "true") renderDesk();
      updateDialoguePlayer();
      settingsView();
      save();
    } else if (action === "slow") {
      settings.slow = !settings.slow;
      audio.playbackRate = settings.slow ? 0.75 : 1;
      settingsView();
      save();
    } else if (action === "language") {
      menu.hidden = !menu.hidden;
      button.setAttribute("aria-expanded", String(!menu.hidden));
    } else if (action === "chinese" || action === "bilingual") {
      settings.bilingual = action === "bilingual";
      applyLanguage();
      closeSettings(true);
      save();
    } else if (action === "exit") {
      closeDirectory({ focus: false, restart: false });
      if (reader) closeReader();
      const introducing = (["overview", "summary"].includes(current().type) || isExplain()) && tray.inert;
      const waiting = tray.dataset.open === "false";
      stopVoice();
      caption(null);
      clearPractice();
      renderDesk();
      settingsView();
      if (waiting && !introducing) {
        if (current().type === "listen" && !heardText) renderDesk();
        unlock();
      }
      dialog.returnValue = "";
      const exitNote = dialog.querySelector("p");
      exitNote.dataset.ui = focusTopics ? "退出后将返回本节预览。" : "下次回来，可以从这一小节继续。";
      exitNote.textContent = ui(exitNote.dataset.ui);
      dialog.showModal();
      positionExitDialog();
    } else if (action === "finish") {
      if (focusTopics) return returnToTopicPreview();
      stopVoice();
      clearPractice();
      if (!demoMode) {
        saved = null;
        savedReview = null;
        lastCompletion = { needsGrammar: review.needsGrammar };
      }
      save();
      screen = "done";
      caption(null);
      render(true);
      setTray(true);
    }
  });
  function positionExitDialog() {
    if (!dialog.open) return;
    const bounds = app.getBoundingClientRect();
    const top = Math.max(0, bounds.top);
    const bottom = Math.min(window.innerHeight, bounds.bottom);
    dialog.style.left = `${bounds.left + bounds.width / 2}px`;
    dialog.style.top = `${(top + bottom) / 2}px`;
    dialog.style.maxWidth = `${bounds.width - 36}px`;
  }
  new ResizeObserver(positionExitDialog).observe(app);
  window.addEventListener("resize", positionExitDialog);
  window.addEventListener("scroll", positionExitDialog, { passive: true });
  dialog.addEventListener("close", () => {
    if (dialog.returnValue !== "leave") {
      if (screen === "lesson" && (["overview", "summary"].includes(current().type) || isExplain()) && tray.inert) narrate();
      return;
    }
    if (focusTopics) return returnToTopicPreview();
    screen = fromHsk || fromStudy ? "door" : "levels";
    caption(null);
    render(true);
    setTray(true);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (directory.open) {
      event.preventDefault();
      closeDirectory();
    } else if (!menu.hidden) {
      closeMenu();
      get("captions-toggle").focus();
    } else if (!classSettings.hidden) closeSettings(true);
    else if (reader && !dialog.open) closeReader();
  });
  document.addEventListener("click", (event) => {
    if (!classControls.contains(event.target)) closeSettings();
  }, true);
  classControls.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !classControls.contains(event.relatedTarget)) closeSettings();
  });
  window.addEventListener("pagehide", () => { stopWelcome(); stopVoice(); clearPractice(); });
})();
