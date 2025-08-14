import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Wind, Sparkles, Settings, Sun, MoonStar, Info, Heart, Vibrate, Volume2, Music2, RefreshCw, Target, Award, Fish, Droplets, Flower2 } from "lucide-react";

/*********************
 * SOPLA Y CALMA — SUPER EDICIÓN (PWA)
 * Archivo: src/App.jsx
 *********************/

// ===== Helpers
const load = (k, v) => { try { const x = localStorage.getItem(k); return x ? JSON.parse(x) : v; } catch { return v; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const PALETTE = { bg: "#0a0f14", card: "#0f161c", stroke: "#22313a", primary: "#6dd6c2", accent: "#ffd166" };

// ===== Detector de soplido con calibración
function useBlowDetector({ enabled, sensitivity, onCalibrated }) {
  const [level, setLevel] = useState(0);
  const [blowing, setBlowing] = useState(false);
  const [cal, setCal] = useState(load("calibration", { base: 0.08, threshold: 0.16 }));
  const ctxRef = useRef(null), streamRef = useRef(null), rafRef = useRef(0);

  const cleanup = () => {
    cancelAnimationFrame(rafRef.current);
    try { ctxRef.current?.close(); } catch {}
    try { streamRef.current?.getTracks().forEach(t => t.stop()); } catch {}
  };

  const calibrate = async (seconds = 2.5) => {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const ACtx = window.AudioContext || window.webkitAudioContext; const ctx = new ACtx(); ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
      const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(hp).connect(an);
      const data = new Uint8Array(an.frequencyBinCount);
      let sum = 0, n = 0; const start = performance.now();
      const tick = () => {
        an.getByteFrequencyData(data);
        let s = 0; for (let i = 12; i < data.length; i++) s += data[i];
        const avg = s / ((data.length - 12) * 255);
        sum += avg; n++;
        if (performance.now() - start < seconds * 1000) { rafRef.current = requestAnimationFrame(tick); }
        else {
          const base = sum / n;
          const adj = (11 - sensitivity) * 0.012;
          const threshold = Math.min(0.6, Math.max(0.06, base + 0.08 - adj));
          const next = { base, threshold };
          setCal(next); save("calibration", next); onCalibrated?.(next);
          cleanup();
        }
      };
      tick();
      return true;
    } catch (e) { console.warn(e); cleanup(); return false; }
  };

  useEffect(() => {
    if (!enabled) return;
    let stopped = false; (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        streamRef.current = stream;
        const ACtx = window.AudioContext || window.webkitAudioContext; const ctx = new ACtx(); ctxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
        const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(hp).connect(an);
        const data = new Uint8Array(an.frequencyBinCount); let prev = 0;
        const tick = () => {
          if (stopped) return;
          an.getByteFrequencyData(data);
          let s = 0; for (let i = 12; i < data.length; i++) s += data[i];
          const avg = s / ((data.length - 12) * 255);
          const eased = prev * 0.82 + avg * 0.18; prev = eased; setLevel(eased);
          const th = Math.max(0.05, cal.threshold - (sensitivity - 5) * 0.01);
          setBlowing(eased > th);
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) { console.warn("Micrófono", e); }
    })();
    return () => cleanup();
  }, [enabled, sensitivity, cal.threshold]);

  return { level, blowing, calibrate, calibration: cal };
}

// ===== Sonido ambiente
function useAmbientAudio({ kind, volume }) {
  const ctxRef = useRef(null), gainRef = useRef(null);
  useEffect(() => {
    const ACtx = window.AudioContext || window.webkitAudioContext; const ctx = new ACtx();
    const gain = ctx.createGain(); gain.gain.value = volume; gain.connect(ctx.destination);
    const bufSize = 2048; const sp = ctx.createScriptProcessor(bufSize, 1, 1); let last = 0;
    sp.onaudioprocess = (e) => { const out = e.outputBuffer.getChannelData(0); for (let i=0;i<bufSize;i++){ const white = Math.random()*2-1; last = (last + 0.02*white)/1.02; out[i] = last*0.4; } };
    const f = ctx.createBiquadFilter();
    if (kind === "olas") { f.type = "lowpass"; f.frequency.value = 800; }
    if (kind === "lluvia") { f.type = "highpass"; f.frequency.value = 1400; }
    if (kind === "viento") { f.type = "bandpass"; f.frequency.value = 900; f.Q.value = 0.6; }
    sp.connect(f).connect(gain);
    ctxRef.current = ctx; gainRef.current = gain;
    return () => { try { ctx.close(); } catch {} };
  }, []);
  useEffect(() => { if (gainRef.current) gainRef.current.gain.value = volume; }, [volume]);
}

// ===== UI básicos
function TopAppBar({ title, theme, setTheme }) {
  return (
    <div className="sticky top-0 z-40 w-full">
      <div className="h-3 bg-gradient-to-r from-teal-400 to-emerald-400" />
      <div className="flex items-center justify-between px-4 py-3 backdrop-blur-md" style={{ background: "rgba(10,15,20,.6)", borderBottom: `1px solid ${PALETTE.stroke}` }}>
        <div className="flex items-center gap-2 text-white">
          <Sparkles size={18} className="opacity-80" />
          <span className="font-semibold tracking-wide">{title}</span>
        </div>
        <button onClick={() => setTheme(t=> t === "oscuro" ? "claro" : "oscuro")} className="p-2 rounded-xl bg-white/5 active:scale-95 text-white">
          {theme === "oscuro" ? <Sun size={18}/> : <MoonStar size={18}/>}
        </button>
      </div>
    </div>
  );
}

function Meter({ level = 0, label = "Soplido", alt }) {
  const pct = Math.min(100, Math.max(0, Math.round(level * 100)));
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 text-xs text-white/80 mb-1">
        <Wind size={16} /> <span>{label}</span>
        {alt && <span className="ml-2 text-white/60">{alt}</span>}
        <span className="ml-auto text-white/60">{pct}%</span>
      </div>
      <div className="h-3 rounded-full overflow-hidden" style={{ background: "#1a2630", border: `1px solid ${PALETTE.stroke}` }}>
        <motion.div className="h-full" style={{ background: "#6dd6c2" }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 100, damping: 18 }} />
      </div>
    </div>
  );
}

function BigButton({ icon, children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} className="active:scale-95 w-full py-4 rounded-2xl border text-white flex items-center justify-center gap-2" style={{ background: "#12202a", borderColor: PALETTE.stroke, opacity: disabled ? 0.6 : 1 }}>
      {icon}{children}
    </button>
  );
}

// ===== FIGURAS DE ANIMALES — DISEÑO PREMIUM
const Flame = ({ lit = true }) => (
  <g style={{ filter: lit ? "url(#glow)" : "none", opacity: lit ? 1 : 0 }}>
    <motion.ellipse cx="0" cy="-20" rx="7" ry="14" initial={{ scale: 0.95, rotate: -2 }} animate={{ scale:[1,1.08,0.96,1], y:[0,-0.8,0.8,0], rotate:[-2,2,-1.5,0] }} transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }} fill="url(#flameGrad)" />
    <ellipse cx="0" cy="-10" rx="3" ry="6" fill="url(#flameCore)" />
  </g>
);
const Wick = () => <rect x="-1" y="-6" width="2" height="12" fill="#3a3a3a" rx="1" />;

function SparklesFX({ lit }){
  const items = useMemo(()=> Array.from({length: 8}).map((_,i)=> ({
    id: i, x: (Math.random()*10-5), d: 1.6 + Math.random()*1.2, r: 1.5 + Math.random()*1.2, delay: Math.random()*1.2
  })),[]);
  if (!lit) return null;
  return (
    <g>
      {items.map(s => (
        <motion.circle key={s.id} cx={s.x} cy={-80} r={s.r} fill="#ffd7a1" initial={{ opacity:.0, cy:-72 }} animate={{ opacity:[0,.9,0], cy:[-72,-110,-130], r:[s.r,s.r*1.1,s.r*0.8] }} transition={{ duration: s.d, repeat: Infinity, delay: s.delay }} />
      ))}
    </g>
  );
}

function makeArtCandle(name, palette, drawExtras) {
  return {
    name,
    Component: ({ lit }) => (
      <svg viewBox="-70 -120 140 230" width="128" height="176" role="img" aria-label={`Vela ${name}`} className="select-none">
        <defs>
          <radialGradient id="flameCore" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#fff8e1"/><stop offset="100%" stopColor="#ffd166"/></radialGradient>
          <linearGradient id="flameGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffd166"/><stop offset="100%" stopColor="#ff7b54"/></linearGradient>
          <radialGradient id={`${name}-wax`} cx="50%" cy="35%" r="80%"><stop offset="0%" stopColor={palette.light}/><stop offset="100%" stopColor={palette.dark}/></radialGradient>
          <filter id="waxNoise" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence baseFrequency=".9" numOctaves="2" type="fractalNoise" result="n"/>
            <feColorMatrix in="n" type="saturate" values="0"/>
            <feComponentTransfer><feFuncA type="table" tableValues="0 0 .05 0"/></feComponentTransfer>
            <feBlend mode="overlay" in2="SourceGraphic"/>
          </filter>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <radialGradient id="shadowGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#0008"/><stop offset="100%" stopColor="transparent"/></radialGradient>
          <linearGradient id={`${name}-plate`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c8f5ff" stopOpacity=".45"/><stop offset="100%" stopColor="#6ad0ff" stopOpacity=".15"/></linearGradient>
          <linearGradient id={`${name}-shine`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#fff" stopOpacity=".6"/><stop offset="100%" stopColor="#fff" stopOpacity="0"/></linearGradient>
        </defs>

        <ellipse cx="0" cy="80" rx="42" ry="10" fill="url(#shadowGrad)" />
        <g>
          <ellipse cx="0" cy="72" rx="44" ry="12" fill={`url(#${name}-plate)`} stroke="#7fd5ff" strokeOpacity=".35"/>
          <path d="M-28 70 q 28 10 56 0" stroke="#e6fbff" strokeOpacity=".4" fill="none"/>
        </g>

        <g filter="url(#waxNoise)">
          <path d="M-36 64 Q-44 18 -26 -28 Q0 -78 26 -28 Q44 18 36 64 Z" fill={`url(#${name}-wax)`} stroke="#2b2b2b" strokeWidth="2" />
          <path d="M-18 -24 q 18 -10 36 0 q -8 10 -18 10 q -10 0 -18 -10 Z" fill={palette.light} opacity=".6"/>
          <path d="M-8 -4 q -6 16 0 28" stroke="#2b2b2b" strokeWidth="2" fill="none" opacity=".25" />
          <path d="M12 0 q -6 14 0 26" stroke="#2b2b2b" strokeWidth="2" fill="none" opacity=".25" />
        </g>

        <path d="M-22 -10 q -10 40 -8 70" stroke={`url(#${name}-shine)`} strokeWidth="6" fill="none" />
        <g>
          <circle cx="-12" cy="-14" r="4" fill="#222" />
          <circle cx="12" cy="-14" r="4" fill="#222" />
          <circle cx="-10.5" cy="-15.5" r="1.4" fill="#fff" opacity=".9" />
          <circle cx="10.5" cy="-15.5" r="1.4" fill="#fff" opacity=".9" />
          <path d="M-6 -4 Q0 -1 6 -4" stroke="#222" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </g>

        {drawExtras(name, palette)}

        <g transform="translate(0,-86)"><Wick /><Flame lit={lit} /><SparklesFX lit={lit} /></g>
      </svg>
    )
  }
}

const ANIMALS = [
  makeArtCandle("Unicornio", { light: "#fff9fd", dark: "#ffe2f6", accent: "#ff9de3" }, (id,p)=> (
    <g>
      <path d="M0 -58 l 7 -22 l -14 0 Z" fill="#ffe4fb" stroke="#2b2b2b" strokeWidth="2" />
      <path d="M22 -36 q 16 8 8 24 q -10 10 -22 8" fill="#ffd1dc" stroke="#2b2b2b" strokeWidth="2" />
      {["#ffa9de","#a1e3ff","#b4ffde","#fff28f"].map((c,i)=> (
        <path key={i} d={`M${14+i*2} ${-34+i*2} q 18 6 8 20`} fill="none" stroke={c} strokeWidth="3" />
      ))}
      <circle cx="-20" cy="-6" r="4" fill="#ffb3c6" /><circle cx="20" cy="-6" r="4" fill="#ffb3c6" />
    </g>
  )),
  makeArtCandle("Zorro", { light: "#ffe4c4", dark: "#ffb36b", accent: "#ff914d" }, (id,p)=> (
    <g>
      <path d="M-28 -30 L-42 -58 L-10 -44 Z" fill={p.accent} stroke="#2b2b2b" strokeWidth="2" />
      <path d="M28 -30 L42 -58 L10 -44 Z" fill={p.accent} stroke="#2b2b2b" strokeWidth="2" />
      <path d="M-18 -8 q 18 12 36 0 q -6 18 -18 18 q -12 0 -18 -18 Z" fill="#fff7ef" stroke="#2b2b2b" strokeWidth="2" />
      <circle cx="0" cy="0" r="3" fill="#333" />
    </g>
  )),
  makeArtCandle("Tigre", { light: "#ffe2c2", dark: "#ffad66", accent: "#333" }, (id,p)=> (
    <g>
      {[...Array(6)].map((_,i)=> (<path key={i} d={`M${-30+i*12} -30 q 10 8 0 16`} stroke={p.accent} strokeWidth="3" fill="none" strokeLinecap="round" />))}
      <circle cx="0" cy="-8" r="6" fill="#fff1e0" stroke="#2b2b2b" />
    </g>
  )),
  makeArtCandle("Rana", { light: "#dbffd9", dark: "#9be6a0", accent: "#4bbf73" }, (id,p)=> (
    <g>
      <circle cx="-18" cy="-30" r="8" fill="#c9ffcb" stroke="#2b2b2b" />
      <circle cx="18" cy="-30" r="8" fill="#c9ffcb" stroke="#2b2b2b" />
      <circle cx="-18" cy="-30" r="3" fill="#333" />
      <circle cx="18" cy="-30" r="3" fill="#333" />
      <path d="M-12 0 q 12 8 24 0" fill="none" stroke={p.accent} strokeWidth="3" strokeLinecap="round" />
    </g>
  )),
  makeArtCandle("Pulpo", { light: "#f1e1ff", dark: "#d2b6ff", accent: "#b590ff" }, (id,p)=> (
    <g>
      {[...Array(6)].map((_,i)=> (<circle key={i} cx={-24 + i*8} cy={58} r={6} fill={p.dark} stroke="#2b2b2b" />))}
      {[...Array(12)].map((_,i)=> (<circle key={`s-${i}`} cx={-28 + i*6} cy={52} r={2} fill="#fff" opacity=".85" />))}
    </g>
  )),
  makeArtCandle("Jirafa", { light: "#fff3c6", dark: "#ffd77a", accent: "#b0762b" }, (id,p)=> (
    <g>
      {[...Array(9)].map((_,i)=> (<circle key={i} cx={-22 + (i%3)*22} cy={-2 + Math.floor(i/3)*18} r={6} fill={p.accent} opacity=".7" />))}
      <rect x="-14" y="-52" width="6" height="16" rx="3" fill={p.accent} stroke="#2b2b2b" />
      <rect x="8" y="-52" width="6" height="16" rx="3" fill={p.accent} stroke="#2b2b2b" />
      <circle cx="-11" cy="-56" r="3" fill={p.accent} />
      <circle cx="11" cy="-56" r="3" fill={p.accent} />
    </g>
  )),
  makeArtCandle("Loro", { light: "#e7fff1", dark: "#93f2c7", accent: "#31c48d" }, (id,p)=> (
    <g>
      <path d="M-6 -14 q 10 -6 20 -2 q -10 10 -20 12" fill="#ffd166" stroke="#2b2b2b" strokeWidth="2" />
      <path d="M18 -14 q 12 10 0 24 q -18 14 -30 8" fill="#8fd9ff" stroke="#2b2b2b" strokeWidth="2" />
      <path d="M14 -12 q 10 8 0 18" fill="none" stroke="#ff8fab" strokeWidth="3" />
    </g>
  )),
  makeArtCandle("Ballena", { light: "#dff4ff", dark: "#a8d8ff", accent: "#74b9ff" }, (id,p)=> (
    <g>
      <path d="M-10 -40 q -8 -10 6 -12 q 10 0 12 10" fill={p.dark} stroke="#2b2b2b" strokeWidth="2" />
      <path d="M-6 -52 q 6 -12 12 0" fill="none" stroke={p.accent} strokeWidth="3" />
      <circle cx="-2" cy="-44" r="2" fill={p.accent} />
    </g>
  )),
  makeArtCandle("Koala", { light: "#f1f5f9", dark: "#d9e1ea", accent: "#94a3b8" }, (id,p)=> (
    <g>
      <circle cx="-28" cy="-38" r="10" fill={p.dark} stroke="#2b2b2b" />
      <circle cx="28" cy="-38" r="10" fill={p.dark} stroke="#2b2b2b" />
      <ellipse cx="0" cy="-10" rx="7" ry="9" fill="#333" />
    </g>
  )),
  makeArtCandle("Llama", { light: "#fff2df", dark: "#ffd9b3", accent: "#ff9aa2" }, (id,p)=> (
    <g>
      <path d="M-26 10 q 26 16 52 0 q -6 18 -26 22 q -20 -4 -26 -22 Z" fill="#ffeef7" stroke="#2b2b2b" strokeWidth="2" />
      <path d="M-16 16 h 32" stroke="#ff8fab" strokeWidth="3" />
      <path d="M-12 22 h 24" stroke="#a1e3ff" strokeWidth="3" />
      <rect x="-24" y="-64" width="10" height="24" rx="5" fill={p.dark} stroke="#2b2b2b" />
      <rect x="14" y="-64" width="10" height="24" rx="5" fill={p.dark} stroke="#2b2b2b" />
    </g>
  )),
  makeArtCandle("Panda", { light: "#ffffff", dark: "#f2f2f2", accent: "#333" }, (id,p)=> (
    <g>
      <ellipse cx="-22" cy="-32" rx="10" ry="8" fill={p.accent} />
      <ellipse cx="22" cy="-32" rx="10" ry="8" fill={p.accent} />
      <circle cx="0" cy="-2" r="4" fill="#ff98b7" />
    </g>
  )),
];

// ===== JUEGO: Velas
function GameCandles({ detector, settings }) {
  const { level, blowing } = detector;
  const [candles, setCandles] = useState(() =>
    Array.from({ length: 6 }).map((_,i) => ({ id: i, animal: ANIMALS[i % ANIMALS.length], heat: 1, lit: true }))
  );
  const [score, setScore] = useState(0);
  const [timer, setTimer] = useState(45);
  const [paused, setPaused] = useState(false);

  useAmbientAudio({ kind: settings.ambientKind, volume: settings.ambientVol });

  useEffect(() => { if (paused) return; const t = setInterval(()=> setTimer(s => Math.max(0, s-1)), 1000); return () => clearInterval(t); }, [paused]);
  useEffect(() => {
    const raf = requestAnimationFrame(function loop(){
      setCandles(list => list.map(c => {
        const flow = blowing ? Math.min(1, level * 1.6) : 0;
        const delta = (flow>0? -0.015*flow : +0.005);
        let heat = Math.max(0, Math.min(1, c.heat + delta));
        const lit = heat > 0.05;
        return { ...c, heat, lit };
      }));
      if (blowing) setScore(s => s + Math.round(level*3));
      detector._af = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [blowing, level]);

  useEffect(() => { if (timer === 0) setPaused(true); }, [timer]);

  const allOut = candles.every(c => !c.lit);
  const stars = allOut && timer>25 ? 3 : allOut && timer>10 ? 2 : allOut ? 1 : 0;

  const reset = () => {
    setCandles(Array.from({ length: 6 }).map((_,i)=> ({ id:i, animal: ANIMALS[(Math.random()*ANIMALS.length)|0], heat: 1, lit: true })));
    setTimer(45); setScore(0); setPaused(false);
  };

  return (
    <div className="px-4 pb-28 pt-3 text-white">
      <div className="flex items-center gap-3 mb-2">
        <Meter level={level} label="Soplido" alt={`${blowing?"activo":""}`} />
        <div className="ml-auto text-sm">⏱️ {timer}s</div>
      </div>
      <div className="grid grid-cols-3 gap-3 place-items-center mb-3">
        {candles.map(c => (
          <div key={c.id} className="rounded-2xl p-2" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.stroke}` }}>
            <c.animal.Component lit={c.lit} />
            <div className="mt-1 w-24 h-2 rounded-full overflow-hidden bg-white/10">
              <motion.div className="h-full" style={{ background: c.lit? "#6dd6c2":"#888" }} animate={{ width: `${Math.round(c.heat*100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button onClick={()=> setPaused(p=>!p)} className="px-3 py-2 rounded-xl border" style={{ background: "#12202a", borderColor: PALETTE.stroke }}>{paused?"Reanudar":"Pausa"}</button>
        <button onClick={reset} className="px-3 py-2 rounded-xl border" style={{ background: "#12202a", borderColor: PALETTE.stroke }}>Nuevo nivel</button>
        <div className="ml-auto text-lg">⭐ {stars} · 🎯 {score}</div>
      </div>
      <AnimatePresence>
        {allOut && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 pointer-events-none flex items-center justify-center">
            <WinOverlay stars={stars} onClose={reset} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WinOverlay({ stars }) {
  const balloons = Array.from({ length: 18 }).map((_,i)=> ({ i, left: Math.random()*100, dur: 6+Math.random()*6, size: 10+Math.random()*18 }));
  return (
    <div className="flex flex-col items-center gap-2">
      <motion.div initial={{ scale: .9 }} animate={{ scale: [1,1.06,1] }} transition={{ duration: .8 }} className="text-center text-white">
        <div className="text-2xl font-bold tracking-wide flex items-center justify-center gap-2">
          ¡Genial! <Award className="text-emerald-300" />
        </div>
        <div className="text-white/80">{"⭐".repeat(stars)}</div>
      </motion.div>
      <div className="absolute inset-0 overflow-hidden">
        {balloons.map(({ i, left, dur, size }) => (
          <motion.div key={i} initial={{ y: 40, opacity: 0 }} animate={{ y: -320, opacity: [0,1,1,0] }} transition={{ duration: dur, repeat: Infinity, delay: i*0.12 }} className="absolute" style={{ left: `${left}%` }}>
            <div className="rounded-full" style={{ width: size, height: size, background: "#6dd6c2" }} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ===== Respiración: Pez Globo
function PufferCoach({ detector, settings }) {
  const CYCLE = [ { name: "Inhala", sec: 4 }, { name: "Mantén", sec: 4 }, { name: "Exhala", sec: 6 } ];
  const [idx, setIdx] = useState(0); const [sec, setSec] = useState(CYCLE[0].sec);
  const { level, blowing } = detector;

  useEffect(()=>{
    let t; const tick=()=>{ setSec(s=>{ if (s>1) return s-1; const n=(idx+1)%CYCLE.length; setIdx(n); return CYCLE[n].sec; }); t=setTimeout(tick,1000); };
    t=setTimeout(tick,1000); return ()=>clearTimeout(t);
  }, [idx]);

  const phase = CYCLE[idx].name;
  const inflate = phase === "Inhala" ? 1 : phase === "Mantén" ? 0.98 : 0.88;
  const assist = phase === "Exhala" && blowing ? Math.max(0.8, 1 - level*0.25) : 1;

  return (
    <div className="px-6 pt-6 pb-28 text-center text-white">
      <div className="mb-3 text-sm opacity-80">Sigue al pez globo. En <b>Exhala</b>, sopla suave para ayudarle.</div>
      <div className="flex items-center gap-3 mb-4">
        <Meter level={level} label="Exhala" alt={blowing?"¡bien!":""} />
      </div>
      <motion.div className="mx-auto" style={{ width: 250, height: 250 }} animate={{ scale: inflate*assist }} transition={{ type: "spring", stiffness: 40, damping: 14 }}>
        <PufferFish phase={phase} />
      </motion.div>
      <div className="mt-3 text-lg font-semibold">{phase} · {sec}s</div>
      <div className="text-white/80 mt-2">Completa 5 ciclos para una medalla.</div>
    </div>
  );
}

function PufferFish({ phase }) {
  return (
    <svg viewBox="-100 -100 200 200" width="100%" height="100%" className="select-none">
      <defs><radialGradient id="pf" cx="50%" cy="40%" r="60%"><stop offset="0%" stopColor="#ffe9a8"/><stop offset="100%" stopColor="#ffd166"/></radialGradient></defs>
      <circle cx="0" cy="0" r="60" fill="url(#pf)" stroke="#2b2b2b" strokeWidth="3" />
      {[...Array(12)].map((_,i)=>{ const a=i*(Math.PI*2/12); const x=Math.cos(a)*70, y=Math.sin(a)*70; return <line key={i} x1={x*0.86} y1={y*0.86} x2={x} y2={y} stroke="#f7b84b" strokeWidth="4" strokeLinecap="round"/> })}
      <circle cx="-22" cy="-8" r="6" fill="#333" /><circle cx="22" cy="-8" r="6" fill="#333" />
      {phase!=="Exhala" ? <path d="M-8 12 q 8 6 16 0" stroke="#333" strokeWidth="4" fill="none" strokeLinecap="round" /> : <circle cx="0" cy="12" r="6" fill="#333" />}
      {phase==="Exhala" && (
        <g opacity=".8">
          <motion.circle cx="70" cy="-40" r="6" initial={{ opacity: .2, scale:.6 }} animate={{ opacity: [0.2,1,0], scale: [0.6,1.2,1.6], cy: [-40,-70,-100] }} transition={{ duration: 3, repeat: Infinity }} fill="#b3ecff" />
          <motion.circle cx="86" cy="-18" r="4" initial={{ opacity: .2, scale:.6 }} animate={{ opacity: [0.2,1,0], scale: [0.6,1.2,1.6], cy: [-18,-48,-78] }} transition={{ duration: 2.6, repeat: Infinity, delay:.6 }} fill="#b3ecff" />
        </g>
      )}
    </svg>
  );
}

// ===== JUEGO: Sopla Burbujas
function GameBubbles({ detector }) {
  const { level, blowing } = detector;
  const [bubbles, setBubbles] = useState([]);
  const [points, setPoints] = useState(0);

  useEffect(()=>{
    const raf = requestAnimationFrame(function loop(){
      setBubbles(arr => arr.map(b => ({ ...b, x: b.x + b.vx, y: b.y - b.vy, r: b.r*0.999, life: b.life-1 })).filter(b => b.y > -40 && b.life>0));
      if (blowing) {
        const count = Math.max(1, Math.round(level*6));
        for (let i=0;i<count;i++) setBubbles(arr => [...arr, newBubble(level)]);
        setPoints(p => p + Math.round(level*2));
      }
      requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [blowing, level]);

  const newBubble = (lvl) => {
    const r = 6 + Math.random()* (18 + lvl*20);
    return { id: Math.random(), x: 150 + (Math.random()*60-30), y: 280, r, vx: (Math.random()-.5)*1.5, vy: 1 + lvl*2, life: 300 };
  };

  const pop = (id) => { setBubbles(arr => arr.filter(b => b.id !== id)); setPoints(p => p + 10); };

  return (
    <div className="px-4 pt-3 pb-28 text-white">
      <Meter level={level} label="Soplido" />
      <div className="mt-3 relative" style={{ height: 320, border: `1px solid ${PALETTE.stroke}`, background: "linear-gradient(#0a1420,#0f1f2e)" }}>
        {bubbles.map(b => (
          <motion.div key={b.id} onClick={()=>pop(b.id)} className="absolute rounded-full" style={{ left: b.x, top: b.y, width: b.r*2, height: b.r*2, border: "2px solid #b3ecff", background: "radial-gradient(circle at 30% 30%, #e6f9ff, transparent 60%)" }} />
        ))}
        <div className="absolute" style={{ left: 140, top: 280 }}>
          <div className="w-12 h-3 bg-[#2b3d4a] rounded-full" />
          <div className="w-8 h-8 border-4 border-[#8fd9ff] rounded-full translate-y-[-18px] translate-x-[36px]" />
        </div>
      </div>
      <div className="flex items-center gap-3 mt-3">
        <BigButton icon={<Wind />} onClick={()=> setBubbles(arr=>[...arr, ...Array.from({length:8}).map(()=>newBubble(0.6))])}>SOPLAR (toque)</BigButton>
        <div className="ml-auto text-lg">Puntos: {points}</div>
      </div>
      <div className="text-white/70 text-sm mt-2">Toca las burbujas para explotarlas. Sopla constante para hacerlas grandes.</div>
    </div>
  );
}

// ===== Frasco de Calma
function CalmJar() {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const accelRef = useRef({ ax: 0, ay: 0 });

  useEffect(()=>{
    const cvs = canvasRef.current; const ctx = cvs.getContext('2d');
    const resize=()=>{ const r = cvs.getBoundingClientRect(); cvs.width = r.width*2; cvs.height = r.height*2; };
    resize(); const ro = new ResizeObserver(resize); ro.observe(cvs);

    particlesRef.current = Array.from({ length: 220 }).map(()=> ({ x: Math.random()*cvs.width, y: Math.random()*cvs.height, vx: 0, vy: 0, r: 2+Math.random()*3, hue: 180 + Math.random()*120 }));

    const draw = () => {
      ctx.clearRect(0,0,cvs.width,cvs.height);
      for (const p of particlesRef.current) {
        p.vx += accelRef.current.ax*0.002; p.vy += accelRef.current.ay*0.002 + 0.005;
        p.x += p.vx; p.y += p.vy; p.vx *= 0.995; p.vy *= 0.995;
        if (p.x<0||p.x>cvs.width) { p.vx*=-0.8; p.x=Math.max(0,Math.min(cvs.width,p.x)); }
        if (p.y<0||p.y>cvs.height) { p.vy*=-0.8; p.y=Math.max(0,Math.min(cvs.height,p.y)); }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, .9)`; ctx.fill();
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);

    const onDev = (e)=>{ accelRef.current.ax = e.gamma || 0; accelRef.current.ay = e.beta || 0; };
    window.addEventListener('deviceorientation', onDev);
    const onMove = (e)=>{ const t=e.touches?.[0]; if (!t) return; const cx=t.clientX*2, cy=t.clientY*2; for (const p of particlesRef.current){ const dx=p.x-cx, dy=p.y-cy; const d=Math.max(20, Math.hypot(dx,dy)); const f = -80/(d*d); p.vx += (dx/d)*f; p.vy += (dy/d)*f; } };
    cvs.addEventListener('touchmove', onMove, { passive: true });

    return ()=>{ ro.disconnect(); window.removeEventListener('deviceorientation', onDev); cvs.removeEventListener('touchmove', onMove); };
  }, []);

  return (
    <div className="px-4 pt-4 pb-28 text-white">
      <div className="text-sm opacity-80 mb-2">Inclina el móvil o arrastra el dedo para mover las partículas.</div>
      <div className="rounded-2xl overflow-hidden" style={{ height: 360, background: "linear-gradient(180deg,#0e1620,#09131a)", border: `1px solid ${PALETTE.stroke}` }}>
        <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: 'block' }} />
      </div>
    </div>
  );
}

// ===== Ajustes
function SettingsView({ settings, setSettings, detector }) {
  const s = settings;
  const [micOn, setMicOn] = useState(true);
  return (
    <div className="px-4 pt-4 pb-28 text-white space-y-4">
      <div className="rounded-2xl p-4" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.stroke}` }}>
        <div className="text-white font-semibold mb-3 flex items-center gap-2"><Settings size={16} className="opacity-80" /> Entrada de audio</div>
        <div className="flex items-center gap-3 mb-2">
          <button onClick={()=> setMicOn(m=>!m)} className="px-3 py-2 rounded-xl border" style={{ background: "#12202a", borderColor: PALETTE.stroke }}>{micOn? <><Mic size={16}/> Mic activo</> : <><Mic size={16}/> Mic apagado</>}</button>
          <BigButton icon={<Target />} onClick={()=> detector.calibrate()}>Calibrar</BigButton>
        </div>
        <Meter level={detector.level} label="Nivel" alt={`umbral≈${(detector.calibration.threshold*100)|0}%`} />
        <div className="text-white/70 text-xs mt-2">Pulsa <b>Calibrar</b> en silencio. Luego prueba a soplar; si cuesta, repite calibración.</div>
      </div>

      <div className="rounded-2xl p-4" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.stroke}` }}>
        <div className="text-white font-semibold mb-3 flex items-center gap-2"><Music2 size={16} className="opacity-80" /> Sonidos</div>
        <div className="flex items-center gap-3">
          <select value={s.ambientKind} onChange={e=> setSettings({ ...s, ambientKind: e.target.value })} className="bg-[#0f161c] border rounded-xl p-2" style={{ borderColor: PALETTE.stroke, color: "white" }}>
            <option value="olas">Olas</option><option value="lluvia">Lluvia</option><option value="viento">Viento</option><option value="ninguno">Silencio</option>
          </select>
          <div className="flex items-center gap-2 ml-auto"><Volume2 size={16}/> <input type="range" min={0} max={1} step={0.01} value={s.ambientVol} onChange={e=> setSettings({ ...s, ambientVol: parseFloat(e.target.value) })} /></div>
        </div>
      </div>
    </div>
  );
}

// ===== Navegación
function BottomNav({ tab, setTab }) {
  const Item = ({ id, label, icon }) => (
    <button onClick={() => setTab(id)} className={`flex-1 py-2 flex flex-col items-center gap-1 ${tab===id?"text-emerald-300":"text-white/70"}`}>
      {icon}
      <span className="text-[11px]">{label}</span>
    </button>
  );
  return (
    <div className="fixed bottom-0 left-0 right-0" style={{ background: "rgba(10,15,20,.85)", borderTop: `1px solid ${PALETTE.stroke}`, backdropFilter: "blur(10px)" }}>
      <div className="flex">
        <Item id="velas" label="Velas" icon={<Sparkles size={20} />} />
        <Item id="pez" label="Pez Globo" icon={<Fish size={20} />} />
        <Item id="burbujas" label="Burbujas" icon={<Droplets size={20} />} />
        <Item id="calma" label="Calma" icon={<Flower2 size={20} />} />
        <Item id="ajustes" label="Ajustes" icon={<Settings size={20} />} />
        <Item id="info" label="Info" icon={<Info size={20} />} />
      </div>
    </div>
  );
}

// ===== App
export default function App() {
  const [theme, setTheme] = useState(load("theme", "oscuro"));
  const [settings, setSettings] = useState(load("settings", { ambientKind: "olas", ambientVol: 0.12 }));
  useEffect(()=> save("theme", theme), [theme]);
  useEffect(()=> save("settings", settings), [settings]);

  const [tab, setTab] = useState("velas");
  const detector = useBlowDetector({ enabled: true, sensitivity: 6, onCalibrated: ()=>{} });

  const bgStyle = theme === "oscuro"
    ? { background: `radial-gradient(800px 600px at 70% 0%, #12323f 0%, ${PALETTE.bg} 60%)` }
    : { background: `radial-gradient(800px 600px at 70% 0%, #e5fffa 0%, #c3efe6 60%)` };

  return (
    <div className="min-h-screen" style={bgStyle}>
      <TopAppBar title="Sopla y Calma" theme={theme} setTheme={setTheme} />
      {tab === "velas" && <GameCandles detector={detector} settings={settings} />}
      {tab === "pez" && <PufferCoach detector={detector} settings={settings} />}
      {tab === "burbujas" && <GameBubbles detector={detector} />}
      {tab === "calma" && <CalmJar />}
      {tab === "ajustes" && <SettingsView settings={settings} setSettings={setSettings} detector={detector} />}
      {tab === "info" && (
        <div className="px-5 pt-6 pb-28 text-white/80 space-y-3">
          <div className="text-lg font-semibold text-white">Ayuda</div>
          <ul className="list-disc pl-6 space-y-1">
            <li>Ve a Ajustes → <b>Calibrar</b> si el soplido no responde.</li>
            <li>El micrófono necesita HTTPS (o localhost).</li>
          </ul>
          <div className="text-sm opacity-80">No se guardan datos personales.</div>
        </div>
      )}
      <BottomNav tab={tab} setTab={setTab} />
      <style>{`
        * { -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 0; height: 0; }
        input[type="range"] { width: 160px; }
      `}</style>
    </div>
  );
}
