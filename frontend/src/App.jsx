import { useEffect, useRef, useState } from "react";
import { isKidsPath, leaveKidsPath } from "./kidsEntry.js";
import { HotkeyHelp } from "./Hotkeys.jsx";
import { playSfx, sfx } from "./sfx.js";
import { TOUCH_QUERY, ariaKeys, isMacPlatform, isTouchDevice, matchHotkey } from "./hotkeys.js";
import { api, clearSession, loadUser, setSession } from "./api.js";
import { shouldDropSession } from "./pwa/net.js";
import { useOnline } from "./pwa/useOnline.js";
import { t } from "./i18n.js";
import { armAudio, cachedVoices, createCloudAudio, joinCloudParts, listDeviceVoices, pickGoogleVoice, settleAudioRoute, speakOnDevice, stopDeviceSpeech } from "./tts.js";
import {
  LEARN_LANGS, LEVELS, LEVEL_DISCLAIMER, TUTORS, UNLOCKS, canAccess,
  GREET, VOCAB, EXAMPLES, SCENES,
  greetOf, examBoard, examItemsFor, fallbackPassage, previewPassage,
  levelById, levelEquivLine, levelName, levelOptionLabel,
} from "./content.js";
import {
  beatsOf, isCjk, joinBeats, sentenceRange, ssmlFromBeats,
  timesEstimated, timesFromPoints,
} from "./beats.js";
import { BeatLine, LearnLangContext, useBeatAudio } from "./karaoke.jsx";
import { StoryStage } from "./storyStage.jsx";
import { VoiceLab } from "./VoiceLab.jsx";
import KidsMode from "./KidsMode.jsx";
import { lineupImg, mascotImg } from "./brandImages.js";
import { chirpVoiceFor, sampleRequest } from "./voiceLab.js";
import { segmentsFor, timesFromParts } from "./audioParts.js";
import { partnerFor } from "./storyDirector.js";
import { inferScene } from "./story.js";
import {
  articlePrompt, chatPrompt, chatStartPrompt, parseChatPayload, parseModelJson, readingPrompt, SPEAK_RATES,
  toLlmMessages, vocabPrompt, examplePrompt, scenePrompt, examPrompt, translatePrompt,
} from "./prompts.js";
import {
  articleBand, articleItemsFor, currentQuestion, parseArticlePayload, pickArticle,
} from "./article.js";
import { codeOfSpeech, lookupBeats, lookupLocal, parseTranslatePayload, pairLang, speechOf, spokenSide } from "./translate.js";
import { computeScore, fakeFriends, loadWeek, recordPractice } from "./score.js";
import { isSaved, loadSaves, removeSave, savePassage } from "./bookmarks.js";
import { createRecognizer, ensureMicPermission, isTalkKey, micErrorKey, speechSupported } from "./speech.js";
import { rememberKey } from "./vary.js";
import { loadMastery, recordAttempt, statsFor } from "./mastery.js";
import {
  attachExamMeta, attachExampleQuiz, attachSceneQuiz, attachVocabQuiz,
  answerSentence, examAnswerIndex, itemTag, itemWhy, pickSimilar, quizAnswer, quizGlosses, quizOptions,
} from "./quiz.js";

function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 11a4 4 0 0 0 8 0M12 15v3M9 19h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState(loadUser);
  const [authMode, setAuthMode] = useState("login");
  const [handle, setHandle] = useState("");
  const [pass, setPass] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [ui, setUi] = useState(localStorage.getItem("echoo-ui") || "zh");
  const [kidsOpen, setKidsOpen] = useState(() => {
    try { return isKidsPath(window.location.pathname) || localStorage.getItem("echo-kids-open") === "1"; } catch { return false; }
  });
  const [tab, setTab] = useState("chat");
  const [lang, setLang] = useState(LEARN_LANGS[0]);
  const [level, setLevel] = useState("B1");
  const [tutorId, setTutorId] = useState(() => {
    const saved = localStorage.getItem("echoo-tutor") || "audrey";
    return TUTORS.some((x) => x.id === saved) ? saved : "audrey";
  });
  const [ttsLive, setTtsLive] = useState(null);
  const [engine, setEngine] = useState("cloud");
  const [rate, setRate] = useState("normal");
  const [pitchTrim, setPitchTrim] = useState(0);
  const [deviceVoice, setDeviceVoice] = useState("");
  const [deviceVoices, setDeviceVoices] = useState([]);
  const [voiceNote, setVoiceNote] = useState("");
  const [showZh, setShowZh] = useState(true);
  const [saves, setSaves] = useState(loadSaves);
  const [week, setWeek] = useState(loadWeek);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [passage, setPassage] = useState(null);
  const [vocabItem, setVocabItem] = useState(null);
  const [exampleItem, setExampleItem] = useState(null);
  const [sceneItem, setSceneItem] = useState(null);
  const [examItem, setExamItem] = useState(null);
  const [articleItem, setArticleItem] = useState(null);
  const [articleQIndex, setArticleQIndex] = useState(0);
  const [translateQuery, setTranslateQuery] = useState("");
  const [translateItem, setTranslateItem] = useState(null);
  const [showAns, setShowAns] = useState(false);
  const [drillPick, setDrillPick] = useState(-1);
  const [drillChecked, setDrillChecked] = useState(false);
  const [mastery, setMastery] = useState(loadMastery);
  const [nodes, setNodes] = useState([]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHint, setInstallHint] = useState(false);
  const online = useOnline();
  const [voiceWait, setVoiceWait] = useState(false);
  const [trackId, setTrackId] = useState("");
  const beat = useBeatAudio();
  const trackRef = useRef({ id: "", tokens: [], text: "", mode: "", key: "" });
  const recRef = useRef(null);
  const answerCardRef = useRef(null);
  const busyRef = useRef(false);
  const playSeq = useRef(0);
  const holdRef = useRef(false);
  const heldTextRef = useRef("");
  const inputRef = useRef(null);
  const keyHoldRef = useRef(false);
  const talkRef = useRef({});
  const hkRef = useRef({}); // shortcuts that work right now: id -> handler (rebuilt on every render)
  const helpRef = useRef(false);
  const authFormRef = useRef(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [touch, setTouch] = useState(isTouchDevice);
  useEffect(() => {
    const mq = window.matchMedia?.(TOUCH_QUERY);
    if (!mq) return undefined;
    const on = () => setTouch(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  const [sfxPrefs, setSfxPrefs] = useState(() => sfx.get());
  const [micReview, setMicReview] = useState(false);
  const listeningRef = useRef(false);
  const endingHoldRef = useRef(false);
  const seenRef = useRef({ vocab: [], examples: [], scenes: [], exams: [], articles: [], greet: [] });
  const tutor = TUTORS.find((x) => x.id === tutorId) || TUTORS[0];
  const tr = (k) => t(ui, k);
  const levelRow = levelById(level);
  const joiner = isCjk(lang.code) ? "" : " ";
  const highlight = beat.active;
  const speakPitch = (tutor.pitch || 1) + Number(pitchTrim || 0);
  const speakRate = SPEAK_RATES[rate] || SPEAK_RATES.normal;
  const trackKey = `${engine}:${rate}:${tutorId}:${pitchTrim}:${deviceVoice}`;

  useEffect(() => { localStorage.setItem("echoo-ui", ui); }, [ui]);
  useEffect(() => { localStorage.setItem("echoo-tutor", tutorId); }, [tutorId]);
  useEffect(() => {
    try {
      if (kidsOpen) localStorage.setItem("echo-kids-open", "1");
      else localStorage.removeItem("echo-kids-open");
    } catch { /* ignore */ }
  }, [kidsOpen]);
  useEffect(() => {
    if (!user) return undefined;
    let gone = false;
    setTtsLive(null);
    (async () => {
      try {
        const health = await api.health();
        if (!health.ttsConfigured) {
          if (!gone) setTtsLive(false);
          return;
        }
        const status = await api.ttsStatus();
        if (!gone) setTtsLive(Boolean(status.ok));
      } catch {
        if (!gone) setTtsLive(false);
      }
    })();
    return () => { gone = true; };
  }, [user]);
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  useEffect(() => {
    if (!user) return;
    api.me().then((d) => setUser(d.user)).catch((error) => {
      // Offline or a restarting backend must not sign the learner out.
      if (!shouldDropSession(error)) return;
      clearSession();
      setUser(null);
    });
  }, []);

  useEffect(() => {
    if (user?.role === "admin") api.users().then((d) => setNodes(d.users)).catch(() => {});
  }, [user]);

  useEffect(() => {
    function refresh() {
      setDeviceVoices(listDeviceVoices(lang.speech));
    }
    refresh();
    window.speechSynthesis?.addEventListener?.("voiceschanged", refresh);
    return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", refresh);
  }, [lang.speech]);

  useEffect(() => () => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    recRef.current = null;
  }, []);

  useEffect(() => {
    setVocabItem(null);
    setExampleItem(null);
    setSceneItem(null);
    setExamItem(null);
    setArticleItem(null);
    setArticleQIndex(0);
    setTranslateItem(null);
    setShowAns(false);
    setDrillPick(-1);
    setDrillChecked(false);
    seenRef.current = { vocab: [], examples: [], scenes: [], exams: [], articles: [], greet: seenRef.current.greet };
  }, [lang.code, level]);

  async function submitAuth(e) {
    e.preventDefault();
    setAuthErr("");
    try {
      const fn = authMode === "login" ? api.login : api.register;
      const d = await fn(handle.trim(), pass);
      setSession(d.token, d.user);
      setUser(d.user);
    } catch (error) {
      const down = !error.status || error.status >= 500;
      // The offline notice above the form already explains this case.
      if (down && !navigator.onLine) return;
      // 429 on sign-up: too many new accounts from this network today.
      setAuthErr(tr(error.status === 429 ? "authTooMany" : down ? "authOffline" : "authFail"));
    }
  }

  async function gain(xp, minutes = 1) {
    try {
      const d = await api.addXp(xp, minutes);
      setUser(d.user);
    } catch { /* ignore */ }
  }

  function notePractice(mode, minutes = 1) {
    setWeek(recordPractice({ lang: lang.code, mode, minutes }));
  }

  function playDevice(text, speechLang = lang.speech) {
    const result = speakOnDevice(text, {
      lang: speechLang,
      pitch: speakPitch,
      rate: speakRate,
      voiceName: speechLang === lang.speech ? deviceVoice : "",
      tutor,
    });
    if (result?.substituted) setVoiceNote(tr("voiceSub"));
    else setVoiceNote("");
    return result?.ok;
  }

  function waitMeta(audio) {
    return new Promise((resolve) => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        resolve(audio.duration);
        return;
      }
      const done = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
      audio.addEventListener("loadedmetadata", done, { once: true });
      audio.addEventListener("error", done, { once: true });
      setTimeout(done, 400);
    });
  }

  function estimateTimes(tokens) {
    return timesEstimated(tokens, Math.max(1.2, tokens.join("").length * 0.12));
  }

  async function loadTrack(id, text, tokens, voiceLang = null, sentences = null) {
    const seq = playSeq.current;
    const speech = voiceLang || lang.speech;
    const beatCode = codeOfSpeech(speech) || lang.code;
    const key = `${trackKey}:${speech}`;
    armAudio();
    const want = engine === "device" || ttsLive === false ? "clock" : "cloud";
    if (
      trackRef.current.id === id
      && trackRef.current.text === text
      && trackRef.current.mode === want
      && trackRef.current.key === key
      && beat.audioRef.current
    ) {
      if (playSeq.current !== seq) return false;
      setTrackId(id);
      return true;
    }
    if (want === "clock") {
      if (playSeq.current !== seq) return false;
      beat.attachClock(estimateTimes(tokens));
      trackRef.current = { id, tokens, text, mode: "clock", key, speech, beatCode };
      setTrackId(id);
      return true;
    }
    try {
      // Owner decision 2026-11-26: learners hear Chirp 3: HD where Google
      // offers it. It has no word timepoints, so karaoke timing is estimated.
      // Any Chirp failure other than an exhausted quota falls back to the
      // previous voice so playback never breaks.
      // Chirp 3: HD: one clip per sentence, synthesized in parallel and
      // joined, so playback starts sooner and highlighting stays in step.
      let data = null;
      const chirpName = chirpVoiceFor(tutor, speech);
      if (chirpName) {
        try {
          const segments = segmentsFor(sentences, text, tokens);
          const res = await api.synthesizeParts({
            parts: segments.map((seg) => seg.text),
            voice: { languageCode: speech, name: chirpName },
            audioConfig: { speakingRate: speakRate },
          });
          if (playSeq.current !== seq) return false;
          const { audio, durations } = await joinCloudParts(res.parts.map((p) => p.audioContent));
          if (playSeq.current !== seq) {
            try { audio.pause(); } catch { /* ignore */ }
            return false;
          }
          beat.attach(audio, timesFromParts(durations, segments));
          trackRef.current = { id, tokens, text, mode: "cloud", key, speech, beatCode };
          setTrackId(id);
          return true;
        } catch (chirpErr) {
          if (chirpErr.code === "QUOTA_EXCEEDED") throw chirpErr;
          // Keep the same Chirp voice if the whole passage still works in one call.
          if (playSeq.current !== seq) return false;
          try {
            data = await api.synthesize(sampleRequest(text, chirpName, speech, speakRate));
          } catch (wholeErr) {
            if (wholeErr.code === "QUOTA_EXCEEDED") throw wholeErr;
            data = null;
          }
        }
        if (playSeq.current !== seq) return false;
      }
      if (!data?.audioContent) {
        const voices = await cachedVoices(speech, (code) => api.voices(code));
        if (playSeq.current !== seq) return false;
        const voice = pickGoogleVoice(voices, tutor, speech);
        if (!voice) throw new Error("NO_VOICE");
        const wantMarks = Boolean(id) && !String(id).startsWith("chat");
        data = await api.synthesize({
          ...(wantMarks
            ? { ssml: ssmlFromBeats(tokens, beatCode), marks: true }
            : { input: { text }, marks: false }),
          voice: { languageCode: voice.languageCodes?.[0] || speech, name: voice.name },
          audioConfig: { audioEncoding: "MP3", speakingRate: speakRate },
        });
      }
      if (playSeq.current !== seq) return false;
      if (!data.audioContent) throw new Error("NO_AUDIO");
      const audio = createCloudAudio(data.audioContent);
      const duration = await waitMeta(audio);
      if (playSeq.current !== seq) {
        try { audio.pause(); } catch { /* ignore */ }
        return false;
      }
      const dur = duration > 0 && Number.isFinite(duration)
        ? duration
        : Math.max(1.2, tokens.join("").length * 0.11);
      beat.attach(audio, timesFromPoints(data.timepoints, tokens, dur));
      trackRef.current = { id, tokens, text, mode: "cloud", key, speech, beatCode };
      setTrackId(id);
      return true;
    } catch (e) {
      if (playSeq.current !== seq) return false;
      if (e.status === 429) setErr(tr("voiceQuota"));
      beat.attachClock(estimateTimes(tokens));
      trackRef.current = { id, tokens, text, mode: "clock", key, speech, beatCode };
      setTrackId(id);
      return true;
    }
  }

  async function playTokens(id, text, tokens, startAt = 0, loopRange = null, voiceLang = null, sentences = null) {
    if (!text || !tokens?.length) return;
    const seq = playSeq.current;
    const speech = voiceLang || lang.speech;
    const beatCode = codeOfSpeech(speech) || lang.code;
    // Cloud voices can take a moment: show at once that the tap registered.
    const slow = setTimeout(() => { if (playSeq.current === seq) setVoiceWait(true); }, 250);
    let ready = false;
    try {
      ready = await loadTrack(id, text, tokens, speech, sentences);
    } finally {
      clearTimeout(slow);
      if (playSeq.current === seq) setVoiceWait(false);
    }
    if (!ready || playSeq.current !== seq) return;
    const start = Math.max(0, Math.min(startAt, tokens.length - 1));
    const lineCode = trackRef.current.beatCode || beatCode;
    const lineSpeech = trackRef.current.speech || speech;
    beat.setLoop(loopRange, trackRef.current.mode === "clock" && loopRange
      ? () => playDevice(joinBeats(tokens.slice(loopRange[0], loopRange[1] + 1), lineCode), lineSpeech)
      : null);
    if (trackRef.current.mode === "clock") {
      playDevice(joinBeats(tokens.slice(start), lineCode) || text, lineSpeech);
    }
    try {
      await beat.playFrom(start);
    } catch {
      if (playSeq.current !== seq) return;
      beat.attachClock(estimateTimes(tokens));
      trackRef.current = { ...trackRef.current, mode: "clock" };
      playDevice(joinBeats(tokens.slice(start), lineCode) || text, lineSpeech);
      try { await beat.playFrom(start); } catch { /* ignore */ }
    }
  }

  function playLine(id, text, code) {
    if (!text) return Promise.resolve();
    const tokens = lookupBeats(text, code);
    return playTokens(id, text, tokens, 0, null, speechOf(code));
  }

  async function speak(text) {
    if (!text) return;
    const tokens = beatsOf(text, lang.code);
    await playTokens(`plain-${text.slice(0, 24)}`, text, tokens, 0, null);
  }

  function resetTrack() {
    playSeq.current += 1;
    setVoiceWait(false);
    beat.stop();
    stopDeviceSpeech();
    beat.setLoop(null);
    trackRef.current = { id: "", tokens: [], text: "", mode: "", key: "" };
    setTrackId("");
  }

  function goTab(id) {
    if (id === tab) return;
    playSfx("tab");
    resetTrack();
    stopMic();
    setErr("");
    setTab(id);
  }

  function canCallLlm() {
    if (user?.role === "admin") return true;
    const quota = user?.quota;
    if (!quota) return true;
    if (quota.llmLimit === 0) return false;
    if (Number.isFinite(quota.llmLimit) && quota.llmUsed >= quota.llmLimit) return false;
    return true;
  }

  async function sendText(raw) {
    const text = String(raw || "").trim();
    if (!text || busyRef.current) return;
    playSfx("send");
    busyRef.current = true;
    stopMic();
    resetTrack();
    armAudio();
    setInput("");
    setBusy(true);
    setErr("");
    const next = [...msgs, { role: "me", text }];
    setMsgs(next);
    try {
      const system = chatPrompt(tutor, lang, levelRow);
      let data;
      try {
        data = await api.llm(system, toLlmMessages(next), 500, 0.7);
      } catch (first) {
        if (first.status === 429) throw first;
        data = await api.llm(system, toLlmMessages(next), 500, 0.5);
      }
      const rawReply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      const p = parseChatPayload(rawReply);
      const tm = {
        role: "ai",
        text: p.reply,
        native: p.reply_zh,
        tokens: beatsOf(p.reply, lang.code),
        corrections: p.corrections,
        praise: p.praise,
      };
      setMsgs((m) => [...m, tm]);
      busyRef.current = false;
      setBusy(false);
      await gain(8, 2);
      notePractice("chat", 2);
      try {
        await settleAudioRoute(180);
        await playTokens(`chat-${next.length}`, p.reply, tm.tokens, 0, null);
      } catch { /* TTS must not look like a chat outage */ }
    } catch {
      setErr(tr(online ? "chatFail" : "offlineAction"));
      busyRef.current = false;
      setBusy(false);
    }
  }

  function send() {
    sendText(input);
  }

  function hydratePassage(raw, meta = {}) {
    let offset = 0;
    const sentences = (raw.sentences || []).map((s) => {
      const tokens = beatsOf(s.text, lang.code);
      const start = offset;
      offset += tokens.length;
      return { ...s, tokens, start };
    });
    return {
      id: raw.id || `${lang.code}-${level}-${Date.now()}`,
      title: raw.title,
      title_zh: raw.title_zh,
      hook_zh: raw.hook_zh || raw.title_zh || "",
      scene: inferScene(raw),
      lang: meta.lang || lang.code,
      level: meta.level || level,
      tag: raw.tag || "",
      topic: raw.topic || "",
      questions: raw.questions || [],
      sentences,
      allTokens: sentences.flatMap((s) => s.tokens),
    };
  }

  function openPassage(raw) {
    const packed = hydratePassage(raw || fallbackPassage(lang.code));
    setPassage(packed);
    resetTrack();
    gain(6, 2);
    notePractice("read", 2);
    return packed;
  }

  async function generatePassage() {
    armAudio();
    setBusy(true);
    setErr("");
    try {
      const data = await api.llm(readingPrompt(lang, levelRow), [
        { role: "user", content: "Please write the story passage now. Pick a new everyday scene." },
      ], 1800, 0.95);
      const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      const p = parseModelJson(raw);
      if (!p.sentences?.length) throw new Error("NO_PASSAGE");
      const packed = openPassage(p);
      await playPassageFrom(0, null, packed);
    } catch {
      const packed = openPassage(fallbackPassage(lang.code));
      setErr(tr(online ? "genFallback" : "offlineFallback"));
      try { await playPassageFrom(0, null, packed); } catch { /* ignore */ }
    } finally {
      setBusy(false);
    }
  }

  function passageText(packed = passage) {
    return (packed?.sentences || []).map((s) => s.text).join(isCjk(lang.code) ? "" : " ");
  }

  async function playPassageFrom(globalIndex, loopRange = beat.loop, packed = passage) {
    if (!packed) return;
    await playTokens("read", passageText(packed), packed.allTokens, globalIndex, loopRange, null, packed.sentences);
  }

  // Kept for the sentence-loop control; not wired to the UI right now.
  // eslint-disable-next-line no-unused-vars
  function toggleLoopSentence(i, packed = passage) {
    if (!packed) return;
    const range = sentenceRange(packed.sentences, i);
    const on = beat.loop && beat.loop[0] === range[0] && beat.loop[1] === range[1];
    if (on) {
      beat.setLoop(null);
      return;
    }
    playPassageFrom(range[0], range, packed);
  }

  function toggleStoryPlay() {
    if (!passage) return;
    if (beat.playing && trackId === "read") {
      resetTrack();
      return;
    }
    const start = trackId === "read" && highlight >= 0 ? highlight : 0;
    playPassageFrom(start, beat.loop, passage);
  }

  async function installApp() {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      return;
    }
    setInstallHint(true);
  }

  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone);

  async function startChat() {
    playSfx("start");
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setErr("");
    armAudio();
    try {
      const data = await api.llm(chatStartPrompt(tutor, lang, levelRow, seenRef.current.greet), [
        { role: "user", content: "Please start the conversation with a fresh greeting and a new question." },
      ], 500, 0.85);
      const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      const p = parseChatPayload(raw);
      const tokens = beatsOf(p.reply, lang.code);
      seenRef.current.greet = rememberKey(seenRef.current.greet, p.reply);
      setMsgs([{ role: "ai", text: p.reply, native: p.reply_zh || "", tokens, corrections: [], praise: "" }]);
      busyRef.current = false;
      setBusy(false);
      notePractice("chat", 1);
      try {
        await playTokens("chat-0", p.reply, tokens, 0, null);
      } catch { /* greeting audio is optional */ }
    } catch {
      const g = greetOf(lang.code);
      const tokens = beatsOf(g.text, lang.code);
      setMsgs([{ role: "ai", text: g.text, native: g.zh, tokens }]);
      setErr(tr(online ? "genFallback" : "offlineFallback"));
      busyRef.current = false;
      setBusy(false);
      try { await playTokens("chat-0", g.text, tokens, 0, null); } catch { /* ignore */ }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function stopMic() {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    recRef.current = null;
    listeningRef.current = false;
    setListening(false);
  }

  async function beginHoldMic(event) {
    if (busyRef.current || holdRef.current || listeningRef.current) return;
    event?.preventDefault?.();
    try { event?.currentTarget?.setPointerCapture?.(event.pointerId); } catch { /* ignore */ }
    holdRef.current = true;
    setMicReview(false);
    heldTextRef.current = "";
    setInput("");
    setErr("");
    listeningRef.current = true;
    setListening(true);
    if (!speechSupported()) {
      holdRef.current = false;
      listeningRef.current = false;
      setListening(false);
      setErr(tr("micOff"));
      return;
    }
    armAudio();
    beat.stop();
    stopDeviceSpeech();
    try {
      await ensureMicPermission();
    } catch (error) {
      holdRef.current = false;
      listeningRef.current = false;
      setListening(false);
      setErr(tr(micErrorKey(error) || "micError"));
      return;
    }
    if (!holdRef.current) {
      listeningRef.current = false;
      setListening(false);
      return;
    }
    const rec = createRecognizer(lang.speech, {
      continuous: true,
      shouldContinue: () => holdRef.current,
      onText: (text) => {
        heldTextRef.current = text;
        setInput(text);
      },
      onError: (event) => {
        const key = micErrorKey(event);
        if (key) setErr(tr(key));
        recRef.current = null;
        listeningRef.current = false;
        setListening(false);
      },
      onEnd: () => {
        recRef.current = null;
        if (!holdRef.current) {
          listeningRef.current = false;
          setListening(false);
        }
      },
    });
    if (!rec) {
      holdRef.current = false;
      listeningRef.current = false;
      setListening(false);
      setErr(tr("micOff"));
      return;
    }
    recRef.current = rec;
    try {
      rec.start();
      listeningRef.current = true;
      setListening(true);
    } catch (error) {
      holdRef.current = false;
      const key = micErrorKey(error);
      setErr(tr(key || "micError"));
      recRef.current = null;
      listeningRef.current = false;
      setListening(false);
    }
  }

  async function endHoldMic() {
    if (endingHoldRef.current) return;
    const wasHolding = holdRef.current || listeningRef.current || recRef.current;
    holdRef.current = false;
    if (!wasHolding) return;
    endingHoldRef.current = true;
    let heard = heldTextRef.current;
    try {
      const last = await recRef.current?.stop();
      if (typeof last === "string" && last) heard = last;
    } catch { /* ignore */ }
    const text = (heard || "").trim();
    stopMic();
    heldTextRef.current = "";
    endingHoldRef.current = false;
    // Let the learner fix the text before it goes out; Send or Enter sends it.
    if (text) {
      setInput(text);
      setMicReview(true);
      inputRef.current?.focus?.();
    }
  }

  // Hold Space to talk (chat tab, not while typing), release to review.
  talkRef.current = { begin: beginHoldMic, end: endHoldMic, active: tab === "chat" && !kidsOpen };
  useEffect(() => {
    function down(e) {
      if (helpRef.current && e.key === "Escape") { e.preventDefault(); setHelpOpen(false); return; }
      const id = matchHotkey(e);
      if (id) {
        const fn = hkRef.current[id];
        if (!fn) return; // not available on this page: leave the browser's own Alt key alone
        if (helpRef.current && id !== "help") { e.preventDefault(); return; }
        e.preventDefault();
        if (e.repeat) return;
        if (id === "mic") {
          if (keyHoldRef.current) return;
          keyHoldRef.current = "KeyM";
          talkRef.current.begin(e);
          return;
        }
        fn();
        return;
      }
      if (!talkRef.current.active || !isTalkKey(e)) return;
      e.preventDefault();
      if (e.repeat || keyHoldRef.current) return;
      keyHoldRef.current = "Space";
      talkRef.current.begin(e);
    }
    function up(e) {
      if (!keyHoldRef.current) return;
      const mine = keyHoldRef.current === "KeyM" ? e.code === "KeyM" : (e.key === " " || e.code === "Space");
      if (!mine) return;
      e.preventDefault();
      keyHoldRef.current = false;
      talkRef.current.end();
    }
    function lost() {
      if (!keyHoldRef.current) return;
      keyHoldRef.current = false;
      talkRef.current.end();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", lost);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", lost);
    };
  }, []);

  useEffect(() => { if (!input) setMicReview(false); }, [input]);

  async function askJson(system, userMsg, maxTokens = 800, temperature = 0.95) {
    if (!canCallLlm()) {
      const err = new Error("LLM_SKIP");
      err.code = "LLM_SKIP";
      throw err;
    }
    const data = await api.llm(system, [{ role: "user", content: userMsg }], maxTokens, temperature);
    const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    return parseModelJson(raw);
  }

  function noteLlmFallback(err, manual) {
    if (!manual) return;
    if (err?.code === "LLM_SKIP" || err?.status === 429) return;
    setErr(tr(online ? "genFallback" : "offlineFallback"));
  }

  function resetDrill() {
    setDrillPick(-1);
    setDrillChecked(false);
  }

  function checkDrill(mode, item) {
    if (drillChecked) return;
    if (drillPick < 0) {
      setErr(tr("pickFirst"));
      return;
    }
    const ok = drillPick === quizAnswer(item);
    playSfx(ok ? "right" : "wrong");
    setDrillChecked(true);
    setErr("");
    setMastery(recordAttempt(lang.code, mode, itemTag(item, mode), ok));
    if (ok) gain(mode === "exams" ? 12 : mode === "articles" ? 8 : 4);
    notePractice(mode, 1);
  }

  // On small phones the answer card lands below the fold of the scroll pane;
  // bring it into view once after checking so learners know it is there.
  useEffect(() => {
    if (!drillChecked || tab !== "exams") return;
    const el = answerCardRef.current;
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [drillChecked, tab]);

  function choiceClass(i, item) {
    const answer = quizAnswer(item);
    if (drillChecked) {
      if (i === answer) return "btn btn-wrap btn-ok";
      if (i === drillPick) return "btn btn-wrap btn-bad";
      return "btn btn-wrap btn-ghost";
    }
    return `btn btn-wrap ${drillPick === i ? "btn-line" : "btn-ghost"}`;
  }

  async function nextVocab(manual = true) {
    resetTrack();
    resetDrill();
    setShowAns(false);
    setBusy(true);
    if (manual) setErr("");
    const bank = VOCAB[lang.code] || VOCAB.en;
    const focus = statsFor(lang.code, "vocab").weakTag;
    try {
      const p = await askJson(vocabPrompt(lang, levelRow, seenRef.current.vocab, focus), "Give one new vocabulary item now.");
      if (!p?.word || !p?.sentence) throw new Error("BAD_VOCAB");
      seenRef.current.vocab = rememberKey(seenRef.current.vocab, p.word);
      setVocabItem(attachVocabQuiz(p, bank));
    } catch (err) {
      const fb = pickSimilar(bank, seenRef.current.vocab, (x) => x.word, focus) || bank[0];
      seenRef.current.vocab = rememberKey(seenRef.current.vocab, fb.word);
      setVocabItem(attachVocabQuiz(fb, bank));
      noteLlmFallback(err, manual);
    } finally {
      setBusy(false);
    }
  }

  async function nextExample(manual = true) {
    const keepLoop = Boolean(beat.loop);
    resetTrack();
    resetDrill();
    setBusy(true);
    if (manual) setErr("");
    const bank = EXAMPLES[lang.code] || EXAMPLES.en;
    const focus = statsFor(lang.code, "examples").weakTag;
    let item = null;
    try {
      const p = await askJson(examplePrompt(lang, levelRow, seenRef.current.examples, focus), "Give one new example sentence now.");
      if (!p?.sentence) throw new Error("BAD_EXAMPLE");
      seenRef.current.examples = rememberKey(seenRef.current.examples, p.sentence);
      item = attachExampleQuiz(p, bank);
      setExampleItem(item);
    } catch (err) {
      const fb = pickSimilar(bank, seenRef.current.examples, (x) => x.sentence, focus) || bank[0];
      seenRef.current.examples = rememberKey(seenRef.current.examples, fb.sentence);
      item = attachExampleQuiz(fb, bank);
      setExampleItem(item);
      noteLlmFallback(err, manual);
    } finally {
      setBusy(false);
    }
    if (keepLoop && item?.sentence) {
      const tokens = beatsOf(item.sentence, lang.code);
      await playTokens("example", item.sentence, tokens, 0, [0, Math.max(0, tokens.length - 1)]);
    }
  }

  async function nextScene(manual = true) {
    resetTrack();
    resetDrill();
    setBusy(true);
    if (manual) setErr("");
    const bank = SCENES[lang.code] || SCENES.en;
    const focus = statsFor(lang.code, "scenes").weakTag;
    try {
      const p = await askJson(scenePrompt(lang, levelRow, seenRef.current.scenes, focus), "Give one new scene now.");
      if (!p?.title || !p?.prompt) throw new Error("BAD_SCENE");
      seenRef.current.scenes = rememberKey(seenRef.current.scenes, p.title);
      setSceneItem(attachSceneQuiz(p, bank));
    } catch (err) {
      const fb = pickSimilar(bank, seenRef.current.scenes, (x) => x.title, focus) || bank[0];
      seenRef.current.scenes = rememberKey(seenRef.current.scenes, fb.title);
      setSceneItem(attachSceneQuiz(fb, bank));
      noteLlmFallback(err, manual);
    } finally {
      setBusy(false);
    }
  }

  async function nextExam(manual = true) {
    resetTrack();
    resetDrill();
    setBusy(true);
    if (manual) setErr("");
    const bank = examItemsFor(lang.code, level);
    const focusRaw = statsFor(lang.code, "exams").weakTag;
    const focus = focusRaw && bank.some((row) => itemTag(row) === focusRaw) ? focusRaw : "";
    try {
      const p = await askJson(examPrompt(lang, levelRow, seenRef.current.exams, focus), "Give one new quiz item now.", 1200);
      if (!p?.q || !Array.isArray(p.options) || p.options.length < 2) throw new Error("BAD_EXAM");
      const a = examAnswerIndex(p);
      if (a < 0) throw new Error("BAD_EXAM_A");
      seenRef.current.exams = rememberKey(seenRef.current.exams, p.q);
      setExamItem(attachExamMeta({ ...p, a }));
    } catch (err) {
      const fb = pickSimilar(bank, seenRef.current.exams, (x) => x.q, focus) || bank[0];
      seenRef.current.exams = rememberKey(seenRef.current.exams, fb.q);
      setExamItem(attachExamMeta(fb));
      noteLlmFallback(err, manual);
    } finally {
      setBusy(false);
    }
  }

  function articleText(packed = articleItem) {
    return (packed?.sentences || []).map((s) => s.text).join(isCjk(lang.code) ? "" : " ");
  }

  async function playArticleFrom(globalIndex, loopRange = beat.loop, packed = articleItem) {
    if (!packed) return;
    await playTokens("article", articleText(packed), packed.allTokens, globalIndex, loopRange, null, packed.sentences);
  }

  async function nextArticle(manual = true) {
    resetTrack();
    resetDrill();
    setArticleQIndex(0);
    setBusy(true);
    if (manual) setErr("");
    const band = articleBand(level);
    const bank = articleItemsFor(lang.code, level);
    const focusRaw = statsFor(lang.code, "articles").weakTag;
    const focus = focusRaw && bank.some((row) => itemTag(row) === focusRaw) ? focusRaw : "";
    try {
      const p = await askJson(
        articlePrompt(lang, levelRow, seenRef.current.articles, focus, band),
        "Write one new reading passage and questions now.",
        band.min >= 200 ? 2800 : 2200,
      );
      const parsed = parseArticlePayload(p);
      seenRef.current.articles = rememberKey(seenRef.current.articles, parsed.title);
      setArticleItem(hydratePassage(parsed));
    } catch (err) {
      const fb = pickArticle(lang.code, level, seenRef.current.articles, focus);
      seenRef.current.articles = rememberKey(seenRef.current.articles, fb.title);
      setArticleItem(hydratePassage(fb));
      noteLlmFallback(err, manual);
    } finally {
      setBusy(false);
    }
  }

  function advanceArticle() {
    if (!articleItem) {
      nextArticle(true);
      return;
    }
    if (drillChecked && articleQIndex < (articleItem.questions || []).length - 1) {
      resetDrill();
      setErr("");
      setArticleQIndex((i) => i + 1);
      return;
    }
    nextArticle(true);
  }

  async function lookupTranslate() {
    const q = String(translateQuery || "").trim();
    if (!q || busy) return;
    armAudio();
    setBusy(true);
    setErr("");
    try {
      let item = null;
      try {
        const raw = await askJson(translatePrompt(lang, levelRow, q), `Look up: ${q}`, 700, 0.2);
        item = parseTranslatePayload(raw, lang);
      } catch {
        item = lookupLocal(q, lang);
      }
      if (!item) throw new Error("NO_HIT");
      setTranslateItem(item);
      gain(2, 1);
      notePractice("translate", 1);
      const speak = spokenSide(item, lang);
      if (speak?.text) await playLine(speak.id, speak.text, speak.code);
    } catch {
      setTranslateItem(null);
      setErr(tr(online ? "lookupFail" : "offlineLookup"));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setVocabItem(null);
    setExampleItem(null);
    setSceneItem(null);
    setExamItem(null);
    setArticleItem(null);
    setArticleQIndex(0);
    setTranslateItem(null);
    resetDrill();
    setShowAns(false);
  }, [lang.code, level]);

  useEffect(() => {
    resetDrill();
    setShowAns(false);
  }, [tab]);

  useEffect(() => {
    if (!user) return;
    if (tab === "vocab" && canAccess(user, "vocab") && !vocabItem) nextVocab(false);
    if (tab === "examples" && canAccess(user, "examples") && !exampleItem) nextExample(false);
    if (tab === "scenes" && canAccess(user, "scenes") && !sceneItem) nextScene(false);
    if (tab === "exams" && canAccess(user, "exams") && !examItem) nextExam(false);
    if (tab === "articles" && canAccess(user, "articles") && !articleItem) nextArticle(false);
  }, [tab, user, vocabItem, exampleItem, sceneItem, examItem, articleItem, lang.code, level]);

  function gloss(text) {
    return showZh ? text : "";
  }

  function zhRatio(local, tokenCount) {
    if (!tokenCount) return 0;
    if (local < 0) return 0;
    return Math.min(1, (local + 1) / tokenCount);
  }

  useEffect(() => {
    if (tab === "read" && trackId === "read") {
      document.querySelector(".read-sent.live")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    if (tab === "articles" && trackId === "article") {
      document.querySelector(".article-sent.live")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [highlight, tab, trackId]);

  // Error message appears -> one low "no" sound.
  useEffect(() => { if (err) playSfx("error"); }, [err]);
  // Any other button press gets a very short tap, unless a specific sound just played (right / wrong / send ...).
  useEffect(() => {
    const onClick = (e) => {
      const b = e.target?.closest?.("button");
      if (!b || b.disabled || b.closest(".beat, .hk-layer") || !sfx.quietFor(60)) return;
      playSfx("tap");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Keyboard shortcuts (Alt + key). hk() registers the handler for this render. Buttons no longer show a key cap
  // (2026-12-13, owner's request); the list of keys lives in the help sheet (Alt + / or the keyboard button).
  const hotkeys = {};
  hkRef.current = hotkeys;
  helpRef.current = helpOpen;
  const mac = isMacPlatform();
  const hk = (id, fn, disabled = false) => {
    if (disabled || hotkeys[id]) return null;
    hotkeys[id] = fn;
    return null;
  };
  const HK_ORDER = ["primary", "mic", "next", "fresh", "listen", "loop", "stop", "reveal", "zh", "save", "rate", "score", "switchAuth", "install", "kids", "logout", "help"];
  const HK_NAMES = {
    primary: tr("hkPrimary"), mic: tr("holdMic"), next: tr("next"), fresh: tr("hkFresh"), listen: tr("listen"), loop: tr("loop"), stop: tr("stop"),
    reveal: tr("reveal"), zh: tr("hkZh"), save: tr("save"), rate: tr("hkRate"), score: tr("scoreHow"), switchAuth: tr("hkSwitch"), install: tr("install"),
    kids: tr("kidsEntry"), logout: tr("logout"), help: tr("hkHelp"),
  };
  const toggleHelp = () => setHelpOpen((v) => !v);
  const cycleRate = () => {
    const order = ["slow", "normal", "fast"];
    setRate(order[(order.indexOf(rate) + 1) % order.length]);
    trackRef.current = { id: "", tokens: [], text: "", mode: "", key: "" };
  };
  const openKids = () => { resetTrack(); stopMic(); setHelpOpen(false); setKidsOpen(true); };
  const doLogout = () => { resetTrack(); stopMic(); setHelpOpen(false); clearSession(); setUser(null); };
  const helpView = () => (helpOpen && !touch ? (
    <HotkeyHelp
      mac={mac}
      tr={tr}
      onClose={() => setHelpOpen(false)}
      tabs={(user ? nav : []).map((n, i) => ({ id: `tab${i + 1}`, name: n.label })).filter((r) => hotkeys[r.id])}
      actions={HK_ORDER.filter((id) => hotkeys[id]).map((id) => ({ id, name: HK_NAMES[id] }))}
    />
  ) : null);

  if (!user) {
    return (
      <div className="app-shell is-auth items-center justify-center">
        <form ref={authFormRef} onSubmit={submitAuth} className="panel w-full max-w-md p-5 flex flex-col min-h-0 my-auto">
          <div className="brand-login-lockup">
            <img src="/brand/adult/logo/mark-primary.svg" alt="" width={64} height={64} className="brand-seal brand-seal-lg" />
            <span className="brand-name brand-name-lg">ECHO</span>
          </div>
          <img {...lineupImg()} alt="" className="brand-lineup mx-auto" decoding="async" />
          <p className="slogan">{tr("tag")}</p>
          {!online && <p role="status" className="offline-banner mt-3">{tr("offlineLogin")}</p>}
          <h1 className="text-2xl mt-3 text-center">{authMode === "login" ? tr("login") : tr("register")}</h1>
          <label className="block mt-4 text-sm text-[var(--mute)]">{tr("username")}
            <input value={handle} onChange={(e) => setHandle(e.target.value)} className="field mt-1" />
          </label>
          <label className="block mt-3 text-sm text-[var(--mute)]">{tr("password")}
            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} className="field mt-1" />
          </label>
          {authErr && <p className="mag text-sm mt-2">{authErr}</p>}
          <button className="btn btn-primary w-full mt-4">{authMode === "login" ? tr("enter") : tr("create")}{hk("primary", () => authFormRef.current?.requestSubmit())}</button>
          <button type="button" className="btn btn-ghost w-full mt-2 text-sm" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>
            {authMode === "login" ? tr("needAccount") : tr("haveAccount")}{hk("switchAuth", () => setAuthMode(authMode === "login" ? "register" : "login"))}
          </button>
          {!standalone && (
            <>
              <button type="button" onClick={installApp} className="btn btn-line w-full mt-2">
                {tr("install")}{hk("install", installApp)}
              </button>
              {installHint && <p className="text-sm mt-2 text-[var(--mute)]">{tr("installHint")}</p>}
            </>
          )}
          {!touch && <button type="button" className="btn btn-ghost hk-open w-full mt-2 text-sm" onClick={toggleHelp}>⌨ {tr("hkTitle")}{hk("help", toggleHelp)}</button>}
        </form>
        {helpView()}
      </div>
    );
  }

  const navIconUrl = (icon) => (icon.startsWith("x/") ? `/brand/icons-extra/${icon.slice(2)}.svg` : `/brand/icons/${icon}.svg`);
  const nav = [
    { id: "chat", label: tr("chat"), icon: "speak" },
    { id: "read", label: tr("read"), icon: "listen" },
    { id: "articles", label: tr("articles"), icon: "read" },
    { id: "translate", label: tr("translate"), icon: "x/globe" },
    { id: "vocab", label: tr("vocab"), icon: "write" },
    { id: "examples", label: tr("examples"), icon: "x/quote" },
    { id: "scenes", label: tr("scenes"), icon: "x/chat" },
    { id: "exams", label: tr("exams"), icon: "x/quiz" },
    { id: "saves", label: tr("saves"), icon: "x/bookmark" },
    { id: "board", label: tr("board"), icon: "x/trophy" },
    { id: "settings", label: tr("settings"), icon: "x/gear" },
  ];

  const v = vocabItem;
  const ex = exampleItem;
  const scene = sceneItem;
  const item = examItem;
  const vocabTokens = v ? beatsOf(v.word, lang.code) : [];
  const vocabSentTokens = v ? beatsOf(v.sentence, lang.code) : [];
  const exampleTokens = ex ? beatsOf(ex.sentence, lang.code) : [];
  const sceneTokens = scene ? beatsOf(scene.prompt, lang.code) : [];
  const examAnswer = item ? answerSentence(item) : { text: "", filled: false };
  const examAnswerTokens = examAnswer.text ? beatsOf(examAnswer.text, lang.code) : [];
  const hit = translateItem;
  const qTokens = hit ? lookupBeats(hit.query, hit.query_lang) : [];
  const tTokens = hit ? lookupBeats(hit.translation, hit.translation_lang) : [];
  const exLang = hit ? (hit.example_lang || pairLang(lang).code) : lang.code;
  const hitExTokens = hit?.example ? lookupBeats(hit.example, exLang) : [];
  const examStatsRaw = statsFor(lang.code, "exams", mastery);
  const examBankNow = examItemsFor(lang.code, level);
  const examStats = {
    ...examStatsRaw,
    weakTag: examBankNow.some((row) => itemTag(row) === examStatsRaw.weakTag) ? examStatsRaw.weakTag : "",
  };
  const vocabStats = statsFor(lang.code, "vocab", mastery);
  const exampleStats = statsFor(lang.code, "examples", mastery);
  const sceneStats = statsFor(lang.code, "scenes", mastery);
  const articleStatsRaw = statsFor(lang.code, "articles", mastery);
  const articleBankNow = articleItemsFor(lang.code, level);
  const articleStats = {
    ...articleStatsRaw,
    weakTag: articleBankNow.some((row) => itemTag(row) === articleStatsRaw.weakTag) ? articleStatsRaw.weakTag : "",
  };
  const article = articleItem;
  const articleQ = currentQuestion(article, articleQIndex);

  function meter(stats) {
    if (!stats.total) return null;
    return (
      <p className="drill-meter">
        {tr("accuracy")} {stats.hits}/{stats.total}（{Math.round(stats.rate * 100)}%）
        {stats.met ? ` · ${tr("mastered")}` : stats.weakTag ? ` · ${tr("drillTag")} ${stats.weakTag}` : ""}
      </p>
    );
  }

  function review(current) {
    if (!drillChecked) return null;
    const ok = drillPick === quizAnswer(current);
    const correct = quizOptions(current)[quizAnswer(current)] || "";
    return (
      <div className="drill-review">
        <p className={ok ? "ok-msg" : "mag"}>{ok ? tr("correct") : tr("wrong")}</p>
        {!ok && correct ? <p>{tr("answerIs")} {correct}</p> : null}
        {itemWhy(current) ? <p className="fix-why">{tr("reason")}{itemWhy(current)}</p> : null}
      </div>
    );
  }

  function choices(current) {
    const options = quizOptions(current);
    const glosses = quizGlosses(current);
    return (
      <div className="grid gap-2 mt-3">
        {options.map((opt, i) => (
          <button
            key={`${opt}-${i}`}
            disabled={drillChecked}
            onClick={() => setDrillPick(i)}
            className={choiceClass(i, current)}
          >
            <span>{opt}</span>
            {drillChecked && gloss(glosses[i]) ? <span className="opt-native">{glosses[i]}</span> : null}
          </button>
        ))}
      </div>
    );
  }

  if (kidsOpen) {
    return <KidsMode ui={ui} onExit={() => { leaveKidsPath(); setKidsOpen(false); }} />;
  }

  return (
    <div className="app-shell">
      {voiceWait && <p role="status" className="voice-wait">{tr("voiceLoading")}</p>}
      <header className="panel app-header">
        <img src="/brand/adult/logo/mark-primary.svg" alt="" width={46} height={46} className="brand-seal brand-seal-sm shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="brand-lockup">
            <span className="brand-name">ECHO</span>
          </div>
          <div className="slogan slogan-inline">{tr("tagShort")}</div>
          <div className="text-xs text-[var(--mute)] truncate">
            {user.username}{user.role === "admin" ? ` · ${tr("admin")}` : ""} · {tr("xp")} {user.xp}
            {user.quota ? ` · ${user.plan}` : ""}
          </div>
        </div>
        <button type="button" className="btn btn-kids shrink-0" onClick={openKids}>
          <img src="/brand/adult/mascots/nami-hello.svg" alt="" aria-hidden="true" width={30} height={34} />
          <span>{tr("kidsEntry")}</span>{hk("kids", openKids)}
        </button>
        {!touch && (
          <button type="button" className="btn btn-ghost hk-open shrink-0" style={{ minHeight: 44, padding: "0 12px" }} onClick={toggleHelp} aria-label={tr("hkTitle")} title={tr("hkTitle")}>
            ⌨{hk("help", toggleHelp)}
          </button>
        )}
        <button className="btn btn-ghost shrink-0" style={{ minHeight: 44, padding: "0 12px" }} onClick={doLogout}>
          {tr("logout")}{hk("logout", doLogout)}
        </button>
      </header>
      {!online && <p role="status" className="offline-banner">{tr("offlineBanner")}</p>}
      <nav className="app-nav">
        {nav.map((n, i) => {
          const closed = ["vocab", "examples", "scenes", "exams"].includes(n.id) && !canAccess(user, n.id);
          return (
            <button key={n.id} onClick={() => { if (!closed) goTab(n.id); }} aria-keyshortcuts={ariaKeys(`tab${i + 1}`)}
              className={`nav-btn ${tab === n.id ? "active" : ""} ${closed ? "lock" : ""}`}>
              <span className="nav-ico" aria-hidden="true" style={{ "--ico": `url(${navIconUrl(n.icon)})` }} />
              <span className="nav-label">{n.label}</span>
              {hk(`tab${i + 1}`, () => { if (!closed) goTab(n.id); })}
            </button>
          );
        })}
      </nav>
      <LearnLangContext.Provider value={lang.code}>
      <main className="app-main">
        {tab === "settings" && (
          <section className="panel">
            <h2>{tr("settings")}</h2>
            <div className="scroll-pane mt-3 space-y-3">
            <div className="block text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={sfxPrefs.on} onChange={(e) => { sfx.setEnabled(e.target.checked); setSfxPrefs(sfx.get()); if (e.target.checked) playSfx("right"); }} />
                {tr("sfxOn")}
              </label>
              <label className="block mt-2">{tr("sfxVolume")}
                <input type="range" min="0" max="100" step="5" value={Math.round(sfxPrefs.vol * 100)} disabled={!sfxPrefs.on} className="w-full"
                  onChange={(e) => { sfx.setVolume(Number(e.target.value) / 100); setSfxPrefs(sfx.get()); }}
                  onPointerUp={() => playSfx("right")} />
              </label>
            </div>
            <label className="block text-sm">{tr("uiLang")}
              <select value={ui} onChange={(e) => setUi(e.target.value)} className="field mt-1">
                <option value="zh">繁體中文</option>
                <option value="en">English</option>
                <option value="ja">日本語</option>
                <option value="ko">한국어</option>
                <option value="fr">Français</option>
                <option value="es">Español</option>
              </select>
            </label>
            <label className="block text-sm">{tr("learnLang")}
              <select value={lang.code} onChange={(e) => {
                const next = LEARN_LANGS.find((l) => l.code === e.target.value);
                setLang(next);
                setMsgs([]);
                setPassage(null);
                setArticleItem(null);
                resetTrack();
              }} className="field mt-1">
                {LEARN_LANGS.map((l) => <option key={l.code} value={l.code}>{l.name} / {l.exam}</option>)}
              </select>
            </label>
            <label className="block text-sm">{tr("level")}
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="field mt-1">
                {LEVELS.map((l) => <option key={l.id} value={l.id}>{levelOptionLabel(l, lang.code)}</option>)}
              </select>
            </label>
            <p className="level-equiv">{levelEquivLine(levelRow, lang.code)}</p>
            <p className="text-xs text-[var(--mute)]">{LEVEL_DISCLAIMER}</p>
            <p className="text-sm text-[var(--mute)]">{tr("tutor")}</p>
            <div className="tutor-grid">
              {TUTORS.map((x) => (
                <button key={x.id} type="button" onClick={() => setTutorId(x.id)} className={`p-3 text-left rounded-xl border ${tutorId === x.id ? "border-[var(--orange)] bg-[var(--paper)]" : "border-[var(--line)]"}`}>
                  <div className="display text-sm">{x.name}</div>
                  <div className="text-xs">{x.style}</div>
                  <div className="text-xs text-[var(--mute)]">{x.gender === "f" ? tr("female") : tr("male")} · {x.blurb}</div>
                </button>
              ))}
            </div>
            <p className={`notice ${ttsLive ? "is-ok" : ""}`}>
              {ttsLive === null ? tr("ttsChecking") : ttsLive ? tr("ttsOk") : tr("ttsOff")}
            </p>
            <label className="block text-sm">{tr("voiceEngine")}
              <select value={engine} onChange={(e) => {
                setEngine(e.target.value);
                resetTrack();
              }} className="field mt-1">
                <option value="cloud">{tr("cloud")}</option>
                <option value="device">{tr("device")}</option>
              </select>
            </label>
            {engine === "device" && (
              <>
                <label className="block text-sm">{tr("deviceVoice")}
                  <select value={deviceVoice} onChange={(e) => setDeviceVoice(e.target.value)} className="field mt-1">
                    <option value="">{tr("autoVoice")}</option>
                    {deviceVoices.map((v) => (
                      <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">{tr("pitch")} {pitchTrim.toFixed(2)}
                  <input type="range" min="-0.3" max="0.3" step="0.05" value={pitchTrim} onChange={(e) => setPitchTrim(Number(e.target.value))} className="w-full mt-1" />
                </label>
              </>
            )}
            {voiceNote && <p className="notice">{voiceNote}</p>}
            <button onClick={() => speak((GREET[lang.code] || GREET.en).text)} className="btn btn-line">{tr("listen")}{hk("listen", () => speak((GREET[lang.code] || GREET.en).text))}</button>
            {user.role === "admin" && <VoiceLab tutor={tutor} lang={lang} speakRate={speakRate} />}
            {user.role === "admin" && (
              <div>
                <h3 className="display text-sm">{tr("users")}</h3>
                {nodes.map((n) => (
                  <div key={n.id} className="text-sm border-b border-[var(--line)] py-2 flex gap-2 items-center">
                    <span className="flex-1 min-w-0 truncate">{n.username} · XP {n.xp} · {n.plan}</span>
                    {n.role !== "admin" && (
                      <select value={n.plan || "free"} onChange={async (e) => {
                        const d = await api.setPlan(n.id, e.target.value);
                        setNodes((list) => list.map((x) => x.id === n.id ? d.user : x));
                      }} className="field" style={{ width: "auto", padding: "6px 8px" }}>
                        <option value="free">free $0</option>
                        <option value="starter">starter $9</option>
                        <option value="plus">plus $19</option>
                        <option value="pro">pro $49</option>
                      </select>
                    )}
                  </div>
                ))}
              </div>
            )}
            </div>
          </section>
        )}

        {tab === "chat" && (
          <section className="panel">
            <h2>{tr("chat")} · {tutor.name}</h2>
            <div className="scroll-pane space-y-3 mt-3">
              {msgs.length === 0 && (
                <div className="empty-pane">
                  <img className="chat-mascot" {...mascotImg(partnerFor(lang.code), "hello", "(max-height: 700px) 96px, 132px")} alt="" decoding="async" />
                  <button className="btn btn-accent w-full max-w-sm" disabled={busy} onClick={startChat}>{busy ? "…" : tr("startChat")}{hk("primary", startChat, busy || Boolean(input.trim()))}</button>
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={m.role === "me" ? "text-right" : ""}>
                  {m.role === "me" ? (
                    <div className="bubble me">{m.text}</div>
                  ) : (
                    <div className="ai-turn">
                      {(m.corrections || []).map((c, ci) => (
                        <div key={ci} className="fix-card">
                          <p>
                            <span className="fix-orig">{c.original}</span>
                            <span className="fix-arrow"> → </span>
                            <span className="fix-new">{c.fixed}</span>
                          </p>
                          {c.why ? <p className="fix-why">{c.why}</p> : null}
                        </div>
                      ))}
                      {m.praise ? <p className="praise">{m.praise}</p> : null}
                      <div className="bubble">
                        <BeatLine
                          tokens={m.tokens || beatsOf(m.text, lang.code)}
                          joiner={joiner}
                          active={trackId === `chat-${i}` ? highlight : -1}
                          native={gloss(m.native)}
                          nativeRatio={trackId === `chat-${i}` ? zhRatio(highlight, (m.tokens || []).length) : 0}
                          fromHere={tr("fromHere")}
                          onToken={(tok) => playTokens(`chat-${i}`, m.text, m.tokens || beatsOf(m.text, lang.code), tok, null)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {err && <p className="notice mt-1">{err}</p>}
            <div className="composer">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => { setInput(e.target.value); setMicReview(false); }}
                className="field"
                rows={2}
                placeholder={listening ? tr("listeningHold") : tr("composerPh")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="composer-actions">
                <button
                  type="button"
                  className={`btn btn-mic ${listening ? "live" : "btn-ghost"}`}
                  disabled={busy}
                  aria-label={tr("holdMic")}
                  title={tr("micBtHint")}
                  onPointerDown={beginHoldMic}
                  onPointerUp={endHoldMic}
                  onPointerCancel={endHoldMic}
                  onLostPointerCapture={endHoldMic}
                  onMouseDown={beginHoldMic}
                  onMouseUp={endHoldMic}
                  onMouseLeave={(e) => { if (e.buttons) endHoldMic(); }}
                  onTouchStart={beginHoldMic}
                  onTouchEnd={endHoldMic}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <MicIcon />
                  <span className="btn-mic-label">{listening ? tr("listeningHold") : tr("holdMic")}</span>
                  {hk("mic", () => {}, busy)}
                </button>
                <button disabled={busy} onClick={send} className="btn btn-primary">{tr("send")}{hk("primary", send, busy)}</button>
              </div>
            </div>
            <p className="mic-hint" role="status">{micReview ? tr("micReview") : `${tr("micBtHint")} ${tr("micHotkey")}`}</p>
          </section>
        )}

        {tab === "read" && (
          <section className="panel story-read">
            {!passage && (
              <div className="story-empty">
                <StoryStage
                  passage={previewPassage(lang.code)}
                  playing={false}
                  preview
                  duration={29}
                  joiner={joiner}
                  langCode={lang.code}
                  showNative={showZh}
                  onToggle={generatePassage}
                  playLabel={tr("playStory")}
                  pauseLabel={tr("pauseStory")}
                  theaterLabel={tr("theater")}
                  exitTheaterLabel={tr("exitTheater")}
                />
                <div className="story-empty-copy">
                  <p>{tr("storyHint")}</p>
                  <button className="btn btn-accent w-full max-w-sm" disabled={busy} onClick={generatePassage}>{busy ? "…" : tr("playStory")}{hk("primary", generatePassage, busy)}</button>
                  {err && <p className="notice">{err}</p>}
                </div>
              </div>
            )}
            {passage && (
              <>
                <StoryStage
                  passage={passage}
                  playing={beat.playing && trackId === "read"}
                  highlight={trackId === "read" ? highlight : -1}
                  current={trackId === "read" && highlight >= 0 ? (beat.timesRef.current[highlight]?.start || 0) : 0}
                  duration={trackId === "read" ? (beat.timesRef.current[beat.timesRef.current.length - 1]?.end || 0) : 0}
                  joiner={joiner}
                  langCode={lang.code}
                  showNative={showZh}
                  onToggle={toggleStoryPlay}
                  onToken={(i, tok) => {
                    const s = passage.sentences[i];
                    if (!s) return;
                    playPassageFrom(s.start + tok, beat.loop, passage);
                  }}
                  playLabel={tr("playStory")}
                  pauseLabel={tr("pauseStory")}
                  theaterLabel={tr("theater")}
                  exitTheaterLabel={tr("exitTheater")}
                />
                <div className="scroll-pane story-page">
                  <h2 className="story-title">{passage.title}</h2>
                  {gloss(passage.title_zh) ? <p className="story-title-zh">{passage.title_zh}</p> : null}
                  {passage.sentences.map((s, i) => {
                    const range = sentenceRange(passage.sentences, i);
                    const local = trackId === "read" && highlight >= range[0] && highlight <= range[1] ? highlight - s.start : -1;
                    const done = trackId === "read" && highlight > range[1];
                    const looping = beat.loop && beat.loop[0] === range[0] && beat.loop[1] === range[1];
                    const ratio = local >= 0 ? zhRatio(local, s.tokens.length) : (done ? 1 : 0);
                    return (
                      <article key={i} className={`read-sent ${local >= 0 ? "live" : ""} ${looping ? "looping" : ""}`}>
                        <BeatLine
                          variant="story"
                          tokens={s.tokens}
                          joiner={joiner}
                          active={local}
                          native={gloss(s.zh)}
                          nativeRatio={ratio}
                          fromHere={tr("fromHere")}
                          onToken={(tok) => playPassageFrom(s.start + tok, beat.loop, passage)}
                        />
                      </article>
                    );
                  })}
                </div>
                <div className="story-tools">
                  <button className="btn btn-accent btn-mini" onClick={() => playPassageFrom(0, beat.loop, passage)}>{tr("playAll")}{hk("listen", () => playPassageFrom(0, beat.loop, passage))}</button>
                  <button className="btn btn-ghost btn-mini" onClick={() => resetTrack()}>{tr("stop")}{hk("stop", () => resetTrack())}</button>
                  <button className="btn btn-ghost btn-mini" onClick={() => setShowZh((v) => !v)}>{showZh ? tr("hideZh") : tr("showZh")}{hk("zh", () => setShowZh((v) => !v))}</button>
                  <button className="btn btn-line btn-mini" onClick={() => { playSfx("save"); setSaves(savePassage(passage)); }}>{isSaved(passage.id) ? tr("saved") : tr("save")}{hk("save", () => { playSfx("save"); setSaves(savePassage(passage)); })}</button>
                  <button className="btn btn-ghost btn-mini" disabled={busy} onClick={generatePassage}>{tr("newPassage")}{hk("fresh", generatePassage, busy)}</button>
                  {["slow", "normal", "fast"].map((id) => (
                    <button key={id} className={`btn btn-mini ${rate === id ? "btn-accent" : "btn-ghost"}`} onClick={() => { setRate(id); trackRef.current = { id: "", tokens: [], text: "", mode: "", key: "" }; }}>{tr(id)}{rate === id ? hk("rate", cycleRate) : null}</button>
                  ))}
                  {err && <p className="notice w-full">{err}</p>}
                </div>
              </>
            )}
          </section>
        )}

        {tab === "articles" && (
          <section className="panel">
            <h2>{tr("articles")} · {examBoard(lang.code)}</h2>
            <p className="level-equiv">{levelName(levelRow, lang.code)} · {levelEquivLine(levelRow, lang.code)}</p>
            <p className="text-sm text-[var(--mute)] mt-1">{tr("articleHint")}</p>
            {meter(articleStats)}
            {article && (
              <>
                <div className="scroll-pane mt-2">
                  <h3 className="story-title">{article.title}</h3>
                  {gloss(article.title_zh) ? <p className="story-title-zh">{article.title_zh}</p> : null}
                  <div className="article-body">
                    {article.sentences.map((s, i) => {
                      const range = sentenceRange(article.sentences, i);
                      const local = trackId === "article" && highlight >= range[0] && highlight <= range[1] ? highlight - s.start : -1;
                      const done = trackId === "article" && highlight > range[1];
                      const ratio = local >= 0 ? zhRatio(local, s.tokens.length) : (done ? 1 : 0);
                      return (
                        <article key={`${s.text}-${i}`} className={`article-sent ${local >= 0 ? "live" : ""}`}>
                          <BeatLine
                            tokens={s.tokens}
                            joiner={joiner}
                            active={local}
                            native={gloss(s.zh)}
                            nativeRatio={ratio}
                            fromHere={tr("fromHere")}
                            onToken={(tok) => playArticleFrom(s.start + tok, beat.loop, article)}
                          />
                        </article>
                      );
                    })}
                  </div>
                  {articleQ && (
                    <>
                      <p className="article-q-label">{tr("readQ")} {articleQIndex + 1}/{article.questions.length}</p>
                      <p>{articleQ.q}</p>
                      {gloss(articleQ.q_zh) ? <p className="beat-native on mt-1">{articleQ.q_zh}</p> : null}
                      {choices(articleQ)}
                      {review(articleQ)}
                    </>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 shrink-0">
                  <button className="btn btn-primary" disabled={!articleQ || drillChecked} onClick={() => checkDrill("articles", articleQ)}>{tr("check")}{hk("primary", () => checkDrill("articles", articleQ), !articleQ || drillChecked)}</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={advanceArticle}>
                    {drillChecked && articleQIndex < (article.questions || []).length - 1 ? tr("nextQuestion") : tr("newArticle")}{hk("next", advanceArticle, busy)}
                  </button>
                </div>
                <div className="story-tools mt-2">
                  <button className="btn btn-line btn-mini" onClick={() => playArticleFrom(0, null, article)}>{tr("listenArticle")}{hk("listen", () => playArticleFrom(0, null, article))}</button>
                  <button className="btn btn-ghost btn-mini" onClick={() => resetTrack()}>{tr("stop")}{hk("stop", () => resetTrack())}</button>
                  <button className="btn btn-ghost btn-mini" onClick={() => setShowZh((v) => !v)}>{showZh ? tr("hideZh") : tr("showZh")}{hk("zh", () => setShowZh((v) => !v))}</button>
                </div>
              </>
            )}
            {!article && (
              <button className="btn btn-accent w-full mt-3 shrink-0" disabled={busy} onClick={() => nextArticle(true)}>{busy ? "…" : tr("newArticle")}{hk("fresh", () => nextArticle(true), busy)}</button>
            )}
            {err && <p className="notice mt-2 shrink-0">{err}</p>}
          </section>
        )}

        {tab === "translate" && (
          <section className="panel">
            <h2>{tr("translate")}</h2>
            <p className="text-sm text-[var(--mute)] mt-1">{tr("lookupHint")}</p>
            <div className="scroll-pane mt-2">
              {!hit && <p className="empty-pane">{tr("lookupEmpty")}</p>}
              {hit && (
                <>
                  <div className="lookup-block is-first">
                    <div className="lookup-head">
                      <span className="lookup-k">{tr("source")}</span>
                      <button type="button" className="btn btn-ghost btn-mini" onClick={() => playLine("translate-query", hit.query, hit.query_lang)}>{tr("listen")}</button>
                    </div>
                    <BeatLine
                      lang={hit.query_lang}
                      tokens={qTokens}
                      joiner={isCjk(hit.query_lang) ? "" : " "}
                      active={trackId === "translate-query" ? highlight : -1}
                      fromHere={tr("fromHere")}
                      onToken={(tok) => playTokens("translate-query", hit.query, qTokens, tok, null, speechOf(hit.query_lang))}
                    />
                  </div>
                  <div className="lookup-block">
                    <div className="lookup-head">
                      <span className="lookup-k">{tr("meaning")}</span>
                      <button type="button" className="btn btn-line btn-mini" onClick={() => playLine("translate-hit", hit.translation, hit.translation_lang)}>{tr("listen")}</button>
                    </div>
                    <BeatLine
                      lang={hit.translation_lang}
                      className="beat-hero"
                      tokens={tTokens}
                      joiner={isCjk(hit.translation_lang) ? "" : " "}
                      active={trackId === "translate-hit" ? highlight : -1}
                      fromHere={tr("fromHere")}
                      onToken={(tok) => playTokens("translate-hit", hit.translation, tTokens, tok, null, speechOf(hit.translation_lang))}
                    />
                    {hit.reading ? <p className="lookup-read">{tr("readingLabel")} {hit.reading}</p> : null}
                  </div>
                  {hit.example ? (
                    <div className="lookup-block">
                      <div className="lookup-head">
                        <span className="lookup-k">{tr("sample")}</span>
                        <button type="button" className="btn btn-ghost btn-mini" onClick={() => playLine("translate-ex", hit.example, exLang)}>{tr("listen")}</button>
                      </div>
                      <BeatLine
                        tokens={hitExTokens}
                        joiner={isCjk(exLang) ? "" : " "}
                        active={trackId === "translate-ex" ? highlight : -1}
                        native={gloss(hit.example_zh)}
                        nativeRatio={trackId === "translate-ex" ? zhRatio(highlight, hitExTokens.length) : 0}
                        fromHere={tr("fromHere")}
                        onToken={(tok) => playTokens("translate-ex", hit.example, hitExTokens, tok, null, speechOf(exLang))}
                      />
                    </div>
                  ) : null}
                  {hit.why ? <p className="fix-why mt-3">{hit.why}</p> : null}
                </>
              )}
            </div>
            {err && <p className="notice mt-1">{err}</p>}
            <form
              className="lookup-form"
              onSubmit={(e) => {
                e.preventDefault();
                lookupTranslate();
              }}
            >
              <textarea
                value={translateQuery}
                onChange={(e) => setTranslateQuery(e.target.value)}
                className="field"
                rows={2}
                placeholder={tr("lookupPh")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    lookupTranslate();
                  }
                }}
              />
              <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "…" : tr("lookup")}{hk("primary", lookupTranslate, busy)}</button>
            </form>
          </section>
        )}

        {tab === "vocab" && canAccess(user, "vocab") && (
          <section className="panel">
            <h2>{tr("review")}</h2>
            {meter(vocabStats)}
            {v && (
              <>
                <div className="scroll-pane flex flex-col justify-center">
                  <BeatLine
                    className="beat-hero"
                    tokens={vocabTokens}
                    joiner={joiner}
                    active={trackId === "vocab-word" ? highlight : -1}
                    native={drillChecked ? gloss(v.hint) : ""}
                    nativeRatio={drillChecked && trackId === "vocab-word" ? zhRatio(highlight, vocabTokens.length) : 0}
                    fromHere={tr("fromHere")}
                    onToken={(tok) => playTokens("vocab-word", v.word, vocabTokens, tok, null)}
                  />
                  {choices(v)}
                  {review(v)}
                  {drillChecked && showAns && (
                    <div className="mt-4">
                      <BeatLine
                        tokens={vocabSentTokens}
                        joiner={joiner}
                        active={trackId === "vocab-sent" ? highlight : -1}
                        native={gloss(v.sentence_zh)}
                        nativeRatio={trackId === "vocab-sent" ? zhRatio(highlight, vocabSentTokens.length) : 0}
                        fromHere={tr("fromHere")}
                        onToken={(tok) => playTokens("vocab-sent", v.sentence, vocabSentTokens, tok, null)}
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 shrink-0">
                  <button className="btn btn-primary" disabled={drillChecked} onClick={() => checkDrill("vocab", v)}>{tr("check")}{hk("primary", () => checkDrill("vocab", v), drillChecked)}</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={() => nextVocab(true)}>{tr("next")}{hk("next", () => nextVocab(true), busy)}</button>
                  <button className="btn btn-ghost" onClick={() => playTokens("vocab-word", v.word, vocabTokens, 0, null)}>{tr("listen")}{hk("listen", () => playTokens("vocab-word", v.word, vocabTokens, 0, null))}</button>
                </div>
                {drillChecked && (
                  <button className="btn btn-ghost w-full mt-2 shrink-0" onClick={() => setShowAns(true)}>{tr("reveal")}{hk("reveal", () => setShowAns(true))}</button>
                )}
              </>
            )}
            {err && <p className="notice mt-2 shrink-0">{err}</p>}
          </section>
        )}

        {tab === "examples" && canAccess(user, "examples") && (
          <section className="panel">
            <h2>{tr("drill")}</h2>
            {meter(exampleStats)}
            {ex && (
              <>
                <div className="scroll-pane">
                  <BeatLine
                    tokens={exampleTokens}
                    joiner={joiner}
                    active={trackId === "example" ? highlight : -1}
                    native={drillChecked ? gloss(ex.sentence_zh) : ""}
                    nativeRatio={drillChecked && trackId === "example" ? zhRatio(highlight, exampleTokens.length) : 0}
                    fromHere={tr("fromHere")}
                    onToken={(tok) => playTokens("example", ex.sentence, exampleTokens, tok, null)}
                  />
                  {choices(ex)}
                  {review(ex)}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 shrink-0">
                  <button className="btn btn-primary" disabled={drillChecked} onClick={() => checkDrill("examples", ex)}>{tr("check")}{hk("primary", () => checkDrill("examples", ex), drillChecked)}</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={() => nextExample(true)}>{tr("next")}{hk("next", () => nextExample(true), busy)}</button>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2 shrink-0">
                  <button className="btn btn-line" onClick={() => playTokens("example", ex.sentence, exampleTokens, 0, null)}>{tr("listen")}{hk("listen", () => playTokens("example", ex.sentence, exampleTokens, 0, null))}</button>
                  <button className={`btn ${beat.loop && trackId === "example" ? "btn-line" : "btn-ghost"}`} onClick={() => playTokens("example", ex.sentence, exampleTokens, 0, [0, exampleTokens.length - 1])}>{tr("loop")}{hk("loop", () => playTokens("example", ex.sentence, exampleTokens, 0, [0, exampleTokens.length - 1]))}</button>
                </div>
              </>
            )}
            {err && <p className="notice mt-2 shrink-0">{err}</p>}
          </section>
        )}

        {tab === "scenes" && canAccess(user, "scenes") && (
          <section className="panel">
            <h2>{tr("scene")}</h2>
            {meter(sceneStats)}
            {scene && (
              <>
                <div className="scroll-pane">
                  <p className="display mt-2">{scene.title}</p>
                  {gloss(scene.title_zh) ? <p className="text-sm text-[var(--mute)]">{scene.title_zh}</p> : null}
                  <p className="text-sm text-[var(--mute)] mt-2">{tr("sceneAsk")}</p>
                  {choices(scene)}
                  {review(scene)}
                  {drillChecked && (
                    <div className="mt-3">
                      <BeatLine
                        tokens={sceneTokens}
                        joiner={joiner}
                        active={trackId === "scene" ? highlight : -1}
                        native={gloss(scene.prompt_zh)}
                        nativeRatio={trackId === "scene" ? zhRatio(highlight, sceneTokens.length) : 0}
                        fromHere={tr("fromHere")}
                        onToken={(tok) => playTokens("scene", scene.prompt, sceneTokens, tok, null)}
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 shrink-0">
                  <button className="btn btn-primary" disabled={drillChecked} onClick={() => checkDrill("scenes", scene)}>{tr("check")}{hk("primary", () => checkDrill("scenes", scene), drillChecked)}</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={() => nextScene(true)}>{tr("next")}{hk("next", () => nextScene(true), busy)}</button>
                </div>
                {drillChecked && (
                  <button className="btn btn-ghost w-full mt-2 shrink-0" onClick={() => playTokens("scene", scene.prompt, sceneTokens, 0, null)}>{tr("listen")}{hk("listen", () => playTokens("scene", scene.prompt, sceneTokens, 0, null))}</button>
                )}
              </>
            )}
            {err && <p className="notice mt-2 shrink-0">{err}</p>}
          </section>
        )}

        {tab === "exams" && canAccess(user, "exams") && (
          <section className="panel">
            <h2>{tr("exam")} · {examBoard(lang.code)}</h2>
            <p className="level-equiv">{levelName(levelRow, lang.code)} · {levelEquivLine(levelRow, lang.code)}</p>
            {meter(examStats)}
            {item && (
              <>
                <div className="scroll-pane mt-2">
                  <p>{item.q}</p>
                  {gloss(item.q_zh) ? <p className="beat-native on mt-1">{item.q_zh}</p> : null}
                  {choices(item)}
                  {review(item)}
                  {drillChecked && examAnswer.text ? (
                    <div className="answer-sentence" ref={answerCardRef} role="region" aria-label={tr(examAnswer.filled ? "answerSentence" : "answerOnly")}>
                      <p className="answer-sentence-label">{tr(examAnswer.filled ? "answerSentence" : "answerOnly")}</p>
                      {examAnswer.filled ? (
                        <p className="answer-sentence-pick">{tr("answerPick")}<strong>{examAnswer.answer}</strong></p>
                      ) : null}
                      <BeatLine
                        tokens={examAnswerTokens}
                        joiner={joiner}
                        active={trackId === "examAnswer" ? highlight : -1}
                        fromHere={tr("fromHere")}
                        onToken={(tok) => playTokens("examAnswer", examAnswer.text, examAnswerTokens, tok, null)}
                      />
                      <button type="button" className="btn btn-line answer-sentence-play" onClick={() => playTokens("examAnswer", examAnswer.text, examAnswerTokens, 0, null)}>
                        <span aria-hidden="true">🔊</span> {tr(examAnswer.filled ? "listenAnswer" : "listenAnswerOnly")}{hk("listen", () => playTokens("examAnswer", examAnswer.text, examAnswerTokens, 0, null))}
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 shrink-0">
                  <button className="btn btn-primary" disabled={drillChecked} onClick={() => checkDrill("exams", item)}>{tr("check")}{hk("primary", () => checkDrill("exams", item), drillChecked)}</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={() => nextExam(true)}>{tr("next")}{hk("next", () => nextExam(true), busy)}</button>
                </div>
              </>
            )}
            {err && <p className="notice mt-2 shrink-0">{err}</p>}
          </section>
        )}

        {tab === "saves" && (
          <section className="panel">
            <h2>{tr("saves")}</h2>
            <div className="scroll-pane mt-2 space-y-2">
              <p className="text-sm text-[var(--mute)]">{tr("savesHint")}</p>
              {saves.length === 0 && <p className="empty-pane">{tr("savesEmpty")}</p>}
              {saves.map((row) => (
                <div key={row.id} className="save-row">
                  <button className="btn btn-ghost btn-wrap flex-1" onClick={() => {
                    const packed = openPassage(row);
                    setTab("read");
                    playPassageFrom(0, null, packed);
                  }}>
                    <span>{row.title}</span>
                    {row.title_zh ? <span className="opt-native">{row.title_zh}</span> : null}
                  </button>
                  <button className="btn btn-line btn-mini" onClick={() => setSaves(removeSave(row.id))}>{tr("remove")}</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === "board" && (
          <section className="panel">
            <h2>{tr("board")}</h2>
            <div className="scroll-pane mt-2">
              {(() => {
                const score = computeScore(week);
                const rows = fakeFriends(score.total, user.username);
                return (
                  <>
                    <p className="display text-3xl">{score.total}</p>
                    <p className="text-sm text-[var(--mute)]">{tr("weekScore")} · {week.week}</p>
                    <button className="btn btn-ghost mt-3" onClick={() => setScoreOpen((v) => !v)}>{tr("scoreHow")}{hk("score", () => setScoreOpen((v) => !v))}</button>
                    {scoreOpen && (
                      <ul className="score-bars mt-3">
                        {[
                          ["frequency", tr("freq"), 400],
                          ["duration", tr("dur"), 300],
                          ["diversity", tr("div"), 200],
                          ["streak", tr("streak"), 100],
                        ].map(([key, label, max]) => (
                          <li key={key}>
                            <div className="flex justify-between text-sm"><span>{label}</span><span>{score[key]} / {max}</span></div>
                            <div className="bar"><i style={{ width: `${Math.min(100, (score[key] / max) * 100)}%` }} /></div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <h3 className="display text-sm mt-4">{tr("friends")}</h3>
                    <p className="text-xs text-[var(--mute)]">{tr("friendsHint")}</p>
                    <ul className="mt-2 space-y-2 text-sm">
                      {rows.map((row) => (
                        <li key={row.name} className={`flex justify-between border-b border-[var(--line)] py-1 ${row.me ? "font-bold" : ""}`}>
                          <span>{row.rank}. {row.name}{row.me ? ` · ${tr("you")}` : ""}</span>
                          <span>{row.score}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                );
              })()}
            </div>
          </section>
        )}

        {["vocab", "examples", "scenes", "exams"].includes(tab) && !canAccess(user, tab) && (
          <section className="panel"><h2>{tr("locked")}</h2><p className="mt-2">{tr("xp")} {UNLOCKS.find((u) => u.id === tab)?.xp}</p></section>
        )}
      </main>
      </LearnLangContext.Provider>
      {helpView()}
    </div>
  );
}
