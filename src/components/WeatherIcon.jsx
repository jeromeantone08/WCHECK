import { getWeatherInfo } from '../utils/weatherCodes';

/**
 * Crisp animated SVG weather icons tailored for WCHECK's glassmorphic UI.
 */
export default function WeatherIcon({
  code = 0,
  isDay = true,
  size = 40,
  animated = true,
  className = '',
}) {
  const { icon } = getWeatherInfo(code);
  const spinStyle = animated ? { transformOrigin: '32px 32px', animation: 'icon-spin-slow 24s linear infinite' } : undefined;
  const floatStyle = animated ? { animation: 'icon-float 4.2s ease-in-out infinite' } : undefined;
  const boltStyle = animated ? { animation: 'icon-bolt 3.6s ease-in-out infinite' } : undefined;

  const renderSun = (cx = 32, cy = 32, r = 12, showRays = true) => (
    <g>
      {showRays && (
        <g
          style={animated ? { transformOrigin: `${cx}px ${cy}px`, animation: 'icon-spin-slow 28s linear infinite' } : undefined}
        >
          {Array.from({ length: 8 }, (_, i) => {
            const angle = (i * 45 * Math.PI) / 180;
            const x1 = cx + Math.cos(angle) * (r + 5);
            const y1 = cy + Math.sin(angle) * (r + 5);
            const x2 = cx + Math.cos(angle) * (r + 10);
            const y2 = cy + Math.sin(angle) * (r + 10);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#fde047"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            );
          })}
        </g>
      )}
      <circle cx={cx} cy={cy} r={r} fill="url(#wc-sun)" />
    </g>
  );

  const renderMoon = (cx = 32, cy = 32) => (
    <g>
      <path
        d={`M${cx + 8} ${cy - 14}a15 15 0 1 0 10 25 12 12 0 1 1-10-25Z`}
        fill="url(#wc-moon)"
      />
      <circle
        cx={cx + 12}
        cy={cy - 12}
        r="2"
        fill="#e0f2fe"
        style={animated ? { animation: 'icon-twinkle 2.8s ease-in-out infinite' } : undefined}
      />
      <circle
        cx={cx + 18}
        cy={cy - 4}
        r="1.4"
        fill="#bae6fd"
        style={animated ? { animation: 'icon-twinkle 3.4s ease-in-out 0.9s infinite' } : undefined}
      />
    </g>
  );

  const renderCloud = (dark = false, yOffset = 0) => (
    <path
      d={`M18 ${46 + yOffset}h28a10 10 0 0 0 1-19.95A13 13 0 0 0 22 22.4a10.5 10.5 0 0 0-4 23.6Z`}
      fill={dark ? 'url(#wc-cloud-dark)' : 'url(#wc-cloud)'}
    />
  );

  const renderRainDrops = (heavy = false) => {
    const coords = heavy
      ? [
          { x: 20, d: 0 },
          { x: 28, d: 0.35 },
          { x: 36, d: 0.15 },
          { x: 44, d: 0.5 },
        ]
      : [
          { x: 24, d: 0 },
          { x: 33, d: 0.35 },
          { x: 41, d: 0.65 },
        ];
    return coords.map((c, idx) => (
      <line
        key={idx}
        x1={c.x}
        y1="48"
        x2={c.x - 2.5}
        y2="55"
        stroke="#7dd3fc"
        strokeWidth="3"
        strokeLinecap="round"
        style={
          animated
            ? { animation: `icon-drop ${heavy ? 0.95 : 1.35}s ease-in ${c.d}s infinite` }
            : undefined
        }
      />
    ));
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wc-sun" x1="20" y1="16" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
        <linearGradient id="wc-moon" x1="20" y1="16" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
        <linearGradient id="wc-cloud" x1="16" y1="20" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="wc-cloud-dark" x1="16" y1="20" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
      </defs>

      {(icon === 'clear' || icon === 'mainly-clear') && (isDay ? renderSun(32, 32, 12, true) : renderMoon(30, 32))}

      {icon === 'partly-cloudy' && (
        <g>
          <g style={spinStyle}>{isDay ? renderSun(41, 22, 9.5, true) : renderMoon(39, 22)}</g>
          <g style={floatStyle}>{renderCloud(false, 2)}</g>
        </g>
      )}

      {icon === 'cloudy' && (
        <g style={floatStyle}>
          <path d="M24 38h26a8 8 0 0 0 .5-16 10.5 10.5 0 0 0-19.5-3.2A8.5 8.5 0 0 0 24 38Z" fill="#94a3b8" opacity="0.65" />
          {renderCloud(false, 4)}
        </g>
      )}

      {icon === 'fog' && (
        <g style={floatStyle}>
          {renderCloud(false, -2)}
          <line x1="14" y1="49" x2="48" y2="49" stroke="#e2e8f0" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
          <line x1="20" y1="55.5" x2="52" y2="55.5" stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round" opacity="0.65" />
        </g>
      )}

      {(icon === 'drizzle' || icon === 'sleet') && (
        <g>
          <g style={floatStyle}>{renderCloud(false, -2)}</g>
          {renderRainDrops(false)}
        </g>
      )}

      {icon === 'rain' && (
        <g>
          <g style={floatStyle}>{renderCloud(true, -2)}</g>
          {renderRainDrops(false)}
        </g>
      )}

      {icon === 'heavy-rain' && (
        <g>
          <g style={floatStyle}>{renderCloud(true, -2)}</g>
          {renderRainDrops(true)}
        </g>
      )}

      {icon === 'snow' && (
        <g>
          <g style={floatStyle}>{renderCloud(false, -2)}</g>
          {[22, 32, 42].map((x, idx) => (
            <circle
              key={idx}
              cx={x}
              cy="52"
              r="2.8"
              fill="#f1f5f9"
              style={
                animated
                  ? { animation: `icon-drop 1.8s ease-in-out ${idx * 0.4}s infinite` }
                  : undefined
              }
            />
          ))}
        </g>
      )}

      {icon === 'thunderstorm' && (
        <g>
          <g style={floatStyle}>{renderCloud(true, -3)}</g>
          <path
            d="M35 37l-8 12h6l-3 10 11-13h-6.5l4-9H35Z"
            fill="#facc15"
            style={boltStyle}
          />
          <line
            x1="21"
            y1="47"
            x2="18.5"
            y2="54"
            stroke="#7dd3fc"
            strokeWidth="2.6"
            strokeLinecap="round"
            style={animated ? { animation: 'icon-drop 1.05s ease-in infinite' } : undefined}
          />
          <line
            x1="44"
            y1="47"
            x2="41.5"
            y2="54"
            stroke="#7dd3fc"
            strokeWidth="2.6"
            strokeLinecap="round"
            style={animated ? { animation: 'icon-drop 1.05s ease-in 0.45s infinite' } : undefined}
          />
        </g>
      )}
    </svg>
  );
}
