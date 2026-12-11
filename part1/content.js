(() => {
  const voice = {};
  const clip = (id, ...pairs) => {
    voice[id] = pairs;
    return id;
  };
  // Only authored teaching points show an explanation. English is the sample learner language.
  const glosses = {
    renshi: { text: "认识", label: "认识", en: "Rènshi can mean knowing someone or meeting them for the first time." },
    nian: { text: "年", label: "年", en: "Use 年 after a number: 三年 means “three years.”" },
    daxue: { text: "大学", label: "大学", en: "上大学 means “to go to college.”" },
    fandian: { text: "饭店", label: "饭店", en: "In this dialogue, 饭店 means “restaurant,” not “hotel.”" },
    chuzuche: { text: "出租车", label: "出租车", en: "坐出租车 means “to take a taxi”; you can also say 打车." },
    grammar: { text: "昨天", label: "是……的", en: "Shì…de highlights when we met: yesterday." },
    grammar3: { text: "坐地铁", label: "是……的", en: "Here, shì…de asks how you got to school: by subway." },
    "line-3": { text: "和朋友一起", label: "和……一起", en: "Use hé…yìqǐ to say you did something together with someone." },
  };
  const accurateResult = {
    accurate: true,
    voice: clip("feedback-accurate", ["这次读得很准确。", "That was accurate."]),
  };
  const practice = (item, pinyin, points) => ({
    ...item,
    ...(glosses[item.id] ? { gloss: glosses[item.id] } : {}),
    pinyin: pinyin.split(" "),
    feedback: points.map(([at, label, note, en], i) => ({
      at, label, note, en,
      voice: clip(`feedback-${item.id}-${i}`, [note, en], [item.zh, item.en]),
    })),
  });
  const notes = {
    renshi: ["rèn shi", [
      [1, "轻声", "「识」读轻一点，听我读。", "Keep shi light and short. Listen to my example."],
      [0, "第四声", "「认」是第四声，声音从高往下降，听我读。", "Rèn is fourth tone. Start high and let it fall."],
    ]],
    nian: ["nián", [
      [0, "第二声", "「年」是第二声，像向上扬一点，听我读。", "Nián is second tone. Let your pitch rise."],
      [0, "前鼻音", "「年」最后是前鼻音，舌尖轻轻碰一下上牙龈，听我读。", "End nián with an n: touch your tongue tip to the ridge behind your upper teeth."],
    ]],
    daxue: ["dà xué", [
      [0, "第四声", "「大」从高往下降，短一点，听我读。", "Let dà fall from a high pitch, without dragging it out."],
      [1, "第二声", "「学」是第二声，声音要往上扬，听我读。", "Xué is second tone. Let your pitch rise."],
    ]],
    fandian: ["fàn diàn", [
      [0, "第四声", "「饭」要往下降，别往上扬，听我读。", "Let fàn fall rather than rise."],
      [1, "第四声", "「店」也要往下降，听我读一遍。", "Diàn falls too. Listen to my example."],
    ]],
    chuzuche: ["chū zū chē", [
      [1, "声母 z", "「租」的声母不用卷舌，和旁边的「出」「车」不一样，听我读。", "Keep your tongue tip forward for zū, unlike chū and chē."],
      [2, "第一声", "「车」是第一声，把音读得又高又平，听我读。", "Keep chē high and level."],
    ]],
    grammar: ["wǒ men shì zuó tiān rèn shi de", [
      [3, "第二声", "「昨」是第二声，稍微往上扬，听我读整句。", "Let zuó rise. Listen to the whole sentence."],
      [7, "轻声", "句尾的「的」读轻一点，不用拖长，听我读。", "Keep de at the end light and short."],
    ]],
    grammar2: ["wǒ men bú shì zài xué xiào rèn shi de", [
      [2, "变调", "「不」在「是」前面读第二声，听我读：不是。", "Before shì, 不 takes a rising tone: bú shì."],
      [8, "轻声", "「认识」的「识」读轻一点，听我读整句。", "Keep shi in rènshi light. Listen to the whole sentence."],
    ]],
    grammar3: ["nǐ shì zuò dì tiě qù xué xiào de ma", [
      [4, "第三声", "「铁」是第三声，在这句话里读低一点，听我读。", "Tiě is third tone. Keep it low here."],
      [9, "轻声", "句尾的「吗」读轻一点，听我读整句。", "Keep the final ma light. Listen to the whole sentence."],
    ]],
  };
  const words = [
    ["renshi", "认识", "rènshi", "to meet; to know"],
    ["nian", "年", "nián", "year"],
    ["daxue", "大学", "dàxué", "university"],
    ["fandian", "饭店", "fàndiàn", "restaurant; hotel"],
    ["chuzuche", "出租车", "chūzūchē", "taxi"],
  ].map(([id, zh, py, en]) => practice({
    id, zh, py, en, image: id,
    sample: clip(`read-${id}`, [zh, en]),
  }, ...notes[id]));
  const examples = [
    ["grammar", "我们是昨天认识的。", "Wǒmen shì zuótiān rènshi de.", "It was yesterday that we met.", "昨天"],
    ["grammar2", "我们不是在学校认识的。", "Wǒmen bú shì zài xuéxiào rènshi de.", "It wasn’t at school that we met.", "在学校"],
    ["grammar3", "你是坐地铁去学校的吗？", "Nǐ shì zuò dìtiě qù xuéxiào de ma?", "Was it by subway that you got to school?", "坐地铁"],
  ].map(([id, zh, py, en, emphasis]) => practice({
    id, zh, py, en, emphasis, image: id,
    sample: clip(`read-${id}`, [zh, en]),
  }, ...notes[id]));
  const dialogue = [
    ["刘明", "你们是怎么来饭店的？", "How did you come to the restaurant?"],
    ["王一雪", "我们是坐出租车来的。", "We came by taxi."],
    ["刘明", "李先生呢？", "What about Mr. Li?"],
    ["王一雪", "他是和朋友一起开车来的。", "He drove here with his friend."],
  ];
  clip("welcome",
    ["欢迎来到 HSK 中文课堂，我是 Nancy。", "Welcome to the HSK classroom. I’m Nancy."],
    ["先选一个级别，也可以直接跟我上体验课。", "Choose a level, or join me for a sample lesson."]);
  const overview = [
    ["生词", "认识、大学、饭店", "Vocabulary", "Meet, university, restaurant",
      "今天分三步。先学生词，比如认识、大学、饭店。", "Three steps today. We’ll start with words like meet, university and restaurant."],
    ["语法", "「是……的」说时间和方式", "Grammar", "Use shì…de for when and how",
      "接着用「是……的」，说清楚事情是什么时候、怎么发生的。", "Next, we’ll use shì…de to say when and how something happened."],
    ["课文", "听饭店对话，听出他们怎么来", "Dialogue", "Listen for how they got there",
      "最后听一段饭店里的对话，听听他们是怎么来的。", "Finally, listen to a conversation at a restaurant and find out how they got there."],
  ];
  clip("overview", ...overview.map((entry) => entry.slice(4)));
  clip("focus-overview",
    ["我们来学几个生词：认识、大学、饭店。", "Let’s learn a few words: meet, university and restaurant."],
    ["我们用「是……的」来说一件事的时间和方式。", "Let’s use shì…de to say when and how something happened."],
    ["我们来听一段饭店里的对话，听听他们是怎么来的。", "Let’s listen to a restaurant conversation and find out how they got there."]);
  clip("focus-summary",
    ["我们练了「认识」「大学」「饭店」这些词。", "We practiced words like meet, university and restaurant."],
    ["我们练了用「是……的」说时间和方式，比如「我是昨天来的」。", "We practiced shì…de for when and how, as in ‘I came yesterday.’"],
    ["在饭店的对话里，王一雪说他们是坐出租车来的。", "In the restaurant dialogue, Wang Yixue said they came by taxi."]);
  clip("meaning", ["看这张图。哪一个词是图里的车？", "Look at the picture. Which word names the vehicle?"]);
  clip("meaning-ok", ["对，这是出租车。", "Right, it’s a taxi."]);
  clip("meaning-retry", ["再看一眼车顶的灯。想想刚才哪个词说的是打车。", "Look at the roof sign. Which word means taxi?"]);
  const vocabularyPrompt = clip("vocab-choice-prompt", ["选出这个词的意思。", "Choose the meaning of this word."]);
  const vocabularyRetry = clip("vocab-choice-retry", ["再想一想。也可以听一遍这个词。", "Try again. You can listen to the word once more."]);
  const definitions = { fandian: "hotel; restaurant", chuzuche: "taxi cab", daxue: "college; university", nian: "year" };
  const makeVocabularyExercise = ({ id, alt, choices, correct }, i) => {
    const word = words.find((item) => item.id === id);
    return {
      type: "vocab-choice", number: i + 1, word, alt,
      image: alt ? word.image : null,
      options: choices.map((choice) => definitions[choice]), answer: choices.indexOf(id),
      voice: vocabularyPrompt, correctVoice: clip(`vocab-choice-ok-${id}`, [correct, `${word.zh} means “${definitions[id]}.”`]),
      retryVoice: vocabularyRetry,
    };
  };
  const vocabularyExercises = [
    { id: "chuzuche", alt: "一辆车顶有标志的黄色小汽车", choices: ["fandian", "chuzuche", "daxue", "nian"],
      correct: "对，「出租车」就是打车时坐的车。" },
    { id: "fandian", choices: ["nian", "daxue", "chuzuche", "fandian"],
      correct: "对，课文里的「饭店」是吃饭的地方。" },
  ].map(makeVocabularyExercise);
  const reviewWords = [
    makeVocabularyExercise({ id: "daxue", alt: "大学校园", choices: ["nian", "fandian", "daxue", "chuzuche"],
      correct: "对，「大学」就是上大学的「大学」。" }, 0),
    vocabularyExercises[0],
  ];
  clip("grammar-intro", ["接下来学「是……的」。先听几个例句。", "Next up is shì…de. Listen to a few examples first."]);
  const grammarBoard = [
    { zh: "我们（是）昨天来的。", spoken: "我们是昨天来的。", py: "Wǒmen shì zuótiān lái de.", en: "It was yesterday that we came.", focus: "昨天", cue: "时间", sample: "board-time" },
    { zh: "这是在北京买的。", spoken: "这是在北京买的。", py: "Zhè shì zài Běijīng mǎi de.", en: "It was in Beijing that this was bought.", focus: "在北京", cue: "地点", sample: "board-place" },
  ];
  grammarBoard.forEach(({ sample, spoken, en }) => clip(sample, [spoken, en]));
  clip("explain",
    ["我们是昨天来的。这里强调时间：昨天。", "It was yesterday that we came. The sentence emphasizes the time: yesterday."],
    ["这是在北京买的。这里强调地点：在北京。", "It was in Beijing that this was bought. The focus is the place: Beijing."],
    ["肯定句和疑问句里，「是」可以省略。否定句用「不是」，不能省。", "In affirmative sentences and questions, shì can be left out. In negative sentences, keep bú shì."]);
  const grammarExercises = [
    {
      kind: "choice", zh: "用「是……的」回答：昨天你怎么去机场？（地铁）",
      en: "Yesterday’s trip to the airport: by subway.",
      options: ["我坐地铁去。", "我是坐地铁去的。", "我坐地铁去了。"], answer: 1,
      pinyin: ["Wǒ zuò dìtiě qù.", "Wǒ shì zuò dìtiě qù de.", "Wǒ zuò dìtiě qù le."],
      tip: ["「我是坐地铁去的」用「是……的」突出出行方式：坐地铁。", "Shì…de highlights how you got there: by subway."],
      hint: ["找一找哪一句既有「是」，句尾又有「的」。", "Look for the sentence with shì and a final de."],
    },
    {
      kind: "choice", zh: "用「是……的」回答：你们什么时候认识？（昨天）",
      en: "When did you meet? (Yesterday)",
      options: ["我们是昨天认识的。", "我们是今天认识的。", "我们昨天认识了。"], answer: 0,
      pinyin: ["Wǒmen shì zuótiān rènshi de.", "Wǒmen shì jīntiān rènshi de.", "Wǒmen zuótiān rènshi le."],
      tip: ["「昨天」放在「是」后面，强调认识的时间。", "Zuótiān comes after shì to emphasize when you met."],
      hint: ["既要用「是……的」，也要说对时间：昨天。", "Use shì…de and keep the time right: yesterday."],
    },
    {
      kind: "judge", zh: "我不是坐飞机来的。", py: "Wǒ bú shì zuò fēijī lái de.", en: "I didn’t come by plane.",
      options: ["正确", "不正确"], answer: 0,
      tip: ["这句正确。「不是……的」用来否定「坐飞机」这种方式。", "This is correct. Bú shì…de negates the means of travel: by plane."],
      hint: ["看看「不」和「是」的位置：说的是「不是坐飞机来的」。", "Check the order of bù and shì: bú shì zuò fēijī lái de."],
    },
    {
      kind: "judge", zh: "我们是认识昨天的。", py: "Wǒmen shì rènshi zuótiān de.",
      options: ["正确", "不正确"], answer: 1, corrected: "我们是昨天认识的。",
      tip: ["时间放在动作前面。应该说：「我们是昨天认识的。」", "Put the time before the action: Wǒmen shì zuótiān rènshi de."],
      hint: ["再想想：「昨天」应该放在「认识」前面，还是后面？", "Think about whether zuótiān belongs before or after rènshi."],
    },
    {
      kind: "order", zh: "说说他怎么来的。", en: "He came by subway.", image: "grammar3", alt: "地铁车厢",
      tiles: ["他", "的", "地铁", "来", "。", "是", "坐"], order: [0, 5, 6, 2, 3, 1, 4],
      analysis: { focus: "坐地铁", zh: "「坐地铁」说明怎么来的，放在「来」前面。", en: "Put the means of travel (by subway) before the verb lái (come)." },
      tip: ["他是坐地铁来的。「坐地铁」说明他怎么来的。", "Tā shì zuò dìtiě lái de. Zuò dìtiě tells us how he came."],
      hint: ["先拼「他是」，接着说怎么来，最后放「的」。", "Start with tā shì, add how he came, and put de at the end."],
    },
    {
      kind: "order", zh: "说说我们在哪儿认识的。", en: "We met at university.", image: "daxue", alt: "大学校园",
      tiles: ["认识", "大学", "我们", "。", "是", "的", "在"], order: [2, 4, 6, 1, 0, 5, 3],
      analysis: { focus: "在大学", zh: "地点「在大学」放在「认识」前面。", en: "Put the place (at university) before the verb rènshi (meet)." },
      tip: ["我们是在大学认识的。「在大学」说明认识的地点。", "Wǒmen shì zài dàxué rènshi de. Zài dàxué tells us where we met."],
      hint: ["先说「我们是」，再把「在大学」放到「认识」前面。", "Start with wǒmen shì. Put zài dàxué before rènshi."],
    },
  ].map((exercise, i) => {
    const prompt = exercise.kind === "choice" ? [exercise.zh, `Answer with shì…de. ${exercise.en}`]
      : exercise.kind === "judge" ? [`这句话说得对吗？${exercise.zh}`, "Is this sentence correct?"]
      : i === 4 ? ["现在来拼句子。看图，用黑板上的词说说他怎么来的。", "Look at the picture and build a sentence about how he came."]
      : ["再拼一句，说说我们是在哪儿认识的。", "Build a sentence about where we met."];
    return {
      ...exercise, type: `grammar-${exercise.kind}`, number: i + 1,
      voice: clip(`grammar-practice-${i}`, prompt),
      correctVoice: clip(`grammar-practice-${i}-ok`, exercise.tip),
      retryVoice: clip(`grammar-practice-${i}-retry`, exercise.hint),
    };
  });
  clip("listen-intro", ["现在听刘明和王一雪聊天。留意他们是怎么来饭店的。", "Now listen to Liu Ming and Wang Yixue. Notice how they got to the restaurant."]);
  clip("dialogue", ...dialogue.map(([who, zh, en]) => [zh, en, who]));
  // Durations of the bundled dialogue clips in seconds, excluding the pauses between lines.
  const dialogueDurations = [3.278, 3.0519375, 2.1, 3.601125];
  const dialoguePractice = [
    ["nǐ men shì zěn me lái fàn diàn de", [[4, "轻声", "「怎么」的「么」读轻一点，听我读。", "Keep me in zěnme light."]]],
    ["wǒ men shì zuò chū zū chē lái de", [[5, "声母 z", "「租」的声母不用卷舌，听我读。", "Keep your tongue tip forward for zū."]]],
    ["lǐ xiān sheng ne", [[3, "轻声", "句尾的「呢」读轻一点，听我读。", "Keep the final ne light."]]],
    ["tā shì hé péng you yì qǐ kāi chē lái de", [[4, "轻声", "「朋友」的「友」在这里读轻声，听我读。", "Keep you in péngyou light."]]],
  ];
  const lines = dialogue.map(([who, zh, en], i) => {
    const id = `line-${i}`;
    const [py, points] = dialoguePractice[i];
    return { who, item: practice({ id, zh, en, py, sample: clip(id, [zh, en]) }, py, points) };
  });
  clip("question-0", ["王一雪他们是怎么来饭店的？", "How did Wang Yixue and the others get to the restaurant?"]);
  clip("question-1", ["李先生是怎么来的？", "How did Mr. Li get there?"]);
  clip("text-ok-0", ["对，王一雪说：「我们是坐出租车来的。」", "Right. Wang Yixue said they came by taxi."]);
  clip("text-ok-1", ["对，他是和朋友一起开车来的。", "Right, he drove here with his friend."]);
  clip("text-retry", ["回去听一遍，注意谁坐出租车，谁和朋友一起开车。", "Listen again. Notice who took a taxi and who drove with a friend."]);
  clip("summary",
    ["今天我们学了「认识」「饭店」「出租车」这些词，也练了用「是……的」说时间和方式。", "We learned words like meet, restaurant and taxi, and used shì…de to talk about when and how."],
    ["课文里，王一雪说：「我们是坐出租车来的。」这句说的是他们怎么来。", "In the dialogue, Wang Yixue said they came by taxi. That tells us how they got there."],
    ["现在一起复习一下，看看你还记得多少。", "Let’s review and see what you remember."]);
  clip("review-word-retry-daxue", ["想想图里的校园。我们先换一道题，等一下再试。", "Think about the campus in the picture. We’ll try this one again in a moment."]);
  clip("review-word-retry-chuzuche", ["留意车顶的标志。我们先换一道题，等一下再试。", "Look at the sign on the roof. We’ll try this one again in a moment."]);
  clip("review-grammar", ["我们是昨天认识的。你会用「是……的」说时间或方式了吗？", "It was yesterday that we met. Can you use shì…de to say when or how something happened?"]);
  clip("review-end", ["本节复盘到这里。今天就学到这儿，下次见！", "That’s it for this lesson. See you next time!"]);
  const questions = [
    { zh: "王一雪他们怎么来的？", options: ["坐地铁来的", "坐出租车来的", "走路来的"], answer: 1 },
    { zh: "李先生怎么来的？", options: ["和朋友一起开车来的", "一个人走路来的", "坐出租车来的"], answer: 0 },
  ];
  // The reference supplies questions but no matching recording; this is a demo dialogue.
  const extraDialogue = [
    ["刘明", "你和小李认识多久了？", "How long have you known Xiao Li?"],
    ["王一雪", "我们是二零一二年九月认识的。", "We met in September 2012."],
    ["刘明", "你们是在哪儿认识的？", "Where did you meet?"],
    ["王一雪", "我们是在学校认识的。", "We met at school."],
  ];
  const extraTrack = clip("extra-listen-dialogue", ...extraDialogue.map(([who, zh, en]) => [zh, en, who]));
  const extraDurations = [3.653, 4.01575, 3.261, 3.068];
  const extraQuestions = [
    {
      zh: "她们是什么时候认识的？", en: "When did they meet?",
      options: ["2011年9月", "2012年9月", "2011年10月", "2012年10月"],
      pinyin: ["nián yuè", "nián yuè", "nián yuè", "nián yuè"], answer: 1,
      tip: ["对，她们是二零一二年九月认识的。", "Right. They met in September 2012."],
      hint: ["再听一次，留意她说的是哪一年、哪个月。", "Listen again for the year and the month."],
    },
    {
      zh: "她们是在哪儿认识的？", en: "Where did they meet?",
      options: ["在饭店", "在公司", "在学校", "在家里"],
      pinyin: ["zài fàndiàn", "zài gōngsī", "zài xuéxiào", "zài jiālǐ"], answer: 2,
      tip: ["对，她们是在学校认识的。", "Right. They met at school."],
      hint: ["再听最后一句，留意「在」后面的地点。", "Listen to the last line for the place after zài."],
    },
  ].map((q, i) => ({
    ...q, track: extraTrack, image: "grammar", voice: clip(`extra-listen-question-${i}`, [q.zh, q.en]),
    correctVoice: clip(`extra-listen-ok-${i}`, q.tip),
    retryVoice: clip(`extra-listen-retry-${i}`, q.hint),
  }));
  const takeaway = { zh: dialogue[1][1], py: "Wǒmen shì zuò chūzūchē lái de.", en: dialogue[1][2], emphasis: "坐出租车", sample: "line-1" };
  const tracks = { dialogue: { rows: dialogue, durations: dialogueDurations }, [extraTrack]: { rows: extraDialogue, durations: extraDurations } };
  const data = { words, examples, dialogue, dialogueDurations, lines, overview, vocabularyExercises, reviewWords, grammarBoard, grammarExercises, questions, extraQuestions, tracks, takeaway, accurateResult, voice };
  if (typeof module === "object" && module.exports) module.exports = data;
  else window.HskPartOne = data;
})();
