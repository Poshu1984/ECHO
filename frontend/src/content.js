export const LEARN_LANGS = [
  { code: "en", name: "English", zh: "英文", speech: "en-US", exam: "IELTS / TOEIC / TOEFL / Cambridge" },
  { code: "ja", name: "日本語", zh: "日文", speech: "ja-JP", exam: "JLPT" },
  { code: "fr", name: "Français", zh: "法文", speech: "fr-FR", exam: "DELF / DALF" },
  { code: "ko", name: "한국어", zh: "韓文", speech: "ko-KR", exam: "TOPIK" },
  { code: "es", name: "Español", zh: "西文", speech: "es-ES", exam: "DELE" },
  { code: "zh", name: "中文", zh: "中文", speech: "zh-TW", exam: "TOCFL" },
];

export const LEVELS = [
  { id: "Bridge", cefr: "A1", zh: "入門", ielts: "2.0-2.5", toeic: "Bridge 30-60", toeicBridge: "30-60", toefl: "—", cambridge: "A1", jlpt: "N5", delf: "A1", topik: "1", dele: "A1", tocfl: "1" },
  { id: "A2", cefr: "A2", zh: "初級", ielts: "3.0-3.5", toeic: "225-549", toefl: "0-18", cambridge: "A2 Key", jlpt: "N4", delf: "A2", topik: "2", dele: "A2", tocfl: "2" },
  { id: "B1", cefr: "B1", zh: "中級", ielts: "4.0-5.0", toeic: "550-784", toefl: "19-56", cambridge: "B1 Preliminary", jlpt: "N3", delf: "B1", topik: "3", dele: "B1", tocfl: "3" },
  { id: "B2", cefr: "B2", zh: "中高級", ielts: "5.5-6.5", toeic: "785-944", toefl: "57-86", cambridge: "B2 First", jlpt: "N2", delf: "B2", topik: "4", dele: "B2", tocfl: "4" },
  { id: "C1", cefr: "C1", zh: "高級", ielts: "7.0-8.0", toeic: "945-990", toefl: "87-109", cambridge: "C1 Advanced", jlpt: "N1", delf: "C1", topik: "5-6", dele: "C1", tocfl: "5" },
  { id: "C2", cefr: "C2", zh: "精通", ielts: "8.5-9.0", toeic: "990", toefl: "110-120", cambridge: "C2 Proficiency", jlpt: "N1+", delf: "C2", topik: "6", dele: "C2", tocfl: "6" },
];

export const LEVEL_DISCLAIMER = "對照為常見公開換算區間，非官方成績預測";

const LEVEL_ORDER = LEVELS.map((row) => row.id);
const B2_TAGS = new Set(["look-forward-to", "used-to-gerund", "neither-singular", "second-conditional", "phrasal-put-off"]);

export function levelById(id) {
  return LEVELS.find((row) => row.id === id) || LEVELS.find((row) => row.id === "B1") || LEVELS[0];
}

export function cefrOf(row) {
  return row?.cefr || row?.id || "B1";
}

// "Bridge" is the TOEIC Bridge (English) name for A1; other languages show A1.
export function levelName(row, langCode = "en") {
  const id = row.id === "Bridge" && langCode !== "en" ? row.cefr : row.id;
  return `${id} ${row.zh}`;
}

// The level picker shows the exam of the language being learned
// (JLPT for Japanese, TOPIK for Korean ...), not always IELTS.
export function levelOptionLabel(row, langCode = "en") {
  const exam = {
    ja: `JLPT ${row.jlpt}`,
    ko: `TOPIK ${row.topik}級`,
    fr: `${/^C/.test(row.delf) ? "DALF" : "DELF"} ${row.delf}`,
    es: `DELE ${row.dele}`,
    zh: `TOCFL ${row.tocfl}級`,
  }[langCode];
  if (exam) return `${levelName(row, langCode)} · ${exam}`;
  if (row.id === "Bridge") return `${row.id} ${row.zh} · TOEIC Bridge ${row.toeicBridge}`;
  return `${row.id} ${row.zh} · IELTS ${row.ielts}`;
}

export function levelEquivLine(row, langCode = "en") {
  if (!row) return "";
  const blocks = {
    ielts: `IELTS ${row.ielts}`,
    toeic: row.id === "Bridge" ? `TOEIC Bridge ${row.toeicBridge}` : `TOEIC ${row.toeic}`,
    toefl: row.toefl && row.toefl !== "—" ? `TOEFL ${row.toefl}` : "",
    cambridge: `Cambridge ${row.cambridge}`,
    jlpt: `JLPT ${row.jlpt}`,
    delf: `DELF/DALF ${row.delf}`,
    topik: `TOPIK ${row.topik}`,
    dele: `DELE ${row.dele}`,
    tocfl: `TOCFL ${row.tocfl}`,
  };
  const order = {
    en: ["ielts", "toeic", "toefl", "cambridge", "jlpt", "delf", "topik", "dele", "tocfl"],
    ja: ["jlpt", "ielts", "toeic", "cambridge", "delf", "topik", "dele", "tocfl", "toefl"],
    fr: ["delf", "ielts", "cambridge", "toeic", "jlpt", "topik", "dele", "tocfl", "toefl"],
    ko: ["topik", "ielts", "toeic", "jlpt", "delf", "dele", "tocfl", "cambridge", "toefl"],
    es: ["dele", "ielts", "toeic", "delf", "jlpt", "topik", "tocfl", "cambridge", "toefl"],
    zh: ["tocfl", "ielts", "toeic", "jlpt", "delf", "topik", "dele", "cambridge", "toefl"],
  };
  return (order[langCode] || order.en).map((key) => blocks[key]).filter(Boolean).join(" · ");
}

export function examStyleLine(row, lang) {
  const code = lang?.code || "en";
  const cefr = cefrOf(row);
  if (code === "ja") return `JLPT ${row.jlpt || "N3"}, CEFR ${cefr}, roughly IELTS ${row.ielts || ""}`.trim();
  if (code === "fr") return `DELF/DALF ${row.delf || ""}, CEFR ${cefr}, roughly IELTS ${row.ielts || ""}`.trim();
  if (code === "ko") return `TOPIK ${row.topik || ""}, CEFR ${cefr}, roughly IELTS ${row.ielts || ""}`.trim();
  if (code === "es") return `DELE ${row.dele || ""}, CEFR ${cefr}, roughly IELTS ${row.ielts || ""}`.trim();
  if (code === "zh") return `TOCFL ${row.tocfl || ""}, CEFR ${cefr}, roughly IELTS ${row.ielts || ""}`.trim();
  const toeic = row.id === "Bridge"
    ? `TOEIC Bridge ${row.toeicBridge || row.toeic || ""}`
    : `TOEIC ${row.toeic || ""}`;
  const bits = [`IELTS ${row.ielts || ""}`];
  if (row.id === "C1" || row.id === "C2") bits[0] += "; target IELTS 7.5 or above";
  if (row.id === "Bridge") bits[0] += "; TOEIC Bridge / A1 survival English";
  bits.push(toeic);
  if (row.toefl && row.toefl !== "—") bits.push(`TOEFL iBT ${row.toefl}`);
  if (row.cambridge) bits.push(`Cambridge ${row.cambridge}`);
  return bits.join(", ");
}

export function itemLevel(item) {
  if (item?.level) return item.level;
  if (B2_TAGS.has(item?.tag)) return "B2";
  return "B1";
}

export function examItemsFor(code, levelId) {
  const items = (EXAMS[code] || EXAMS.en).items || [];
  const id = LEVELS.some((row) => row.id === levelId) ? levelId : "B1";
  const tagged = items.filter((item) => itemLevel(item) === id);
  if (tagged.length) return tagged;
  const index = LEVEL_ORDER.indexOf(id);
  for (const step of [1, -1, 2, -2, 3, -3]) {
    const near = LEVEL_ORDER[index + step];
    if (!near) continue;
    const hit = items.filter((item) => itemLevel(item) === near);
    if (hit.length) return hit;
  }
  return items;
}

export const TUTORS = [
  {
    id: "audrey", gender: "f", name: "Audrey", style: "溫暖帶路", preferred: "Neural2-C", pitch: 1, voiceIndex: 0,
    voices: { en: "en-US-Neural2-C", ja: "ja-JP-Neural2-B", fr: "fr-FR-Neural2-A", ko: "ko-KR-Neural2-A", es: "es-ES-Neural2-A", zh: "cmn-TW-Wavenet-A" },
    blurb: "清楚、有耐心。",
  },
  {
    id: "maya", gender: "f", name: "Maya", style: "輕快清楚", preferred: "Neural2-F", pitch: 1.05, voiceIndex: 1,
    voices: { en: "en-US-Neural2-F", ja: "ja-JP-Neural2-A", fr: "fr-FR-Neural2-E", ko: "ko-KR-Wavenet-A", es: "es-ES-Neural2-C", zh: "cmn-TW-Wavenet-C" },
    blurb: "節奏明快、咬字利落。",
  },
  {
    id: "elena", gender: "f", name: "Elena", style: "沉靜溫柔", preferred: "Neural2-H", pitch: 0.96, voiceIndex: 2,
    voices: { en: "en-US-Neural2-H", ja: "ja-JP-Wavenet-B", fr: "fr-FR-Wavenet-A", ko: "ko-KR-Wavenet-B", es: "es-ES-Wavenet-C", zh: "cmn-TW-Standard-A" },
    blurb: "慢一點、聽起來安定。",
  },
  {
    id: "brad", gender: "m", name: "Brad", style: "沉穩教練", preferred: "Neural2-D", pitch: 1, voiceIndex: 0,
    voices: { en: "en-US-Neural2-D", ja: "ja-JP-Neural2-C", fr: "fr-FR-Neural2-B", ko: "ko-KR-Neural2-C", es: "es-ES-Neural2-B", zh: "cmn-TW-Wavenet-B" },
    blurb: "穩、不催促。",
  },
  {
    id: "owen", gender: "m", name: "Owen", style: "清楚穩健", preferred: "Neural2-J", pitch: 0.97, voiceIndex: 1,
    voices: { en: "en-US-Neural2-J", ja: "ja-JP-Neural2-D", fr: "fr-FR-Neural2-D", ko: "ko-KR-Wavenet-C", es: "es-ES-Neural2-D", zh: "cmn-TW-Standard-B" },
    blurb: "中氣足、適合跟讀。",
  },
  {
    id: "kai", gender: "m", name: "Kai", style: "年輕有力", preferred: "Neural2-A", pitch: 1.04, voiceIndex: 2,
    voices: { en: "en-US-Neural2-A", ja: "ja-JP-Wavenet-C", fr: "fr-FR-Wavenet-B", ko: "ko-KR-Wavenet-D", es: "es-ES-Wavenet-B", zh: "cmn-CN-Wavenet-C" },
    blurb: "比較年輕、節奏清楚。",
  },
];

export const UNLOCKS = [
  { id: "chat", xp: 0 },
  { id: "read", xp: 0 },
  { id: "articles", xp: 0 },
  { id: "translate", xp: 0 },
  { id: "vocab", xp: 40 },
  { id: "examples", xp: 90 },
  { id: "scenes", xp: 150 },
  { id: "exams", xp: 240 },
];

export function canAccess(user, featureId) {
  if (!user) return false;
  if (user.role === "admin" || (user.unlocked || []).includes("*")) return true;
  const need = UNLOCKS.find((u) => u.id === featureId)?.xp ?? 0;
  return (user.xp || 0) >= need;
}

export const GREETS = {
  en: [
    { text: "Hi. How was your morning?", zh: "嗨。你今天早上過得怎麼樣？" },
    { text: "Hey. Did you get a chance to rest yesterday?", zh: "嘿。你昨天有休息到嗎？" },
    { text: "Good to see you. What are you working on today?", zh: "很高興見到你。你今天在忙什麼？" },
    { text: "Hi there. Have you eaten yet?", zh: "嗨。你吃過了嗎？" },
    { text: "Hello. How was the commute?", zh: "你好。通勤還順利嗎？" },
    { text: "Hi. Anything small that went well today?", zh: "嗨。今天有什麼小事順利嗎？" },
  ],
  ja: [
    { text: "こんにちは。今朝はどんな感じでしたか？", zh: "你好。你今天早上過得怎麼樣？" },
    { text: "やあ。昨日は休めましたか？", zh: "嘿。你昨天有休息到嗎？" },
    { text: "こんにちは。今日は何をしていますか？", zh: "你好。你今天在做什麼？" },
    { text: "こんにちは。もうご飯は食べましたか？", zh: "你好。你吃過了嗎？" },
  ],
  fr: [
    { text: "Salut. Comment s'est passee ta matinee ?", zh: "嗨。你今天早上過得怎麼樣？" },
    { text: "Coucou. Tu as pu te reposer hier ?", zh: "嘿。你昨天有休息到嗎？" },
    { text: "Bonjour. Qu'est-ce que tu fais aujourd'hui ?", zh: "你好。你今天在做什麼？" },
    { text: "Salut. Tu as deja mange ?", zh: "嗨。你吃過了嗎？" },
  ],
  ko: [
    { text: "안녕. 오늘 아침은 어땠어요?", zh: "嗨。你今天早上過得怎麼樣？" },
    { text: "안녕. 어제 좀 쉬었어요?", zh: "嘿。你昨天有休息到嗎？" },
    { text: "안녕하세요. 오늘은 뭐 하고 있어요?", zh: "你好。你今天在做什麼？" },
    { text: "안녕. 밥은 먹었어요?", zh: "嗨。你吃過了嗎？" },
  ],
  es: [
    { text: "Hola. Que tal te fue esta manana?", zh: "嗨。你今天早上過得怎麼樣？" },
    { text: "Hola. Pudiste descansar ayer?", zh: "嘿。你昨天有休息到嗎？" },
    { text: "Hola. En que trabajas hoy?", zh: "你好。你今天在忙什麼？" },
    { text: "Hola. Ya comiste?", zh: "嗨。你吃過了嗎？" },
  ],
  zh: [
    { text: "嗨。你今天早上過得怎麼樣？", zh: "Hi. How was your morning?" },
    { text: "嘿。你昨天有休息到嗎？", zh: "Hey. Did you get a chance to rest yesterday?" },
    { text: "你好。你今天在忙什麼？", zh: "Hello. What are you working on today?" },
    { text: "嗨。你吃過了嗎？", zh: "Hi. Have you eaten yet?" },
  ],
};

export const GREET = Object.fromEntries(
  Object.entries(GREETS).map(([code, list]) => [code, list[0]]),
);

export function greetOf(code) {
  const pool = GREETS[code] || GREETS.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const VOCAB = {
  en: [
    { word: "deadline", hint: "最後期限", sentence: "The deadline is tonight.", sentence_zh: "期限是今晚。", tag: "work", why: "deadline 是工作或作業必須完成的最後期限。" },
    { word: "negotiate", hint: "談判", sentence: "We need to negotiate the terms.", sentence_zh: "我們必須談判條件。", tag: "work", why: "negotiate 用來談條件、價錢或合約。" },
    { word: "reliable", hint: "可靠的", sentence: "She is a reliable colleague.", sentence_zh: "她是可靠的同事。", tag: "work", why: "reliable 形容人準時、靠得住。" },
    { word: "receipt", hint: "收據", sentence: "Could I have a receipt, please?", sentence_zh: "可以給我收據嗎？", tag: "money", why: "receipt 是付錢後拿到的收據。" },
    { word: "appointment", hint: "預約", sentence: "I have a dentist appointment at three.", sentence_zh: "我三點有牙醫預約。", tag: "health", why: "appointment 是約好的看診或會面時間。" },
    { word: "commute", hint: "通勤", sentence: "My commute takes about forty minutes.", sentence_zh: "我通勤大概要四十分鐘。", tag: "travel", why: "commute 指上下班往返的路程。" },
    { word: "refund", hint: "退款", sentence: "I would like a refund for this jacket.", sentence_zh: "這件外套我想退款。", tag: "money", why: "refund 是把錢退還給你。" },
    { word: "allergy", hint: "過敏", sentence: "I have a peanut allergy.", sentence_zh: "我對花生過敏。", tag: "health", why: "allergy 是對食物或物質過敏。" },
    { word: "postpone", hint: "延期", sentence: "Can we postpone the meeting until Friday?", sentence_zh: "會議可以延到星期五嗎？", tag: "work", why: "postpone 是把行程延後。" },
    { word: "convenient", hint: "方便的", sentence: "Is this time convenient for you?", sentence_zh: "這個時間對你方便嗎？", tag: "daily", why: "convenient 形容時間或地點好用、方便。" },
    { word: "warranty", hint: "保固", sentence: "Please keep the receipt for the warranty.", sentence_zh: "請保留收據以利保固。", tag: "money", why: "warranty 是商品壞了可以修理或更換的保固。" },
    { word: "crowded", hint: "擁擠的", sentence: "The train is crowded after six.", sentence_zh: "六點後火車很擠。", tag: "travel", why: "crowded 形容人很多、很擠。" },
  ],
  zh: [
    { word: "期限", hint: "deadline", sentence: "這份報告的期限是今晚。", sentence_zh: "The deadline for this report is tonight.", tag: "work", why: "期限是必須完成的最後時間，英文常說 deadline。" },
    { word: "交涉", hint: "negotiate", sentence: "我們必須交涉條件。", sentence_zh: "We must negotiate the terms.", tag: "work", why: "交涉是談條件或價錢。" },
    { word: "可靠", hint: "reliable", sentence: "她是可靠的同事。", sentence_zh: "She is a reliable colleague.", tag: "work", why: "可靠形容人準時、靠得住。" },
    { word: "收據", hint: "receipt", sentence: "可以給我收據嗎？", sentence_zh: "Could I have a receipt, please?", tag: "money", why: "收據是付錢後拿到的證明。" },
    { word: "預約", hint: "appointment", sentence: "我三點有牙醫預約。", sentence_zh: "I have a dentist appointment at three.", tag: "health", why: "預約是約好的看診或會面。" },
    { word: "通勤", hint: "commute", sentence: "我通勤大概要四十分鐘。", sentence_zh: "My commute takes about forty minutes.", tag: "travel", why: "通勤是上下班往返。" },
    { word: "退款", hint: "refund", sentence: "這件外套我想退款。", sentence_zh: "I would like a refund for this jacket.", tag: "money", why: "退款是把錢退還給你。" },
    { word: "過敏", hint: "allergy", sentence: "我對花生過敏。", sentence_zh: "I have a peanut allergy.", tag: "health", why: "過敏是對食物或物質的反應。" },
  ],
  ja: [
    { word: "締切", hint: "最後期限", sentence: "締切は今夜です。", sentence_zh: "期限是今晚。", tag: "work", why: "締切是必須完成的最後期限。" },
    { word: "交渉", hint: "談判", sentence: "条件を交渉する必要がある。", sentence_zh: "必須談判條件。", tag: "work", why: "交渉是談條件或價錢。" },
    { word: "信頼", hint: "可靠", sentence: "彼女は信頼できる同僚です。", sentence_zh: "她是可靠的同事。", tag: "work", why: "信頼できる表示靠得住。" },
    { word: "領収書", hint: "收據", sentence: "領収書をもらえますか。", sentence_zh: "可以給我收據嗎？", tag: "money", why: "領収書是付錢後的收據。" },
    { word: "予約", hint: "預約", sentence: "三時に歯医者の予約があります。", sentence_zh: "我三點有牙醫預約。", tag: "health", why: "予約是約好的看診或會面。" },
    { word: "通勤", hint: "通勤", sentence: "通勤は四十分ほどかかります。", sentence_zh: "通勤大概要四十分鐘。", tag: "travel", why: "通勤是上下班往返。" },
  ],
  fr: [
    { word: "delai", hint: "期限", sentence: "Le delai est ce soir.", sentence_zh: "期限是今晚。", tag: "work", why: "délai 是必須完成的期限。" },
    { word: "negocier", hint: "談判", sentence: "Il faut negocier les termes.", sentence_zh: "必須談判條件。", tag: "work", why: "négocier 是談條件或價錢。" },
    { word: "fiable", hint: "可靠", sentence: "Elle est une collegue fiable.", sentence_zh: "她是可靠的同事。", tag: "work", why: "fiable 形容人靠得住。" },
    { word: "recu", hint: "收據", sentence: "Je peux avoir un recu, s'il vous plait ?", sentence_zh: "可以給我收據嗎？", tag: "money", why: "reçu 是付錢後的收據。" },
    { word: "rendez-vous", hint: "預約", sentence: "J'ai un rendez-vous chez le dentiste a quinze heures.", sentence_zh: "我三點有牙醫預約。", tag: "health", why: "rendez-vous 是約好的看診或會面。" },
    { word: "trajet", hint: "通勤", sentence: "Le trajet dure environ quarante minutes.", sentence_zh: "通勤大概要四十分鐘。", tag: "travel", why: "trajet 指往返路上的路程。" },
  ],
  ko: [
    { word: "마감", hint: "最後期限", sentence: "마감은 오늘 밤입니다.", sentence_zh: "期限是今晚。", tag: "work", why: "마감是必須完成的最後期限。" },
    { word: "협상", hint: "談判", sentence: "조건을 협상해야 합니다.", sentence_zh: "必須談判條件。", tag: "work", why: "협상是談條件或價錢。" },
    { word: "신뢰", hint: "可靠", sentence: "그녀는 신뢰할 수 있는 동료입니다.", sentence_zh: "她是可靠的同事。", tag: "work", why: "신뢰할 수 있는 表示靠得住。" },
    { word: "영수증", hint: "收據", sentence: "영수증 받을 수 있을까요?", sentence_zh: "可以給我收據嗎？", tag: "money", why: "영수증是付錢後的收據。" },
    { word: "예약", hint: "預約", sentence: "세 시에 치과 예약이 있어요.", sentence_zh: "我三點有牙醫預約。", tag: "health", why: "예약是約好的看診或會面。" },
    { word: "출퇴근", hint: "通勤", sentence: "출퇴근에 사십 분쯤 걸려요.", sentence_zh: "通勤大概要四十分鐘。", tag: "travel", why: "출퇴근是上下班往返。" },
  ],
  es: [
    { word: "plazo", hint: "期限", sentence: "El plazo es esta noche.", sentence_zh: "期限是今晚。", tag: "work", why: "plazo 是必須完成的期限。" },
    { word: "negociar", hint: "談判", sentence: "Hay que negociar los terminos.", sentence_zh: "必須談判條件。", tag: "work", why: "negociar 是談條件或價錢。" },
    { word: "fiable", hint: "可靠", sentence: "Ella es una colega fiable.", sentence_zh: "她是可靠的同事。", tag: "work", why: "fiable 形容人靠得住。" },
    { word: "recibo", hint: "收據", sentence: "Me puede dar un recibo, por favor?", sentence_zh: "可以給我收據嗎？", tag: "money", why: "recibo 是付錢後的收據。" },
    { word: "cita", hint: "預約", sentence: "Tengo una cita con el dentista a las tres.", sentence_zh: "我三點有牙醫預約。", tag: "health", why: "cita 是約好的看診或會面。" },
    { word: "trayecto", hint: "通勤", sentence: "El trayecto dura unos cuarenta minutos.", sentence_zh: "通勤大概要四十分鐘。", tag: "travel", why: "trayecto 指路上往返的路程。" },
  ],
};

export const EXAMPLES = {
  en: [
    { sentence: "Could you speak a little slower, please?", sentence_zh: "可以請你說慢一點嗎？", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "Could you say that again, please?", sentence_zh: "可以請你再說一次嗎？", tag: "requests", why: "沒聽清楚時，請對方再說一次。" },
    { sentence: "I'll take this one, and pay by card.", sentence_zh: "我要這個，用卡付。", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "Could I try this on in a medium?", sentence_zh: "這件可以試穿中號嗎？", tag: "shopping", why: "試穿衣服時用這句。" },
    { sentence: "Sorry I'm late. The train was delayed.", sentence_zh: "抱歉遲到。火車誤點了。", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "The bus was packed, so I got off a stop early.", sentence_zh: "公車太擠，所以我提早一站下車。", tag: "commute", why: "描述通勤路上的狀況。" },
    { sentence: "Is there a quieter table near the window?", sentence_zh: "靠近窗戶有沒有安靜一點的位子？", tag: "cafe", why: "在咖啡廳換位子時用。" },
    { sentence: "Does this come with rice or salad?", sentence_zh: "這個是配飯還是沙拉？", tag: "cafe", why: "點餐時確認附餐。" },
    { sentence: "I can join the call after lunch.", sentence_zh: "午餐後我可以進線上會議。", tag: "office", why: "跟同事約線上會議時間。" },
    { sentence: "Let me check my calendar and get back to you.", sentence_zh: "我先看行事曆，再回你。", tag: "office", why: "還不能立刻答應時，先查時間再回覆。" },
    { sentence: "The pharmacy is next to the convenience store.", sentence_zh: "藥局在便利商店旁邊。", tag: "directions", why: "指路時說出相對位置。" },
    { sentence: "Go straight and turn left at the second lights.", sentence_zh: "直走，在第二個紅綠燈左轉。", tag: "directions", why: "給步行路線時用。" },
  ],
  zh: [
    { sentence: "可以請你說慢一點嗎？", sentence_zh: "Could you speak a little slower, please?", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "我要這個，用卡付。", sentence_zh: "I'll take this one, and pay by card.", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "抱歉遲到。火車誤點了。", sentence_zh: "Sorry I'm late. The train was delayed.", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "靠近窗戶有沒有安靜一點的位子？", sentence_zh: "Is there a quieter table near the window?", tag: "cafe", why: "在咖啡廳換位子時用。" },
    { sentence: "午餐後我可以進線上會議。", sentence_zh: "I can join the call after lunch.", tag: "office", why: "跟同事約線上會議時間。" },
  ],
  ja: [
    { sentence: "もう少しゆっくり話してもらえますか。", sentence_zh: "可以請你說慢一點嗎？", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "これにします。カードで払います。", sentence_zh: "我要這個，用卡付。", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "遅れてすみません。電車が遅れました。", sentence_zh: "抱歉遲到。電車誤點了。", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "窓際の静かな席はありますか。", sentence_zh: "靠近窗戶有沒有安靜一點的位子？", tag: "cafe", why: "在咖啡廳換位子時用。" },
  ],
  fr: [
    { sentence: "Vous pouvez parler un peu plus lentement ?", sentence_zh: "可以請你說慢一點嗎？", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "Je prends celui-ci, et je paie par carte.", sentence_zh: "我要這個，用卡付。", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "Desole du retard. Le train avait du retard.", sentence_zh: "抱歉遲到。火車誤點了。", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "Y a-t-il une table plus calme pres de la fenetre ?", sentence_zh: "靠近窗戶有沒有安靜一點的位子？", tag: "cafe", why: "在咖啡廳換位子時用。" },
  ],
  ko: [
    { sentence: "조금만 천천히 말해 줄 수 있어요?", sentence_zh: "可以請你說慢一點嗎？", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "이걸로 할게요. 카드로 할게요.", sentence_zh: "我要這個，用卡付。", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "늦어서 미안해요. 기차가 지연됐어요.", sentence_zh: "抱歉遲到。火車誤點了。", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "창가 쪽에 더 조용한 자리 있어요?", sentence_zh: "靠近窗戶有沒有安靜一點的位子？", tag: "cafe", why: "在咖啡廳換位子時用。" },
  ],
  es: [
    { sentence: "¿Puedes hablar un poco más despacio, por favor?", sentence_zh: "可以請你說慢一點嗎？", tag: "requests", why: "請對方放慢速度時用這句。" },
    { sentence: "Me llevo este, y pago con tarjeta.", sentence_zh: "我要這個，用卡付。", tag: "shopping", why: "結帳時說明要買哪一件、怎麼付錢。" },
    { sentence: "Perdona el retraso. El tren llegó tarde.", sentence_zh: "抱歉遲到。火車誤點了。", tag: "commute", why: "因為交通延誤而遲到時用。" },
    { sentence: "¿Hay una mesa más tranquila cerca de la ventana?", sentence_zh: "靠近窗戶有沒有安靜一點的位子？", tag: "cafe", why: "在咖啡廳換位子時用。" },
  ],
};

export const SCENES = {
  en: [
    { title: "Airport gate", title_zh: "登機門", prompt: "You missed a connection. Ask for the next flight.", prompt_zh: "你沒趕上轉機。詢問下一班飛機。", tag: "travel", why: "轉機沒趕上時，要問下一班飛機。" },
    { title: "Cafe order", title_zh: "咖啡廳點餐", prompt: "Order a drink and mention you have a milk allergy.", prompt_zh: "點一杯飲料，並說明你對牛奶過敏。", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "Late to work", title_zh: "上班遲到", prompt: "You are ten minutes late. Explain and offer a plan.", prompt_zh: "你遲到十分鐘。解釋一下，並提出補救。", tag: "office", why: "遲到時要解釋原因，並說接下來怎麼補。" },
    { title: "Clinic desk", title_zh: "診所櫃台", prompt: "Book a follow-up visit for next Wednesday afternoon.", prompt_zh: "預約下週三下午回診。", tag: "health", why: "櫃台要說清楚回診的日期與時段。" },
    { title: "Phone shop", title_zh: "手機行", prompt: "Your screen is cracked. Ask about repair time and cost.", prompt_zh: "螢幕裂了。詢問維修時間與費用。", tag: "shopping", why: "送修前先問時間和價錢。" },
    { title: "Hotel check-in", title_zh: "飯店入住", prompt: "The booking is under another name. Ask them to look it up.", prompt_zh: "訂單在別人的名字下。請對方幫忙查。", tag: "travel", why: "入住時訂單名字不同，要請櫃台查。" },
    { title: "Neighborhood help", title_zh: "問路", prompt: "Ask how to get to the nearest MRT station on foot.", prompt_zh: "問路人怎麼走到最近的捷運站。", tag: "directions", why: "問路要說目的地，以及要走路去。" },
    { title: "Team meeting", title_zh: "小組會議", prompt: "You disagree politely. Suggest a smaller first step.", prompt_zh: "你客氣地不同意。建議先做小一步。", tag: "office", why: "不同意時先客氣，再提一個比較小的下一步。" },
  ],
  zh: [
    { title: "海關", title_zh: "Customs", prompt: "你被要求說明旅行目的。清楚回答。", prompt_zh: "You are asked to state the purpose of travel. Answer clearly.", tag: "travel", why: "海關問旅行目的時，要講清楚。" },
    { title: "咖啡廳", title_zh: "Cafe", prompt: "點一杯熱美式，並說你對牛奶過敏。", prompt_zh: "Order an Americano and mention a milk allergy.", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "診所", title_zh: "Clinic", prompt: "預約下週三下午回診。", prompt_zh: "Book a follow-up for next Wednesday afternoon.", tag: "health", why: "櫃台要說清楚回診的日期與時段。" },
    { title: "捷運問路", title_zh: "Directions", prompt: "請問最近的捷運站怎麼走。", prompt_zh: "Ask how to walk to the nearest MRT station.", tag: "directions", why: "問路要說目的地，以及要走路去。" },
  ],
  ja: [
    { title: "駅の窓口", title_zh: "車站窗口", prompt: "乗り過ごした。次の案内を頼む。", prompt_zh: "你坐過站了。請對方告訴你下一班。", tag: "travel", why: "坐過站時，要問下一班怎麼搭。" },
    { title: "カフェ", title_zh: "咖啡廳", prompt: "ミルクアレルギーがある。メニューを確認する。", prompt_zh: "你對牛奶過敏。確認菜單。", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "病院", title_zh: "醫院", prompt: "来週の水曜日の午後で再診を予約する。", prompt_zh: "預約下週三下午回診。", tag: "health", why: "櫃台要說清楚回診的日期與時段。" },
    { title: "道を聞く", title_zh: "問路", prompt: "一番近い駅までの行き方を聞く。", prompt_zh: "問最近車站怎麼走。", tag: "directions", why: "問路要說目的地。" },
  ],
  fr: [
    { title: "Hotel", title_zh: "飯店", prompt: "La reservation a disparu. Recupere la chambre.", prompt_zh: "訂單不見了。把房間要回來。", tag: "travel", why: "入住時訂單不見了，要請櫃台幫忙找。" },
    { title: "Cafe", title_zh: "咖啡廳", prompt: "Commande une boisson et dis que tu es allergique au lait.", prompt_zh: "點飲料並說明對牛奶過敏。", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "Cabinet", title_zh: "診所", prompt: "Prends un rendez-vous mercredi apres-midi.", prompt_zh: "預約週三下午。", tag: "health", why: "櫃台要說清楚預約的日期與時段。" },
    { title: "Metro", title_zh: "地鐵", prompt: "Demande le chemin jusqu'a la station la plus proche.", prompt_zh: "問最近車站怎麼走。", tag: "directions", why: "問路要說目的地。" },
  ],
  ko: [
    { title: "카페 주문", title_zh: "咖啡廳點餐", prompt: "알레르기가 있다. 메뉴를 확인하라.", prompt_zh: "你有過敏。確認菜單。", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "병원", title_zh: "醫院", prompt: "다음 주 수요일 오후에 재진 예약을 하라.", prompt_zh: "預約下週三下午回診。", tag: "health", why: "櫃台要說清楚回診的日期與時段。" },
    { title: "길 묻기", title_zh: "問路", prompt: "가장 가까운 지하철역 가는 길을 물어라.", prompt_zh: "問最近地鐵站怎麼走。", tag: "directions", why: "問路要說目的地。" },
    { title: "회의", title_zh: "會議", prompt: "정중히 반대하고 작은 다음 단계를 제안하라.", prompt_zh: "客氣地反對，並建議小一步。", tag: "office", why: "不同意時先客氣，再提一個比較小的下一步。" },
  ],
  es: [
    { title: "Oficina", title_zh: "辦公室", prompt: "Llegas tarde. Explica y propone una solucion.", prompt_zh: "你遲到了。解釋並提出解法。", tag: "office", why: "遲到時要解釋原因，並說接下來怎麼補。" },
    { title: "Cafe", title_zh: "咖啡廳", prompt: "Pide una bebida y di que tienes alergia a la leche.", prompt_zh: "點飲料並說明對牛奶過敏。", tag: "cafe", why: "點餐時要把過敏講清楚。" },
    { title: "Clinica", title_zh: "診所", prompt: "Pide una cita para el miercoles por la tarde.", prompt_zh: "預約週三下午。", tag: "health", why: "櫃台要說清楚預約的日期與時段。" },
    { title: "Direcciones", title_zh: "問路", prompt: "Pregunta como ir a la estacion mas cercana.", prompt_zh: "問最近車站怎麼走。", tag: "directions", why: "問路要說目的地。" },
  ],
};

export const EXAMS = {
  en: {
    board: "IELTS / TOEIC / TOEFL / Cambridge 風格",
    items: [
      { q: "The report must be filed _____ Friday.", q_zh: "這份報告最晚要在週五前_____。", options: ["until", "by", "since", "at"], options_zh: ["直到", "在…之前", "自從", "在（時刻）"], a: 1, tag: "preposition-deadline", why: "期限用 by（在某時之前完成）。until 是「一直持續到」，不能搭配 must be filed。" },
      { q: "Please send the form _____ tomorrow morning.", q_zh: "請在明天早上之前把表單寄出。", options: ["until", "by", "since", "during"], options_zh: ["直到", "在…之前", "自從", "在…期間"], a: 1, tag: "preposition-deadline", why: "完成期限用 by。until 表示動作持續到那一刻，不是截止點。" },
      { q: "She has been in the sector _____ 2019.", q_zh: "她從 2019 年起就在這個領域。", options: ["for", "since", "during", "by"], options_zh: ["為期", "自從", "在…期間", "在…之前"], a: 1, tag: "since-for", why: "since 接時間起點（2019）。for 接一段時間，例如 for five years。" },
      { q: "I have lived here _____ three years.", q_zh: "我在這裡住了_____三年。", options: ["since", "for", "during", "by"], options_zh: ["自從", "為期", "在…期間", "在…之前"], a: 1, tag: "since-for", why: "for 接一段時間（three years）。since 接起點，例如 since 2019。" },
      { q: "If I _____ more time, I would join you.", q_zh: "如果我_____更多時間，就會跟你去。", options: ["have", "had", "has", "having"], options_zh: ["有（現在）", "有（假設）", "有（第三人稱）", "正在有"], a: 1, tag: "second-conditional", why: "與現在事實相反的假設：If + 過去式，主句用 would。" },
      { q: "If she _____ the address, she would send it today.", q_zh: "如果她_____地址，今天就會寄出。", options: ["knows", "knew", "know", "knowing"], options_zh: ["知道（現在）", "知道（假設）", "知道（原形）", "正在知道"], a: 1, tag: "second-conditional", why: "與現在事實相反：If + 過去式 knew，主句用 would。" },
      { q: "There isn't _____ milk left.", q_zh: "牛奶_____了。", options: ["some", "many", "much", "few"], options_zh: ["一些", "許多（可數）", "許多（不可數）", "很少（可數）"], a: 2, tag: "quantifiers", why: "否定句裡不可數名詞用 much。many / few 用於可數名詞。" },
      { q: "There aren't _____ chairs in the room.", q_zh: "房間裡椅子_____。", options: ["much", "little", "many", "a little"], options_zh: ["許多（不可數）", "很少（不可數）", "許多（可數）", "一點（不可數）"], a: 2, tag: "quantifiers", why: "否定句裡可數名詞用 many。much / little 用於不可數。" },
      { q: "I look forward _____ from you.", q_zh: "我期待_____你的回音。", options: ["to hear", "hearing", "to hearing", "hear"], options_zh: ["聽到", "聽到（動名詞）", "to + 動名詞", "聽"], a: 2, tag: "look-forward-to", why: "look forward to 的 to 是介系詞，後面接動名詞，所以是 to hearing。" },
      { q: "We look forward _____ you at the meeting.", q_zh: "我們期待在會議上_____你。", options: ["to see", "seeing", "to seeing", "see"], options_zh: ["去看", "看到（動名詞）", "to + 動名詞", "看"], a: 2, tag: "look-forward-to", why: "一樣是 look forward to + V-ing，所以選 to seeing。" },
      { q: "I look forward _____ your reply.", q_zh: "我期待_____你的回覆。", options: ["to receive", "receiving", "to receiving", "receive"], options_zh: ["去收到", "收到（動名詞）", "to + 動名詞", "收到"], a: 2, tag: "look-forward-to", why: "look forward to 後面接動名詞，所以是 to receiving。" },
      { q: "The meeting was put _____ until Monday.", q_zh: "會議被_____到星期一。", options: ["off", "on", "up", "in"], options_zh: ["延期", "穿上", "舉起", "進入"], a: 0, tag: "phrasal-put-off", why: "put off 是延期。put on 是穿上，put up 是舉起或張貼。" },
      { q: "They put _____ the launch until May.", q_zh: "他們把發表_____到五月。", options: ["off", "on", "up", "in"], options_zh: ["延期", "穿上", "舉起", "進入"], a: 0, tag: "phrasal-put-off", why: "put off 是延期。這裡是把發表延後。" },
      { q: "He is used _____ up early.", q_zh: "他習慣_____早起。", options: ["to get", "to getting", "get", "getting"], options_zh: ["去起床", "習慣於 + 動名詞", "起床", "正在起床"], a: 1, tag: "used-to-gerund", why: "be used to + 動名詞表示「習慣於」。used to + 原形才是「以前常做」。" },
      { q: "I am used _____ in a noisy office.", q_zh: "我習慣_____在吵雜的辦公室工作。", options: ["to work", "to working", "work", "working"], options_zh: ["去工作", "習慣於 + 動名詞", "工作", "正在工作"], a: 1, tag: "used-to-gerund", why: "be used to 後面接 V-ing，所以是 to working。" },
      { q: "Neither of the answers _____ correct.", q_zh: "兩個答案_____都不對。", options: ["is", "are", "be", "were"], options_zh: ["是（單數）", "是（複數）", "原形", "過去複數"], a: 0, tag: "neither-singular", why: "neither of + 複數名詞，動詞仍用單數 is。" },
      { q: "Neither of the reports _____ ready.", q_zh: "兩份報告_____都還沒好。", options: ["is", "are", "be", "were"], options_zh: ["是（單數）", "是（複數）", "原形", "過去複數"], a: 0, tag: "neither-singular", why: "neither of 後面動詞仍用單數 is。" },
      { q: "I _____ a teacher.", q_zh: "我_____老師。", options: ["am", "is", "are", "be"], options_zh: ["是（我）", "是（他）", "是（複數）", "原形"], a: 0, tag: "be-am", level: "Bridge", why: "I 後面用 am。is 用於 he/she/it，are 用於 you/we/they。" },
      { q: "This is _____ apple.", q_zh: "這是_____蘋果。", options: ["a", "an", "the", "any"], options_zh: ["一個（子音）", "一個（母音）", "那個", "任何"], a: 1, tag: "article-an", level: "Bridge", why: "apple 以母音開頭，要用 an。" },
      { q: "She _____ to work every day.", q_zh: "她每天_____上班。", options: ["go", "goes", "going", "gone"], options_zh: ["去（原形）", "去（第三人稱）", "正在去", "去過"], a: 1, tag: "present-simple", level: "Bridge", why: "現在簡單式、主詞是 she，動詞加 s。" },
      { q: "_____ you have a receipt?", q_zh: "_____你有收據嗎？", options: ["Do", "Does", "Are", "Is"], options_zh: ["助動詞（you）", "助動詞（he）", "是（複數）", "是（單數）"], a: 0, tag: "do-question", level: "Bridge", why: "you 的疑問句用 Do。Does 用於 he/she/it。" },
      { q: "There _____ a station near here.", q_zh: "這附近_____一個車站。", options: ["is", "are", "have", "has"], options_zh: ["有（單數）", "有（複數）", "擁有", "擁有（第三人稱）"], a: 0, tag: "there-is", level: "A2", why: "a station 是單數，用 There is。" },
      { q: "I _____ coffee every morning.", q_zh: "我每天早上_____咖啡。", options: ["drink", "drinks", "drank", "drunk"], options_zh: ["喝（原形）", "喝（第三人稱）", "喝了", "喝過"], a: 0, tag: "present-habit", level: "A2", why: "主詞是 I，現在簡單式用原形 drink。" },
      { q: "Hardly _____ the meeting started when the alarm went off.", q_zh: "會議才剛開始，警報就響了。", options: ["had", "did", "has", "was"], options_zh: ["過去完成", "過去助動詞", "現在完成", "過去是"], a: 0, tag: "inversion-hardly", level: "C1", why: "Hardly 置於句首要倒裝，且搭配過去完成 had。" },
      { q: "The board insisted that the clause _____ rewritten.", q_zh: "董事會堅持該條款_____改寫。", options: ["be", "is", "was", "being"], options_zh: ["原形（假設語氣）", "現在", "過去", "進行"], a: 0, tag: "subjunctive-insist", level: "C1", why: "insist that 後面用原形 be，這是正式假設語氣，IELTS 7.5 / C1 常見。" },
      { q: "Were it not for the delay, we _____ on time.", q_zh: "要不是延誤，我們_____準時到。", options: ["would have arrived", "will arrive", "arrived", "had arrived"], options_zh: ["就會已經到", "將會到", "到了", "已經到"], a: 0, tag: "inverted-conditional", level: "C1", why: "Were it not for 是倒裝假設，主句用 would have + 過去分詞。" },
      { q: "No sooner _____ we sat down than the phone rang.", q_zh: "我們一坐下電話就響了。", options: ["had", "did", "have", "were"], options_zh: ["過去完成", "過去助動詞", "現在完成", "過去是"], a: 0, tag: "no-sooner", level: "C1", why: "No sooner 句首倒裝，用 had + 過去分詞。" },
      { q: "Not until the audit ended _____ the discrepancy.", q_zh: "直到稽核結束，他們才注意到差異。", options: ["did they notice", "they noticed", "they did notice", "had they notice"], options_zh: ["倒裝過去", "陳述過去", "強調過去", "錯誤倒裝"], a: 0, tag: "not-until-inversion", level: "C2", why: "Not until 置於句首，主句要倒裝：did they notice。" },
      { q: "Little _____ that the clause would be struck out.", q_zh: "他們萬萬沒想到這條款會被刪掉。", options: ["did they know", "they knew", "had they knew", "they did know"], options_zh: ["倒裝過去", "陳述過去", "錯誤完成", "強調過去"], a: 0, tag: "little-inversion", level: "C2", why: "否定副詞 Little 置於句首要倒裝，用 did they know。" },
      { q: "The wording is _____ as to invite two readings.", q_zh: "這措辭_____到會有兩種讀法。", options: ["so ambiguous", "such ambiguous", "too ambiguous", "enough ambiguous"], options_zh: ["如此含糊", "such 不能直接加形容詞", "太含糊（不接 as to）", "enough 位置不對"], a: 0, tag: "so-as-to", level: "C2", why: "so + 形容詞 + as to 表示「以至於」。such 後面要接名詞。" },
    ],
  },
  zh: {
    board: "TOCFL 風格",
    items: [
      { q: "這份合約最晚要在週五前_____。", q_zh: "This contract must be _____ by Friday.", options: ["簽署", "散步", "遲到", "關閉燈光"], options_zh: ["signed", "take a walk", "be late", "turn off the lights"], a: 0, tag: "word-choice", why: "合約到期前要做的是簽署，其他選項語意不通。" },
      { q: "他對流程非常_____。", q_zh: "He is very _____ with the process.", options: ["陌生", "熟悉", "遙遠", "空白"], options_zh: ["unfamiliar", "familiar", "distant", "blank"], a: 1, tag: "word-choice", why: "對流程很了解要用「熟悉」。" },
      { q: "請把窗戶_____一點。", q_zh: "Please _____ the window a bit.", options: ["打開", "打開了", "打開過", "打開著"], options_zh: ["open", "opened", "have opened", "is opening"], a: 0, tag: "aspect", why: "祈使句用動詞原形「打開」。" },
      { q: "這家店的咖啡_____好喝。", q_zh: "The coffee here is _____ good.", options: ["很", "太不", "沒有", "正在"], options_zh: ["very", "not too", "without", "in the middle of"], a: 0, tag: "degree", why: "形容程度用「很」。" },
      { q: "我_____老師。", q_zh: "I _____ a teacher.", options: ["是", "有", "在", "會"], options_zh: ["am", "have", "at", "can"], a: 0, tag: "shi", level: "Bridge", why: "身分判斷用「是」。" },
      { q: "請把這份資料_____一遍。", q_zh: "Please _____ this file once more.", options: ["核對", "核對了", "核對過", "核對著"], options_zh: ["check", "checked", "have checked", "checking"], a: 0, tag: "imperative", level: "A2", why: "祈使句用動詞原形。" },
      { q: "這項條款_____，否則無法簽署。", q_zh: "The clause must be _____, or it cannot be signed.", options: ["必須修訂", "正在修訂", "修訂過了", "可以修訂嗎"], options_zh: ["must be revised", "is being revised", "has been revised", "can it be revised"], a: 0, tag: "formal-must", level: "C1", why: "正式書面要求用「必須」+ 動詞。" },
      { q: "與其說是疏失，_____是程序本身有漏洞。", q_zh: "Rather than a slip, _____ the procedure itself is flawed.", options: ["不如說", "然後", "所以", "不過"], options_zh: ["rather", "then", "so", "however"], a: 0, tag: "rather-than", level: "C2", why: "「與其…不如說」用來重新定性。" },
    ],
  },
  ja: {
    board: "JLPT 風格",
    items: [
      { q: "この書類は金曜日までに（　）。", q_zh: "這份文件請在週五前（　）。", options: ["出します", "出してください", "出しましょうか", "出ています"], options_zh: ["我會交", "請交", "要交嗎", "已經交了"], a: 1, tag: "request-form", why: "請對方交文件用てください。" },
      { q: "電車が遅れた（　）、会議に間に合わなかった。", q_zh: "電車誤點（　），沒趕上會議。", options: ["ので", "のに", "ても", "だけ"], options_zh: ["因為", "雖然", "即使", "只有"], a: 0, tag: "conjunction", why: "前後是因果，用ので。" },
      { q: "もう少し（　）話してください。", q_zh: "請再說（　）一點。", options: ["ゆっくり", "たぶん", "しっかり", "ほとんど"], options_zh: ["慢慢地", "大概", "好好地", "幾乎"], a: 0, tag: "adverb", why: "請對方說慢一點用ゆっくり。" },
      { q: "わたしは学生（　）。", q_zh: "我（　）學生。", options: ["です", "ます", "する", "いる"], options_zh: ["是", "禮貌詞尾", "做", "在"], a: 0, tag: "desu", level: "Bridge", why: "身分判斷用です。N5 / Bridge 入門。" },
      { q: "この条件では引き受け（　）。", q_zh: "在這種條件下只好接受。", options: ["ざるを得ない", "っぽい", "がちだ", "ずじまいだ"], options_zh: ["不得不", "好像", "容易", "沒做成"], a: 0, tag: "zaru-enai", level: "C1", why: "ざるを得ない 是 N1 程度的「不得不」。" },
    ],
  },
  fr: {
    board: "DELF / DALF 風格",
    items: [
      { q: "Je dois envoyer le dossier _____ lundi.", q_zh: "我必須在週一_____把檔案寄出。", options: ["avant", "depuis", "pendant", "sans"], options_zh: ["在…之前", "自從", "在…期間", "沒有"], a: 0, tag: "preposition-deadline", why: "截止時間用 avant。" },
      { q: "Elle _____ au bureau depuis 9 heures.", q_zh: "她從九點起就_____在辦公室。", options: ["est", "a", "va", "fait"], options_zh: ["是／在", "有", "去", "做"], a: 0, tag: "etre-location", why: "人在某處用 être。" },
      { q: "Pouvez-vous parler plus _____ ?", q_zh: "可以請你說更_____嗎？", options: ["lentement", "souvent", "jamais", "beaucoup"], options_zh: ["慢", "常", "從不", "很多"], a: 0, tag: "adverb", why: "請對方說慢一點用 lentement。" },
      { q: "Je _____ étudiant.", q_zh: "我_____學生。", options: ["suis", "es", "est", "sommes"], options_zh: ["是（我）", "是（你）", "是（他）", "是（我們）"], a: 0, tag: "etre-suis", level: "Bridge", why: "je 配 suis。DELF A1 / Bridge。" },
      { q: "Il faut que vous _____ prêts.", q_zh: "你們必須準備好。", options: ["soyez", "êtes", "être", "étiez"], options_zh: ["虛擬式", "直陳現在", "原形", "未完成過去"], a: 0, tag: "subjunctive-falloir", level: "C1", why: "il faut que 後面用虛擬式 soyez。DALF C1。" },
    ],
  },
  ko: {
    board: "TOPIK 風格",
    items: [
      { q: "보고서를 금요일까지 ( ).", q_zh: "報告請在週五前（ ）。", options: ["제출하세요", "제출입니다", "제출하고", "제출의"], options_zh: ["請提交", "是提交", "提交然後", "提交的"], a: 0, tag: "request-form", why: "請對方提交用 -세요。" },
      { q: "조금만 더 ( ) 말해 주세요.", q_zh: "請再說（ ）一點。", options: ["천천히", "갑자기", "이미", "전혀"], options_zh: ["慢慢地", "突然", "已經", "完全不"], a: 0, tag: "adverb", why: "請對方說慢一點用 천천히。" },
      { q: "약속이 있어서 먼저 ( ).", q_zh: "我有約，先（ ）。", options: ["가 볼게요", "가는 중입니다", "가십시오", "갔습니다"], options_zh: ["我先走", "正在走", "請走", "已經走了"], a: 0, tag: "polite-leave", why: "自己先離開用 가 볼게요。" },
      { q: "저는 학생( ).", q_zh: "我（ ）學生。", options: ["입니다", "해요", "있어요", "하세요"], options_zh: ["是", "做", "有", "請做"], a: 0, tag: "imnida", level: "Bridge", why: "身分判斷用 입니다。TOPIK 1 / Bridge。" },
      { q: "시간이 없는 만큼 더 ( ) 해야 한다.", q_zh: "正因為沒時間，才更要徹底做。", options: ["철저히", "철저한", "철저하다", "철저를"], options_zh: ["徹底地", "徹底的", "徹底（動詞）", "徹底（賓語）"], a: 0, tag: "adverb-cheoljeo", level: "C1", why: "修飾動詞用副詞 철저히。TOPIK 5-6。" },
    ],
  },
  es: {
    board: "DELE 風格",
    items: [
      { q: "El informe debe estar listo _____ el viernes.", q_zh: "報告必須在週五_____準備好。", options: ["para", "desde", "sin", "entre"], options_zh: ["在…之前", "自從", "沒有", "在…之間"], a: 0, tag: "preposition-deadline", why: "截止期限用 para。" },
      { q: "¿Puedes hablar más _____?", q_zh: "可以說更_____嗎？", options: ["despacio", "nunca", "ayer", "mucho"], options_zh: ["慢", "從不", "昨天", "很多"], a: 0, tag: "adverb", why: "請對方說慢一點用 despacio。" },
      { q: "Llevo dos años _____ aquí.", q_zh: "我在這裡已經兩年_____。", options: ["viviendo", "vivo", "viví", "vivir"], options_zh: ["住著", "我住", "住了", "住（原形）"], a: 0, tag: "llevar-gerund", why: "llevar + 時間 + gerundio 表示持續，所以用 viviendo。" },
      { q: "Yo _____ estudiante.", q_zh: "我_____學生。", options: ["soy", "eres", "es", "somos"], options_zh: ["是（我）", "是（你）", "是（他）", "是（我們）"], a: 0, tag: "ser-soy", level: "Bridge", why: "yo 配 soy。DELE A1 / Bridge。" },
      { q: "Es necesario que _____ inmediatamente.", q_zh: "必須立刻_____。", options: ["actúen", "actúan", "actuar", "actuaban"], options_zh: ["虛擬式", "直陳現在", "原形", "過去進行"], a: 0, tag: "subjunctive-necesario", level: "C1", why: "es necesario que 後面用虛擬式。DELE C1。" },
    ],
  },
};

export const PASSAGES = {
  en: [
    { title: "Night Drive", title_zh: "夜車", scene: "rain", hook_zh: "雨夜裡的陌生人", sentences: [
      { text: "The wipers dragged rain across the glass.", zh: "雨刷把雨水從玻璃上拉開。" },
      { focus: "a", text: "She accepted a ride from a quiet stranger.", zh: "她上了一個寡言陌生人的車。" },
      { focus: "b", text: "He smiled and talked about his ordinary life.", zh: "他微笑著，談起自己平凡的生活。" },
      { focus: "a", text: "Then she reached for the door and froze.", zh: "接著她去拉車門，整個人愣住了。" },
    ]},
    { title: "Saturday Market", title_zh: "週六市集", scene: "market", hook_zh: "雨前的芒果", sentences: [
      { text: "The fruit stall opened before the rain.", zh: "水果攤在下雨前就開了。" },
      { text: "I asked for two mangoes that were not too soft.", zh: "我要了兩顆不要太軟的芒果。" },
      { text: "She weighed them and rounded the price down.", zh: "她秤完，把價錢往下取整。" },
      { text: "I paid by card and put the bag on my shoulder.", zh: "我用卡付帳，把袋子掛上肩。" },
    ]},
    { title: "After Lunch", title_zh: "午餐之後", scene: "office", hook_zh: "會議拖太久了", sentences: [
      { text: "The meeting ran long, so we skipped dessert.", zh: "會議拖太久，我們沒吃甜點。" },
      { text: "I walked around the block to clear my head.", zh: "我繞了街區一圈，讓腦袋清醒。" },
      { text: "When I got back, the slides were already open.", zh: "我回來時，投影片已經打開了。" },
    ]},
    { title: "Rainy Commute", title_zh: "下雨通勤", scene: "commute", hook_zh: "差半分鐘的公車", sentences: [
      { text: "I missed the first bus by half a minute.", zh: "我差半分鐘沒搭上第一班公車。" },
      { text: "The next one was packed, but a seat opened at the third stop.", zh: "下一班很擠，但第三站空出一個位子。" },
      { text: "I messaged the team that I would be ten minutes late.", zh: "我傳訊跟小組說我會晚十分鐘。" },
    ]},
    { title: "Corner Cafe", title_zh: "轉角咖啡", scene: "cafe", hook_zh: "窗邊那杯美式", sentences: [
      { text: "The cafe was quiet except for the espresso machine.", zh: "咖啡廳很安靜，只剩義式咖啡機的聲音。" },
      { text: "I asked for an Americano and a seat by the window.", zh: "我點了美式，還要靠窗的位子。" },
      { text: "Rain started, and the street lights came on early.", zh: "開始下雨，路燈提早亮了。" },
      { text: "I opened my notes and tried the first sentence aloud.", zh: "我打開筆記，把第一句大聲唸出來。" },
    ]},
  ],
  zh: [
    { title: "夜車", title_zh: "Night Drive", scene: "rain", hook_zh: "雨夜裡的陌生人", sentences: [
      { text: "雨刷把雨水從玻璃上拉開。", zh: "The wipers dragged rain across the glass." },
      { focus: "a", text: "她上了一個寡言陌生人的車。", zh: "She accepted a ride from a quiet stranger." },
    ]},
    { title: "週六市場", title_zh: "Saturday Market", scene: "market", hook_zh: "雨前的芒果", sentences: [
      { text: "水果攤在下雨前就開了。", zh: "The fruit stall opened before the rain." },
      { text: "我要了兩顆不要太軟的芒果。", zh: "I asked for two mangoes that were not too soft." },
    ]},
  ],
  ja: [
    { title: "夜の車", title_zh: "夜車", scene: "rain", hook_zh: "雨夜的車窗", sentences: [
      { text: "ワイパーがガラスの雨を払った。", zh: "雨刷把玻璃上的雨拉開。" },
      { focus: "a", text: "彼女は寡黙な見知らぬ人の車に乗った。", zh: "她上了一個寡言陌生人的車。" },
    ]},
    { title: "土曜の市場", title_zh: "週六市集", scene: "market", hook_zh: "雨前的水果攤", sentences: [
      { text: "雨の前に果物屋が開いた。", zh: "下雨前水果攤就開了。" },
      { focus: "a", text: "柔らかすぎないマンゴーを二つ頼んだ。", zh: "我要了兩顆不要太軟的芒果。" },
    ]},
  ],
  fr: [
    { title: "Nuit sous la pluie", title_zh: "雨夜", scene: "rain", hook_zh: "雨夜的車程", sentences: [
      { text: "Les essuie-glaces tiraient la pluie sur la vitre.", zh: "雨刷把雨水從玻璃上拉開。" },
    ]},
    { title: "Marche du samedi", title_zh: "週六市集", scene: "market", hook_zh: "雨前的攤位", sentences: [
      { text: "Le stand de fruits a ouvert avant la pluie.", zh: "水果攤在下雨前就開了。" },
    ]},
  ],
  ko: [
    { title: "밤 운전", title_zh: "夜車", scene: "rain", hook_zh: "雨夜的車窗", sentences: [
      { text: "와이퍼가 유리의 비를 밀어냈다.", zh: "雨刷把玻璃上的雨拉開。" },
    ]},
    { title: "토요일 시장", title_zh: "週六市集", scene: "market", hook_zh: "雨前的水果攤", sentences: [
      { text: "비가 오기 전에 과일 가게가 열렸다.", zh: "下雨前水果攤就開了。" },
    ]},
  ],
  es: [
    { title: "Noche de lluvia", title_zh: "雨夜", scene: "rain", hook_zh: "雨夜的車程", sentences: [
      { text: "Los limpiaparabrisas arrastraban la lluvia en el cristal.", zh: "雨刷把雨水從玻璃上拉開。" },
    ]},
    { title: "Mercado del sabado", title_zh: "週六市集", scene: "market", hook_zh: "雨前的攤位", sentences: [
      { text: "El puesto de fruta abrio antes de la lluvia.", zh: "水果攤在下雨前就開了。" },
    ]},
  ],
};

export function examBoard(code) {
  return (EXAMS[code] || EXAMS.en).board;
}

export function fallbackPassage(code) {
  const pool = PASSAGES[code] || PASSAGES.en;
  const list = Array.isArray(pool) ? pool : [pool];
  return list[Math.floor(Math.random() * list.length)];
}

export function previewPassage(code) {
  const pool = PASSAGES[code] || PASSAGES.en;
  const list = Array.isArray(pool) ? pool : [pool];
  return list[0];
}

