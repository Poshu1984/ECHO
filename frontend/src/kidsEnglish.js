// Kids mode · English letters unit 1 (the 26 letters, A–Z).
//
// Curriculum design (how Taiwanese kindergartens / primary schools and
// EFL alphabet books teach it):
//   1. Alphabet order, five letters per lesson (the last lesson has six:
//      U–Z), so children can sing the ABC song along the map.
//   2. Each letter is met by its NAME (what the device / recording says when
//      the letter is tapped) and by its first SOUND, through a picture word
//      that starts with that sound (phonics: a is for apple).
//   3. Age split: 3–6 year olds see and pick capital letters (easier shapes,
//      no b/d mirror traps); 7–12 year olds pick the lowercase letter they
//      hear, which is what they need for reading, and see "A = a" after
//      answering.
// `k` is the capital letter (the quiz key), `r` the lowercase letter,
// `word` is written in lowercase (as in reading books) and `at` is the index
// of the taught letter inside it. X is taught at the end of a word (fox),
// because almost no child's word starts with the /ks/ sound.
// Letter names follow American English (Z = "zee"); the tip mentions the
// British "zed".

export const ABC_ROWS = [
  {
    id: "a", label: "ABCDE", kana: [
      { k: "A", r: "a", word: "apple", at: 0, pic: "🍎", zh: "蘋果", en: "apple" },
      { k: "B", r: "b", word: "bear", at: 0, pic: "🐻", zh: "熊", en: "bear" },
      { k: "C", r: "c", word: "cat", at: 0, pic: "🐱", zh: "貓", en: "cat" },
      { k: "D", r: "d", word: "dog", at: 0, pic: "🐕", zh: "狗", en: "dog" },
      { k: "E", r: "e", word: "elephant", at: 0, pic: "🐘", zh: "大象", en: "elephant" },
    ],
  },
  {
    id: "f", label: "FGHIJ", kana: [
      { k: "F", r: "f", word: "fish", at: 0, pic: "🐟", zh: "魚", en: "fish" },
      { k: "G", r: "g", word: "goat", at: 0, pic: "🐐", zh: "山羊", en: "goat" },
      { k: "H", r: "h", word: "horse", at: 0, pic: "🐴", zh: "馬", en: "horse" },
      { k: "I", r: "i", word: "insect", at: 0, pic: "🐞", zh: "昆蟲（小瓢蟲）", en: "insect (a ladybug)" },
      { k: "J", r: "j", word: "juice", at: 0, pic: "🧃", zh: "果汁", en: "juice" },
    ],
  },
  {
    id: "k", label: "KLMNO", kana: [
      { k: "K", r: "k", word: "kite", at: 0, pic: "🪁", zh: "風箏", en: "kite" },
      { k: "L", r: "l", word: "lion", at: 0, pic: "🦁", zh: "獅子", en: "lion" },
      { k: "M", r: "m", word: "moon", at: 0, pic: "🌙", zh: "月亮", en: "moon" },
      { k: "N", r: "n", word: "nose", at: 0, pic: "👃", zh: "鼻子", en: "nose" },
      { k: "O", r: "o", word: "octopus", at: 0, pic: "🐙", zh: "章魚", en: "octopus" },
    ],
  },
  {
    id: "p", label: "PQRST", kana: [
      { k: "P", r: "p", word: "pig", at: 0, pic: "🐷", zh: "豬", en: "pig" },
      { k: "Q", r: "q", word: "queen", at: 0, pic: "👸", zh: "女王（戴皇冠）", en: "queen" },
      { k: "R", r: "r", word: "rabbit", at: 0, pic: "🐇", zh: "兔子", en: "rabbit" },
      { k: "S", r: "s", word: "sun", at: 0, pic: "☀️", zh: "太陽", en: "sun" },
      { k: "T", r: "t", word: "tiger", at: 0, pic: "🐯", zh: "老虎", en: "tiger" },
    ],
  },
  {
    id: "u", label: "UVWXYZ", kana: [
      { k: "U", r: "u", word: "umbrella", at: 0, pic: "☂️", zh: "雨傘", en: "umbrella" },
      { k: "V", r: "v", word: "volcano", at: 0, pic: "🌋", zh: "火山", en: "volcano" },
      { k: "W", r: "w", word: "watermelon", at: 0, pic: "🍉", zh: "西瓜", en: "watermelon" },
      { k: "X", r: "x", word: "fox", at: 2, pic: "🦊", zh: "狐狸", en: "fox" },
      { k: "Y", r: "y", word: "yo-yo", at: 0, pic: "🪀", zh: "溜溜球", en: "yo-yo" },
      { k: "Z", r: "z", word: "zebra", at: 0, pic: "🦓", zh: "斑馬", en: "zebra" },
    ],
  },
];

// Notes for parents / older kids: the letter's NAME, then the SOUND it makes
// in the picture word, aimed at what Mandarin speakers commonly get wrong.
// Every vowel is shown with its short sound (apple, elephant, insect,
// octopus, umbrella), the sound children need first when reading.
// Phonetic symbols are IPA (American English), the system used by most
// current dictionaries; 注音 is only a rough guide.
export const ABC_TIPS = {
  A: { zh: "字母名念 /eɪ/，像「ㄟ」。在 apple 裡念短音 /æ/：嘴巴張大、嘴角往兩邊拉，介於「ㄝ」和「ㄚ」之間。", en: "Name: /eɪ/ (\"ay\"). In apple it is the short /æ/: open wide, lips spread." },
  B: { zh: "字母名 /biː/。字首的 b 很接近「ㄅ」（不送氣），重點是和 p（送氣，像「ㄆ」）分清楚；後面不要多加「ㄜ」。和 V 不同：V 是上排牙齒碰下唇。", en: "Name: /biː/. At the start of a word b has no puff of air (p has one). V uses the top teeth on the lower lip." },
  C: { zh: "字母名 /siː/：舌尖在下排牙齒後面發「ㄙ」再接「ㄧ」，不要念成「ㄒㄧ」。在 cat 裡 c 念 /k/，像「ㄎ」。", en: "Name: /siː/ (an s sound, not \"shee\"). In cat, c says /k/." },
  D: { zh: "字母名 /diː/。字首的 d 很接近「ㄉ」（不送氣），和 t（送氣，像「ㄊ」）分清楚；在字尾（如 bed）也要輕輕念出來。", en: "Name: /diː/. At the start of a word d has no puff of air (t has one); say it at the end of words too." },
  E: { zh: "字母名 /iː/，像「ㄧ」（不要和 I /aɪ/ 搞混）。在 elephant 裡念短音 /ɛ/，像「ㄝ」。", en: "Name: /iː/ (\"ee\"), not I. In elephant it is the short /ɛ/." },
  F: { zh: "字母名 /ɛf/，最後不要加「ㄨ」。f 的音：上排牙齒輕碰下唇、往外吹氣，不出聲。", en: "Name: /ɛf/. The f sound: top teeth on the lower lip, blow air out, no voice." },
  G: { zh: "字母名 /dʒiː/，尾巴是「ㄧ」，不要念成「ㄐㄧ」（舌尖抬起、嘴唇嘟起）；J 是 /dʒeɪ/，尾巴是「ㄟ」——這兩個最容易搞混。在 goat 裡 g 念 /g/，很接近「ㄍ」（不送氣）。", en: "Name: /dʒiː/ (ends in \"ee\"); J is /dʒeɪ/ (ends in \"ay\"). In goat, g is the hard /g/." },
  H: { zh: "字母名 /eɪtʃ/。h 的音：從喉嚨輕輕哈一口氣，比「ㄏ」輕很多，舌頭不要摩擦。", en: "Name: /eɪtʃ/. The h sound is just a soft breath from the throat." },
  I: { zh: "字母名 /aɪ/，像「ㄞ」。在 insect 裡念短音 /ɪ/：比「ㄧ」短、嘴巴放鬆，介於「ㄧ」和「ㄝ」之間。", en: "Name: /aɪ/ (\"eye\"). In insect it is the short /ɪ/, shorter and looser than \"ee\"." },
  J: { zh: "字母名 /dʒeɪ/，尾巴是「ㄟ」（和 G 對比）。j 的音介於「ㄐ」和「ㄓ」之間：舌尖抬起、嘴唇嘟起，不要念成「ㄐㄟ」。", en: "Name: /dʒeɪ/ (ends in \"ay\", unlike G). The j sound: tongue tip up, lips pushed forward." },
  K: { zh: "字母名 /keɪ/。k 的音像「ㄎ」，送一口氣。", en: "Name: /keɪ/. The k sound has a puff of air." },
  L: { zh: "字母名 /ɛl/：最後舌尖頂住上排牙齦停住，氣從舌頭兩側出，不要念成「ㄝ ㄌㄡ」。台灣常見「ㄋ／ㄌ」不分：N 的氣從鼻子出，L 不是。在 lion 字首像「ㄌ」。", en: "Name: /ɛl/: finish with the tongue tip up behind the top teeth, air over the sides of the tongue. N lets the air out through the nose. In lion it is a clear l." },
  M: { zh: "字母名 /ɛm/：最後雙唇閉起來哼一聲，不要加「ㄨ」。和 N 對比：M 嘴巴閉著、N 嘴巴微開舌尖頂上。", en: "Name: /ɛm/: end with closed lips humming. N ends with the tongue up and lips open." },
  N: { zh: "字母名 /ɛn/：最後舌尖頂住上排牙齦、氣從鼻子出，像「ㄣ」（和 L 對比：捏住鼻子念 N 會念不出來）。在 nose 字首像「ㄋ」。", en: "Name: /ɛn/: end with the tongue tip on the gum ridge, air through the nose (unlike L). In nose it is an n sound." },
  O: { zh: "字母名 /oʊ/，像「ㄡ」。在 octopus 裡念短音（美式 /ɑ/）：嘴巴張大，像「ㄚ」。", en: "Name: /oʊ/ (\"oh\"). In octopus it is the short o, /ɑ/ in American English: open wide." },
  P: { zh: "字母名 /piː/。p 的音像「ㄆ」，雙唇放開時送一口氣（手放嘴前感覺得到）。", en: "Name: /piː/. The p sound has a strong puff of air." },
  Q: { zh: "字母名 /kjuː/，像「ㄎ」接英文 you。q 幾乎都和 u 一起出現，qu 念 /kw/，如 queen。", en: "Name: /kjuː/. Q almost always comes with u: qu says /kw/, as in queen." },
  R: { zh: "字母名（美式）/ɑr/，像「ㄚ」接「ㄦ」。在 rabbit 字首：嘴唇微嘟、舌頭往後縮不碰任何地方，不是「ㄌ」也不是「ㄖ」。", en: "Name: /ɑr/ (American). At the start of rabbit: lips slightly round, tongue pulled back, touching nothing." },
  S: { zh: "字母名 /ɛs/。s 的音像「ㄙ」，只有氣聲、不要加「ㄜ」。", en: "Name: /ɛs/. The s sound is a hiss with no vowel after it." },
  T: { zh: "字母名 /tiː/。t 的音像「ㄊ」，送一口氣。", en: "Name: /tiː/. The t sound has a puff of air." },
  U: { zh: "字母名 /juː/，就像英文 you。在 umbrella 裡念短音 /ʌ/：嘴巴半開放鬆，短短的，介於「ㄚ」和「ㄜ」之間。", en: "Name: /juː/ (\"you\"). In umbrella it is the short /ʌ/, a relaxed \"uh\"." },
  V: { zh: "字母名 /viː/。v 的音：上排牙齒輕碰下唇、喉嚨振動（像有聲的「ㄈ」），不是「ㄅ」也不是「ㄨ」。", en: "Name: /viː/. The v sound: top teeth on the lower lip, with voice. Not b, not w." },
  W: { zh: "字母名 /ˈdʌbəl juː/（double-u，兩個 u）。w 的音：嘴唇先嘟圓像「ㄨ」再張開，如 watermelon。", en: "Name: \"double-u\" /ˈdʌbəl juː/. The w sound: start with round lips, then open." },
  X: { zh: "字母名 /ɛks/。x 多半在字尾念 /ks/，如 fox、box；很少用在字首。", en: "Name: /ɛks/. X usually comes at the end of a word and says /ks/, as in fox." },
  Y: { zh: "字母名 /waɪ/，像「ㄨㄞ」。在字首念 /j/，像很快的「ㄧ」，如 yo-yo。", en: "Name: /waɪ/. At the start of a word it says /j/, as in yo-yo." },
  Z: { zh: "字母名美式念 /ziː/（zee）、英式念 /zɛd/（zed），本課用美式。z 的音像「ㄙ」但喉嚨振動，像蜜蜂嗡嗡聲。", en: "Name: /ziː/ \"zee\" (American; British English says \"zed\"). The z sound is a buzzing s." },
};

// Pairs young learners mix up, by key (capital letter). Two kinds:
//   sound: letter names that rhyme or that Mandarin speakers merge
//          (B/D/P/T/V, G/J, E/I, M/N, L/N, S/X, A/E, I/Y, Q/U …);
//   shape: capital look-alikes (M/W, E/F, O/Q) and the lowercase mirror and
//          look-alike letters that matter for the 7–12 band, which picks
//          lowercase (b/d, p/q, b/p, b/q, d/q, f/t, n/h, n/u, i/l, i/j).
export const ABC_LOOKALIKES = [
  ["B", "D"], ["B", "P"], ["B", "V"], ["D", "T"], ["P", "T"], ["V", "Z"], ["C", "Z"], ["C", "S"],
  ["G", "J"], ["E", "I"], ["A", "E"], ["A", "H"], ["J", "K"], ["M", "N"], ["F", "S"], ["I", "Y"],
  ["Q", "U"], ["U", "W"], ["O", "Q"],
  ["L", "N"], ["S", "X"], ["M", "W"], ["E", "F"],
  ["P", "Q"], ["D", "Q"], ["B", "Q"], ["F", "T"], ["N", "H"], ["N", "U"], ["I", "L"], ["I", "J"],
];

// File ids for recordings: the lowercase letter (a.mp3, w-a.mp3 …).
export function abcFileId(item) {
  return item.r;
}
