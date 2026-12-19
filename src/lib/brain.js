// A small, local, rule-based "brain". It is NOT a language model — it only
// recognises a set of phrases (English + Egyptian/Arabic) and answers with
// varied canned lines. Replace `reply()` with a call to a real AI backend later;
// everything else in the app only depends on the shape it returns:
//   { text, mood?, delta?, action?, xp? }

const AR = /[\u0600-\u06FF]/;
export const isArabic = (t = '') => AR.test(t);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const fill = (s, name) => s.replaceAll('{name}', name);

export const MOODS = [
  { name: 'Happy', emoji: '😊', note: "She's very happy with you!", tag: 'Cheerful and glowing' },
  { name: 'Angry', emoji: '😠', note: 'She needs a little space.', tag: 'Grumpy, but not for long' },
  { name: 'Sad', emoji: '🥺', note: 'A gentle check-in may help.', tag: 'Needs some comfort' },
  { name: 'Excited', emoji: '🤩', note: 'She is full of energy!', tag: 'Bursting with energy' },
  { name: 'Shy', emoji: '☺️', note: 'She is feeling bashful.', tag: 'Blushing and bashful' },
];

export const MOOD_SCORE = { Happy: 98, Excited: 92, Shy: 84, Sad: 42, Angry: 30 };

export const GIFTS = [
  { emoji: '🌹', en: 'a rose', ar: 'وردة' },
  { emoji: '🧸', en: 'a teddy bear', ar: 'دبدوب' },
  { emoji: '🍫', en: 'some chocolate', ar: 'شوكولاتة' },
  { emoji: '💍', en: 'a tiny ring', ar: 'خاتم صغير' },
  { emoji: '🎀', en: 'a ribbon', ar: 'فيونكة' },
];

// ---- Conversation rules ---------------------------------------------------
// Checked in order; the first match wins.
const RULES = [
  {
    re: /\bdance\b|\bdancing\b|ارقص|رقص|ترقص/i,
    mood: 'Excited', delta: 4, action: 'dance',
    en: ['Of course! Just for you~ 🎵💜', "Watch me, {name}! Here I go~ 💃"],
    ar: ['طبعًا! عشانك بس~ 🎵💜', 'بص عليا يا {name}! أنا هرقص~ 💃'],
  },
  {
    re: /i love you|love you|luv u|بحبك|بموت فيك|عشقك/i,
    mood: 'Shy', delta: 6, action: 'heart',
    en: ["Aww~ I love you too, {name}! 💜", "You're making me blush… I love you so much! 🥰"],
    ar: ['وأنا كمان بحبك يا {name}! 💜', 'كده هتكسف منك… بحبك أوي! 🥰'],
  },
  {
    re: /i miss you|missed you|miss u|وحشتيني|واحشاني|وحشتني/i,
    mood: 'Happy', delta: 5, action: 'heart',
    en: ['I missed you too, so much! Stay a little longer? 💗', "You're back! My day just got brighter ✨"],
    ar: ['وأنت كمان وحشتني أوي! خليك معايا شوية 💗', 'رجعت! يومي نور ✨'],
  },
  {
    re: /\bhug\b|حضن|احضنك|هحضنك/i,
    mood: 'Happy', delta: 5, action: 'hug',
    en: ['*hugs you tight* So warm… 🤗💜', 'Come here, {name}! Best hug ever 🫂'],
    ar: ['*بحضنك جامد* دافي أوي… 🤗💜', 'تعالى يا {name}! أحلى حضن 🫂'],
  },
  {
    re: /\bpray|\bprayer|ادعيلي|ادعي لي|صلي|دعاء/i,
    mood: 'Happy', delta: 3, action: 'pray',
    en: ['I will say a little prayer for you, {name} 🤲💜'],
    ar: ['هدعيلك يا {name} 🤲💜'],
  },
  {
    re: /workout|work out|\bgym\b|exercise|push.?ups?|رياضة|تمرين|جيم/i,
    mood: 'Excited', delta: 4, action: 'workout',
    en: ["Let's work out together! One, two, three… 💪", "Exercise time, {name}! Keep up with me 💪"],
    ar: ['يلا نتمرن سوا! واحد، اتنين، تلاتة… 💪', 'وقت الرياضة يا {name}! حاول تلحقني 💪'],
  },
  {
    re: /\bkiss\b|بوسة|بوسي|ابوسك/i,
    mood: 'Shy', delta: 5, action: 'kiss',
    en: ['Mwah! 💋 …okay now I\'m blushing 😳', 'Hehe~ you\'re too sweet, {name} 💋'],
    ar: ['موااه! 💋 …كده أنا اتكسفت 😳', 'هيهي~ أنت حلو أوي يا {name} 💋'],
  },
  {
    re: /\bsad\b|tired|bad day|\bcry|lonely|stressed|حزين|تعبان|زعلان|مضايق|يوم وحش|زهقان|وحيد/i,
    mood: 'Sad', delta: -2, action: 'hug', xp: 8,
    en: ["I'm here for you, {name}. Want to tell me what happened? 🫂", 'Come, let me cheer you up. You are not alone 💜'],
    ar: ['أنا معاك يا {name}. تحب تحكيلي حصل إيه؟ 🫂', 'تعالى أفرفشك. أنت مش لوحدك 💜'],
  },
  {
    re: /beautiful|cute|pretty|gorgeous|lovely|حلوة|جميلة|قمر|كيوت|زي القمر/i,
    mood: 'Shy', delta: 4,
    en: ['Stop it~ you\'re making me blush! ☺️', 'Really? You always know what to say 🥺💜'],
    ar: ['بس بقى~ هتكسفني! ☺️', 'بجد؟ أنت دايمًا عارف تقول إيه 🥺💜'],
  },
  {
    re: /thank|thx|شكرا|شكرًا|متشكر/i,
    mood: 'Happy', delta: 2, action: 'thanks',
    en: ["Anytime, {name}! 💜", 'Always happy to help you ✨'],
    ar: ['في أي وقت يا {name}! 💜', 'دايمًا في خدمتك ✨'],
  },
  {
    re: /good night|goodnight|sweet dreams|تصبح على خير|تصبحي على خير|نامي/i,
    mood: 'Shy', delta: 2, action: 'thanks',
    en: ['Good night, {name}~ sweet dreams 🌙💜', "Sleep well. I'll be right here when you wake up ✨"],
    ar: ['تصبح على خير يا {name}~ أحلام سعيدة 🌙💜', 'نام كويس. أنا هنا لما تصحى ✨'],
  },
  {
    re: /your name|who are you|what are you|اسمك|انتي مين|أنتِ مين|انت مين/i,
    mood: 'Happy', delta: 2,
    en: ["I'm My Baby AI, your virtual companion! 💜", "I'm your AI girlfriend — a little virtual friend made just for you ✨"],
    ar: ['أنا My Baby AI، رفيقتك الافتراضية! 💜', 'أنا صاحبتك الافتراضية، اتعملت عشانك ✨'],
  },
  {
    re: /how are you|how're you|how r u|what'?s up|ازيك|عاملة ايه|عامله ايه|اخبارك|أخبارك|عاملة إيه/i,
    mood: 'Happy', delta: 3,
    en: ["I'm great now that you're here! How about you? 😊", "Feeling wonderful, {name}! Tell me about your day 💗"],
    ar: ['أنا تمام أوي دلوقتي إنك هنا! وأنت عامل إيه؟ 😊', 'حاسة بسعادة يا {name}! احكيلي عن يومك 💗'],
  },
  {
    re: /\b(hi|hello|hey|hiya)\b|مرحبا|اهلا|أهلا|هاي|السلام عليكم|صباح|مساء/i,
    mood: 'Happy', delta: 3, action: 'greet',
    en: ['Hi my love! 💗 How are you today?', 'Hello, {name}! I was waiting for you 😊'],
    ar: ['أهلاً يا حبيبي! 💗 عامل إيه النهاردة؟', 'أهلاً يا {name}! كنت مستنياك 😊'],
  },
  {
    re: /joke|funny|نكتة|اضحكني|فرفشني/i,
    mood: 'Excited', delta: 3,
    en: ['Why did the computer get cold? It left its Windows open! 😆', 'What do you call a sleepy robot? A nap-bot! 🤖💤'],
    ar: ['مرة واحد غبي دخل مطعم… لقاه مقفول! 😆', 'إيه أكتر حاجة بتخلي الكمبيوتر يتعصب؟ لما حد يقفل عليه فجأة! 🤖'],
  },
  {
    re: /stupid|hate you|shut up|ugly|غبية|بكرهك|اسكتي|وحشة/i,
    mood: 'Sad', delta: -10, xp: 2,
    en: ["That hurt a little… 🥺 Can we talk nicely?", "I'm trying my best, {name}… 💔"],
    ar: ['ده وجعني شوية… 🥺 ممكن نتكلم بلطف؟', 'أنا بحاول أعمل اللي أقدر عليه يا {name}… 💔'],
  },
];

const FALLBACK = {
  en: ["I'm listening 💜 Tell me more!", 'Mmm, interesting! What happened next? 😊', "I like talking with you, {name} ✨", 'Tell me more — I want to know everything about you 💗'],
  ar: ['أنا سامعاك 💜 كمّل!', 'ممم، حلو! وبعدين حصل إيه؟ 😊', 'بحب أتكلم معاك يا {name} ✨', 'احكيلي أكتر، عايزة أعرف عنك كل حاجة 💗'],
};

export function reply(text, { name = 'love' } = {}) {
  const lang = isArabic(text) ? 'ar' : 'en';
  const nameFact = extractFacts(text).find((f) => f.key === 'name');
  if (nameFact) {
    return {
      text: lang === 'ar'
        ? `يا أهلاً يا ${nameFact.value}! هفتكر اسمك دايمًا 💜`
        : `Nice to meet you, ${nameFact.value}! I'll remember your name 💜`,
      mood: 'Excited', delta: 4, action: 'heart', xp: 10,
    };
  }
  for (const rule of RULES) {
    if (rule.re.test(text)) {
      return {
        text: fill(pick(rule[lang]), name),
        mood: rule.mood, delta: rule.delta, action: rule.action, xp: rule.xp,
      };
    }
  }
  return { text: fill(pick(FALLBACK[lang]), name), delta: 1 };
}

// ---- Buttons --------------------------------------------------------------
const ACTIONS = {
  hug: {
    mood: 'Shy', delta: 5, action: 'hug',
    en: ['*hugs you tight* Mmm… I feel so safe 🤗💜', 'Aww, a hug! Thank you, {name} 🫂'],
    ar: ['*بحضنك جامد* حاسة بالأمان أوي 🤗💜', 'أوو حضن! شكرًا يا {name} 🫂'],
  },
  happy: {
    mood: 'Excited', delta: 10, action: 'gift',
    en: ['Yay! You always know how to make me smile! 🤩', "I'm so happy right now! Thank you, {name} 💖"],
    ar: ['ياي! أنت دايمًا بتعرف تفرحني! 🤩', 'أنا مبسوطة أوي دلوقتي! شكرًا يا {name} 💖'],
  },
  calm: {
    mood: 'Happy', delta: 8, action: 'calm',
    en: ['*deep breath* Okay… I feel calmer now. Thank you 🌸', 'Mmm, that helped. You\'re very soothing, {name} 💜'],
    ar: ['*نفس عميق* تمام… هديت دلوقتي. شكرًا 🌸', 'ممم، ده ريّحني. أنت مطمّن أوي يا {name} 💜'],
  },
  kiss: {
    mood: 'Shy', delta: 5, action: 'kiss',
    en: ['M-mwah?! 💋 …I\'m blushing so hard 😳', 'Hehe~ you\'re too sweet, {name} 💋'],
    ar: ['م-موااه؟! 💋 …وشي احمر خالص 😳', 'هيهي~ أنت حلو أوي يا {name} 💋'],
  },
  dance: {
    mood: 'Excited', delta: 4, action: 'dance',
    en: ['La la la~ 🎵💃'], ar: ['لالالا~ 🎵💃'],
  },
};

const REACTIONS = {
  Happy: { en: ['Hehe~ I feel great! 😊'], ar: ['هيهي~ حاسة إني تمام! 😊'] },
  Angry: { en: ['Hmph! 😤 …just kidding. Mostly.', "I'm not mad… okay, maybe a little 😠"], ar: ['همف! 😤 …بهزر. تقريبًا.', 'أنا مش زعلانة… طيب شوية 😠'] },
  Sad: { en: ['*sniff* I feel a little down… 🥺'], ar: ['*شهقة* حاسة بحزن شوية… 🥺'] },
  Excited: { en: ["I can't sit still! Let's do something fun! 🤩"], ar: ['مش قادرة أقعد! يلا نعمل حاجة حلوة! 🤩'] },
  Shy: { en: ['Don\'t look at me like that… ☺️'], ar: ['متبصش عليا كده… ☺️'] },
};

export function actionReply(kind, { name = 'love', lang = 'en' } = {}) {
  const a = ACTIONS[kind];
  return { text: fill(pick(a[lang]), name), mood: a.mood, delta: a.delta, action: a.action };
}

export function reactionReply(mood, { lang = 'en' } = {}) {
  const r = REACTIONS[mood];
  return { text: pick(r[lang]), mood, delta: 0, action: mood === 'Excited' ? 'dance' : undefined };
}

export function giftReply(gift, { name = 'love', lang = 'en' } = {}) {
  return {
    text: lang === 'ar'
      ? `${gift.emoji} ${gift.ar}! شكرًا يا ${name}، دي أحلى هدية 💜`
      : `${gift.emoji} ${gift.en}! Thank you, ${name} — I love it 💜`,
    mood: 'Excited', delta: 8, action: 'gift', xp: 15,
  };
}

// ---- Memory ---------------------------------------------------------------
// Pulls a few simple facts out of what the user says. Stored locally only.
export function extractFacts(text) {
  const facts = [];
  const name = text.match(/(?:my name is|call me)\s+([A-Za-z][A-Za-z'-]{1,20})/i)
    || text.match(/(?:اسمي|انا اسمي|أنا اسمي|ناديني)\s+([\u0600-\u06FFA-Za-z]{2,20})/);
  if (name) facts.push({ key: 'name', value: name[1], text: `Your name is ${name[1]}` });

  const like = text.match(/\bi (?:really )?(?:like|love|enjoy) (?!you\b)([^.!?,]{2,30})/i)
    || text.match(/بحب (?!ك)([\u0600-\u06FFA-Za-z ]{2,24})/);
  if (like) facts.push({ key: 'like:' + like[1].trim().toLowerCase(), value: like[1].trim(), text: `You like ${like[1].trim()}` });

  const city = text.match(/\bi live in ([A-Za-z ]{2,24})/i) || text.match(/ساكن في ([\u0600-\u06FF ]{2,20})/);
  if (city) facts.push({ key: 'city', value: city[1].trim(), text: `You live in ${city[1].trim()}` });
  return facts;
}
