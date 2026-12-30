import { useState, useMemo } from 'react';
import {
  CalendarDays,
  Droplets,
  ChevronDown,
  Wind,
  Sun,
  Sunrise,
  Sunset,
  CloudRain,
  Thermometer,
} from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { getWeatherInfo } from '../utils/weatherCodes';
import {
  formatTemp,
  formatTempExact,
  formatDayInfo,
  formatLocalTimeFromIso,
  getWindDirection,
  getUvMeta,
  getDaylightDuration,
  formatDurationSeconds,
  tempToColor,
} from '../utils/format';

export default function DailyForecast({
  days = [],
  currentTemp,
  unit,
  motionEnabled,
}) {
  const [expandedDate, setExpandedDate] = useState(days[0]?.date || null);

  const { globalMin, globalMax } = useMemo(() => {
    if (!days.length) return { globalMin: 0, globalMax: 1 };
    let min = Infinity;
    let max = -Infinity;
    for (const d of days) {
      if (d.tempMin < min) min = d.tempMin;
      if (d.tempMax > max) max = d.tempMax;
    }
    if (min === max) return { globalMin: min - 2, globalMax: max + 2 };
    return { globalMin: min, globalMax: max };
  }, [days]);

  const span = Math.max(0.5, globalMax - globalMin);

  const toggleRow = (date) => {
    setExpandedDate((prev) => (prev === date ? null : date));
  };

  return (
    <section
      aria-label="15-day weather forecast"
      className="glass-panel rounded-[26px] p-4 sm:p-5 lg:p-6 animate-fade-up"
      style={{ animationDelay: '110ms' }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-white/12 text-amber-200">
            <CalendarDays size={15} />
          </span>
          <div>
            <h2 className="font-display text-sm sm:text-base font-semibold text-white tracking-tight">
              15-Day Forecast
            </h2>
            <p className="text-[11px] text-white/60">
              Tap any day for wind, UV, rain &amp; sun details
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/14 text-[11px] font-medium text-white/80 whitespace-nowrap shrink-0">
          {days.length} Days
        </span>
      </div>

      <div className="divide-y divide-white/10">
        {days.map((day, idx) => {
          const isOpen = expandedDate === day.date;
          const info = getWeatherInfo(day.weatherCode);
          const { dayLabel, shortDate, fullDate } = formatDayInfo(day.date, idx);
          const uvMeta = getUvMeta(day.uvIndexMax);

          const leftPct = ((day.tempMin - globalMin) / span) * 100;
          const widthPct = Math.max(8, ((day.tempMax - day.tempMin) / span) * 100);
          const clampedLeft = Math.min(100 - widthPct, Math.max(0, leftPct));

          const showNowDot = idx === 0 && Number.isFinite(currentTemp);
          const nowPct = showNowDot
            ? Math.min(98, Math.max(2, ((currentTemp - globalMin) / span) * 100))
            : 0;

          const startColor = tempToColor(day.tempMin);
          const endColor = tempToColor(day.tempMax);

          return (
            <div key={day.date} className="first:pt-0 last:pb-0 py-0.5">
              <button
                type="button"
                onClick={() => toggleRow(day.date)}
                aria-expanded={isOpen}
                className={`w-full text-left flex items-center gap-1.5 sm:gap-3.5 px-2 sm:px-3 py-3 rounded-2xl transition-colors cursor-pointer ${
                  isOpen ? 'bg-white/12' : 'hover:bg-white/8'
                }`}
              >
                {/* Day & Date */}
                <div className="w-[66px] sm:w-[98px] shrink-0">
                  <div className={`text-xs sm:text-sm font-semibold leading-tight ${idx === 0 ? 'text-white' : 'text-white/92'}`}>
                    {dayLabel}
                  </div>
                  <div className="text-[11px] text-white/58 mt-0.5">{shortDate}</div>
                </div>

                {/* Icon + Precip Prob */}
                <div className="flex items-center gap-1 sm:gap-2 w-[66px] sm:w-[100px] shrink-0">
                  <WeatherIcon
                    code={day.weatherCode}
                    isDay={true}
                    size={28}
                    animated={motionEnabled}
                  />
                  <div className="flex items-center gap-0.5 text-[11px] sm:text-xs font-medium tabular-nums">
                    {day.precipitationProbabilityMax >= 10 ? (
                      <span className="inline-flex items-center gap-0.5 text-sky-200">
                        <Droplets size={10} />
                        {Math.round(day.precipitationProbabilityMax)}%
                      </span>
                    ) : (
                      <span className="text-white/35">0%</span>
                    )}
                  </div>
                </div>

                {/* Low / Range Bar / High */}
                <div className="flex-1 flex items-center gap-1.5 sm:gap-3 min-w-0 pr-0.5 sm:pr-1">
                  <span className="w-7 sm:w-9 text-right text-xs sm:text-sm font-medium text-white/70 tabular-nums shrink-0">
                    {formatTemp(day.tempMin, unit)}
                  </span>

                  <div className="relative flex-1 h-2 rounded-full bg-white/12 overflow-visible min-w-[36px]">
                    <div
                      className="absolute top-0 bottom-0 rounded-full transition-all duration-500"
                      style={{
                        left: `${clampedLeft}%`,
                        width: `${widthPct}%`,
                        background: `linear-gradient(90deg, ${startColor} 0%, ${endColor} 100%)`,
                        boxShadow: `0 0 10px ${endColor}40`,
                      }}
                    />
                    {showNowDot && (
                      <span
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-slate-900 shadow-md"
                        style={{ left: `${nowPct}%` }}
                        title={`Current temperature: ${formatTemp(currentTemp, unit)}`}
                      />
                    )}
                  </div>

                  <span className="w-7 sm:w-9 text-right text-xs sm:text-sm font-semibold text-white tabular-nums shrink-0">
                    {formatTemp(day.tempMax, unit)}
                  </span>
                </div>

                {/* Chevron */}
                <ChevronDown
                  size={15}
                  className={`text-white/55 shrink-0 ml-0.5 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-white' : ''
                  }`}
                />
              </button>

              {/* Expandable Details Accordion */}
              <div className="accordion-content" data-open={isOpen ? 'true' : 'false'}>
                <div className="accordion-inner">
                  <div className="mx-2 mb-3 mt-1 p-3.5 sm:p-4 rounded-2xl bg-black/20 border border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                      <span className="text-xs font-medium text-white/90">
                        {fullDate} — <span className="text-sky-200">{info.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-2 text-[11px] text-white/75 tabular-nums flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Thermometer size={12} className="text-amber-200" />
                          Temp {formatTempExact(day.tempMin, unit)} / {formatTempExact(day.tempMax, unit)}{unit}
                        </span>
                        <span className="opacity-40">•</span>
                        <span>
                          Feels {formatTempExact(day.apparentMin, unit)} / {formatTempExact(day.apparentMax, unit)}{unit}
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-white/58">
                          <Wind size={12} className="text-teal-200" />
                          Wind
                        </span>
                        <span className="text-sm font-semibold text-white tabular-nums">
                          {Number(day.windSpeedMax ?? 0).toFixed(1)} km/h{' '}
                          <span className="text-xs font-normal text-white/70">
                            {getWindDirection(day.windDirectionDominant)} ({Math.round(day.windDirectionDominant ?? 0)}°)
                          </span>
                        </span>
                        <span className="text-[11px] text-white/50 tabular-nums">
                          Gusts {Number(day.windGustsMax ?? 0).toFixed(1)} km/h
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-white/58">
                          <Sun size={12} className="text-amber-200" />
                          Max UV
                        </span>
                        <span className="text-sm font-semibold text-white tabular-nums">
                          {day.uvIndexMax.toFixed(1)}{' '}
                          <span className="text-xs font-medium" style={{ color: uvMeta.color }}>
                            {uvMeta.label}
                          </span>
                        </span>
                        <span className="text-[11px] text-white/55 leading-snug">
                          {uvMeta.advice}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-white/58">
                          <CloudRain size={12} className="text-sky-300" />
                          Precipitation
                        </span>
                        <span className="text-sm font-semibold text-white tabular-nums">
                          {Number(day.precipitationSum ?? 0).toFixed(2).replace(/\.?0+$/, '') || '0'} mm
                        </span>
                        <span className="text-[11px] text-white/50 tabular-nums">
                          {Math.round(day.precipitationProbabilityMax)}% chance
                          {Number(day.rainSum ?? 0) > 0 ? ` • Rain ${Number(day.rainSum).toFixed(1)} mm` : ''}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-white/58">
                          <Sunrise size={12} className="text-amber-200" />
                          Sun Times
                        </span>
                        <span className="text-xs font-semibold text-white tabular-nums inline-flex items-center gap-1.5">
                          <Sunrise size={11} className="text-amber-200" />
                          {formatLocalTimeFromIso(day.sunrise)}
                        </span>
                        <span className="text-xs font-medium text-white/75 tabular-nums inline-flex items-center gap-1.5">
                          <Sunset size={11} className="text-orange-300" />
                          {formatLocalTimeFromIso(day.sunset)}
                        </span>
                        <span className="text-[11px] text-white/50 tabular-nums">
                          Daylight{' '}
                          {Number.isFinite(day.daylightDuration)
                            ? formatDurationSeconds(day.daylightDuration)
                            : getDaylightDuration(day.sunrise, day.sunset)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
