import { useMemo } from 'react';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getSkyGradient(theme, isDay) {
  switch (theme) {
    case 'thunderstorm':
      return isDay
        ? 'linear-gradient(165deg, #0b1120 0%, #152036 42%, #222e47 78%, #101725 100%)'
        : 'linear-gradient(165deg, #02040a 0%, #060a16 42%, #0c1224 78%, #03060f 100%)';
    case 'rain':
      return isDay
        ? 'linear-gradient(165deg, #1d3247 0%, #2b4560 45%, #38556e 82%, #1e3144 100%)'
        : 'linear-gradient(165deg, #03060f 0%, #070e1d 48%, #0d1930 84%, #040812 100%)';
    case 'snow':
      return isDay
        ? 'linear-gradient(165deg, #334e6b 0%, #4a6b8c 48%, #6c8aa8 86%, #2f4863 100%)'
        : 'linear-gradient(165deg, #050914 0%, #0b1326 50%, #13203b 86%, #060b17 100%)';
    case 'cloudy':
      return isDay
        ? 'linear-gradient(165deg, #27415c 0%, #3a5b7c 46%, #507294 82%, #2c4660 100%)'
        : 'linear-gradient(165deg, #040813 0%, #091124 48%, #111d36 84%, #050916 100%)';
    case 'clear':
    default:
      return isDay
        ? 'linear-gradient(165deg, #0f52a8 0%, #1d75d4 42%, #3ca0e8 78%, #175aa8 100%)'
        : 'linear-gradient(165deg, #01030a 0%, #04091c 45%, #091430 80%, #02050f 100%)';
  }
}

export default function AtmosphereBackground({
  theme = 'clear',
  isDay = true,
  intensity = 'medium',
  motionEnabled = true,
}) {
  const skyGradient = getSkyGradient(theme, isDay);

  const raindrops = useMemo(() => {
    const rand = seededRandom(42);
    return Array.from({ length: 58 }, (_, i) => ({
      id: i,
      left: rand() * 116 - 4,
      delay: rand() * 2.4,
      duration: 0.58 + rand() * 0.45,
      height: 18 + rand() * 34,
      opacity: 0.25 + rand() * 0.45,
      mobileVisible: i < 28,
    }));
  }, []);

  const stars = useMemo(() => {
    const rand = seededRandom(1337);
    return Array.from({ length: 85 }, (_, i) => ({
      id: i,
      left: rand() * 100,
      top: rand() * 76,
      size: rand() < 0.16 ? 2.6 : rand() < 0.45 ? 1.8 : 1.2,
      delay: rand() * 5.5,
      duration: 2.6 + rand() * 4,
      minOp: 0.16 + rand() * 0.2,
      maxOp: 0.65 + rand() * 0.35,
      mobileVisible: i < 45,
    }));
  }, []);

  const motes = useMemo(() => {
    const rand = seededRandom(777);
    return Array.from({ length: 24 }, (_, i) => ({
      id: i,
      left: rand() * 96,
      top: 12 + rand() * 78,
      size: 4 + rand() * 10,
      delay: rand() * 7,
      duration: 7 + rand() * 7,
      dx: `${(rand() - 0.3) * 80}px`,
      dy: `${-50 - rand() * 90}px`,
      opacity: 0.18 + rand() * 0.38,
      mobileVisible: i < 12,
    }));
  }, []);

  const clouds = useMemo(
    () => [
      { id: 1, top: '6%', width: '42vw', minW: 260, height: 110, duration: 78, delay: -12, opacity: 0.28 },
      { id: 2, top: '19%', width: '52vw', minW: 320, height: 135, duration: 96, delay: -48, opacity: 0.22 },
      { id: 3, top: '34%', width: '36vw', minW: 240, height: 95, duration: 64, delay: -28, opacity: 0.2 },
      { id: 4, top: '52%', width: '48vw', minW: 300, height: 130, duration: 108, delay: -72, opacity: 0.16 },
      { id: 5, top: '12%', width: '30vw', minW: 210, height: 86, duration: 58, delay: -38, opacity: 0.24 },
    ],
    [],
  );

  const snowflakes = useMemo(() => {
    const rand = seededRandom(2026);
    return Array.from({ length: 42 }, (_, i) => ({
      id: i,
      left: rand() * 100,
      size: 2.5 + rand() * 4.5,
      delay: rand() * 8,
      duration: 6 + rand() * 7,
      sway: `${(rand() - 0.5) * 70}px`,
      opacity: 0.4 + rand() * 0.45,
      mobileVisible: i < 24,
    }));
  }, []);

  const ambientOrbs = useMemo(() => {
    const rand = seededRandom(5150);
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      left: rand() * 98,
      top: 18 + rand() * 82,
      size: 2.5 + rand() * 5.5,
      delay: rand() * 10,
      duration: 9 + rand() * 9,
      dx: `${(rand() - 0.4) * 90}px`,
      opacity: 0.2 + rand() * 0.38,
      mobileVisible: i < 10,
    }));
  }, []);

  const shootingStars = useMemo(
    () => [
      { id: 1, top: '12%', left: '84%', width: 130, duration: 7.8, delay: 1.2 },
      { id: 2, top: '26%', left: '96%', width: 105, duration: 11.4, delay: 4.8 },
      { id: 3, top: '8%', left: '62%', width: 120, duration: 14.2, delay: 8.6 },
    ],
    [],
  );

  const rainCount =
    theme === 'thunderstorm' ? 58 : intensity === 'heavy' ? 50 : intensity === 'medium' ? 36 : 20;

  return (
    <div
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none ${
        motionEnabled ? '' : 'motion-paused'
      }`}
      aria-hidden="true"
    >
      {/* Base Sky Gradient */}
      <div
        className="absolute inset-0 transition-all duration-1000 ease-out"
        style={{ background: skyGradient }}
      />

      {/* Subtle atmospheric depth vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background: isDay
            ? 'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(255,255,255,0.08) 0%, transparent 62%), linear-gradient(180deg, transparent 58%, rgba(4, 10, 24, 0.36) 100%)'
            : 'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(147,197,253,0.05) 0%, transparent 58%), linear-gradient(180deg, rgba(0, 0, 0, 0.25) 0%, transparent 32%, rgba(0, 0, 0, 0.62) 100%)',
        }}
      />

      {/* Continuous Living Ambient Aurora Ribbons (runs smoothly across all views & moods) */}
      <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-[18%] -left-[15%] w-[78vw] h-[58vh] rounded-full blur-3xl"
          style={{
            background: isDay
              ? 'radial-gradient(ellipse at center, rgba(186, 230, 253, 0.24) 0%, rgba(56, 189, 248, 0.1) 48%, transparent 74%)'
              : theme === 'thunderstorm'
                ? 'radial-gradient(ellipse at center, rgba(99, 102, 241, 0.2) 0%, rgba(30, 58, 138, 0.12) 48%, transparent 75%)'
                : 'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.18) 0%, rgba(99, 102, 241, 0.14) 48%, transparent 75%)',
            animation: 'aurora-drift-a 20s ease-in-out infinite',
            willChange: 'transform, opacity',
          }}
        />
        <div
          className="absolute top-[28%] -right-[18%] w-[72vw] h-[62vh] rounded-full blur-3xl"
          style={{
            background: isDay
              ? 'radial-gradient(ellipse at center, rgba(254, 240, 138, 0.18) 0%, rgba(56, 189, 248, 0.1) 50%, transparent 76%)'
              : theme === 'thunderstorm'
                ? 'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.16) 0%, rgba(15, 23, 42, 0.1) 50%, transparent 76%)'
                : 'radial-gradient(ellipse at center, rgba(45, 212, 191, 0.14) 0%, rgba(67, 56, 202, 0.16) 50%, transparent 76%)',
            animation: 'aurora-drift-b 26s ease-in-out infinite',
            willChange: 'transform, opacity',
          }}
        />

        {/* Continuous gently drifting atmospheric light particles */}
        {ambientOrbs.map((o) => (
          <span
            key={o.id}
            className={`absolute rounded-full ${o.mobileVisible ? '' : 'hidden sm:block'}`}
            style={{
              left: `${o.left}%`,
              top: `${o.top}%`,
              width: o.size,
              height: o.size,
              background: isDay
                ? 'radial-gradient(circle, rgba(255,255,255,0.85), rgba(254,240,138,0))'
                : 'radial-gradient(circle, rgba(186,230,253,0.9), rgba(129,140,248,0))',
              '--dust-dx': o.dx,
              '--dust-opacity': o.opacity,
              animation: `ambient-float-up ${o.duration}s linear ${o.delay}s infinite`,
              willChange: 'transform, opacity',
            }}
          />
        ))}
      </div>

      {/* ---------- CLEAR DAY ---------- */}
      {theme === 'clear' && isDay && (
        <>
          {/* Warm ambient horizon glow */}
          <div
            className="absolute -top-28 -right-24 w-[62vw] max-w-[680px] aspect-square rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(254, 240, 138, 0.55) 0%, rgba(251, 191, 36, 0.24) 34%, rgba(251, 146, 60, 0.08) 58%, transparent 74%)',
              animation: 'sun-pulse 9s ease-in-out infinite',
              willChange: 'transform, opacity',
            }}
          />
          {/* Sun rays fan */}
          <div
            className="atm-dynamic-layer absolute -top-56 -right-56 w-[980px] h-[980px] opacity-35"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(254,249,195,0.34) 10deg, transparent 22deg, transparent 42deg, rgba(254,240,138,0.28) 55deg, transparent 68deg, transparent 98deg, rgba(255,255,255,0.26) 112deg, transparent 126deg, transparent 162deg, rgba(254,240,138,0.22) 174deg, transparent 190deg, transparent 225deg, rgba(255,255,255,0.25) 238deg, transparent 254deg, transparent 295deg, rgba(254,249,195,0.3) 310deg, transparent 326deg)',
              maskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
              WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
              animation: 'sun-rays-rotate 68s linear infinite',
              willChange: 'transform',
            }}
          />
          {/* Glowing sun core */}
          <div
            className="absolute top-6 right-8 sm:top-10 sm:right-14 w-24 h-24 sm:w-32 sm:h-32 rounded-full"
            style={{
              background:
                'radial-gradient(circle, #fffbeb 0%, #fde68a 42%, rgba(251, 191, 36, 0.35) 70%, transparent 100%)',
              filter: 'blur(2px)',
              animation: 'sun-pulse 6s ease-in-out infinite',
            }}
          />
          {/* Floating warm light particles */}
          <div className="atm-dynamic-layer absolute inset-0">
            {motes.map((m) => (
              <span
                key={m.id}
                className={`absolute rounded-full ${m.mobileVisible ? '' : 'hidden sm:block'}`}
                style={{
                  left: `${m.left}%`,
                  top: `${m.top}%`,
                  width: m.size,
                  height: m.size,
                  background: 'radial-gradient(circle, rgba(255, 251, 235, 0.9), rgba(253, 224, 71, 0))',
                  '--mote-dx': m.dx,
                  '--mote-dy': m.dy,
                  '--mote-opacity': m.opacity,
                  animation: `light-mote ${m.duration}s ease-in-out ${m.delay}s infinite`,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* ---------- CLEAR NIGHT ---------- */}
      {theme === 'clear' && !isDay && (
        <>
          {/* Soft moonlight atmospheric bloom */}
          <div
            className="absolute -top-20 right-[4%] w-[420px] h-[420px] sm:w-[540px] sm:h-[540px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(224, 242, 254, 0.24) 0%, rgba(147, 197, 253, 0.11) 36%, transparent 70%)',
              animation: 'moon-breathe 10s ease-in-out infinite',
              willChange: 'transform, opacity',
            }}
          />
          {/* True transparent crescent moon (no dark overlay mask) */}
          <svg
            viewBox="0 0 80 80"
            className="absolute top-12 right-10 sm:top-16 sm:right-20 w-16 h-16 sm:w-20 sm:h-20 opacity-90"
            style={{ filter: 'drop-shadow(0 0 22px rgba(186, 230, 253, 0.5))' }}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="atm-crescent-moon" cx="35%" cy="35%" r="70%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="65%" stopColor="#dbeafe" />
                <stop offset="100%" stopColor="#93c5fd" />
              </radialGradient>
            </defs>
            <path
              d="M46 10a30 30 0 1 0 24 48 25 25 0 1 1-24-48Z"
              fill="url(#atm-crescent-moon)"
            />
          </svg>
          {/* Twinkling starfield */}
          <div className="atm-dynamic-layer absolute inset-0">
            {stars.map((s) => (
              <span
                key={s.id}
                className={`absolute rounded-full bg-white ${s.mobileVisible ? '' : 'hidden sm:block'}`}
                style={{
                  left: `${s.left}%`,
                  top: `${s.top}%`,
                  width: s.size,
                  height: s.size,
                  boxShadow: s.size > 2 ? '0 0 8px rgba(224, 242, 254, 0.85)' : 'none',
                  '--star-min': s.minOp,
                  '--star-max': s.maxOp,
                  animation: `star-twinkle ${s.duration}s ease-in-out ${s.delay}s infinite`,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </div>
          {/* Shooting stars gracefully streaking across the night sky */}
          <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
            {shootingStars.map((st) => (
              <span
                key={st.id}
                className="absolute h-[1.8px] rounded-full opacity-0"
                style={{
                  top: st.top,
                  left: st.left,
                  width: st.width,
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.55) 35%, rgba(186,230,253,0) 100%)',
                  boxShadow: '0 0 8px rgba(224,242,254,0.75)',
                  animation: `shooting-star ${st.duration}s ease-in-out ${st.delay}s infinite`,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </div>

          {/* Soft wispy night clouds gently drifting */}
          <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
            {clouds.slice(0, 3).map((c) => (
              <div
                key={`clear-wisp-${c.id}`}
                className="absolute left-0 rounded-full"
                style={{
                  top: c.top,
                  width: c.width,
                  minWidth: c.minW,
                  height: c.height * 0.78,
                  background:
                    'radial-gradient(ellipse 60% 55% at 50% 55%, rgba(148, 163, 184, 0.14) 0%, rgba(56, 189, 248, 0.05) 55%, transparent 78%)',
                  filter: 'blur(22px)',
                  animation: `cloud-drift-right ${c.duration + 18}s linear ${c.delay}s infinite`,
                  willChange: 'transform',
                }}
              />
            ))}
          </div>

          {/* Soft horizon nebula */}
          <div
            className="absolute bottom-0 left-0 right-0 h-[32vh]"
            style={{
              background:
                'radial-gradient(ellipse 75% 80% at 25% 100%, rgba(30, 64, 175, 0.16) 0%, transparent 70%), radial-gradient(ellipse 65% 75% at 85% 100%, rgba(67, 56, 202, 0.14) 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {/* ---------- CLOUDY / OVERCAST ---------- */}
      {(theme === 'cloudy' || theme === 'rain' || theme === 'thunderstorm') && (
        <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
          {clouds.map((c) => {
            const darkCloud = theme === 'thunderstorm' || !isDay;
            const cloudBg =
              theme === 'thunderstorm'
                ? 'radial-gradient(ellipse 60% 55% at 50% 55%, rgba(8, 12, 24, 0.8) 0%, rgba(15, 23, 42, 0.45) 55%, transparent 78%)'
                : darkCloud
                  ? 'radial-gradient(ellipse 60% 55% at 50% 55%, rgba(100, 116, 139, 0.2) 0%, rgba(30, 41, 59, 0.16) 55%, transparent 78%)'
                  : 'radial-gradient(ellipse 60% 55% at 50% 55%, rgba(255, 255, 255, 0.38) 0%, rgba(226, 232, 240, 0.18) 55%, transparent 78%)';
            return (
              <div
                key={c.id}
                className="absolute left-0 rounded-full"
                style={{
                  top: c.top,
                  width: c.width,
                  minWidth: c.minW,
                  height: c.height,
                  background: cloudBg,
                  opacity: theme === 'cloudy' ? c.opacity * 1.35 : c.opacity,
                  filter: 'blur(18px)',
                  animation: `cloud-drift-right ${c.duration}s linear ${c.delay}s infinite`,
                  willChange: 'transform',
                }}
              />
            );
          })}
        </div>
      )}

      {/* Subtle moon/sun haze behind clouds */}
      {theme === 'cloudy' && (
        <div
          className="absolute -top-24 right-4 w-[420px] h-[420px] rounded-full opacity-55"
          style={{
            background: isDay
              ? 'radial-gradient(circle, rgba(254, 249, 195, 0.35) 0%, rgba(186, 230, 253, 0.14) 48%, transparent 75%)'
              : 'radial-gradient(circle, rgba(186, 230, 253, 0.2) 0%, rgba(148, 163, 184, 0.08) 50%, transparent 75%)',
          }}
        />
      )}

      {/* ---------- RAIN / DRIZZLE & THUNDERSTORM ---------- */}
      {(theme === 'rain' || theme === 'thunderstorm') && (
        <>
          {/* Soft mist layer near bottom */}
          <div
            className="atm-dynamic-layer absolute bottom-0 -left-[12%] w-[124%] h-[34vh]"
            style={{
              background:
                'radial-gradient(ellipse 55% 65% at 30% 85%, rgba(186, 230, 253, 0.18) 0%, transparent 72%), radial-gradient(ellipse 50% 60% at 75% 90%, rgba(148, 163, 184, 0.16) 0%, transparent 72%)',
              filter: 'blur(24px)',
              animation: 'mist-drift 18s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
          {/* Slanted animated raindrops */}
          <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
            {raindrops.slice(0, rainCount).map((d) => (
              <span
                key={d.id}
                className={`absolute top-0 rounded-full ${d.mobileVisible ? '' : 'hidden sm:block'}`}
                style={{
                  left: `${d.left}%`,
                  width: theme === 'thunderstorm' ? '1.8px' : '1.4px',
                  height: `${d.height}px`,
                  background:
                    'linear-gradient(180deg, rgba(186,230,253,0) 0%, rgba(186,230,253,0.75) 65%, rgba(224,242,254,0.92) 100%)',
                  '--drop-opacity': theme === 'thunderstorm' ? d.opacity + 0.12 : d.opacity,
                  animation: `rain-fall ${d.duration}s linear ${d.delay}s infinite`,
                  willChange: 'transform, opacity',
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* ---------- THUNDERSTORM LIGHTNING ---------- */}
      {theme === 'thunderstorm' && (
        <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 65% at 62% 16%, rgba(224, 242, 254, 0.72) 0%, rgba(165, 180, 252, 0.25) 38%, transparent 72%)',
              animation: 'lightning-flash 11s ease-in-out infinite',
              willChange: 'opacity',
            }}
          />
          <svg
            viewBox="0 0 120 300"
            className="absolute top-0 right-[18%] w-24 sm:w-32 h-72 opacity-0"
            style={{
              animation: 'lightning-bolt 11s ease-in-out infinite',
              filter: 'drop-shadow(0 0 14px rgba(186, 230, 253, 0.9))',
            }}
          >
            <path
              d="M68 0 L48 92 L72 98 L40 198 L62 204 L28 300 L56 188 L36 182 L58 106 L38 100 Z"
              fill="rgba(240, 249, 255, 0.9)"
            />
          </svg>
        </div>
      )}

      {/* ---------- SNOW ---------- */}
      {theme === 'snow' && (
        <div className="atm-dynamic-layer absolute inset-0 overflow-hidden">
          {snowflakes.map((f) => (
            <span
              key={f.id}
              className={`absolute top-0 rounded-full bg-white ${f.mobileVisible ? '' : 'hidden sm:block'}`}
              style={{
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                opacity: f.opacity,
                filter: f.size > 5 ? 'blur(0.8px)' : 'none',
                '--snow-sway': f.sway,
                animation: `snow-fall ${f.duration}s linear ${f.delay}s infinite`,
                willChange: 'transform, opacity',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
