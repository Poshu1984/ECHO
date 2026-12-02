import { Component, useEffect, useRef, useState } from "react";
import { t } from "./i18n.js";
import { MASCOTS } from "./brandMascots.js";
import { COURSES, COURSE_IDS, courseById, faceOf, isCourseId, showsAnswerHint, itemByChar, loadCoursePick, rowOf, saveCoursePick } from "./kidsCourses.js";
import { answer, bandOf, buildQuiz, currentOf, isUnlocked, startRound, starsFor } from "./kidsQuiz.js";
import { clearAllKids, clearProgress, loadProgress, recordRound, recordTrace, saveProgress, totalStars, tracedCount, withBand } from "./kidsProgress.js";
import { strokesFor } from "./kidsTrace.js";
import { HOLD_MS, holdOutcome } from "./kidsHold.js";
import KidsTrace from "./KidsTrace.jsx";
import { chime, hasRecordings, hasVoice, sayIn, sayZh, stopKidsVoice } from "./kidsVoice.js";

// Spoken to children who can't read yet; always Chinese (the native-language
// side of this course), whatever the screen language is.
const SAY_LISTEN = "聽聲音，點出對的字";
const SAY_LOCKED = "先玩前一關喔";

function gateQuestion(rng = Math.random) {
  const a = 6 + Math.floor(rng() * 4);
  const b = 6 + Math.floor(rng() * 4);
  const right = a * b;
  const wrong = new Set();
  while (wrong.size < 3) {
    const d = [-6, -2, 2, 6, 10][Math.floor(rng() * 5)];
    if (right + d > 0) wrong.add(right + d);
  }
  const options = [right, ...wrong].sort(() => rng() - 0.5);
  return { text: `${a} × ${b} = ?`, right, options };
}

// Parental gate (the common pattern in kids' apps): a grown-up question
// between the child and anything that leaves kids mode or changes settings.
function ParentGate({ kt, onPass, onClose }) {
  const [q] = useState(() => gateQuestion());
  return (
    <div className="kids-gate" role="dialog" aria-modal="true" aria-labelledby="kids-gate-title">
      <div className="kids-gate-card">
        <h2 id="kids-gate-title" className="kids-gate-title">{kt("kidsGateTitle")}</h2>
        <p className="kids-gate-q">{q.text}</p>
        <div className="kids-gate-opts">
          {q.options.map((n) => (
            <button key={n} type="button" className="kids-chip" onClick={() => (n === q.right ? onPass() : onClose(true))}>{n}</button>
          ))}
        </div>
        <button type="button" className="kids-chip ghost" onClick={() => onClose(false)}>{kt("kidsGateCancel")}</button>
      </div>
    </div>
  );
}

function Shape({ tag, attrs }) {
  const Tag = tag;
  return <Tag {...attrs} />;
}

// The course's partner (Nami for Japanese; the main character Koto until a
// Korean partner is designed) with one of the three CI looks.
export function KidsMascot({ look = "hello", size = 120, talking = false, who = "nami" }) {
  const data = MASCOTS[who] || MASCOTS.nami;
  const pose = data.looks[look] || data.looks.hello;
  return (
    <svg className={`kids-mascot ${talking ? "is-talking" : ""}`} viewBox={data.viewBox} width={size} height={size * 1.125} aria-hidden="true">
      <g className="char">
        {pose.body.map((s, i) => <Shape key={`b${i}`} {...s} />)}
        <g className="char-eyes">{pose.eyes.map((s, i) => <Shape key={`e${i}`} {...s} />)}</g>
        <Shape {...pose.mouth} />
      </g>
    </svg>
  );
}

function Stars({ n, label }) {
  return (
    <span className="kids-stars" aria-label={`${n} ${label}`}>
      {[0, 1, 2].map((i) => <span key={i} className={i < n ? "on" : ""} aria-hidden="true">★</span>)}
    </span>
  );
}

function WordLine({ kana, lang }) {
  const chars = [...kana.word];
  return (
    <span lang={lang} className="kids-word">
      {chars.map((c, i) => <span key={i} className={i === kana.at ? "hit" : ""}>{c}</span>)}
    </span>
  );
}

function HoldButton({ label, sub, more, hint, onDone }) {
  const [pct, setPct] = useState(0);
  const [nudge, setNudge] = useState(false);
  const timer = useRef(null);
  const nudgeTimer = useRef(null);
  const started = useRef(0);
  const stop = () => {
    if (timer.current) cancelAnimationFrame(timer.current);
    timer.current = null;
    setPct(0);
  };
  // Let go early: say "keep holding" instead of silently doing nothing.
  const release = () => {
    if (!timer.current) return;
    const outcome = holdOutcome(performance.now() - started.current);
    stop();
    if (outcome === "tooShort") {
      setNudge(true);
      clearTimeout(nudgeTimer.current);
      nudgeTimer.current = setTimeout(() => setNudge(false), 2500);
    }
  };
  const tick = () => {
    const p = Math.min(1, (performance.now() - started.current) / HOLD_MS);
    setPct(p);
    if (p >= 1) {
      stop();
      setNudge(false);
      onDone();
      return;
    }
    timer.current = requestAnimationFrame(tick);
  };
  const start = () => {
    if (timer.current) return;
    started.current = performance.now();
    timer.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => {
    if (timer.current) cancelAnimationFrame(timer.current);
    clearTimeout(nudgeTimer.current);
  }, []);
  return (
    <button
      type="button"
      className={`kids-hold ${nudge ? "nudge" : ""}`}
      aria-label={sub ? `${label}（${sub}）` : label}
      title={hint}
      onPointerDown={(e) => {
        // Keep receiving this finger's events even if it slides a little off
        // the small button while holding.
        try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
        start();
      }}
      onPointerUp={release}
      onPointerCancel={stop}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") release(); }}
      style={{ "--hold": pct }}
    >
      <span aria-hidden="true">↩</span>
      <span className="kids-hold-label">{label}{sub ? <small className="kids-hold-sub" aria-live="polite">{nudge && more ? more : sub}</small> : null}</span>
    </button>
  );
}

// If anything in kids mode ever crashes, show a way back instead of a blank
// screen (kids mode reopens on reload, so a blank screen would stick).
class KidsBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { broken: false };
  }

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    const kt = this.props.kt;
    return (
      <div className="kids-shell" data-screen="error">
        <main className="kids-main kids-center">
          <KidsMascot look="focus" size={120} />
          <p className="kids-h2" role="alert">{kt("kidsCrash")}</p>
          <button type="button" className="kids-go" onClick={() => { stopKidsVoice(); this.props.onExit(); }}>{kt("kidsCrashExit")}</button>
        </main>
      </div>
    );
  }
}

export default function KidsModeSafe(props) {
  const lang = props.ui === "zh" ? "zh" : "en";
  return (
    <KidsBoundary kt={(k) => t(lang, k)} onExit={props.onExit}>
      <KidsMode {...props} />
    </KidsBoundary>
  );
}

function KidsMode({ ui, onExit }) {
  const lang = ui === "zh" ? "zh" : "en";
  const kt = (k) => t(lang, k);
  const [courseId, setCourseId] = useState(loadCoursePick);
  const course = courseById(courseId);
  const [progress, setProgress] = useState(() => loadProgress(undefined, course));
  const [screen, setScreen] = useState("map");
  const [rowId, setRowId] = useState(course.rows[0].id);
  const [learnAt, setLearnAt] = useState(0);
  const [round, setRound] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [note, setNote] = useState("");
  const [parentOpen, setParentOpen] = useState(false);
  const [voiceOk, setVoiceOk] = useState(true);
  const [recorded, setRecorded] = useState(false);
  const [gate, setGate] = useState(null);
  const [shakeRow, setShakeRow] = useState("");
  const timers = useRef([]);
  // Bumped whenever the child leaves a screen or a grown-up gate opens, so
  // sounds scheduled for the old screen never play.
  const epoch = useRef(0);
  const gateOpen = useRef(false);
  const gateLockedUntil = useRef(0);
  const skipSave = useRef(false);
  const band = bandOf(progress.band);
  const row = rowOf(course, rowId) || course.rows[0];
  const L = course.lang;

  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = () => { epoch.current += 1; timers.current.forEach(clearTimeout); timers.current = []; };
  const canHear = recorded || voiceOk;

  useEffect(() => {
    if (skipSave.current) { skipSave.current = false; return; }
    saveProgress(progress, undefined, course);
  }, [progress, course]);
  useEffect(() => () => { stopKidsVoice(); timers.current.forEach(clearTimeout); }, []);
  // Every new screen starts at the top (e.g. the sticker page opened from
  // the bottom of the map).
  useEffect(() => {
    try {
      window.scrollTo?.(0, 0);
      document.querySelectorAll(".kids-shell, .kids-main").forEach((el) => { el.scrollTop = 0; });
    } catch { /* ignore */ }
  }, [screen]);
  useEffect(() => {
    let gone = false;
    setRecorded(false);
    hasRecordings(course).then((yes) => { if (!gone) setRecorded(yes); });
    return () => { gone = true; };
  }, [course]);
  useEffect(() => {
    setVoiceOk(true);
    const check = () => setVoiceOk(hasVoice(course));
    // Voices often load a moment after start; give them time before warning.
    const first = setTimeout(check, 800);
    const s = typeof window !== "undefined" ? window.speechSynthesis : null;
    s?.addEventListener?.("voiceschanged", check);
    return () => { clearTimeout(first); s?.removeEventListener?.("voiceschanged", check); };
  }, [course]);

  async function play(text, opts) {
    if (gateOpen.current) return;
    const via = await sayIn(course, text, opts);
    if (via === "file" || via === "device") setVoiceOk(true);
  }

  function goMap() {
    stopKidsVoice();
    clearTimers();
    setRound(null);
    setFeedback("");
    setScreen("map");
  }

  // Switch letter course. Each course keeps its own stars; the age group
  // carries over so a grown-up is not asked twice.
  function switchCourse(id) {
    if (id === courseId || !isCourseId(id)) return;
    stopKidsVoice();
    clearTimers();
    const next = courseById(id);
    const loaded = loadProgress(undefined, next);
    const ready = loaded.band ? loaded : withBand(loaded, progress.band, next);
    if (ready !== loaded) saveProgress(ready, undefined, next);
    skipSave.current = true;
    setProgress(ready);
    setCourseId(id);
    saveCoursePick(id);
    setRowId(next.rows[0].id);
    setRound(null);
    setFeedback("");
    setNote("");
    setParentOpen(false);
    setScreen("map");
  }

  function openRow(id) {
    if (!isUnlocked(id, progress, course)) {
      setNote(kt(course.text.locked));
      setShakeRow(id);
      later(() => setShakeRow(""), 400);
      if (band.id === "little") sayZh(SAY_LOCKED);
      return;
    }
    setNote("");
    setRowId(id);
    setLearnAt(0);
    setScreen("learn");
    const first = rowOf(course, id).kana[0];
    play(first.k);
  }

  // Finger tracing for the letter on the card (only courses with stroke data).
  function openTrace() {
    stopKidsVoice();
    clearTimers();
    setScreen("trace");
  }

  function backToCard() {
    stopKidsVoice();
    clearTimers();
    setScreen("learn");
  }

  function showKana(i) {
    setLearnAt(i);
    play(row.kana[i].k);
  }

  function startQuiz() {
    const r = startRound(buildQuiz(rowId, progress, band.id, Math.random, course));
    setRound(r);
    setFeedback("");
    setScreen("quiz");
    const q = currentOf(r);
    if (!q || !canHear) return; // picture mode: nothing to play
    if (band.id === "little") {
      const mine = epoch.current;
      sayZh(SAY_LISTEN).then((via) => {
        if (mine !== epoch.current) return;
        later(() => play(q.target), via === "none" ? 200 : 300);
      });
    } else {
      later(() => play(q.target), 200);
    }
  }

  function pick(ch) {
    if (!round || feedback === "ok") return;
    const { state, correct } = answer(round, ch);
    if (!correct) {
      setRound(state);
      setFeedback("again");
      chime("again");
      const q = currentOf(state);
      if (q && canHear) later(() => play(q.target), 450);
      return;
    }
    setFeedback("ok");
    chime("ok");
    setRound(state);
    later(() => {
      setFeedback("");
      if (state.done) {
        const stars = starsFor(state);
        setProgress((p) => recordRound(p, rowId, state, stars, course));
        setScreen("done");
        return;
      }
      const q = currentOf(state);
      if (q && canHear) play(q.target);
    }, 900);
  }

  function nextRowId() {
    const idx = course.rows.findIndex((r) => r.id === rowId);
    return course.rows[idx + 1]?.id || "";
  }

  function askParent(action) {
    if (Date.now() < gateLockedUntil.current) {
      setNote(kt("kidsGateWait"));
      return;
    }
    clearTimers();
    stopKidsVoice();
    gateOpen.current = true;
    setGate(() => action);
  }

  function closeGate(wrong) {
    gateOpen.current = false;
    // A wrong answer locks the gate for a while, so guessing doesn't work.
    if (wrong) {
      gateLockedUntil.current = Date.now() + 30000;
      setNote(kt("kidsGateWait"));
    }
    setGate(null);
  }

  const gateView = gate ? (
    <ParentGate
      kt={kt}
      onClose={(wrong) => closeGate(wrong === true)}
      onPass={() => { const act = gate; closeGate(false); act(); }}
    />
  ) : null;

  function chooseBand(id) {
    setProgress((p) => withBand(p, id, course));
    setParentOpen(false);
  }

  const header = (
    <header className="kids-top">
      {screen !== "map" ? (
        <button
          type="button"
          className="kids-round-btn"
          onClick={screen === "trace" ? backToCard : goMap}
          aria-label={screen === "trace" ? kt("kidsTraceBack") : kt("kidsBack")}
        >
          <span aria-hidden="true">←</span>
        </button>
      ) : <span className="kids-total" aria-label={`${totalStars(progress)} ${kt("kidsStars")}`}>★ {totalStars(progress)}</span>}
      <h1 className="kids-title">{progress.band ? kt(course.text.title) : kt("kidsEntry")}</h1>
      <HoldButton label={kt("kidsExitHold")} sub={kt("kidsExitHoldSub")} more={kt("kidsExitHoldMore")} hint={kt("kidsExitHint")} onDone={() => askParent(() => { stopKidsVoice(); onExit(); })} />
      {screen !== "map" && note ? <p className="kids-note kids-note-top" role="status">{note}</p> : null}
    </header>
  );

  if (!progress.band) {
    return (
      <div className="kids-shell" data-course={course.id} data-screen="band">
        {header}
        {gateView}
        <main className="kids-main kids-center">
          <KidsMascot look="hello" size={140} who="koto" />
          <h2 className="kids-h2">{kt("kidsBandAsk")}</h2>
          <div className="kids-band-grid">
            <button type="button" className="kids-band" onClick={() => chooseBand("little")}>
              <span className="kids-band-age">{kt("kidsBandLittle")}</span>
              <span className="kids-band-hint">{kt("kidsBandLittleHint")}</span>
            </button>
            <button type="button" className="kids-band" onClick={() => chooseBand("big")}>
              <span className="kids-band-age">{kt("kidsBandBig")}</span>
              <span className="kids-band-hint">{kt("kidsBandBigHint")}</span>
            </button>
          </div>
          <p className="kids-privacy">{kt("kidsPrivacy")}</p>
        </main>
      </div>
    );
  }

  if (screen === "learn") {
    const kana = row.kana[learnAt];
    const tip = course.tips[kana.k];
    const last = learnAt >= row.kana.length - 1;
    return (
      <div className="kids-shell" data-course={course.id} data-screen="learn">
        {header}
        {gateView}
        <main className="kids-main kids-center">
          <p className="kids-step" aria-live="polite">{row.label} · {learnAt + 1} / {row.kana.length}</p>
          <button type="button" className={`kids-kana-big ${course.pairCase ? "pair" : ""}`} lang={L} onClick={() => play(kana.k)} aria-label={`${kana.k}（${kana.r}）`}>
            {course.pairCase ? <span className="kids-kana-pair">{kana.k}<span className="kids-kana-low">{kana.r}</span></span> : kana.k}
          </button>
          {band.romaji && kana.jamo ? (
            <p className="kids-jamo" lang={L} aria-label={`${kt("kidsJamo")}：${kana.jamo.join(" + ")}（${kana.r}）${kana.jamo[0] === "ㅇ" ? `，ㅇ ${kt("kidsSilent")}` : ""}`}>
              {kana.jamo.map((j, i) => {
                const silent = i === 0 && j === "ㅇ";
                return (
                  <span key={i} className="jamo-cell">
                    {i ? <span className="plus" aria-hidden="true">+</span> : null}
                    <span className={`part ${silent ? "silent" : ""}`}>{j}{silent ? <small lang={lang}>{kt("kidsSilent")}</small> : null}</span>
                  </span>
                );
              })}
              <span className="kids-romaji kids-romaji-side" lang="en" title={kt(course.text.roman)}>{kana.r}</span>
            </p>
          ) : null}
          {band.romaji && !kana.jamo && !course.pairCase ? <p className="kids-romaji" title={kt(course.text.roman)}>{kana.r}</p> : null}
          <button type="button" className="kids-pic" onClick={() => play(kana.word)} aria-label={`${kana.word}（${lang === "zh" ? kana.zh : kana.en}）`}>
            <span className="kids-emoji" aria-hidden="true">{kana.pic}</span>
            <WordLine kana={kana} lang={L} />
            <span className="kids-gloss">{lang === "zh" ? kana.zh : kana.en}</span>
          </button>
          {strokesFor(course, kana.k) ? (
            <button type="button" className="kids-chip kids-trace-open" onClick={openTrace}>
              <span aria-hidden="true">✍️</span> {kt("kidsTrace")}
              {progress.traced[kana.k] ? <span className="kids-trace-got"><span aria-hidden="true">🏅</span><span className="sr-only">（{kt("kidsStickerGot")}）</span></span> : null}
            </button>
          ) : null}
          {!canHear ? <p className="kids-warn" role="status">{kt(course.text.noVoice)}</p> : null}
          {tip ? (
            <details className="kids-tip">
              <summary>{kt("kidsTipTitle")}</summary>
              <p>{tip[lang]}</p>
              {course.lang === "en" ? <p className="kids-parent-small">{kt("kidsTipIpa")}</p> : null}
            </details>
          ) : null}
          <div className="kids-row-btns">
            <button type="button" className="kids-round-btn" disabled={learnAt === 0} onClick={() => showKana(learnAt - 1)} aria-label="←">
              <span aria-hidden="true">←</span>
            </button>
            {last ? (
              <button type="button" className="kids-go" onClick={startQuiz}>{kt("kidsStartQuiz")}</button>
            ) : (
              <button type="button" className="kids-go" onClick={() => showKana(learnAt + 1)}>{kt("kidsNext")} →</button>
            )}
          </div>
        </main>
      </div>
    );
  }

  if (screen === "trace") {
    const kana = row.kana[learnAt];
    const strokes = strokesFor(course, kana.k);
    if (strokes) {
      return (
        <div className="kids-shell" data-course={course.id} data-screen="trace">
          {header}
          {gateView}
          <KidsTrace
            key={kana.k}
            ch={kana.k}
            strokes={strokes}
            bandId={band.id}
            kt={kt}
            lang={lang}
            L={L}
            onSay={(text) => play(text)}
            onSayZh={(text) => { if (!gateOpen.current) sayZh(text); }}
            onChime={(kind) => { if (!gateOpen.current) chime(kind); }}
            onBack={backToCard}
            onNext={learnAt < row.kana.length - 1 ? () => { stopKidsVoice(); clearTimers(); setLearnAt(learnAt + 1); } : null}
            mascot={<KidsMascot look="celebrate" size={72} who={course.mascot} />}
            onDone={(ch) => {
              const isNew = !progress.traced[ch];
              setProgress((p) => recordTrace(p, ch, course));
              return isNew;
            }}
          />
        </div>
      );
    }
  }

  if (screen === "stickers") {
    return (
      <div className="kids-shell" data-course={course.id} data-screen="stickers">
        {header}
        {gateView}
        <main className="kids-main kids-center">
          <h2 className="kids-h2">🏅 {kt("kidsStickers")} {tracedCount(progress)} / {course.all.length}</h2>
          <p className="kids-step">{kt("kidsStickerHint")}</p>
          <ul className="kids-stickers">
            {course.all.map((k) => {
              const got = Boolean(progress.traced[k.k]);
              return (
                <li key={k.k}>
                  <button
                    type="button"
                    lang={L}
                    className={`kids-sticker ${got ? "got" : ""}`}
                    aria-label={got ? k.k : `${k.k}（${kt("kidsStickerLocked")}）`}
                    onClick={() => (got ? play(k.k) : null)}
                    aria-disabled={!got}
                  >
                    {k.k}
                  </button>
                </li>
              );
            })}
          </ul>
        </main>
      </div>
    );
  }

  if (screen === "quiz" && round) {
    const q = currentOf(round);
    const shown = q || round.queue[round.queue.length - 1];
    const answered = feedback === "ok";
    const asked = Math.min(round.at + (answered ? 0 : 1), round.queue.length);
    const target = itemByChar(course, shown.target);
    return (
      <div className="kids-shell" data-course={course.id} data-screen="quiz">
        {header}
        {gateView}
        <main className="kids-main kids-center">
          <div className="kids-progress" role="progressbar" aria-valuemin={0} aria-valuemax={round.queue.length} aria-valuenow={round.at}>
            <span style={{ width: `${(round.at / round.queue.length) * 100}%` }} />
          </div>
          <div className="kids-ask">
            <KidsMascot look={answered ? "celebrate" : "focus"} size={96} who={course.mascot} />
            {canHear ? (
              <button type="button" className="kids-listen" onClick={() => play(shown.target)} aria-label={kt("kidsListenAgain")}>
                <span aria-hidden="true">🔊</span>
              </button>
            ) : (
              <span className="kids-picture-wrap">
                <span className="kids-listen kids-picture" role="img" aria-label={lang === "zh" ? target.zh : target.en}>{target.pic}</span>
                <span lang={L} className="kids-word" aria-hidden="true">
                  {[...target.word].map((c, i) => <span key={i} className={i === target.at ? "blank" : ""}>{i === target.at && !answered ? "□" : c}</span>)}
                </span>
              </span>
            )}
          </div>
          <p className="kids-prompt">{canHear ? kt("kidsListenPick") : kt("kidsPicturePick")} <span className="sr-only">({asked} / {round.queue.length})</span></p>
          <div className={`kids-choices n${shown.options.length}`}>
            {shown.options.map((ch) => {
              const wrong = round.wrongPicks.includes(ch);
              const right = answered && ch === shown.target;
              return (
                <button
                  key={ch}
                  type="button"
                  lang={L}
                  className={`kids-choice ${wrong ? "wrong" : ""} ${right ? "right" : ""}`}
                  disabled={wrong || answered}
                  aria-label={faceOf(course, ch, band.id)}
                  onClick={() => pick(ch)}
                >
                  {faceOf(course, ch, band.id)}
                </button>
              );
            })}
          </div>
          <p className={`kids-feedback ${feedback}`} role="status" aria-live="polite">
            {feedback === "ok" ? kt("kidsGreat") : feedback === "again" ? kt("kidsTryAgain") : " "}
            {answered && band.romaji && target && showsAnswerHint(course, target) ? <span className="kids-romaji-inline"> {target.k} = {target.r}</span> : null}
          </p>
          {!canHear ? <p className="kids-warn" role="status">{kt(course.text.noVoiceQuiz)}</p> : null}
        </main>
      </div>
    );
  }

  if (screen === "done") {
    const stars = progress.rows[rowId]?.stars || 0;
    const next = nextRowId();
    return (
      <div className="kids-shell" data-course={course.id} data-screen="done">
        {header}
        {gateView}
        <main className="kids-main kids-center">
          <KidsMascot look="celebrate" size={160} who={course.mascot} />
          <h2 className="kids-h2" role="status">{kt(course.text.done)}</h2>
          <Stars n={round ? starsFor(round) : stars} label={kt("kidsStars")} />
          <div className="kids-row-btns">
            <button type="button" className="kids-go ghost" onClick={goMap}>{kt("kidsBack")}</button>
            {next ? <button type="button" className="kids-go" lang={L} onClick={() => openRow(next)}>{rowOf(course, next).label} →</button> : null}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="kids-shell" data-course={course.id} data-screen="map">
      {header}
      {gateView}
      <main className="kids-main">
        <div className="kids-courses" role="group" aria-label={kt("kidsCoursePick")}>
          {COURSE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={`kids-course ${id === courseId ? "on" : ""}`}
              aria-pressed={id === courseId}
              onClick={() => switchCourse(id)}
            >
              <span className="kids-course-badge" lang={COURSES[id].lang} aria-hidden="true">{COURSES[id].badge}</span>
              <span className="kids-course-name">{kt(COURSES[id].text.name)}</span>
              <span className="kids-course-stars" aria-hidden="true">★ {id === courseId ? totalStars(progress) : totalStars(loadProgress(undefined, COURSES[id]))}</span>
            </button>
          ))}
        </div>
        <div className="kids-hello">
          <KidsMascot look="hello" size={88} who={course.mascot} />
          <p lang={L} className="kids-hello-kana">{course.hello}</p>
        </div>
        <ol className="kids-map">
          {course.rows.map((r) => {
            const open = isUnlocked(r.id, progress, course);
            const stars = progress.rows[r.id]?.stars || 0;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={`kids-tile ${open ? "" : "locked"} ${stars ? "done" : ""} ${shakeRow === r.id ? "shake" : ""}`}
                  onClick={() => openRow(r.id)}
                  aria-disabled={!open}
                  aria-label={`${r.label}${open ? "" : `（${kt(course.text.locked)}）`}`}
                >
                  <span lang={L} className="kids-tile-kana">{r.kana[0].k}</span>
                  <span lang={L} className="kids-tile-label">{r.label}</span>
                  {open ? <Stars n={stars} label={kt("kidsStars")} /> : <span className="kids-stars" aria-hidden="true">&nbsp;</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="kids-note" role="status" aria-live="polite">{note}</p>
        {course.strokes ? (
          <button type="button" className="kids-go ghost kids-sticker-open" onClick={() => { stopKidsVoice(); clearTimers(); setScreen("stickers"); }}>
            <span aria-hidden="true">🏅</span> {kt("kidsStickers")} {tracedCount(progress)} / {course.all.length}
          </button>
        ) : null}
        <section className="kids-parent">
          <button type="button" className="kids-parent-toggle" aria-expanded={parentOpen} onClick={() => (parentOpen ? setParentOpen(false) : askParent(() => setParentOpen(true)))}>
            {kt("kidsParent")}
          </button>
          {parentOpen ? (
            <div className="kids-parent-body">
              <p>{kt("kidsPrivacy")}</p>
              <p>{kt("kidsBandChange")}：
                <button type="button" className={`kids-chip ${band.id === "little" ? "on" : ""}`} aria-pressed={band.id === "little"} onClick={() => chooseBand("little")}>{kt("kidsBandLittle")}</button>
                <button type="button" className={`kids-chip ${band.id === "big" ? "on" : ""}`} aria-pressed={band.id === "big"} onClick={() => chooseBand("big")}>{kt("kidsBandBig")}</button>
              </p>
              <button
                type="button"
                className="kids-chip danger"
                onClick={() => {
                  if (typeof window !== "undefined" && !window.confirm(kt(course.text.clearConfirm))) return;
                  skipSave.current = true;
                  setProgress(clearProgress(undefined, course));
                  setParentOpen(false);
                }}
              >
                {kt(course.text.clear)}
              </button>
              <button
                type="button"
                className="kids-chip danger"
                onClick={() => {
                  if (typeof window !== "undefined" && !window.confirm(kt("kidsClearAllConfirm"))) return;
                  clearAllKids();
                  skipSave.current = true;
                  setProgress(loadProgress(undefined, course));
                  setParentOpen(false);
                }}
              >
                {kt("kidsClearAll")}
              </button>
              <p className="kids-parent-small">{kt("kidsBandPerCourse")}</p>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
