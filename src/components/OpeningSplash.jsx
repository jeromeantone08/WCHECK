import { useEffect, useState } from 'react';

const BRAND_LETTERS = ['W', 'C', 'H', 'E', 'C', 'K'];

export default function OpeningSplash({ onFinish }) {
  const [phase, setPhase] = useState('enter'); // 'enter' -> 'exit' -> 'done'

  useEffect(() => {
    const exitTimer = setTimeout(() => {
      setPhase('exit');
    }, 1850);

    const doneTimer = setTimeout(() => {
      setPhase('done');
      if (onFinish) onFinish();
    }, 2450);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onFinish]);

  if (phase === 'done') return null;

  const handleSkip = () => {
    if (phase === 'exit') return;
    setPhase('exit');
    setTimeout(() => {
      setPhase('done');
      if (onFinish) onFinish();
    }, 360);
  };

  return (
    <div
      onClick={handleSkip}
      role="dialog"
      aria-label="Opening WCHECK"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'exit' ? 'opacity-0 scale-105 blur-md pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% 42%, #0c2248 0%, #050c1e 48%, #01030a 100%)',
      }}
    >
      {/* Ambient aurora glow layers */}
      <div
        className="absolute w-[520px] h-[520px] rounded-full opacity-45 blur-3xl splash-aurora"
        style={{
          background:
            'conic-gradient(from 40deg, rgba(56,189,248,0.45), rgba(129,140,248,0.3), rgba(244,63,94,0.22), rgba(250,204,21,0.2), rgba(56,189,248,0.45))',
        }}
      />

      {/* Expanding radar telemetry rings */}
      <div className="relative flex items-center justify-center w-64 h-64">
        <span className="splash-ring splash-ring-1" />
        <span className="splash-ring splash-ring-2" />
        <span className="splash-ring splash-ring-3" />

        {/* Radar sweep arc */}
        <div
          className="absolute inset-4 rounded-full splash-radar-sweep"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, transparent 285deg, rgba(56, 189, 248, 0.36) 356deg, rgba(186, 230, 253, 0.85) 360deg)',
            maskImage: 'radial-gradient(circle, transparent 42%, black 98%)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 42%, black 98%)',
          }}
        />

        {/* Animated Emblem Badge */}
        <div className="relative w-24 h-24 rounded-[28px] bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-700 p-[2px] shadow-[0_20px_60px_-10px_rgba(56,189,248,0.65)] splash-emblem">
          <div className="w-full h-full rounded-[26px] bg-slate-950/55 backdrop-blur-xl flex items-center justify-center overflow-hidden relative">
            <svg viewBox="0 0 64 64" className="w-16 h-16 overflow-visible" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="sp-sun" x1="30" y1="12" x2="50" y2="34" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="100%" stopColor="#f97316" />
                </linearGradient>
                <linearGradient id="sp-cloud" x1="12" y1="24" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
              </defs>
              {/* Rising sun orb */}
              <g className="splash-sun">
                <circle cx="41" cy="23" r="10.5" fill="url(#sp-sun)" />
              </g>
              {/* Sculpted cloud */}
              <path
                className="splash-cloud"
                d="M17 44h28a9 9 0 0 0 .8-17.96A12 12 0 0 0 22.8 23.2a9.8 9.8 0 0 0-5.8 20.8Z"
                fill="url(#sp-cloud)"
              />
              {/* Animated rain/telemetry drops */}
              <line x1="23" y1="48" x2="21" y2="54" stroke="#7dd3fc" strokeWidth="2.8" strokeLinecap="round" className="splash-drop splash-drop-1" />
              <line x1="32" y1="48" x2="30" y2="54" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" className="splash-drop splash-drop-2" />
              <line x1="41" y1="48" x2="39" y2="54" stroke="#bae6fd" strokeWidth="2.8" strokeLinecap="round" className="splash-drop splash-drop-3" />
            </svg>
          </div>
        </div>
      </div>

      {/* Staggered Letter Reveal */}
      <div className="relative z-10 flex flex-col items-center -mt-4">
        <div className="flex items-center gap-1 sm:gap-2 font-display text-4xl sm:text-5xl font-extrabold tracking-[0.22em] pl-[0.22em] text-white">
          {BRAND_LETTERS.map((letter, idx) => (
            <span
              key={idx}
              className="inline-block splash-letter"
              style={{ animationDelay: `${260 + idx * 65}ms` }}
            >
              {letter}
            </span>
          ))}
        </div>

        <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.32em] text-sky-200/80 mt-3 splash-tagline">
          Live Weather • Disaster Intelligence
        </p>

        {/* Progress Sweep Bar */}
        <div className="w-44 h-1 rounded-full bg-white/12 overflow-hidden mt-7">
          <div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-300 to-rose-400 splash-progress" />
        </div>

        <span className="text-[10px] text-white/40 mt-3 tracking-widest uppercase">
          Tap anywhere to skip
        </span>
      </div>
    </div>
  );
}
