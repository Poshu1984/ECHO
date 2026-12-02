import { useEffect, useMemo, useRef, useState } from "react";
import { strokePath, traceStart, traceStroke } from "./kidsTrace.js";

// Spoken guidance for 3–6 year olds, who can't read the screen (always
// Chinese, like the rest of kids mode).
const SAY = {
  intro: "看我寫一次，然後換你，從綠色圓點開始畫",
  reverse: "方向反了，從綠點開始喔",
  off: "沿著粗粗的線再試一次",
  short: "手指按住，從綠點畫過去",
  helped: "這一筆我們一起寫好了",
};
const DEMO_MS = 700; // per stroke
const WRONG_LINGER_MS = 900;

function fill(text, vars) {
  return Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), text);
}

// Arrow head a little way along the stroke, pointing the way to write.
function arrowAt(stroke) {
  const [x0, y0] = stroke[0];
  const [x1, y1] = stroke[1];
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const d = Math.min(12, len * 0.8);
  const tip = [x0 + ux * d, y0 + uy * d];
  const back = [tip[0] - ux * 5, tip[1] - uy * 5];
  const l = [back[0] - uy * 3.5, back[1] + ux * 3.5];
  const r = [back[0] + uy * 3.5, back[1] - ux * 3.5];
  return `M${l[0].toFixed(1)} ${l[1].toFixed(1)} L${tip[0].toFixed(1)} ${tip[1].toFixed(1)} L${r[0].toFixed(1)} ${r[1].toFixed(1)}`;
}

const asLine = (pts) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

export default function KidsTrace({ ch, strokes, bandId, kt, lang, L, onSay, onSayZh, onChime, onBack, onNext, onDone, mascot }) {
  const paths = useMemo(() => strokes.map((s) => strokePath(s)), [strokes]);
  const [st, setSt] = useState(() => traceStart(strokes));
  const [msg, setMsg] = useState("");
  const [tone, setTone] = useState("");
  // demo: null, or { from, to, key } — strokes [from, to) are being animated.
  const [demo, setDemo] = useState(null);
  // The child's own lines: kept when right, shown faded for a moment when wrong.
  const [mine, setMine] = useState([]);
  const [wrongLine, setWrongLine] = useState(null);
  const [, setFrame] = useState(0);
  const svgRef = useRef(null);
  const titleRef = useRef(null);
  const live = useRef(null); // { id, pts }
  const raf = useRef(0);
  const demoTimer = useRef(0);
  const wrongTimer = useRef(0);
  const little = bandId === "little";

  const stopDemo = () => { clearTimeout(demoTimer.current); setDemo(null); };
  const playDemo = (from, to) => {
    clearTimeout(demoTimer.current);
    setDemo({ from, to, key: Date.now() });
    demoTimer.current = setTimeout(() => setDemo(null), (to - from) * DEMO_MS + 300);
  };

  useEffect(() => {
    titleRef.current?.focus?.({ preventScroll: true });
    // Little ones hear what to do and see the whole letter written once.
    if (little) {
      onSayZh(SAY.intro);
      playDemo(0, strokes.length);
    }
    return () => { clearTimeout(demoTimer.current); clearTimeout(wrongTimer.current); cancelAnimationFrame(raf.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toGrid(e) {
    const r = svgRef.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
  }

  function redraw() {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => { raf.current = 0; setFrame((n) => n + 1); });
  }

  function down(e) {
    if (st.finished) return;
    // A palm or a second finger that got there first and hasn't moved gives
    // way to the new touch.
    if (live.current && live.current.pts.length > 3) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    live.current = { id: e.pointerId, pts: [toGrid(e)] };
    redraw();
  }

  function move(e) {
    const cur = live.current;
    if (!cur || cur.id !== e.pointerId) return;
    const events = e.nativeEvent?.getCoalescedEvents?.() || [];
    if (events.length) events.forEach((ev) => cur.pts.push(toGrid(ev)));
    else cur.pts.push(toGrid(e));
    // Only a real drag interrupts the demo (little ones poke the screen).
    if (demo && cur.pts.length > 4) stopDemo();
    redraw();
  }

  // The letter is done: tell the parent screen (it keeps the sticker) and
  // celebrate a brand-new sticker by name.
  // The sticker needs at least one stroke written by the child; if the app
  // wrote every stroke, the letter is finished but no sticker is given.
  function doneMessage(state) {
    if (state.helped.length >= state.total) return kt("kidsTraceDone");
    const isNew = onDone ? onDone(ch) === true : false;
    return isNew ? fill(kt("kidsStickerNew"), { ch }) : kt("kidsTraceDone");
  }

  function finish(helpedLast, state) {
    setMsg(doneMessage(state));
    setTone("ok");
    onChime("ok");
    onSay(ch);
    if (helpedLast) playDemo(st.at, st.at + 1);
  }

  function up(e) {
    const cur = live.current;
    if (!cur || cur.id !== e.pointerId) return;
    live.current = null;
    redraw();
    const at = st.at;
    const { state, result } = traceStroke(st, cur.pts, strokes, bandId);
    setSt(state);
    if (result === "ok" || result === "helped") {
      if (result === "ok") setMine((m) => [...m, cur.pts]);
      if (state.finished) { finish(result === "helped", state); return; }
      setMsg(kt(result === "ok" ? "kidsTraceOk" : "kidsTraceHelped"));
      setTone(result === "ok" ? "ok" : "");
      if (result === "ok") onChime("ok");
      else {
        playDemo(at, at + 1);
        if (little) onSayZh(SAY.helped);
      }
      return;
    }
    if (result === "short") {
      if (demo) return; // poking during the demo is fine
      setMsg(kt("kidsTraceShort"));
      setTone("");
      if (little) onSayZh(SAY.short);
      return;
    }
    clearTimeout(wrongTimer.current);
    setWrongLine(cur.pts);
    wrongTimer.current = setTimeout(() => setWrongLine(null), WRONG_LINGER_MS);
    setMsg(kt(result === "reverse" ? "kidsTraceReverse" : "kidsTraceOff"));
    setTone("again");
    onChime("again");
    if (little) onSayZh(SAY[result]);
    playDemo(at, at + 1);
  }

  function cancel(e) {
    if (live.current && live.current.id === e.pointerId) {
      live.current = null;
      redraw();
    }
  }

  function helpMe() {
    if (st.finished) return;
    live.current = null;
    const at = st.at;
    const next = { ...st, at: at + 1, misses: 0, helped: [...st.helped, at], finished: at + 1 >= st.total };
    setSt(next);
    playDemo(at, at + 1);
    if (next.finished) {
      setMsg(doneMessage(next));
      setTone("ok");
      onChime("ok");
      onSay(ch);
      return;
    }
    setMsg(kt("kidsTraceHelped"));
    setTone("");
  }

  function again() {
    stopDemo();
    live.current = null;
    setSt(traceStart(strokes));
    setMine([]);
    setWrongLine(null);
    setMsg("");
    setTone("");
    if (little) playDemo(0, strokes.length);
  }

  const showAll = () => playDemo(0, strokes.length);
  const drawing = live.current?.pts || [];
  const inDemo = (i) => demo && i >= demo.from && i < demo.to;

  return (
    <main className="kids-main kids-center kids-trace">
      <h2 className="kids-h2 kids-trace-title" ref={titleRef} tabIndex={-1}>{kt("kidsTraceTitle")} <span lang={L}>{ch}</span></h2>
      <p className="kids-step">
        {fill(kt("kidsTraceStep"), { n: Math.min(st.at + 1, st.total), total: st.total })}
      </p>
      <div className="kids-trace-pad">
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          className={`kids-trace-svg ${st.finished ? "is-done" : ""}`}
          role="img"
          aria-label={fill(kt("kidsTraceLabel"), { ch, total: strokes.length })}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
        >
          <rect x="1" y="1" width="98" height="98" rx="10" className="pad-bg" />
          <path d="M50 4 V96 M4 50 H96" className="pad-cross" />
          {paths.map((d, i) => (
            <path key={`g${i}`} d={d} className="stroke-guide" />
          ))}
          {paths.map((d, i) => (i < st.at && !inDemo(i) ? (
            <path key={`d${i}`} d={d} className={`stroke-done ${st.helped.includes(i) ? "helped" : ""}`} />
          ) : null))}
          {demo ? paths.map((d, i) => (inDemo(i) ? (
            <path
              key={`m${demo.key}-${i}`}
              d={d}
              pathLength="1"
              className="stroke-demo"
              style={{ animationDelay: `${(i - demo.from) * DEMO_MS}ms`, animationDuration: `${DEMO_MS - 80}ms` }}
            />
          ) : null)) : null}
          {!st.finished ? strokes.map((s, i) => (i >= st.at ? (
            <g key={`n${i}`} className={i === st.at ? "start now" : "start later"} aria-hidden="true">
              {i === st.at ? <path d={arrowAt(sampleHead(s))} className="start-arrow" /> : null}
              <circle cx={s[0][0]} cy={s[0][1]} r={i === st.at ? 6 : 4.2} />
              <text x={s[0][0]} y={s[0][1]} dy="0.36em" textAnchor="middle">{i + 1}</text>
            </g>
          ) : null)) : null}
          {mine.map((pts, i) => (pts.length > 1 ? <polyline key={`y${i}`} points={asLine(pts)} className="stroke-mine" /> : null))}
          {wrongLine && wrongLine.length > 1 ? <polyline points={asLine(wrongLine)} className="stroke-wrong" /> : null}
          {drawing.length > 1 ? <polyline points={asLine(drawing)} className="stroke-live" /> : null}
        </svg>
        {st.finished ? <span className="kids-trace-star" aria-hidden="true">★</span> : null}
        {st.finished && mascot ? <div className="kids-trace-cheer">{mascot}</div> : null}
      </div>
      <p className={`kids-feedback ${tone}`} role="status" aria-live="polite">{msg || (st.at === 0 && !st.finished ? kt("kidsTraceHow") : " ")}</p>
      <div className="kids-row-btns">
        {st.finished ? (
          <>
            <button type="button" className="kids-go ghost" onClick={again}>{kt("kidsTraceAgain")}</button>
            {onNext ? (
              <button type="button" className="kids-go" onClick={onNext}>{kt("kidsTraceNext")} <span aria-hidden="true">✍️</span></button>
            ) : (
              <button type="button" className="kids-go" onClick={onBack}>{kt("kidsTraceBack")}</button>
            )}
          </>
        ) : (
          <>
            <button type="button" className="kids-chip" onClick={showAll}>▶ {kt("kidsTraceShow")}</button>
            <button type="button" className="kids-chip ghost" onClick={helpMe}>{kt("kidsTraceHelp")}</button>
          </>
        )}
      </div>
      <p className="kids-parent-small" lang={lang}>{kt("kidsTraceParent")}</p>
    </main>
  );
}

// First two distinct points of the smoothed stroke, for the arrow direction.
function sampleHead(stroke) {
  const a = stroke[0];
  const b = stroke.find((p) => p[0] !== a[0] || p[1] !== a[1]) || [a[0] + 1, a[1]];
  return [a, b];
}
