// Kids mode · Korean hangul unit 1 (basic vowels and consonants).
//
// Curriculum design follows how Korean children and KSL beginners are taught
// to read (the 가나다 / 아야어여 charts):
//   1. The ten basic vowels first, written as real syllables with the silent
//      ㅇ in front (아 야 어 여 …), because a vowel is never written alone and
//      every later syllable reuses them.
//   2. The plain consonants, each joined to ㅏ in 가나다 order
//      (ㅇ already appeared as the silent letter in the vowel rows).
//   3. The aspirated consonants (차 카 타 파: a puff of air).
//   4. The tense consonants (까 따 빠 싸 짜: short, tight, no puff).
// Plain / aspirated / tense is the contrast Mandarin speakers find hardest,
// so the last two rows also quiz against their plain partners.
// Final consonants (받침) and compound vowels (애 에 와 …) are unit 2.
//
// `jamo` is the letters inside the block (shown to 7–12 year olds), `r` is
// the Revised Romanization of Korean (the official system), `at` is the
// index of the syllable inside `word`.

export const HANGUL_ROWS = [
  {
    id: "v1", label: "아야어여오", kana: [
      { k: "아", jamo: ["ㅇ", "ㅏ"], r: "a", word: "아기", at: 0, pic: "👶", zh: "小寶寶", en: "baby" },
      { k: "야", jamo: ["ㅇ", "ㅑ"], r: "ya", word: "야구", at: 0, pic: "⚾", zh: "棒球", en: "baseball" },
      { k: "어", jamo: ["ㅇ", "ㅓ"], r: "eo", word: "어묵", at: 0, pic: "🍢", zh: "魚板", en: "fish cake" },
      { k: "여", jamo: ["ㅇ", "ㅕ"], r: "yeo", word: "여우", at: 0, pic: "🦊", zh: "狐狸", en: "fox" },
      { k: "오", jamo: ["ㅇ", "ㅗ"], r: "o", word: "오이", at: 0, pic: "🥒", zh: "小黃瓜", en: "cucumber" },
    ],
  },
  {
    id: "v2", label: "요우유으이", kana: [
      { k: "요", jamo: ["ㅇ", "ㅛ"], r: "yo", word: "요요", at: 0, pic: "🪀", zh: "溜溜球", en: "yo-yo" },
      { k: "우", jamo: ["ㅇ", "ㅜ"], r: "u", word: "우유", at: 0, pic: "🥛", zh: "牛奶", en: "milk" },
      { k: "유", jamo: ["ㅇ", "ㅠ"], r: "yu", word: "유령", at: 0, pic: "👻", zh: "小幽靈", en: "ghost" },
      { k: "으", jamo: ["ㅇ", "ㅡ"], r: "eu", word: "으르렁", at: 0, pic: "🦁", zh: "吼～（獅子叫）", en: "grr (a lion's roar)" },
      { k: "이", jamo: ["ㅇ", "ㅣ"], r: "i", word: "이", at: 0, pic: "🦷", zh: "牙齒", en: "tooth" },
    ],
  },
  {
    id: "c1", label: "가나다라마", kana: [
      { k: "가", jamo: ["ㄱ", "ㅏ"], r: "ga", word: "가방", at: 0, pic: "🎒", zh: "書包", en: "bag" },
      { k: "나", jamo: ["ㄴ", "ㅏ"], r: "na", word: "나비", at: 0, pic: "🦋", zh: "蝴蝶", en: "butterfly" },
      { k: "다", jamo: ["ㄷ", "ㅏ"], r: "da", word: "다람쥐", at: 0, pic: "🐿️", zh: "松鼠", en: "squirrel" },
      { k: "라", jamo: ["ㄹ", "ㅏ"], r: "ra", word: "라면", at: 0, pic: "🍜", zh: "泡麵", en: "ramen" },
      { k: "마", jamo: ["ㅁ", "ㅏ"], r: "ma", word: "마늘", at: 0, pic: "🧄", zh: "大蒜", en: "garlic" },
    ],
  },
  {
    id: "c2", label: "바사자하", kana: [
      { k: "바", jamo: ["ㅂ", "ㅏ"], r: "ba", word: "바나나", at: 0, pic: "🍌", zh: "香蕉", en: "banana" },
      { k: "사", jamo: ["ㅅ", "ㅏ"], r: "sa", word: "사과", at: 0, pic: "🍎", zh: "蘋果", en: "apple" },
      { k: "자", jamo: ["ㅈ", "ㅏ"], r: "ja", word: "자동차", at: 0, pic: "🚗", zh: "汽車", en: "car" },
      { k: "하", jamo: ["ㅎ", "ㅏ"], r: "ha", word: "하마", at: 0, pic: "🦛", zh: "河馬", en: "hippo" },
    ],
  },
  {
    id: "c3", label: "차카타파", kana: [
      { k: "차", jamo: ["ㅊ", "ㅏ"], r: "cha", word: "차", at: 0, pic: "🍵", zh: "茶", en: "tea" },
      { k: "카", jamo: ["ㅋ", "ㅏ"], r: "ka", word: "카메라", at: 0, pic: "📷", zh: "相機", en: "camera" },
      { k: "타", jamo: ["ㅌ", "ㅏ"], r: "ta", word: "타코", at: 0, pic: "🌮", zh: "塔可餅", en: "taco" },
      { k: "파", jamo: ["ㅍ", "ㅏ"], r: "pa", word: "파인애플", at: 0, pic: "🍍", zh: "鳳梨", en: "pineapple" },
    ],
  },
  {
    id: "c4", label: "까따빠싸짜", kana: [
      { k: "까", jamo: ["ㄲ", "ㅏ"], r: "kka", word: "까치", at: 0, pic: "🐦", zh: "喜鵲", en: "magpie" },
      { k: "따", jamo: ["ㄸ", "ㅏ"], r: "tta", word: "따르릉", at: 0, pic: "🔔", zh: "鈴鈴（鈴聲）", en: "ring-ring (a bell)" },
      { k: "빠", jamo: ["ㅃ", "ㅏ"], r: "ppa", word: "아빠", at: 1, pic: "👨", zh: "爸爸", en: "dad" },
      { k: "싸", jamo: ["ㅆ", "ㅏ"], r: "ssa", word: "비싸요", at: 1, pic: "💎", zh: "好貴", en: "expensive" },
      { k: "짜", jamo: ["ㅉ", "ㅏ"], r: "jja", word: "짜장면", at: 0, pic: "🍝", zh: "炸醬麵", en: "black-bean noodles" },
    ],
  },
];

// Pronunciation notes for parents / older kids (zh, en), aimed at the sounds
// Mandarin speakers commonly get wrong.
export const HANGUL_TIPS = {
  "어": { zh: "嘴巴張開、嘴唇不要圓，像「ㄛ」但嘴唇放鬆，聲音偏後。和「오」不同：오 嘴唇要嘟圓。", en: "Open mouth, lips NOT rounded (like the o in \"song\" in British English). 오 has rounded lips." },
  "여": { zh: "先輕輕發「ㄧ」再接「어」（嘴唇不圓）。", en: "A quick y, then 어 (lips not rounded)." },
  "오": { zh: "嘴唇嘟圓往前，像「ㄛ」但更圓、更緊。", en: "Round, pushed-out lips; tighter than English \"oh\"." },
  "우": { zh: "嘴唇嘟圓，像「ㄨ」。", en: "Rounded lips, like \"oo\"." },
  "으": { zh: "嘴角往兩邊拉平、嘴唇不圓，像「ㄜ」但更扁。注音沒有完全一樣的音。", en: "Lips spread flat, not rounded; there is no exact English sound." },
  "이": { zh: "像「ㄧ」。單獨一個「이」就是「牙齒」。", en: "Like \"ee\". On its own, 이 means \"tooth\"." },
  "가": { zh: "放在字首時不送氣、輕輕的，介於 g 和 k 之間，接近「ㄍ」。", en: "At the start of a word it is soft and unaspirated, between g and k." },
  "다": { zh: "字首時不送氣，接近「ㄉ」。", en: "Soft, no puff of air; between d and t." },
  "라": { zh: "舌尖輕彈一下，介於 l 和 r 之間，不捲舌。", en: "A light tap of the tongue, between l and r. No rolling." },
  "바": { zh: "字首時不送氣，接近「ㄅ」。", en: "Soft, no puff of air; between b and p." },
  "사": { zh: "念 sa，接近「ㄙ」加「ㄚ」；遇到「이」時會變成「시」（shi）。", en: "Say \"sa\"; before 이 it becomes \"shi\"." },
  "자": { zh: "不送氣，介於「ㄗ」和「ㄐ」之間。", en: "Soft, no puff of air; between j and ch." },
  "하": { zh: "像「ㄏ」但更輕，氣從喉嚨輕輕送出。", en: "A light h from the throat." },
  "차": { zh: "送氣音：有明顯的一口氣，介於「ㄘ」和「ㄑ」之間。和「자」比：차 有氣、자 沒有。", en: "Aspirated: a clear puff of air. 자 has none." },
  "카": { zh: "送氣音，像「ㄎ」。和「가」比：카 有一口氣。", en: "Aspirated k with a puff of air; 가 has none." },
  "타": { zh: "送氣音，像「ㄊ」。和「다」比：타 有一口氣。", en: "Aspirated t with a puff of air; 다 has none." },
  "파": { zh: "送氣音，像「ㄆ」。和「바」比：파 有一口氣。", en: "Aspirated p with a puff of air; 바 has none." },
  "까": { zh: "緊音：喉嚨收緊、不送氣，聲音短而硬，像用力說「ㄍㄚ」。手放嘴前感覺不到氣。", en: "Tense: tighten the throat, no puff of air, short and hard (like the k in \"skin\")." },
  "따": { zh: "緊音：像用力說「ㄉㄚ」，不送氣。", en: "Tense t, no puff (like the t in \"stop\")." },
  "빠": { zh: "緊音：像用力說「ㄅㄚ」，不送氣。", en: "Tense p, no puff (like the p in \"spin\")." },
  "싸": { zh: "緊音：「ㄙ」發得更用力、更尖。", en: "A stronger, sharper s." },
  "짜": { zh: "緊音：像用力說「ㄗㄚ」，不送氣。", en: "Tense j, no puff." },
};

// Pairs young learners mix up. For hangul the real trouble is sound (plain /
// aspirated / tense, 어/오, 으/우) as much as shape (ㄱ/ㄴ mirror, ㅁ/ㅂ …).
export const HANGUL_LOOKALIKES = [
  ["아", "어"], ["야", "여"], ["오", "우"], ["요", "유"], ["어", "오"], ["으", "우"], ["으", "이"], ["아", "야"],
  ["가", "나"], ["다", "라"], ["마", "바"], ["사", "자"], ["자", "차"], ["아", "하"],
  ["가", "카"], ["다", "타"], ["바", "파"],
  ["가", "까"], ["카", "까"], ["다", "따"], ["타", "따"], ["바", "빠"], ["파", "빠"], ["사", "싸"], ["자", "짜"], ["차", "짜"],
];

// File ids for recordings (plain ascii, unique): the romanization.
export function hangulFileId(item) {
  return item.r;
}
