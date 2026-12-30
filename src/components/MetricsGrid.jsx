import { Sun, Droplets, Wind, Gauge, Eye, Sunrise, Sunset, Cloud, CloudRain } from 'lucide-react';
import {
  formatTempExact,
  getUvMeta,
  getHumidityLabel,
  getDewPointComfort,
  getPressureLabel,
  getVisibilityLabel,
  getCloudCoverLabel,
  getWindDirection,
  formatLocalTimeFromIso,
  isoTimeToMinutes,
  getDaylightDuration,
  formatDurationSeconds,
} from '../utils/format';

function MetricCard({ icon: Icon, iconColor = 'text-sky-200', title, children, className = '' }) {
  return (
    <div
      className={`glass-panel hover-lift rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-lg bg-white/10 ${iconColor}`}>
          <Icon size={14} />
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}

export default function MetricsGrid({ weather, unit = 'C' }) {
  const c = weather.current;
  const uv = Number(c.uvIndex ?? 0);
  const uvMeta = getUvMeta(uv);
  const uvPct = Math.min(100, Math.max(2, (uv / 11) * 100));

  const humidity = Math.round(c.humidity ?? 0);
  const pressure = Number(c.pressure ?? 1013);
  const surfacePressure = Number.isFinite(c.surfacePressure) ? Number(c.surfacePressure) : null;
  const pressurePct = Math.min(100, Math.max(4, ((pressure - 970) / 80) * 100));
  const visMeters = Number(c.visibilityMeters ?? (c.visibilityKm ?? 10) * 1000);
  const visKm = Number(c.visibilityKm ?? 10);
  const visPct = Math.min(100, Math.max(5, (visKm / 20) * 100));
  const visDisplay = visKm < 1 ? `${Math.round(visMeters)}` : visKm.toFixed(1);
  const visUnit = visKm < 1 ? 'm' : 'km';

  const windDirDeg = Math.round(c.windDirection ?? 0);
  const windDirLabel = getWindDirection(windDirDeg);
  const cloudCover = Math.round(c.cloudCover ?? 0);
  const precipTotal = Number(c.precipitation ?? 0);
  const rainAmt = Number(c.rain ?? 0);
  const showersAmt = Number(c.showers ?? 0);
  const snowAmt = Number(c.snowfall ?? 0);

  // Solar arc calculation using the city's local ISO time
  const sunriseMins = isoTimeToMinutes(c.sunrise);
  const sunsetMins = isoTimeToMinutes(c.sunset);
  const nowMins = isoTimeToMinutes(c.time);
  const daylightSpan = Math.max(1, sunsetMins - sunriseMins);
  const sunProgress = Math.max(0, Math.min(1, (nowMins - sunriseMins) / daylightSpan));
  const isSunUp = nowMins >= sunriseMins && nowMins <= sunsetMins;
  const daylightLabel = Number.isFinite(c.daylightDuration)
    ? formatDurationSeconds(c.daylightDuration)
    : getDaylightDuration(c.sunrise, c.sunset);

  // Semicircle arc point for sun marker (cx=100, cy=78, r=66, angle pi -> 0)
  const angle = Math.PI - sunProgress * Math.PI;
  const sunX = 100 + Math.cos(angle) * 66;
  const sunY = 78 - Math.sin(angle) * 66;

  return (
    <section
      aria-label="Current weather metrics"
      className="grid grid-cols-2 gap-3 sm:gap-4 animate-fade-up"
      style={{ animationDelay: '150ms' }}
    >
      {/* Solar Arc: Sunrise & Sunset (full width of metrics column) */}
      <MetricCard
        icon={Sunrise}
        iconColor="text-amber-200"
        title="Sunrise & Sunset"
        className="col-span-2"
      >
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 200 94" className="w-full max-w-[260px] overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="sunArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="50%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#fb923c" />
              </linearGradient>
            </defs>
            {/* Horizon line */}
            <line x1="18" y1="78" x2="182" y2="78" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" />
            {/* Full path track */}
            <path
              d="M 34 78 A 66 66 0 0 1 166 78"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Elapsed daylight arc */}
            {sunProgress > 0 && (
              <path
                d={`M 34 78 A 66 66 0 0 1 ${sunX.toFixed(1)} ${sunY.toFixed(1)}`}
                fill="none"
                stroke="url(#sunArcGrad)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )}
            {/* Sun dot */}
            {isSunUp ? (
              <g>
                <circle cx={sunX} cy={sunY} r="9" fill="rgba(253, 224, 71, 0.35)" />
                <circle cx={sunX} cy={sunY} r="5" fill="#fef08a" stroke="#fff" strokeWidth="1.5" />
              </g>
            ) : (
              <circle cx={nowMins < sunriseMins ? 34 : 166} cy="78" r="4" fill="#93c5fd" opacity="0.85" />
            )}
            {/* Daylight label in center */}
            <text
              x="100"
              y="62"
              textAnchor="middle"
              fill="rgba(255,255,255,0.6)"
              fontSize="9.5"
              fontFamily="Inter, sans-serif"
            >
              Daylight
            </text>
            <text
              x="100"
              y="74"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="12"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {daylightLabel}
            </text>
          </svg>

          <div className="w-full flex items-center justify-between mt-1 pt-2 border-t border-white/10 text-xs tabular-nums">
            <div className="flex items-center gap-1.5">
              <Sunrise size={14} className="text-amber-200" />
              <div>
                <div className="text-[10px] text-white/55 uppercase">Sunrise</div>
                <div className="font-semibold text-white">{formatLocalTimeFromIso(c.sunrise)}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-right">
              <div>
                <div className="text-[10px] text-white/55 uppercase">Sunset</div>
                <div className="font-semibold text-white">{formatLocalTimeFromIso(c.sunset)}</div>
              </div>
              <Sunset size={14} className="text-orange-300" />
            </div>
          </div>
        </div>
      </MetricCard>

      {/* UV Index */}
      <MetricCard icon={Sun} iconColor="text-amber-200" title="UV Index">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {uv.toFixed(1)}
            </span>
            <span className="text-xs font-semibold" style={{ color: uvMeta.color }}>
              {uvMeta.label}
            </span>
          </div>
          <div className="relative h-1.5 rounded-full mt-3 overflow-visible" style={{
            background: 'linear-gradient(90deg, #34d399 0%, #facc15 35%, #fb923c 62%, #f87171 82%, #e879f9 100%)',
          }}>
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-slate-900 shadow"
              style={{ left: `${uvPct}%` }}
            />
          </div>
        </div>
        <p className="text-[11px] leading-snug text-white/65">{uvMeta.advice}</p>
      </MetricCard>

      {/* Wind + Direction Compass */}
      <MetricCard icon={Wind} iconColor="text-teal-200" title="Wind">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                {Number(c.windSpeed ?? 0).toFixed(1)}
              </span>
              <span className="text-xs text-white/65">km/h</span>
            </div>
            <div className="text-xs text-white/75 font-medium mt-0.5 tabular-nums">
              {windDirLabel} • {windDirDeg}°
            </div>
          </div>

          <div className="relative w-14 h-14 rounded-full border border-white/20 bg-white/6 flex items-center justify-center shrink-0">
            <span className="absolute top-0.5 text-[8px] font-bold text-white/55">N</span>
            <span className="absolute bottom-0.5 text-[8px] font-bold text-white/35">S</span>
            <span className="absolute left-1 text-[8px] font-bold text-white/35">W</span>
            <span className="absolute right-1 text-[8px] font-bold text-white/35">E</span>
            <svg
              viewBox="0 0 32 32"
              className="w-7 h-7 transition-transform duration-700 ease-out"
              style={{ transform: `rotate(${windDirDeg}deg)` }}
              aria-hidden="true"
            >
              <polygon points="16,3 20,16 16,13 12,16" fill="#7dd3fc" />
              <polygon points="16,29 20,16 16,19 12,16" fill="rgba(255,255,255,0.45)" />
            </svg>
          </div>
        </div>
        <p className="text-[11px] text-white/65 tabular-nums">
          Gusts up to {Number(c.windGusts ?? c.windSpeed ?? 0).toFixed(1)} km/h
        </p>
      </MetricCard>

      {/* Humidity & Dew Point */}
      <MetricCard icon={Droplets} iconColor="text-sky-300" title="Humidity">
        <div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-0.5">
              <span className="font-display text-3xl font-bold text-white tabular-nums">
                {humidity}
              </span>
              <span className="text-base text-white/70">%</span>
            </div>
            {c.dewPoint !== null && c.dewPoint !== undefined && (
              <span className="text-[11px] font-medium text-sky-200 tabular-nums">
                Dew {formatTempExact(c.dewPoint, unit)}{unit}
              </span>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-white/14 mt-3 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${humidity}%`,
                background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
              }}
            />
          </div>
        </div>
        <p className="text-[11px] text-white/65">
          {getHumidityLabel(humidity)}
          {c.dewPoint !== null && c.dewPoint !== undefined
            ? ` • ${getDewPointComfort(c.dewPoint)}`
            : ''}
        </p>
      </MetricCard>

      {/* Pressure */}
      <MetricCard icon={Gauge} iconColor="text-indigo-200" title="Pressure">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {pressure.toFixed(1)}
            </span>
            <span className="text-xs text-white/65">hPa</span>
          </div>
          <div className="relative h-1.5 rounded-full bg-white/14 mt-3 overflow-visible">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${pressurePct}%`,
                background: 'linear-gradient(90deg, #60a5fa, #a78bfa)',
              }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white shadow"
              style={{ left: `${pressurePct}%` }}
            />
          </div>
        </div>
        <p className="text-[11px] text-white/65 tabular-nums">
          {getPressureLabel(pressure)} MSL
          {surfacePressure !== null ? ` • Surface ${surfacePressure.toFixed(1)} hPa` : ''}
        </p>
      </MetricCard>

      {/* Cloud Cover & Precipitation */}
      <MetricCard
        icon={Cloud}
        iconColor="text-sky-200"
        title="Cloud Cover & Precipitation"
        className="col-span-2"
      >
        <div className="grid grid-cols-2 gap-4 items-center">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold text-white tabular-nums">
                {cloudCover}
              </span>
              <span className="text-sm text-white/70">%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/14 mt-2.5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${cloudCover}%`,
                  background: 'linear-gradient(90deg, #94a3b8, #cbd5e1)',
                }}
              />
            </div>
            <p className="text-[11px] text-white/65 mt-2">{getCloudCoverLabel(cloudCover)}</p>
          </div>

          <div className="pl-4 border-l border-white/12 flex flex-col gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] text-sky-200 font-medium">
              <CloudRain size={12} />
              Current Precip
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-2xl font-bold text-white tabular-nums">
                {precipTotal.toFixed(2).replace(/\.?0+$/, '') || '0'}
              </span>
              <span className="text-xs text-white/65">mm</span>
            </div>
            <p className="text-[11px] text-white/60 tabular-nums">
              {Math.round(c.precipitationProbability ?? 0)}% chance this hour
              {rainAmt > 0 ? ` • Rain ${rainAmt.toFixed(1)}` : ''}
              {showersAmt > 0 ? ` • Showers ${showersAmt.toFixed(1)}` : ''}
              {snowAmt > 0 ? ` • Snow ${snowAmt.toFixed(1)} cm` : ''}
            </p>
          </div>
        </div>
      </MetricCard>

      {/* Visibility (full width bar card) */}
      <MetricCard
        icon={Eye}
        iconColor="text-cyan-200"
        title="Visibility"
        className="col-span-2"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {visDisplay}
            </span>
            <span className="text-sm text-white/70">{visUnit}</span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/12 text-xs font-medium text-cyan-100">
            {getVisibilityLabel(visKm)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/14 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${visPct}%`,
              background: 'linear-gradient(90deg, #22d3ee, #60a5fa)',
            }}
          />
        </div>
      </MetricCard>
    </section>
  );
}
